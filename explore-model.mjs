import {hasValidTime} from './athlete-model.mjs';

const regions=new Map(Object.entries({
  Alberta:'AB','British Columbia':'BC',Manitoba:'MB','New Brunswick':'NB',
  'Newfoundland and Labrador':'NL','Nova Scotia':'NS','Northwest Territories':'NT',
  Nunavut:'NU',Ontario:'ON','Prince Edward Island':'PE',Québec:'QC',Quebec:'QC',Saskatchewan:'SK',Yukon:'YT'
}));
// Only exact club labels in the local province directory. Never infer from the rink.
for(const club of ['Banff/Canmore','Calgary Grizzlies Speed Skating Club','Calgary Speed Skating Association',
  'Edmonton','Ichiban','Legendary Speed Skating Club','Lethbridge','Lloydminster Border Blades','Medicine Hat',
  'Peace River SSC','Peace Wapiti SSC','Red Deer','Rocky Mountain House'])regions.set(club,'AB');

export function provinceOf(club){
  return /^(AB|BC|MB|NB|NL|NS|NT|NU|ON|PE|QC|SK|YT)$/.test(club)?club:regions.get(club)||'';
}

// A competition class is evidence for that event only. Division numbers are not ages.
export function ageClass(group=''){
  const value=String(group).trim().toLowerCase();
  const exact=value.match(/^youth (1[1-3]) (?:female|male)$/);
  if(exact)return 'youth '+exact[1];
  const band=value.match(/^group \d+ (?:female|male) (12 13|14 15) mixed genders$/);
  return band?band[1].replace(' ','–'):'';
}

function genderClass({group,label}){
  const value=String(group||label||'').toLowerCase();
  if(/\bmixed\b/.test(value))return '';
  const female=/\b(female|women|girls)\b/.test(value);
  const male=/\b(male|men|boys)\b/.test(value);
  return female===male?'':female?'F':'M';
}

export function directoryFacts(races){
  const facts=new Map();
  for(const {race,meet,entries} of races){
    const age=ageClass(race.group), gender=genderClass(race);
    if(!age&&!gender)continue;
    entries.forEach(({skater,status},i)=>{
      if(!Number.isInteger(race.entries[i][0])||/^(DNS|WD|WDR|WITHDRAWN)$/i.test(status))return;
      const id=skater.person.id;
      if(!facts.has(id))facts.set(id,{ages:new Map(),gender:''});
      const f=facts.get(id);
      if(gender)f.gender=f.gender&&f.gender!==gender?'conflict':gender;
      if(age&&meet.season){
        const old=f.ages.get(meet.season);
        f.ages.set(meet.season,old&&old!==age?'conflict':age);
      }
    });
  }
  return facts;
}

export function performances(races){
  const rows=[],facts=directoryFacts(races);
  for(const {race,meet,entries} of races){
    if(race.format!=='individual'||!(race.distance>0)||!race.track||race.track==='unknown'||!['ST','LT'].includes(meet.discipline))continue;
    const info={course:meet.discipline+' '+race.track,distance:race.distance,age:ageClass(race.group),
      date:race.date_precision==='event'?meet.date:race.date||meet.date,meet,event_id:meet.id,race_id:race.id,round:race.round};
    entries.forEach((entry,i)=>{
      if(!hasValidTime(entry)||!Number.isInteger(race.entries[i][0]))return;
      const person=entry.skater.person;
      const club=race.entries[i][1];
      const province=provinceOf(club);
      const age=info.age&&facts.get(person.id)?.ages.get(meet.season)===info.age?info.age:'';
      rows.push({...info,age,person,id:person.id,province,time:entry.time_ms});
    });
  }
  return rows;
}

export function standings(rows,improvement=false){
  const groups=new Map();
  for(const row of rows){
    if(!groups.has(row.id))groups.set(row.id,[]);
    groups.get(row.id).push(row);
  }
  const results=[];
  for(const list of groups.values()){
    const best=list.reduce((a,b)=>a.time<=b.time?a:b);
    if(!improvement){results.push({...best,score:best.time});continue}
    // Compare the first dated day's best against the best on a later date.
    const dated=list.filter(r=>r.date).sort((a,b)=>a.date.localeCompare(b.date)||a.time-b.time);
    const first=dated[0];
    if(!first||!best.date||best.date<=first.date||best.time>=first.time)continue;
    results.push({...best,first,score:-Math.round((1-best.time/first.time)*10000)});
  }
  results.sort((a,b)=>a.score-b.score||a.time-b.time);
  let rank;
  results.forEach((r,i)=>{if(!i||r.score!==results[i-1].score)rank=i+1;r.rank=rank});
  return results;
}

export function sharedRaces(rows,a,b){
  if(!a||!b||a===b)return [];
  const other=new Map(rows.filter(r=>r.id===b).map(r=>[r.event_id+'/'+r.race_id,r]));
  return rows.filter(r=>r.id===a&&other.has(r.event_id+'/'+r.race_id))
    .map(left=>({left,right:other.get(left.event_id+'/'+left.race_id)}))
    .sort((x,y)=>String(y.left.date).localeCompare(String(x.left.date)));
}

export function nearest(board,id){
  const a=board.find(r=>r.id===id);
  return a?board.filter(r=>r.id!==id).sort((x,y)=>Math.abs(x.time-a.time)-Math.abs(y.time-a.time)).slice(0,5):[];
}
