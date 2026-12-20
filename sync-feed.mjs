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
// Only a timed result for the same athlete, distance and explicitly matched
// competition can displace a distance sheet. Keep unmatched summary rows.
const summaries=new Map([
  ['ssc-dba8c03a08d1022b','sso-sheet-109'],
  ['ssc-1ecac705f72f0c39','bc-sheet-3744'],
  ['ssc-708f9ca8c5bc1a8a','sso-sheet-64'],
  ['ssc-04a6220349133490','sso-sheet-51'],
  ['ssc-f9c36bba0c425886','sso-sheet-34'],
  ['ssc-007d9fb284a9eb4e','sso-sheet-18'],
  ['ssc-b96aeee4287e62fa','bc-sheet-3711'],
  ['ssc-1703e8822e14f4e9','bc-sheet-3470'],
  ['st-8c3623d4a2a5b81722','bc-sheet-3377'],
  ['st-dfcedac910cef882b3','bc-sheet-3367'],
  ['pei-e5a79d741d945542','bc-sheet-3189'],
  ['pei-95eb8b3ca25b1530','bc-sheet-3095']
]);
function summaryFilter(){
  const covered=new Set();
  return {
    add(event,athlete,dist,ms,status,suspect){
      if(summaries.has(event)&&Number.isFinite(ms)&&ms>0&&!suspect&&(!status||/^(OK|FIN|FINISHED|VALID)$/i.test(status)))
        covered.add([summaries.get(event),athlete,dist,ms].join('/'));
    },
    hides(event,athlete,dist,ms){return covered.has([event,athlete,dist,ms].join('/'))}
  };
}
const savedCounts=new Map();
function updateMeet(e){
  if(!idOk(e.id)||!e.name||!e.date||!e.end_date||!['ST','LT'].includes(e.discipline))return;
  try{new Intl.DateTimeFormat('en',{timeZone:e.timezone})}catch{e.timezone='America/Toronto'}
  byEvent.set(e.id,e);
  const previous=env.archive.find(m=>m.id===e.id);
  if(!savedCounts.has(e.id))savedCounts.set(e.id,previous?.race_count||0);
  const base=savedCounts.get(e.id);
  const additions=['st-951d66357fe9b27363','st-2141151c59c9216e43'].includes(e.id);
  const count=additions?base+(e.race_count||0):Math.max(e.race_count||0,base);
  const distances=[...new Set([...(previous?.distances||[]),...(e.distances||[])])];
  if(e.id==='st-951d66357fe9b27363'&&e.race_count>=5&&!distances.includes(1500))distances.push(1500);
  const stored={...previous,...e,race_count:count,distances,video_count:previous?.video_count||0};
  if(base&&e.rev<=1725)for(const field of ['name','date','end_date','location','coverage','source']){
    if(previous[field])stored[field]=previous[field];
  }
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
    if(searchBehind&&last>=retryAt){generation++;rerender=true}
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
  initialFeed=tick(true);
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
      if(before?.races?.length&&e.rev<=1725)for(const field of ['name','date','end_date','location','coverage','source']){
        if(before[field])joined[field]=before[field];
      }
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
  const covered=summaryFilter();
  for(const r of rows)covered.add(r.event_id,id,r.distance,r.time_ms,r.status,r.suspect);
  const map=new Map((base?.results||[])
    .filter(r=>r.format!=='summary'||!covered.hides(r.event_id,id,r.distance,r.time_ms))
    .map(row=>[row.event_id+'/'+row.race_id,row]));
  for(const row of rows){const k=row.event_id+'/'+row.race_id;map.set(k,{...map.get(k),...row})}
  const joined={...base,id,results:[...map.values()].sort((a,b)=>String(b.date||b.event_date).localeCompare(String(a.date||a.event_date)))};
  if(profiles.size>=50)profiles.clear();
  profiles.set(id,joined);return joined;
}
// Public search rows only. Resume on (revision, meet, heat) because one upload
// may contain many heats. A partially fetched revision never replaces a good one.
let initialFeed, fetching, indexed=-1, cacheLoaded=false, retryAt=0;
const compact=new Map();
export let searchBehind=false;
function cacheDB(){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('skaterway-public-results-v3',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('heats');
    req.onsuccess=()=>resolve(req.result);
    req.onerror=req.onblocked=()=>reject(Error('Storage unavailable'));
  });
}
async function stored(changes){
  const db=await cacheDB();
  try{
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('heats',changes?'readwrite':'readonly');
      const table=tx.objectStore('heats');
      let request;
      if(changes)for(const [key,val] of changes)table.put(val,key);
      else request=table.getAll();
      tx.oncomplete=()=>resolve(request?.result);
      tx.onabort=()=>reject(tx.error);
    });
  }finally{db.close()}
}
function validRow(r){
  return Number.isSafeInteger(r?.v)&&idOk(r.id)&&idOk(r.event_id)&&Array.isArray(r.entries)&&
    r.entries.length>0&&r.entries.every(x=>Array.isArray(x)&&idOk(x[0])&&typeof x[7]==='string');
}
// This bounded supplement comes from the same public search RPC. Check
// its integrity and each row before advancing past the archive revision.
async function seedArchive(){
  if(cursor<1725)return;
  const response=await fetch('sync-1725b.bin',{signal:AbortSignal.timeout(12000)});
  if(!response.ok)return;
  const bytes=await response.arrayBuffer();
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')!=='2ca23b56052f0928daf11de03af9f4c184fa52b61e3a41056cdc1589148075c7')return;
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const {rows,until}=await new Response(stream).json();
  if(until!==1725||rows.length!==8371||!rows.every(r=>validRow(r)&&r.v<=until&&byEvent.get(r.event_id)?.rev>=r.v))return;
  for(const r of rows)compact.set(r.event_id+'/'+r.id,r);
  indexed=until;
}
async function advance(){
  await initialFeed;
  if(!cacheLoaded){
    cacheLoaded=true;
    try{await seedArchive()}catch{} // Network, integrity or decoding failure falls back to public pagination.
    try{
      for(const r of await stored()){
        if(validRow(r)&&byEvent.get(r.event_id)?.rev>=r.v)compact.set(r.event_id+'/'+r.id,r);
      }
    }catch{} // Private browsing and disabled storage can still use the live feed.
  }
  const until=cursor;
  if(indexed===until||Date.now()<retryAt)return;
  const changes=new Map(), counts=new Map();
  for(const r of compact.values()){
    const value=counts.get(r.event_id)||{n:0,v:0};
    value.n++;value.v=Math.max(value.v,r.v);counts.set(r.event_id,value);
  }
  // Revisions also cover non-result changes. Only trust a cached prefix when
  // all the meet's published rows are present, including the last batch.
  let start=indexed;
  if(start<0){
    start=until;
    for(const m of byEvent.values())if(m.race_count){
      const prev=counts.get(m.id);
      if(!prev||prev.n!==m.race_count){start=0;break}
      if(prev.v<m.rev)start=Math.min(start,prev.v);
    }
  }
  let next={since:start,until};
  if(start<until)for(;;){
    const page=await read('search',next,12000);
    if(!Array.isArray(page)||!page.every(validRow))throw Error('Invalid public results');
    if(!page.length)break;
    for(const row of page){
      if(!byEvent.has(row.event_id)||row.v>until)throw Error('New revision');
      changes.set(row.event_id+'/'+row.id,row);
    }
    const last=page.at(-1);
    if(last.v<next.since||(last.v===next.since&&last.event_id===next.id&&last.id===next.race))throw Error('Repeated page');
    next={since:last.v,id:last.event_id,race:last.id,until};
    if(page.length<160)break;
  }
  for(const [k,r] of changes)compact.set(k,r);
  indexed=until;searchBehind=false;
  if(changes.size)stored(changes).catch(()=>{});
}
export async function cachedRaces(rows){
  if(env){
    try{
      await (fetching??=advance().finally(()=>{fetching=null}));
    }catch{searchBehind=true;retryAt=Date.now()+30000}
  }
  const newRows=new Map();
  const indices=new Map((env?.people||[]).map((p,i)=>[p.id,i]));
  const pos=(id,name,club)=>{
    if(!indices.has(id)){
      person({id,name,club});
      indices.set(id,env.people.length-1);
    }
    return indices.get(id);
  };
  for(const [key,r] of compact){
    const entries=r.entries.map(([id,club,rank,ms,raw,status,suspect,name])=>[pos(id,name,club),club,rank,ms,raw,status,suspect]);
    newRows.set(key,{...r,race_id:r.id,entries});
  }
  for(const m of records.values())if(env.archive.some(e=>e.id===m.id))for(const r of m.races){
    const k=m.id+'/'+r.id;
    if(newRows.get(k)?.v>m.rev)continue;
    newRows.set(k,{...r,event_id:m.id,race_id:r.id,entries:r.entries.map(x=>[pos(x.athlete_id,x.name,x.club),x.club,x.rank,x.time_ms,x.time_raw,x.status,x.suspect])});
  }
  if(!newRows.size)return rows;
  // Supabase orders a batch by opaque ID. Keep heats in official number
  // order within each meet and insert new meets in the archive's date order.
  const grouped=new Map(), changed=new Set();
  const add=r=>{
    if(!grouped.has(r.event_id))grouped.set(r.event_id,[]);
    grouped.get(r.event_id).push(r);
  };
  const covered=summaryFilter();
  for(const r of newRows.values())if(summaries.has(r.event_id))for(const [who,,,ms,,status,suspect] of r.entries)
    covered.add(r.event_id,who,r.distance,ms,status,suspect);
  for(const r of rows)if(!newRows.has(r.event_id+'/'+(r.race_id||r.id))){
    if(r.format!=='summary'){add(r);continue}
    const entries=r.entries.filter(([who,,,ms])=>!covered.hides(r.event_id,who,r.distance,ms));
    if(entries.length)add({...r,entries});
  }
  for(const r of newRows.values()){add(r);changed.add(r.event_id)}
  const order=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
  for(const key of changed)grouped.get(key).sort((a,b)=>order.compare(a.label,b.label));
  return env.archive.flatMap(m=>grouped.get(m.id)||[]);
}
