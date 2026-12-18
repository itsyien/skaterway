import {hasValidTime,sortedRaces,raceDate} from './athlete-model.mjs';
import {improvements} from './personal-model.mjs';
import {replayClip} from './race-video.mjs';
import {addDays,dayKey} from './race-model.mjs';

export function updates(races,ids){
  const data=new Map();
  for(const {race,meet,entries} of races){
    for(const {skater,rank,time_ms,status,suspect} of entries){
      const id=skater.person.id;
      if(!ids.has(id))continue;
      const r={...race,rank,time_ms,status,suspect,discipline:meet.discipline,event_name:meet.name,event_date:meet.date,race_id:race.id};
      if(!hasValidTime(r)||!raceDate(r)||r.format!=='individual')continue;
      if(!data.has(id))data.set(id,[]);
      data.get(id).push(r);
    }
  }
  const list=[];
  for(const [id,rows] of data){
    const sorted=sortedRaces(rows);
    const tracks=new Map();
    for(const row of sorted){
      if(!row.track||row.track==='unknown')continue;
      if(!tracks.has(row.track))tracks.set(row.track,[]);
      tracks.get(row.track).push(row);
    }
    const changes=new Map([...tracks.values()].flatMap(improvements).map(x=>[x.row,x.gain]));
    const medal=r=>r.round==='Final'&&r.rank>=1&&r.rank<=3&&/^(?:\d+)?A$/i.test(r.label);
    const selected=new Set([sorted[0],sorted.find(r=>changes.has(r)),sorted.find(medal),sorted.find(r=>replayClip(r.replay))]);
    for(const r of selected){
      if(!r)continue;
      const key=r.event_id+'/'+r.race_id;
      list.push({id,r,key,date:raceDate(r),gain:changes.get(r),podium:medal(r),video:replayClip(r.replay)});
    }
  }
  return list.sort((a,b)=>b.date.localeCompare(a.date));
}

export function reminders(meets,saved,now=new Date(),days=7){
  return meets.filter(m=>{
    const today=dayKey(now,m.timezone);
    return saved['meet:'+m.id]&&m.end>=today&&(days===null||m.date<=addDays(today,days));
  });
}
