import {$,$$,account,prefs,persist,t,esc,text,byId,humanName,icon,profileLink,raceLink,meetLink,formatTime,shortDate,future,refresh,toast,empty,dialog,range} from './ui.mjs';
import {searchIndex} from './universal.mjs?v=activity1';
import {updates,reminders} from './community-model.mjs';

const contacts=()=>t('Connections','Relations','联系');
const following=()=>t('Following','Abonnements','关注');
const followers=()=>t('Followers','Abonnés','粉丝');
const alerts=()=>t('Notifications','Notifications','通知');
const privacy=()=>t('Privacy','Confidentialité','隐私');
const like=()=>t('Like','J’aime','点赞');
const cheer=()=>t('Celebrate','Bravo','庆祝');
const unavailable=()=>t('Could not reach the LAN community. Try again.','Communauté locale indisponible. Réessayez.','无法连接局域网社区，请重试。');
const label=id=>esc(humanName(byId.get(id))||t('Unavailable skater','Profil indisponible','档案不可用'));
const athlete=id=>byId.has(id)?`<a class="text-link" href="${esc(profileLink(id))}">${label(id)}</a>`:label(id);
const privateIds=()=>Object.keys(prefs.follows||{});
const note=msg=>`<p class="muted">${msg}</p>`;
const button=(action,title,id='')=>`<button type="button" class="btn secondary" data-social="${action}" data-id="${esc(id)}">${title}</button>`;
const line=(content,actions='')=>`<div class="co-line"><div>${content}</div>${actions}</div>`;
const signIn=()=>`<a class="text-link" href="#/account">${t('Sign in for LAN connections','Connectez-vous pour les relations locales','登录以使用局域网联系功能')}</a>`;
const blank=()=>({following:[],followers:[],sent:[],received:[]});
const social=()=>account&&prefs.communityKey;
async function save(key,value){
  const state=prefs,old=state[key];
  state[key]=value;
  if(await persist())return true;
  state[key]=old;
  return false;
}
export const communityOrigin='';
async function api(){throw Error('community')}
let joining;
function join(){
  // Overlapping first edits and invites must share one encrypted member key.
  return joining??=joinMember().finally(()=>{joining=null});
}
async function joinMember(){
  if(!account)throw Error('community');
  if(!social()){
    const session=account;
    const key=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
    await api('join',{},key);
    if(session!==account||!await save('communityKey',key)){
      await api('delete',{},key);
      throw Error('community');
    }
    return;
  }
  return api('join');
}
export async function avatarState(change){
  if(!change)return api('avatars',{},social()||'');
  if(!account)throw Error('community');
  if(joining||!social())await join();
  return api('avatar',change);
}
export async function disconnect(action){
  if(social())await api(action);
}
async function state(){
  if(!social())return blank();
  try{return await api('status')}catch{return {...blank(),offline:true}}
}
async function follow(id){
  const next={...prefs.follows};
  if(next[id])delete next[id];else next[id]=true;
  return save('follows',next);
}
export function bindFollow(root,id){
  const btn=$('[data-follow]',root);
  if(!btn)return;
  function paint(){
    const active=!!prefs.follows?.[id];
    btn.setAttribute('aria-pressed',String(active));
    btn.textContent=active?t('Unfollow','Se désabonner','取消关注'):t('Follow','Suivre','关注');
  }
  paint();
  btn.onclick=async()=>{
    btn.disabled=true;
    if(await follow(id)){
      paint();
      toast(prefs.follows[id]?t('Following privately · Home → Following','Abonnement privé · Accueil → Abonnements','已私密关注 · 首页 → 关注'):t('Unfollowed','Abonnement retiré','已取消关注'));
    }
    btn.disabled=false;
  };
}
export const hasFollowing=()=>privateIds().length>0||!!social();
function idsFor(s){
  return new Set([...privateIds(),...s.following.map(x=>x.athlete)].filter(id=>byId.has(id)));
}
export async function followedIds(){
  return idsFor(await state());
}
async function activities(s,includeMe=false){
  const ids=idsFor(s);
  if(includeMe&&byId.has(prefs.personal?.id))ids.add(prefs.personal.id);
  if(!ids.size)return [];
  return updates((await searchIndex()).races,ids);
}
const headline=x=>text(humanName(byId.get(x.id)),x.r.distance+' m',formatTime(x.r.time_ms));
const detail=x=>text(x.gain&&t('Personal best','Record personnel','个人最佳')+' −'+(x.gain/1000).toFixed(3)+' s',
  x.podium&&t('A final · Place ','Finale A · Place ','A组决赛 · 名次 ')+x.r.rank,x.r.event_name,shortDate(x.date));
const symbol=x=>icon(x.gain?'medal':x.podium?'trophy':x.video?'circle-play':'flag',21);
function reactions(s,x,owner){
  const toggle=(kind,title,glyph)=>{
    const key=x.id+'/'+x.key+'/'+kind;
    const on=owner?s.sent.some(r=>r.owner===owner&&r.race===x.key&&r.kind===kind):!!prefs.reactions?.[key];
    return `<button data-react="${kind}" data-owner="${esc(owner)}" data-race="${esc(x.key)}" data-key="${esc(key)}" aria-pressed="${on}">${icon(glyph,16)}${title}</button>`;
  };
  return `<div class="co-actions">${toggle('like',like(),'heart')}${toggle('cheer',cheer(),'star')}<small>${owner?t('To ','À ','发送给 ')+esc(owner):t('Only you','Privé','仅自己')}</small></div>`;
}
export function bindReactions(slot,signal){
  slot.addEventListener('click',async e=>{
    const btn=e.target.closest('[data-react]');
    if(!btn||btn.disabled)return;
    const {owner,race,key,react:kind}=btn.dataset;
    const active=btn.getAttribute('aria-pressed')!=='true';
    btn.disabled=true;
    try{
      if(owner)await api('react',{other:owner,race,kind,active:active?'1':'0'});
      else{
        const next={...prefs.reactions};
        if(active)next[key]=true;else delete next[key];
        if(!await save('reactions',next))return;
      }
      btn.setAttribute('aria-pressed',String(active));
    }catch{toast(unavailable())}finally{btn.disabled=false}
  },{signal});
}
export async function followingFeed(signal,initial=false){
  const s=await state();
  if(signal.aborted)return '';
  if(initial&&!s.offline&&!idsFor(s).size)return null;
  const manage=`<div class="co-manage"><a class="text-link" href="#/connections">${icon('users',17)}${contacts()}</a></div>`;
  const warning=s.offline?note(unavailable()):'';
  if(!idsFor(s).size)return manage+warning+empty(t('Follow a skater to see their results','Suivez un patineur pour voir ses résultats','关注运动员以查看成绩'),'',`<a class="btn secondary" href="#/skaters">${t('Find a skater','Trouver un patineur','查找运动员')}</a>`,'users');
  let items;
  try{items=await activities(s)}catch{return manage+note(t('Results unavailable.','Résultats indisponibles.','成绩不可用。'))}
  return manage+warning+(items.map(x=>{
    const owners=s.following.filter(f=>f.athlete===x.id).map(f=>f.owner);
    const watch=t('Watch race','Voir la course','观看比赛');
    const label=x.video?.verification==='screen'?watch:t('Unverified video','Vidéo non vérifiée','未核实视频');
    const cover=x.video?`<a class="co-cover" href="${esc(raceLink(x.r,x.id,{watch:1}))}" data-focus="watch-${esc(x.id+'/'+x.key)}" aria-label="${esc(text(watch,headline(x),x.r.event_name))}">
      <img src="assets/replays/${esc(x.video.youtube_id)}.jpg" loading="lazy" alt="">
      <span>${icon('play',16)}</span></a>`:'';
    return `<article class="co-story">${cover}<a class="sw-story" href="${esc(raceLink(x.r,x.id))}">${symbol(x)}<span>${esc(headline(x))}<small>${esc(detail(x))}</small></span>${icon('chevron-right',16)}</a>
      <div class="co-foot">${x.video?`<a class="co-watch" href="${esc(raceLink(x.r,x.id,{watch:1}))}">${label}</a>`:''}${(owners.length?owners:['']).map(o=>reactions(s,x,o)).join('')}</div></article>`;
  }).join('')||note(t('No published times yet.','Aucun temps publié.','暂无已公布的成绩。')));
}

const settings=()=>[
  ['meets',t('Saved meets · next 7 days','Compétitions enregistrées · 7 jours','收藏赛事 · 未来7天')],
  ['activity',t('Results, bests and videos','Résultats, records et vidéos','成绩、个人最佳与视频')],
  ['social',t('Requests and reactions','Demandes et réactions','申请和互动')]
];
const enabled=k=>prefs.alerts?.[k]!==false;
async function inbox(s){
  const items=[];
  if(enabled('social')){
    for(const f of s.followers.filter(f=>!f.approved))items.push({key:'request/'+f.fan,title:t('Follow request','Demande d’abonnement','关注申请'),detail:f.fan,href:'#/connections?tab=followers'});
    const descriptions=new Map();
    if(s.received.length){
      try{
        const needed=new Set(s.received.map(x=>x.race));
        for(const {race,meet} of (await searchIndex()).races){
          const key=meet.id+'/'+race.id;
          if(needed.has(key))descriptions.set(key,text(race.distance+' m',meet.name));
        }
      }catch{}
    }
    for(const x of s.received){
      const [event_id,race_id]=x.race.split('/');
      items.push({key:[x.fan,x.race,x.kind,x.created].join('/'),title:x.kind==='like'?t('Liked a result','Résultat apprécié','赞了成绩'):t('Celebrated a result','Bravo pour ce résultat','庆祝了成绩'),detail:text(descriptions.get(x.race),x.fan),href:raceLink({event_id,race_id},s.sharing)});
    }
  }
  if(enabled('meets'))for(const m of reminders(future(),prefs.meets)){
    items.push({key:'meet/'+m.id+'/'+m.date+'/'+m.end,title:m.name,detail:range(m.date,m.end),href:meetLink(m.id)});
  }
  let failed=false;
  if(enabled('activity')){
    try{
      const seen=new Set();
      for(const x of await activities(s,true)){
        // Keep one summary per skater and a separate notice for a different replay.
        const channel=x.id+(x.video?'/video':'/result');
        if(seen.has(channel))continue;
        seen.add(channel);
        items.push({key:[x.id,x.key,x.r.time_ms,x.video?.youtube_id].join('/'),title:headline(x),detail:text(detail(x),x.video&&t('Video','Vidéo','视频')),href:raceLink(x.r,x.id)});
      }
    }catch{failed=true}
  }
  return {items,failed};
}
const unread=i=>!prefs.readUpdates?.includes(i.key);
export async function updateBell(signal){
  const bell=$('[data-inbox]');
  if(!bell)return;
  const s=await state();
  if(signal.aborted)return;
  const {items}=await inbox(s);
  if(signal.aborted)return;
  const count=items.filter(unread).length;
  bell.classList.toggle('has-new',count>0);
  bell.setAttribute('aria-label',text(alerts(),count&&String(count)));
}
function tabLink(key,title,current){
  return `<a href="#/connections?tab=${key}" ${key===current?'aria-current="page"':''}>${title}</a>`;
}
function invitation(){
  return `<details class="co-invite"><summary>${t('Use an invitation','Utiliser une invitation','使用邀请码')}</summary>
    ${note(t('The sender sees your random member ID. Only share codes with people you know.','Votre identifiant aléatoire sera visible. Réservez les codes à vos proches.','对方将看到你的随机编号。请只与熟人交换邀请码。'))}
    <form class="button-line"><input name="code" required maxlength="16" minlength="16" autocomplete="off" aria-label="${t('Invitation code','Code d’invitation','邀请码')}" placeholder="${t('Invitation code','Code d’invitation','邀请码')}"><button class="btn primary">${t('Request to follow','Demander à suivre','申请关注')}</button></form></details>`;
}
function connections(s){
  const remove=t('Unfollow','Se désabonner','取消关注');
  const list=privateIds().map(id=>line(athlete(id),button('unfollow',remove,id))).join('');
  const members=s.following.map(f=>line((f.approved?athlete(f.athlete):t('Pending','En attente','待确认'))+`<small>${esc(f.owner)}</small>`,button('leave',f.approved?remove:t('Cancel','Annuler','取消'),f.owner))).join('');
  const person=byId.get(prefs.personal?.id);
  const club=[person?.club,...(person?.clubs||[])].find(c=>c?.length>3);
  const team=club?`<a class="text-link" href="#/skaters?club=${encodeURIComponent('c:'+club)}">${icon('users',18)}${esc(text(t('Browse','Parcourir','查看'),club))}</a>`:'';
  return `<div class="button-line"><a class="btn primary" href="#/skaters">${t('Find a skater','Trouver un patineur','查找运动员')}</a>${team}</div>
    ${account?invitation():signIn()}
    <h2>${t('Private follows','Abonnements privés','私密关注')}</h2>
    ${list||note(t('Select Follow on a public profile. Saved bookmarks stay separate.','Sélectionnez Suivre sur un profil. Les favoris restent séparés.','在档案中点击关注。收藏与关注分开保存。'))}
    ${members?`<h2>${contacts()} · LAN</h2>${members}`:''}`;
}
function followerList(s){
  if(!account)return signIn();
  const pending=s.followers.filter(f=>!f.approved),approved=s.followers.filter(f=>f.approved);
  return `<div class="button-line">${button('retry',t('Refresh','Actualiser','刷新'))}<a class="text-link" href="#/connections?tab=privacy">${t('Manage invitations','Gérer les invitations','管理邀请')}${icon('arrow-right',16)}</a></div>
    ${pending.length?`<h2>${t('Requests','Demandes','关注申请')}</h2>${note(t('Check the member ID with your friend before approving.','Vérifiez l’identifiant avec votre ami avant d’accepter.','请先向好友核对编号。'))}
      ${pending.map(f=>line(esc(f.fan),`<div class="button-line">${button('approve',t('Approve','Accepter','同意'),f.fan)}${button('remove',t('Decline','Refuser','拒绝'),f.fan)}</div>`)).join('')}`:''}
    <h2>${followers()} · ${approved.length}</h2>
    ${approved.map(f=>line(esc(f.fan),button('remove',t('Remove','Retirer','移除'),f.fan))).join('') ||
      note(t('Only approved members can see the skater you share.','Seuls les membres acceptés voient le profil partagé.','仅通过审核的成员可以看到你分享的选手。'))}`;
}
function controls(s){
  const id=prefs.personal?.id;
  const sharing=account?`<h2>${t('Share with followers','Partager avec les abonnés','向粉丝分享')}</h2>
    ${note(t('An invitation shares your selected public results with approved members. Your login stays private. A selection is not proof of identity.','Une invitation partage les résultats choisis avec les membres approuvés. Votre identifiant reste privé. Le choix ne prouve pas votre identité.','批准关注后对方可见所选公开成绩。登录名不会公开，所选档案不代表身份认证。'))}
    ${s.sharing?line(athlete(s.sharing),button('private',t('Stop sharing','Arrêter le partage','停止分享'))):note(t('Sharing is off','Partage désactivé','未开启分享'))}
    ${byId.has(id)?button('invite',text(t('Invite for','Inviter pour','邀请关注'),humanName(byId.get(id)))):`<a class="text-link" href="#/account">${t('Link a skater first','Associer un patineur','先关联选手')}</a>`}`:signIn();
  return `${sharing}<h2>${alerts()}</h2>${settings().map(([key,title])=>`<label class="co-check"><input type="checkbox" data-pref="${key}" ${enabled(key)?'checked':''}>${title}</label>`).join('')}
    ${note(t('In-app only. Race board alarms are managed separately.','Dans l’application seulement. Les alarmes de course sont indépendantes.','仅限站内通知，比赛提醒单独管理。'))}`;
}
export async function connectionsView(root,{params},signal){
  const current=params.get('tab')||'following',s=await state();
  if(signal.aborted)return;
  const {items,failed}=current==='alerts'?await inbox(s):{items:[]};
  if(signal.aborted)return;
  const notices=current==='alerts'?`<div class="button-line">${items.some(unread)?button('read',t('Mark all read','Tout marquer comme lu','全部已读')):''}
      <a class="text-link" href="#/connections?tab=privacy">${t('Preferences','Préférences','通知设置')}</a></div>
      ${failed?note(t('Results unavailable','Résultats indisponibles','成绩暂不可用')):''}
      ${items.map(i=>`<a class="sw-row ${unread(i)?'co-unread':''}" data-notice="${esc(i.key)}" href="${esc(i.href)}"><span>${esc(i.title)}<small>${esc(i.detail)}</small></span>${icon('chevron-right',16)}</a>`).join('')||note(t('No notifications yet.','Aucune notification.','暂无通知。'))}`:'';
  root.innerHTML=`<div class="wrap page co-page">
    <div class="heading-line"><h1 tabindex="-1">${current==='alerts'?alerts():contacts()}</h1>${s.id?`<small>ID · ${esc(s.id)}</small>`:''}</div>
    <div class="sw-tabs ex-video co-tabs">${[['following',following()],['followers',followers()],['alerts',alerts()],['privacy',privacy()]].map(([k,title])=>tabLink(k,title,current)).join('')}</div>
    <section class="panel inset stack">${s.offline?line(note(unavailable()),button('retry',t('Retry','Réessayer','重试'))):''}
    ${current==='alerts'?notices:current==='followers'?followerList(s):current==='privacy'?controls(s):connections(s)}</section></div>`;
  const read=keys=>save('readUpdates',[...new Set([...(prefs.readUpdates||[]),...keys])].slice(-500));
  root.onchange=async e=>{
    const input=e.target;
    if(input.dataset.pref&&!await save('alerts',{...prefs.alerts,[input.dataset.pref]:input.checked}))input.checked=!input.checked;
    updateBell(signal);
  };
  async function handle(btn,action,fields={}){
    if(btn.disabled)return;
    btn.disabled=true;
    try{
      if(action==='unfollow')await follow(btn.dataset.id);
      else if(action==='read')await read(items.map(i=>i.key));
      else if(action!=='retry'){
        if(action==='request'||action==='invite'){await join();if(signal.aborted)return}
        if(action==='private'&&!confirm(t('Remove all followers, requests and their reactions?','Retirer tous les abonnés, demandes et réactions ?','移除所有粉丝、申请及相关互动？')))return;
        const next=await api(action,{other:btn.dataset.id||'',...fields});
        if(signal.aborted)return;
        if(next.invite){
          const d=dialog(t('One-use invitation','Invitation unique','一次性邀请'),`<div class="stack"><input readonly value="${next.invite}" aria-label="Code"><button class="btn secondary" data-copy="${next.invite}">${t('Copy invitation','Copier le code','复制邀请码')}</button>
            ${note(t('Valid for 15 minutes. A new code cancels the previous one. Approve requests in Followers.','Valable 15 minutes. Un nouveau code annule le précédent. Acceptez les demandes sous Abonnés.','15分钟有效。新码替代旧码。在粉丝中审核申请。'))}</div>`);
          $('input',d).select();
          d.addEventListener('close',()=>{if(!signal.aborted)refresh()},{once:true});
          return;
        }
      }
      if(!signal.aborted)refresh();
    }catch(err){
      toast(err.message==='invalid'?t('Invalid or expired invitation or connection.','Invitation ou relation invalide ou expirée.','邀请码或联系无效或已过期。'):unavailable());
    }finally{btn.disabled=false}
  }
  root.onclick=e=>{
    const btn=e.target.closest('[data-social]'),notice=e.target.closest('[data-notice]');
    if(notice)read([notice.dataset.notice]);
    if(btn)handle(btn,btn.dataset.social,btn.dataset.social==='invite'?{athlete:prefs.personal.id}:{});
  };
  const form=$('form',root);
  if(form)form.onsubmit=e=>{e.preventDefault();handle($('button',form),'request',{code:form.elements.code.value.trim().toLowerCase()})};
}

