import {hasValidTime,normalise} from './athlete-model.mjs';

// Affiliation is from the published club or federation. A host rink does not establish it.
const affiliations={
  AB:'Alberta|Banff/Canmore|Canmore|Calgary|Calgary Grizzlies|Calgary Speed Skating Assoc|Calgary Speed Skating Association|Edmonton|Ichiban|Legendary|Lethbridge|Lloydminster Border Blades|Medicine Hat|Peace River|Peace Wapiti|Red Deer|Rocky Mountain House|Calgary Olympic Oval|Grande Prairie',
  BC:'British Columbia|Colombie-Britannique|Burnaby|Dawson Creek|Esquimalt|Fort St. James Falcons|Fort St. John|Fort St. John Recreation and Speed Skating Club|Kamloops|Kamloops Long Blades|Kelowna|Langley Blades|Mackenzie Thunderbirds|Matsqui Blades|Mission Racers|Port Coquitlam|Port Coquitlam Lightning|Prince George Blizzard|Richmond Olympic Oval|Richmond Rockets|Ridge Meadows|Ridge Meadows Racers|Salmon Arm Ice Breakers|Sardis Fliers|Tri-City Lightning|Vancouver|Vanderhoof Clippers|Vernon|Williams Lake',
  MB:'Manitoba|Central Speed Skating Club-Manitoba|Central Speed Skating Club-Portage|Eastman|Interlake|Shilo|Westman|Winnipeg|Winnipeg Central|River Heights St James',
  NB:'New Brunswick|Nouveau-Brunswick|Fredericton|Saint John|Codiac|Codiac Cyclones|Restigouche Comets|St Croix Blades|Hampton|Caraquet',
  NL:'Newfoundland|Newfoundland and Labrador|Newfoundland & Labrador|Terre-Neuve-et-Labrador',
  NS:'Nova Scotia|Nouvelle Écosse|Annapolis Valley|Cobequid|Dartmouth|Dartmouth Crossing Speed Skate Club|Halifax|Halifax Regional|North Side Blades|Nova Scotia Masters|Southwest Nova|Speedy Kids',
  NT:'Northwest Territories|Territoires du Nord-Ouest|NWT|Yellowknife|Hay River|Fort Simpson|Inuvik',
  NU:'Nunavut|Iqaluit',
  ON:'Ontario|Barrie|Brampton|Cambridge|Durham|Gloucester|Gloucester Concordes|Hamilton|Kawartha|Kingston|Kitchener Waterloo|KW Sertoma|London|Markham|Milton|Newmarket|Oakville|Ottawa|Ottawa Pacers|Quinte|Richmond Hill|St Lawrence|Sudbury|Toronto',
  PE:'Prince Edward Island|Île-du-Prince-Édouard|PEI|SSPEI|Speed Skate PEI',
  QC:'Québec|Alma|Amqui|Baie-Comeau|Châteauguay|Chicoutimi|CRCP-Laval|CPVVQ|Dolbeau|Drummondville|Gaspé|Gatineau|Jonquière|La Baie|La Mitis|Lévis|Longueuil|Matane|Mercier-Hochelaga-Maisonneuve|Mirabel St-Jérôme|Montréal|Montréal Ahuntsic|Montréal Centre-Sud|Montréal Gadbois|Montréal Nord|Montréal St-Michel|Pointe-aux-Trembles|Région Lanaudière|Rimouski|Rivière-du-Loup|Roberval|Rosemère|Sainte-Julie|Sherbrooke|St-Félicien|St-Hyacinthe|Ste-Julie|Trois-Lacs|Trois-Rivières|Victoriaville|Ville de Québec|Université Laval (U)|Collège de Maisonneuve (C)|Collège Montmorency (C)|Cégep de Sainte-Foy (C)|Cégep de Trois-Rivières (C)|Cégep de Sherbrooke (C)|Cégep de Chicoutimi (C)|Cégep de Lévis (C)|Cégep de Jonquière (C)|Cégep de Rimouski (C)|Cégep de Rivière-du-Loup (C)|Cégep de Saint-Hyacinthe (C)',
  SK:'Saskatchewan|Melville|Moose Jaw|Moose Jaw Kiwanis|Moose Jaw Kinsmen|North Battleford|Prince Albert|Regina|Saskatoon|Saskatoon Lions',
  YT:'Yukon|Whitehorse|Whitehorse Rapids',
};
const regionKey=s=>normalise(s).replace(/\s+(?:speed ?skating(?: club)?|ssc)$/,'');
const regions=new Map();
for(const [province,labels] of Object.entries(affiliations)){
  for(const label of [province,...labels.split('|')])regions.set(regionKey(label),province);
}
export function provinceOf(club){return regions.get(regionKey(club))||'';}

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
