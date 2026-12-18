import {hasValidTime} from './athlete-model.mjs';

export function videoFinish(race){
  const best=(race.entries||[race]).reduce((fastest,r)=>hasValidTime(r)&&(!fastest||r.time_ms<fastest.time_ms)?r:fastest,null);
  const speed=best&&race.distance>0?race.distance/best.time_ms:0;
  return {speed,seconds:best?(Math.round(best.time_ms/10)/100).toFixed(2):'',name:best?.name||''};
}

﻿// A replay is a bounded, roster-matched race interval from the saved archive.
const ID = /^[a-z0-9][a-z0-9-]*$/;
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export function replayClip(value) {
  if (!value || typeof value !== 'object' || !VIDEO_ID.test(value.youtube_id || '') ||
      !Number.isSafeInteger(value.start) || !Number.isSafeInteger(value.end) ||
      value.start < 0 || value.end <= value.start) return null;
  return {youtube_id:value.youtube_id, start:value.start, end:value.end, watch_only:value.watch_only===true,
          verification:value.verification==='screen'?'screen':'archive'};
}
export function youtubeUrl(value) {
  const clip=replayClip(value);
  if (!clip) return null;
  const url=new URL('https://www.youtube.com/watch');
  url.searchParams.set('v',clip.youtube_id);
  url.searchParams.set('t',`${clip.start}s`);
  return url.href;
}
export function youtubeEmbedUrl(value) {
  const clip=replayClip(value);
  if (!clip || clip.watch_only) return null;
  const url=new URL(`https://www.youtube-nocookie.com/embed/${clip.youtube_id}`);
  for (const [name,setting] of Object.entries({start:clip.start,end:clip.end,autoplay:0,playsinline:1,rel:0})) {
    url.searchParams.set(name,String(setting));
  }
  return url.href;
}
export function videoRows(rows) {
  const candidates=(Array.isArray(rows) ? rows : []).filter(row => {
    if (!row || typeof row.event_id!=='string' || row.race_id==null) return false;
    return ID.test(row.event_id) && ID.test(String(row.race_id)) && Boolean(replayClip(row.replay));
  });
  const keys=new Map();
  for(const row of candidates) {
    const key=JSON.stringify([row.event_id,String(row.race_id)]);
    keys.set(key,(keys.get(key) || 0)+1);
  }
  return candidates.filter(row=>keys.get(JSON.stringify([row.event_id,String(row.race_id)]))===1);
}
