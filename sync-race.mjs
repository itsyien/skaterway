import {t,esc,stamp,external,icon} from './ui.mjs';
const valid=id=>/^[a-zA-Z0-9_-]{11}$/.test(id);
const url=id=>'https://www.youtube.com/watch?v='+id;
const seconds=s=>[Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(x=>String(x).padStart(2,'0')).join(':');
export function jumpLink(r){
  const m=r.marker;
  if(!m||!valid(m.video_id)||!Number.isSafeInteger(m.seconds)||m.seconds<0)return '';
  return external(url(m.video_id)+'&t='+m.seconds+'s',
    (m.verified?t('Replay','Reprise','回放'):t('Race start','Départ','起点'))+' · '+seconds(m.seconds),'text-link','circle-play');
}
export function syncStrip(meet,race=null){
  if(!meet.rev)return '';
  const videos=(meet.videos||[]).filter(v=>valid(v.id)&&(!race?.date||!v.date||race.date===v.date));
  const links=videos.filter(v=>!race?.marker||race.marker.video_id!==v.id).map(v=>'<div class="sw-program">'+external(url(v.id),v.title||t('Broadcast','Diffusion','直播'),'text-link','circle-play')+
    (race?'<button type="button" hidden class="text-link" data-marker="'+v.id+'">'+t('Suggest a start time','Proposer un départ','建议起始时间')+'</button>':'')+'</div>').join('');
  const more=race?jumpLink(race):'';
  const current=race?.marker&&videos.find(v=>v.id===race.marker.video_id);
  const edit=current?'<button type="button" hidden class="text-link" data-marker="'+current.id+'">'+t('Suggest a correction','Proposer une correction','建议更正')+'</button>':'';
  const list=race?[]:meet.starts||[];
  const start=list.length?'<details><summary>'+t('Start lists','Listes de départ','出发名单')+' · '+list.length+'</summary><div class="sw-lists">'+list.map(r=>
    '<div><strong>'+esc([r.label,r.distance?r.distance+' m':'',r.group,r.round].filter(Boolean).join(' · '))+'</strong><div>'+
    (r.entries||[]).map(x=>esc((x.lane?x.lane+' · ':'')+x.name)).join(' &nbsp; / &nbsp; ')+'</div></div>').join('')+'</div></details>':'';
  const status=meet.staleSync?t('Using saved results','Résultats enregistrés','使用已保存的成绩'):t('Updated','Mise à jour','更新时间');
  return '<div class="sw-race"><div class="sw-fresh">'+icon('refresh-cw',14)+' '+esc(status+' · '+stamp(meet.updated))+
    '<span hidden data-feed-notice>'+t('Reconnecting…','Reconnexion…','正在重新连接…')+'</span></div>'+
    (more?'<div class="sw-jump sw-program">'+more+edit+'</div>':'')+links+start+(!race&&meet.schedule?external(meet.schedule,t('Official schedule','Horaire officiel','官方赛程')):'')+'</div>';
}
export async function wireSuggestions(root,m,r,signal){
  const buttons=root.querySelectorAll('[data-marker]');
  if(!buttons.length)return;
  const admin=await import('./sync-admin.mjs');
  if(!await admin.canSuggest()||signal.aborted)return;
  for(const b of buttons){
    b.hidden=false;
    b.onclick=()=>admin.suggestTimestamp({event_id:m.id,race_id:r.id,video_id:b.dataset.marker,meet:m.name,heat:String(r.label)});
  }
}
