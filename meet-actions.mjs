import {t, esc, enc, icon, url, meetLink, prefs, archive, byMeet, external} from './ui.mjs';
import {relatedMeet, meetBoard, boardArchive} from './race-day-model.mjs?v=phase1b';

export function meetActions({plan,event,board,view}) {
  board ||= meetBoard(plan,event,Object.values(prefs.days));
  event ||= (plan?.liveEvent && archive.find(m=>m.id===plan.liveEvent)) || boardArchive(board,archive) || relatedMeet(plan,archive);
  plan ||= byMeet.get(board?.meetId) || relatedMeet(event,[...byMeet.values()]);
  board ||= meetBoard(plan,event,Object.values(prefs.days));
  const actions=[];
  function action(href,label,glyph){
    actions.push(`<a href="${esc(href)}" data-focus="meet-${glyph}">${icon(glyph,17)}${label}</a>`);
  }
  if(plan && view!=='plan')action(meetLink(plan.id),t('Meet details','Détails','赛事详情'),'calendar');
  if(board && view!=='board'){
    action(url('#/day/'+enc(board.key),{view:board.pins?.length?'mine':''}),t('Race board','Tableau des courses','比赛看板'),'flag');
  } else if(view==='plan' && !board && (plan.sportityUrl || plan.sportityCode)) {
    action(url('#/race',{meet:plan.id,open:1}),
      t('My Opponents','Mes adversaires','我的对手'),'flag');
  }
  if(view==='board'||view==='review'){
    const href=view==='board'?url('#/race',{board:board.key}):url('#/race',{event:event.id});
    action(href,t('My Opponents','Mes adversaires','我的对手'),'user-round');
  }
  if(event && view!=='review'){
    action(meetLink(event.id,true),t('Results','Résultats','成绩'),'medal');
    if(event.video_count)action(meetLink(event.id,true)+'?view=videos',t('Videos','Vidéos','视频'),'circle-play');
  } else if(view==='plan'&&!board){
    const organizer=external(plan.sources?.[0]?.url,t('Organizer','Organisateur','主办方'));
    actions.push(`<span>${t('No results on file','Aucun résultat enregistré','暂无收录成绩')}${organizer?' · '+organizer:''}</span>`);
  }
  return `<div class="meet-actions">${actions.join('')}</div>`;
}
