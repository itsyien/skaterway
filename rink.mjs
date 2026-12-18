import {prefs} from './ui.mjs';
import {fresh,rinkStatus} from './race-day-model.mjs?v=phase1b';
import {readDay} from './day-store.mjs';

export const pinnedBoards=()=>Object.values(prefs.days).filter(d=>d?.key&&d.pins?.length&&!d.hidden);

export function watchRink(signal,render,allBoards=false){
  let version=0;
  async function draw(){
    const token=++version;
    // One day either side of UTC covers every rink timezone. Older boards
    // without a date index are checked against their original sheet.
    const today=new Date(), yesterday=new Date(today.getTime()-86400000), tomorrow=new Date(today.getTime()+86400000);
    const dates=[yesterday,today,tomorrow].map(date=>date.toISOString().slice(0,10));
    const boards=allBoards
      ? Object.values(prefs.days).filter(d=>d?.key&&!d.hidden&&(!Array.isArray(d.raceDates)||d.raceDates.some(date=>dates.includes(date))))
      : pinnedBoards().filter(d=>fresh(d)||d.current);
    const pairs=await Promise.all(boards
      .map(async day=>({day,data:await readDay(day.key)})));
    if(signal.aborted||token!==version)return;
    const matched=pairs.filter(x=>prefs.days[x.day.key]===x.day);
    render(rinkStatus(matched),matched);
  }
  window.addEventListener('skaterway-tick',draw,{signal});
  window.addEventListener('skaterway-day-change',draw,{signal});
  draw();
  return draw;
}
