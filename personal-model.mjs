import {personalBests, raceDate, sortedRaces} from './athlete-model.mjs?v=activity1';
import {validDay} from './race-model.mjs';

// Compare the fastest eligible mark on each day to earlier days only.
// A first mark, tie or second run on the same date isn't evidence of a new PB.
export function improvements(rows){
  const days=new Map(), best=new Map(), changes=[];
  for(const row of sortedRaces(rows).reverse()){
    const date=raceDate(row);
    if(!validDay(date))continue;
    if(!days.has(date))days.set(date,[]);
    days.get(date).push(row);
  }
  for(const group of days.values()){
    for(const row of personalBests(group)){
      const key=row.discipline+':'+Number(row.distance);
      const previous=best.get(key);
      if(previous && previous.time_ms<=row.time_ms)continue;
      if(previous)changes.push({row,gain:previous.time_ms-row.time_ms});
      best.set(key,row);
    }
  }
  return changes.reverse();
}
