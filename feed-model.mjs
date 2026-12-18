import {hasValidTime} from './athlete-model.mjs';
import {updates} from './community-model.mjs';
import {addDays,dayKey,validDay} from './race-model.mjs';
import {replayClip} from './race-video.mjs';

function raceDay(race,meet){
  if(race.date_precision!=='event'&&validDay(race.date))return race.date;
  return meet.date===meet.end_date?meet.date:'';
}

// Keep track length in the key. A 500 on a 100 m oval isn't a 500 on a 111.12 m oval.
const lane=(race,meet)=>meet.discipline+' '+race.track+'/'+race.distance;
const recentDays=180;

export function personalStories(races,me,following,today=dayKey()){
  const follows=new Set(following);
  follows.delete(me);
  if(!me&&!follows.size)return [];
  const since=addDays(today,-recentDays), year=addDays(today,-365);
  const shared=new Map(), best=new Map(), videos=[], stories=[];
  const eligible=[];
  for(const item of races){
    const {race,meet,entries}=item;
    if(race.format!=='individual'||!(race.distance>0)||!['ST','LT'].includes(meet.discipline))continue;
    const day=raceDay(race,meet),date=day||meet.date;
    if(!validDay(date)||date>today||!race.event_id||race.event_id!==meet.id)continue;
    eligible.push(item);
    const course=lane(race,meet);
    const tracked=race.track&&race.track!=='unknown';
    const clip=date>=since&&replayClip(race.replay);
    if(!me&&!clip)continue;
    const key=meet.id+'/'+race.id;
    const mine=me&&entries.some(e=>e.skater.person.id===me&&hasValidTime(e));
    for(const entry of entries){
      const id=entry.skater.person.id;
      if(!id||!hasValidTime(entry))continue;
      if(me&&tracked){
        if(!best.has(course))best.set(course,new Map());
        const times=best.get(course);
        if(!times.has(id)||entry.time_ms<times.get(id))times.set(id,entry.time_ms);
      }
      if(id===me)continue;
      // Long-track result sheets can contain many pairs who didn't race one another.
      if(mine&&meet.discipline==='ST'&&date>=year){
        if(!shared.has(id))shared.set(id,new Set());
        shared.get(id).add(key);
      }
      if(clip)videos.push({id,meet,race,key,date,day,course,clip,time:entry.time_ms,mine});
    }
  }
  if(follows.size){
    const meets=new Map(eligible.map(x=>[x.meet.id,x.meet]));
    for(const {id,r,key,date,gain,video} of updates(eligible,follows)){
      if(!gain||date<since)continue;
      const meet=meets.get(r.event_id);
      stories.push({kind:'best',id,meet,race:r,key,date,day:raceDay(r,meet),clip:video,time:r.time_ms,gain});
    }
  }
  for(const item of videos){
    const {id,course}=item, times=best.get(course);
    const count=shared.get(id)?.size||0;
    const myBest=times?.get(me);
    const gap=myBest&&Math.abs(times.get(id)-myBest);
    if(follows.has(id))stories.push({...item,kind:'follow'});
    else if(count>=2)stories.push({...item,kind:'shared',count,canCompare:!!myBest});
    else if(myBest&&gap<=myBest*0.02)stories.push({...item,kind:'close',gap,canCompare:true});
  }
  // Recent clips first. Break ties with the strongest connection, then race quality.
  const order=(a,b)=>b.date.localeCompare(a.date)||(b.count||0)-(a.count||0)||
    (a.gap||0)-(b.gap||0)||Number(!!a.mine)-Number(!!b.mine)||
    Number(b.clip?.verification==='screen')-Number(a.clip?.verification==='screen')||
    Number(b.race.round==='Final')-Number(a.race.round==='Final')||
    a.key.localeCompare(b.key)||a.id.localeCompare(b.id);
  stories.sort(order);
  const week=addDays(today,-7),twoMonths=addDays(today,-60);
  const bucket=s=>s.date>=week?0:s.date>=twoMonths?1:2;
  const selected=[], racesSeen=new Set(),clipsSeen=new Set(),people=new Set(),perMeet=new Map();
  function take(s){
    const {key,clip,meet,id}=s;
    const video=clip&&clip.youtube_id+'/'+clip.start;
    const person=id+(s.kind==='best'?'/best':'/video');
    const count=perMeet.get(meet.id)||0;
    if(people.has(person)||racesSeen.has(key)||clipsSeen.has(video)||count>=2)return false;
    selected.push(s);
    people.add(person);
    racesSeen.add(key);
    if(video)clipsSeen.add(video);
    perMeet.set(meet.id,count+1);
    return true;
  }
  // Reserve space for different reasons before filling the remaining places.
  const kinds=['best','shared','close','follow'];
  const first=kinds.map(kind=>stories.find(s=>s.kind===kind)).filter(Boolean);
  first.sort((a,b)=>bucket(a)-bucket(b));
  for(const {kind} of first)stories.find(s=>s.kind===kind&&take(s));
  for(const s of stories){
    if(selected.length>=5)break;
    take(s);
  }
  return selected.sort((a,b)=>bucket(a)-bucket(b));
}

export function mixStories(stories,pro){
  const items=stories.slice();
  const picks=pro.slice(0,Math.max(3,5-stories.length));
  for(const [i,s] of picks.entries())items.splice(2+3*i,0,s);
  return items;
}
