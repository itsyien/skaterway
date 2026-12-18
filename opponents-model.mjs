import {personalBests, compareActivity} from './athlete-model.mjs?v=activity1';

// Use the same PB rules as the profile, without fetching a file for each skater.
export function directoryBests(races){
  const rows=new Map();
  for(const {meet,race,entries} of races){
    entries.forEach(({skater,time_ms,status,suspect},i)=>{
      if(!Number.isInteger(race.entries[i][0]))return;
      const id=skater.person.id;
      if(!rows.has(id))rows.set(id,[]);
      rows.get(id).push({discipline:meet.discipline,distance:race.distance,format:race.format,
        track:race.track,time_ms,status,suspect});
    });
  }
  for(const [id,list] of rows)rows.set(id,personalBests(list));
  return rows;
}

export function ageGroups(facts){
  const groups=new Map();
  for(const f of facts.values())for(const [season,age] of f.ages){
    if(age!=='conflict')groups.set(season+':'+age,[season,age]);
  }
  return new Map([...groups].sort(([a],[b])=>b.slice(0,4).localeCompare(a.slice(0,4))||a.localeCompare(b)));
}

export function opponents(index,facts,bests,id,group){
  const ages=group?[group]:[...facts.get(id)?.ages||[]].filter(([,a])=>a!=='conflict').sort(([a],[b])=>b.localeCompare(a));
  const shared=new Map(),meets=new Set(),peers=new Set();
  for(const {meet,race,entries} of index.races){
    const starters=entries.filter(e=>!/^(DNS|WD|WDR|WITHDRAWN)$/i.test(e.status));
    if(!starters.some(e=>e.skater.person.id===id))continue;
    meets.add(meet.id);
    // Long track sheets often combine separate pairs.
    if(meet.discipline==='ST'&&race.format==='individual'){
      for(const {skater} of starters){
        const key=skater.person.id;
        shared.set(key,(shared.get(key)||0)+1);
      }
    }
  }
  for(const {meet,entries} of index.races)if(meets.has(meet.id)){
    for(const {skater} of entries)peers.add(skater.person.id);
  }
  const mine=bests.get(id)||[],matches=[];
  for(const {person} of index.skaters){
    if(person.id===id)continue;
    const pb=bests.get(person.id)||[];
    const other=facts.get(person.id)?.ages;
    const same=ages.filter(([season,age])=>other?.get(season)===age);
    let gap=Infinity,closest;
    for(const a of mine){
      if(!a.track||a.track==='unknown')continue;
      const b=pb.find(r=>r.discipline===a.discipline&&r.track===a.track&&r.distance===a.distance);
      if(!b)continue;
      const difference=Math.abs(a.time_ms-b.time_ms)/a.time_ms;
      if(difference<gap){gap=difference;closest=b}
    }
    matches.push({person,pb,same,shared:shared.get(person.id)||0,gap,closest});
  }
  // Prefer an explicitly published single-year class to a broader age band.
  const age=group||ages.find(a=>a[1].startsWith('youth ')&&matches.some(m=>m.same.includes(a)))||
    ages.find(a=>matches.some(m=>m.same.includes(a)));
  let list=age?matches.filter(m=>m.same.includes(age)):matches.filter(m=>m.shared||m.gap<=.03);
  let reason=age?'age':'races';
  if(!list.length&&!age){
    reason='meet';
    list=matches.filter(m=>peers.has(m.person.id)&&m.pb.length);
  }
  list.sort((a,b)=>b.shared-a.shared||a.gap-b.gap||compareActivity(a.person,b.person,index.activity));
  return {list,age,reason};
}
