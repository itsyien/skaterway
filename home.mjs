import {opponentTitle} from './opponents.mjs';
import {followingFeed,bindReactions,hasFollowing} from './community.mjs';
import { $, $$, t, esc, icon, future, archive, range, url, raceLink, loadEvent, navigate, dialog, updateState, prefs, enc,
  byId,loadProfile,meetLink,shortDate,text,humanName,resultLabel,displayName,roundName,toast,external } from './ui.mjs';
import { normalise, sortedRaces, raceDate } from './athlete-model.mjs?v=activity1';
import { bindSkaterChoice } from './account.mjs';
import { replayClip, videoRows, videoFinish } from './race-video.mjs';
import {recommendations,proRaces} from './feed.mjs';
import { priority } from './today-model.mjs';
import {watchRink,pinnedBoards} from './rink.mjs?v=phase1b';
import { countdown } from './day-store.mjs';

const link=(href,label)=>`<a class="btn primary" href="${esc(href)}">${label}${icon('arrow-right',18)}</a>`;
function feature(label,title,detail,action){
  return `<div class="sw-kicker">${esc(label)}</div><h1 tabindex="-1">${esc(title)}</h1>
    ${detail?`<p>${esc(detail)}</p>`:''}<div class="sw-cta">${action}</div>`;
}
function mainCard(state,choice,next){
  if(next){
    const {day,r,people:pinned,start,heats}=next;
    const timed=!!start||heats!==null;
    const opponents=r.athletes.filter(p=>!pinned.includes(p)).map(p=>displayName(p.name));
    const names=opponents.slice(0,3).join(', ')+(opponents.length>3?' +'+(opponents.length-3):'');
    const href='#/day/'+enc(day.key)+(timed?'/'+enc(r.id):'?view=mine');
    const code=r.label&&t('Race '+r.label,'Course '+r.label,'第 '+r.label+' 场');
    const time=start?text(r.time,r.timezone):countdown(next);
    return feature(text(day.name,start&&countdown(next)),timed?text(code,r.distance&&r.distance+' m',roundName(r.stage)):t('Check today’s start list','Liste de départ du jour','查看今日出发名单'),
      timed?text(time,pinned.map(p=>displayName(p.name)).join(', '),names&&t('Against ','Contre ','对手 ')+names):t('Start order or time unconfirmed.','Ordre ou horaire à confirmer.','场次顺序或时间待确认。'),
      link(href,t('View race board','Voir les courses','查看比赛日程')));
  }
  const {kind,meet:m,board,row:r,rows,best}=choice;
  if(kind==='today'){
    const key=board?.key||prefs.links[m.id];
    const href=key&&prefs.days[key]&&!prefs.days[key].hidden?url('#/day/'+enc(key),{view:prefs.days[key].pins?.length?'mine':''}):url('#/race',{meet:m.id});
    return feature(t('Race day','Jour de course','比赛日'),m?.name||board.name,
      t('Next heat unconfirmed. Check the start list.','Prochaine course à confirmer. Consultez la liste de départ.','下一场尚未确认，请查看出发名单。'),link(href,t('Check schedule','Voir le programme','查看赛程')));
  }
  if(kind==='upcoming')return feature(t('Next competition','Prochaine compétition','下一场赛事'),m.name,
    text(range(m.date,m.end),m.place,m.province),link(meetLink(m.id),t('Prepare for the meet','Préparer la compétition','备赛信息')));
  if(kind==='review'){
    const clip=rows.find(x=>replayClip(x.replay)), result=resultLabel(r);
    return feature(text(humanName(byId.get(state.id)),best?t('Best on record','Record enregistré','已收录最佳成绩'):t('Latest result','Dernier résultat','最新成绩')),
      text(r.distance+' m',result.main,result.detail),text(r.event_name,shortDate(r.event_date)),
      link(raceLink(r,state.id),t('Review results','Voir les résultats','回顾成绩'))+
      (clip?`<a href="${esc(raceLink(clip,state.id,{watch:1}))}">${videoLabel(clip)}</a>`:''));
  }
  return `<h1 class="sw-intro" tabindex="-1">${t('Speedskating <span>Utilities &amp; Community</span>','Patinage de vitesse <span>Outils et communauté</span>','速度滑冰 <span>实用工具与社区</span>')}</h1>`;
}
const videoLabel=r=>r.replay.verification==='screen'?t('Race footage','Vidéo de course','比赛录像'):t('Unverified video','Vidéo non vérifiée','未核实视频');

const bannerPhotos=['corner','turn','start'];

export function startHome(root,signal){
  const photo=bannerPhotos[Math.floor(Math.random()*bannerPhotos.length)];
  const state=prefs.personal||{}, my=byId.get(state.id);
  const choose=profile=>priority({calendar:future(),meets:prefs.meets,boards:pinnedBoards(),profile});
  const shortcut=(attrs,glyph,title)=>`<${attrs}>${icon(glyph,22)}<span>${title}</span></${attrs.split(' ')[0]}>`;
  root.innerHTML=`<div class="sw-home"><div class="sw-sky" data-photo="${photo}"><div class="wrap">
    <section class="sw-banner">
      <div class="sw-priority">${mainCard(state,choose([]))}</div>
    <div class="sw-quick" role="group" aria-label="${t('Quick actions','Accès rapide','快捷操作')}">
    ${shortcut('a href="#/competitions"','calendar-days',t('Race Prep','Préparation','赛前准备'))}
    ${shortcut('a href="#/skaters"','user-round',opponentTitle())}
    ${shortcut('a href="#/competitions?view=results"','medal',t('Find Race Result','Trouver un résultat','查找比赛成绩'))}
    ${shortcut('a href="#/videos"','circle-play',t('Find my race video','Trouver ma vidéo','查找我的比赛视频'))}
    </div>
    </section>
    </div></div><div class="wrap">
    <div class="sw-tabs"><button data-feed="following">${t('Following','Abonnements','关注')}</button>
    <button data-feed="you">${t('For You','Pour vous','推荐')}</button>
    </div>
    <div class="sw-feed"></div></div></div>`;
  const card=$('.sw-priority',root);
  let profile=[],last=card.innerHTML;
  const draw=watchRink(signal,({next,board})=>{
    const markup=mainCard(state,board?{kind:'today',board}:choose(profile),next);
    if(last!==markup){
      const focused=card.contains(document.activeElement);
      last=markup;
      card.innerHTML=markup;
      if(focused)$('h1',card).focus({preventScroll:true});
    }
  });
  const ready=my?loadProfile(my.id).then(data=>{profile=data.results;draw()}).catch(()=>{
    if(!signal.aborted)toast(t('Results unavailable','Résultats indisponibles','成绩不可用'));
  }):Promise.resolve();
  const slot=$('.sw-feed',root);
  bindReactions(slot,signal);
  slot.addEventListener('error',e=>{
    if(e.target.matches('.fy-media img,.co-cover img'))e.target.remove();
  },{capture:true,signal});
  let current;
  async function feed(key,initial=false){
    current=key;
    for(const b of $$('[data-feed]',root))b.setAttribute('aria-pressed',String(b.dataset.feed===key));
    slot.setAttribute('aria-busy','true');
    slot.innerHTML=`<small role="status">${t('Loading…','Chargement…','加载中…')}</small>`;
    if(key==='you')await ready;
    if(signal.aborted||key!==current)return;
    const html=key==='following'?await followingFeed(signal,initial):await recommendations(my?.id,sortedRaces(profile),signal);
    if(signal.aborted||key!==current)return;
    if(html===null)return feed('you');
    slot.innerHTML=html;
    slot.setAttribute('aria-busy','false');
  }
  for(const b of $$('[data-feed]',root))b.onclick=()=>{updateState({feed:b.dataset.feed});feed(b.dataset.feed)};
  return feed(history.state?.feed||(hasFollowing()?'following':'you'),!history.state?.feed);
}


const movieTitle=()=>t('Find a race video','Trouver une vidéo','查找比赛视频');
function row(href,name,info){
  return `<a class="sw-row" href="${esc(href)}"><span>${esc(name)}<small>${esc(info)}</small></span>${icon('arrow-right',19)}</a>`;
}
const videoResults=()=>`<div role="status">${t('Finding recordings…','Recherche de vidéos…','正在查找录像…')}</div><div class="sw-options"></div>`;
const finishTitle=(distance,seconds)=>text(distance&&distance+'m',seconds?seconds+'s':t('Time unavailable','Temps indisponible','暂无成绩'));
function videoShelf(params){
  const section=params.get('shelf');
  const groups=[['',t('Races','Courses','比赛')],['pro',t('Pro racing','Circuit pro','职业比赛')],['learn',t('Technique','Technique','技术教学')]];
  const tabs=`<div class="sw-tabs ex-video">${groups.map(([id,label])=>`<a href="${esc(url('#/videos',{...Object.fromEntries(params),shelf:id}))}" ${(section||'')===id?'aria-current="page"':''}>${label}</a>`).join('')}</div>`;
  if(section==='pro')return {tabs,content:proRaces().map(s=>`<div class="ex-line"><img class="fy-pro-thumb" loading="lazy" src="assets/replays/${s.id}.jpg" alt=""><div class="grow">${external(s.href,s.title)}<small>${esc(s.detail)} · YouTube</small></div></div>`).join('')};
  const videos=section==='learn'?[
    ['mB_zerA3QuU',t('Short track · Corner entry','Courte piste · Entrée de virage','短道 · 入弯技巧'),'Diamond Track Drill'],
    ['ae4THsBLczs&t=343s',t('Short track vs. long track','Courte piste et longue piste','短道与大道的区别'),'Seung-Hoon Lee · Q&A']
  ]:[];
  return {tabs,content:videos.map(([id,label,detail])=>`<div class="ex-line">${icon('circle-play',24)}<div class="grow">${external('https://www.youtube.com/watch?v='+id,label)}<small>${esc(detail)} · YouTube</small></div></div>`).join('')};
}
export async function videoView(root,{params},signal){
  const {tabs,content}=videoShelf(params);
  if(content){
    root.innerHTML=`<div class="wrap page directory"><div class="heading-line"><h1 tabindex="-1">${t('Videos','Vidéos','视频')}</h1></div>${tabs}${content}</div>`;
    return;
  }
  const q=params.get('q')||'';
  const linked=byId.get(prefs.personal?.id);
  const person=params.has('skater')?byId.get(params.get('skater')):q?null:linked;
  const change=t('Change skater','Changer de patineur','更换选手');
  const all=t('All videos','Toutes les vidéos','全部视频');
  root.innerHTML=`<div class="wrap page directory"><div class="heading-line"><h1 tabindex="-1">${t('Videos','Vidéos','视频')}</h1></div>
    ${tabs}
    ${linked||person?`<div class="finder-selected skater-scope">
      <strong>${person?esc(humanName(person)):all}</strong>
      <button type="button" data-change-skater class="text-link">${person?change:t('Choose skater','Choisir un patineur','选择选手')}</button></div>`:''}
    <form class="searchbar" role="search" ${person?'hidden':''}>${icon('search',21)}
    <input id="video-query" name="q" type="search" maxlength="140" aria-label="${movieTitle()}" value="${esc(q)}" placeholder="${t('Skater, meet, 500m or race #','Nom, compétition, 500m ou nº','选手、赛事、500米或场次编号')}">
    <button class="btn primary">${t('Search','Chercher','搜索')}</button></form>
    <div class="sw-picker video-list">${videoResults()}</div></div>`;
  const form=$('form',root);
  form.onsubmit=e=>{
    e.preventDefault();
    const term=form.elements.q.value.trim();
    navigate(url('#/videos',{q:term,skater:linked&&!term?'other':null}));
  };
  bindSkaterChoice(root,signal,person,'#/videos',all);
  if(person){
    const container=$('.video-list',root);
    const status=$('[role=status]',container);
    try{
      const profile=await loadProfile(person.id);
      if(signal.aborted)return;
      const clips=videoRows(sortedRaces(profile.results)).map(r=>({r,...videoFinish(r)})).sort((a,b)=>b.speed-a.speed);
      status.textContent=clips.length?t(clips.length+' race videos',clips.length+' vidéos',clips.length+' 个视频'):
        t('No indexed videos for this skater yet.','Aucune vidéo pour ce profil actuellement.','暂无该选手的比赛视频。');
      $('.sw-options',container).innerHTML=clips.map(({r,seconds})=>row(raceLink(r,person.id,{watch:1}),
        finishTitle(r.distance,seconds),
        text(r.event_name,shortDate(raceDate(r)),r.replay.verification!=='screen'&&videoLabel(r)))).join('');
    }catch{
      status.textContent=t('Could not load this skater’s videos.','Vidéos de ce profil indisponibles.','无法加载此选手的视频。');
    }
    container.insertAdjacentHTML('beforeend',`<a class="text-link" href="#/videos?skater=other">${all}${icon('arrow-right',16)}</a>`);
    return;
  }
  await videos(q,signal,$('.video-list',root));
}
async function videos(q,signal,container){
  const d=container||dialog(movieTitle(),videoResults(),'sw-picker');
  const out=$('.sw-options',d),status=$('[role=status]',d);
  const terms=normalise(q).replace(/(\d+)\s*(?:m\b|米)/g,'$1m').split(' ').filter(x=>x&&!['race','course'].includes(x));
  const hits=[];
  let failed=0;
  const meets=archive.filter(m=>m.video_count>0);
  for(const m of meets){
    if(signal.aborted||!out.isConnected||(!container&&!d.open))return;
    try{
      const event=await loadEvent(m.id);
      for(const race of event.races){
        const clip=replayClip(race.replay);
        if(!clip)continue;
        const number=normalise(race.label||race.id);
        const hay=normalise([m.name,m.location,number,race.round,roundName(race.round),...(race.entries||[]).map(e=>e.name)].join(' '));
        if(!terms.every(x=>/^\d+m$/.test(x)?x===race.distance+'m':/^\d+$/.test(x)
          ? number.match(/^\d+/)?.[0]===x || (terms.length>1 && hay.split(' ').includes(x))
          : hay.includes(x)))continue;
        const {speed,seconds,name}=videoFinish(race);
        const info=text(displayName(name),m.name,race.date||m.date,clip.verification!=='screen'&&videoLabel(race));
        hits.push({speed,html:row(raceLink({event_id:m.id,race_id:race.id},null,{watch:1}),finishTitle(race.distance,seconds),info)});
      }
    }catch{failed++}
  }
  if(!out.isConnected)return;
  hits.sort((a,b)=>b.speed-a.speed);
  status.textContent=(hits.length?t(hits.length+' race videos',hits.length+' vidéos',hits.length+' 个视频'):t('No indexed video found. Try a surname or a meet.','Aucune vidéo indexée. Essayez un nom ou une compétition.','未找到已索引的视频。请尝试姓名或赛事。'))+(failed?t(' Some meets could not be loaded.',' Certaines compétitions sont indisponibles.',' 部分赛事无法加载。'):'');
  let count=0;
  const more=document.createElement('button');
  more.className='btn secondary';more.textContent=t('Show more','Voir plus','显示更多');
  more.onclick=()=>{out.insertAdjacentHTML('beforeend',hits.slice(count,count+25).map(h=>h.html).join(''));count+=25;more.hidden=count>=hits.length;if(container)updateState({videoLimit:count})};
  const limit=container?history.state?.videoLimit||25:25;
  out.after(more);
  do {more.onclick()} while(count<limit&&count<hits.length);
}
