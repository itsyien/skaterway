// An unavailable sync service must never hide an existing verified snapshot.
import {supabaseUrl,publishableKey} from './auth-config.mjs';
const byEvent=new Map(), records=new Map(), profiles=new Map();
let cursor=0,personCursor='',personRev=0, busy=false, rerender=false, last=0, env;
export let generation=0;
const idOk=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(id);
async function read(action,body={},timeout=6500) {
  const response=await fetch(supabaseUrl+'/rest/v1/rpc/skaterway_feed',{method:'POST',cache:'no-store',
    headers:{apikey:publishableKey,'Content-Type':'application/json'},body:JSON.stringify({action,body}),
    signal:AbortSignal.timeout(timeout)});
  if(!response.ok)throw Error('Updates temporarily unavailable');
  return response.json();
}
function person(row){
  if(!idOk(row.id)||!row.name||env.byId.has(row.id))return;
  const p={id:row.id,name:row.name,club:row.club||'',clubs:row.club?[row.club]:[],count:1,slug:row.id};
  env.byId.set(p.id,p);env.people.push(p);
}
function updateMeet(e){
  if(!idOk(e.id)||!e.name||!e.date||!e.end_date||!['ST','LT'].includes(e.discipline))return;
  try{new Intl.DateTimeFormat('en',{timeZone:e.timezone})}catch{e.timezone='America/Toronto'}
  byEvent.set(e.id,e);
  const previous=env.archive.find(m=>m.id===e.id);
  const stored={...previous,...e,race_count:Math.max(e.race_count||0,previous?.race_count||0),
    distances:previous?.distances||e.distances||[],video_count:previous?.video_count||0};
  if(!stored.race_count&&stored.coverage==='listed')stored.waiting=true;
  else delete stored.waiting;
  if(previous)Object.assign(previous,stored);
  else if(e.race_count||e.has_video||e.has_starts)env.archive.push(stored);
  const key=e.calendar_id||e.id,prior=env.byMeet.get(key);
  if(!prior&&e.end_date<new Date(Date.now()-86400000).toISOString().slice(0,10))return;
  const next={registrations:[],requirements:[],statusReports:[],deadlineReports:[],sources:[{name:e.name,url:e.source,checked:e.updated,stale:false}],...prior,
    id:key,liveEvent:e.id,date:e.date,end:e.end_date,place:e.location||prior?.place||'',province:e.province,name:e.name,
    timezone:e.timezone,discipline:e.discipline,level:prior?.level||''};
  if(prior)Object.assign(prior,next);
  else{env.snapshot.events.push(next);env.byMeet.set(key,next)}
}
async function syncPeople(){
  let rows;
  do {
    rows=await read('people',{since:personRev,id:personCursor});
    if(!Array.isArray(rows))return;
    for(const p of rows){person(p);personCursor=p.id;personRev=p.rev}
  }while(rows.length===800);
}
let fetchingPeople=false,needsPeople=false;
async function hydratePeople(){
  if(fetchingPeople){needsPeople=true;return}
  fetchingPeople=true;needsPeople=false;
  const before=env.people.length;
  try{await syncPeople()}catch{needsPeople=true}
  finally{
    fetchingPeople=false;
    if(env.people.length!==before){
      generation++;
      const {section,params}=env.route();
      const id=params.get('skater');
      if(['athlete','search','skaters'].includes(section)||(section==='race'&&id&&env.byId.has(id))){rerender=true;redraw()}
    }
    if(needsPeople)setTimeout(hydratePeople,15000);
  }
}
function redraw(){
  if(!rerender||document.hidden||document.querySelector('dialog[open]')||document.activeElement?.matches('input,select,textarea,[contenteditable=true]'))return;
  const type=env.route().section;
  if(!['event','race','meet','competitions','athlete','search','skaters','videos','home'].includes(type)){rerender=false;return}
  rerender=false;
  env.refresh();
}
async function tick(initial=false) {
  if(!env||busy||document.hidden)return;
  busy=true;
  try {
    const watched=['race','event','meet'];
    if(!initial&&!watched.includes(env.route().section)&&Date.now()-last<55000)return;
    let changed=false, relevant=false, list;
    do{
      list=await read('list',{since:cursor},initial?4000:7500);
      if(!Array.isArray(list.events))return;
      // Direct Racing Tools links use ?event=; the race detail uses /race/:id.
      const {section,path,params}=env.route();
      const finder=section==='race'&&!path[1]&&!['meet','board','open'].some(k=>params.has(k));
      for(const row of list.events){
        if(!Number.isSafeInteger(row.rev)||row.rev<=cursor)return;
        updateMeet(row);changed=true;cursor=row.rev;
        if(!watched.includes(section)||row.id===path[1]||(path[1]&&row.calendar_id===path[1])||
          (finder&&(params.get('event')===row.id||(!params.has('event')&&(row.race_count||row.has_starts)))))relevant=true;
      }
    }while(list.events.length===150);
    last=Date.now();
    if(changed){
      env.archive.sort((a,b)=>b.date.localeCompare(a.date));
      profiles.clear();generation++;
      rerender=rerender||relevant;
      hydratePeople();
    }
    document.querySelectorAll('[data-feed-notice]').forEach(el=>el.hidden=true);
  } catch {
    document.querySelectorAll('[data-feed-notice]').forEach(el=>el.hidden=false);
  } finally{busy=false;redraw()}
}
export function connectFeed(context){
  env=context;
  tick(true);
  setInterval(()=>tick(),12000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick(true)});
  window.addEventListener('focus',()=>{if(Date.now()-last>12000)tick(true)});
  document.addEventListener('focusout',()=>setTimeout(redraw,50));
  document.addEventListener('close',redraw,true);
}
export async function eventData(id,base) {
  if(!idOk(id))throw Error('Invalid event ID');
  let old=records.get(id);
  if(old&&old.rev>=byEvent.get(id)?.rev)return old;
  if(base&&!byEvent.has(id)&&!busy)return base;
  try{
    const e=await read('event',{id,since:old?.rev||0},12000);
    if(e.id===id&&Array.isArray(e.races)){
      const newest=records.get(id);
      if(newest&&newest.rev>=e.rev)return newest;
      const before=newest||old||base;
      const all=new Map((before?.races||[]).map(r=>[String(r.id),r]));
      for(const race of e.races){
        if(!idOk(race.id)||!Array.isArray(race.entries))continue;
        const prev=all.get(race.id);
        const row={...race};
        if(prev?.replay&&!row.replay&&prev.label===row.label&&prev.entries.map(p=>p.athlete_id).sort().join()===row.entries.map(p=>p.athlete_id).sort().join())row.replay=prev.replay;
        for(const x of row.entries)person({id:x.athlete_id,name:x.name,club:x.club});
        all.set(row.id,row);
      }
      const joined={...before,...e,races:[...all.values()]};
      if(records.size>=25)records.delete(records.keys().next().value);
      records.set(id,joined);
      return joined;
    }
  } catch {if(old||base)return {...(old||base),staleSync:true}}
  if(!old&&!base)throw Error('No published result');
  return old||base;
}
export async function profileData(id,base){
  if(!idOk(id))throw Error('Invalid profile ID');
  if(!cursor&&base&&!busy)return base;
  if(profiles.has(id))return profiles.get(id);
  let rows;
  try{rows=await read('profile',{id})}catch{if(base)return base;throw Error('Profile unavailable')}
  if(!Array.isArray(rows)||!rows.length){if(base)return base;throw Error('Missing skater')}
  const map=new Map((base?.results||[]).map(row=>[row.event_id+'/'+row.race_id,row]));
  for(const row of rows){const k=row.event_id+'/'+row.race_id;map.set(k,{...map.get(k),...row})}
  const joined={...base,id,results:[...map.values()].sort((a,b)=>String(b.date||b.event_date).localeCompare(String(a.date||a.event_date)))};
  if(profiles.size>=50)profiles.clear();
  profiles.set(id,joined);return joined;
}
export function cachedRaces(rows){
  const newRows=new Map();
  for(const m of records.values())if(env.archive.some(e=>e.id===m.id))for(const r of m.races){
    newRows.set(m.id+'/'+r.id,{...r,event_id:m.id,race_id:r.id,entries:r.entries.map(x=>[env.byId.get(x.athlete_id)||{name:x.name,id:x.athlete_id},x.club,x.rank,x.time_ms,x.time_raw,x.status,x.suspect])});
  }
  if(!newRows.size)return rows;
  return rows.filter(r=>!newRows.has(r.event_id+'/'+(r.race_id||r.id))).concat([...newRows.values()]);
}
