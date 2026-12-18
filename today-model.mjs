import {dayKey,addDays} from './race-model.mjs';
import {sortedRaces,personalBests,raceDate} from './athlete-model.mjs';

// A saved skater can be a teammate. Only an explicitly selected profile is personal.
export function priority({calendar,meets,boards,profile,now=new Date()}) {
  const today=dayKey(now);
  const linked=m=>boards.find(d=>d.meetId===m.id);
  const saved=calendar.filter(m=>meets['meet:'+m.id]||linked(m));
  const active=saved.find(m=>m.date<=dayKey(now,m.timezone)&&m.end>=dayKey(now,m.timezone));
  if(active) return {kind:'today',meet:active,board:linked(active)};
  const event=saved.find(m=>m.date>dayKey(now,m.timezone));
  const latest=sortedRaces(profile||[]).find(r=>{
    const end=r.event_end_date||r.event_date||raceDate(r);
    return end && end<today && end>=addDays(today,-7);
  });
  if(latest && (!event||event.date>addDays(today,1))) {
    const rows=profile.filter(r=>r.event_id===latest.event_id);
    const best=personalBests(rows).find(r=>{
      const prior=personalBests(profile.filter(other=>other.event_id!==r.event_id &&
        raceDate(other)&&raceDate(other)<raceDate(r)));
      return prior.some(other=>other.discipline===r.discipline && other.distance===r.distance && other.time_ms>r.time_ms);
    });
    return {kind:'review',row:best||latest,best:!!best,rows};
  }
  if(event) return {kind:'upcoming',meet:event};
  return {kind:'visitor'};
}
