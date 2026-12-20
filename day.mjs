import {bindSkaterChoice} from './account.mjs';
import {watchRink} from './rink.mjs?v=phase1b';
import {meetActions} from './meet-actions.mjs?v=phase1b';
import {screenshot} from './screenshot.mjs?v=home-1216b';
import {
  $,
  $$,
  icon,
  esc,
  enc,
  external,
  toast,
  t,
  option,
  prefs,
  byId,
  byMeet,
  text,
  range,
  stamp,
  roundName,
  shortDate,
  disc,
  humanName,
  request,
  future,
  persist,
  refresh,
  navigate,
  dialog,
  back,
  route,
  url,
  meetLink,
  profileLink,
  raceLink,
  formatTime,
  resultLabel,
  updateState,
  setQuery,
  empty,
  busy,
  catalogue,
  archive,
  saveControl,
  locale,
  loadEvent,
  loadProfile,
  hasValidTime,
} from './ui.mjs';
import { normalise, displayName } from './athlete-model.mjs';
import {
  sportityURL,
  pinList,
  localIdentity,
  availableRaces,
  progressFor,
  currentHeats,
  racingToday,
  clockFor,
  upcoming,
  fresh,
  MANUAL_AGE,
} from './race-day-model.mjs';
import {
  openSportity,
  recordDay,
  readDay,
  syncDay,
  loadComparisons,
  dayComparison,
  forgetDay,
  startRaceChecks,
  pending,
  lastError,
  showAlerts,
  countdown,
} from './day-store.mjs';
import { raceFilters, wireFilters, noRaces, invalidRange, board, groupLabel, uniqueOptions } from './results.mjs?v=phase1b';
import { exportCalendar } from './tools.mjs';
import { finishPanel } from './finish.mjs';
import { sourceBucket, archivedResult } from './published-links.mjs';
import { clipLabel } from './recordings.mjs';
export { forgetDay, startRaceChecks };

const dayTitle = () => t('Racing Tools', 'Outils de course', '比赛工具');
const allTitle = () => t('All races', 'Toutes les courses', '全部场次');
const mineTitle = () => t('My races', 'Mes courses', '我的比赛');
const startTitle = () => t('Start lists', 'Listes de départ', '出发名单');
const resultTitle = () => t('Results', 'Résultats', '成绩');
const pinTitle = () => t('Pin skaters', 'Épingler des patineurs', '关注运动员');
const alarmTitle = () => t('Reminders', 'Rappels', '提醒');
const updateTitle = () => t('Check for updates', 'Vérifier les mises à jour', '检查更新');
const printOnly = () => t('Check the published sheet', 'Vérifiez la feuille publiée', '请核对官方表格');
const statusTitle = (r) =>
  r.status === 'result' ? t('Result', 'Résultat', '成绩') : t('Start list', 'Liste de départ', '出发名单');
const dayLink = (key, rid = '', params = {}) => url('#/day/' + enc(key) + (rid ? '/' + enc(rid) : ''), params);
const stateLink = (day, view = 'mine') => dayLink(day.key, '', { view });
const nameFor = (r) => text(r.distance ? r.distance + ' m' : '',roundName(r.stage),groupLabel(r.group));
const briefFor = (r) =>
  text(roundName(r.stage), groupLabel(r.group), r.program ? t('Program ', 'Programme ', '赛程 ') + r.program : '');
const detailsFor = (r) =>
  text(
    r.date ? shortDate(r.date) : '',
    r.time || '',
    r.time ? r.timezone || t('Local time', 'Heure locale', '当地时间') : '',
    r.track_m ? r.track_m + ' m ' + t('track', 'piste', '赛道') : '',
  );
const syncLabel = (job) =>
  job?.total
    ? t('Reading competition documents', 'Lecture des documents', '正在读取赛事文件') +
      ' · ' +
      job.done +
      ' / ' +
      job.total
    : t('Opening Sportity…', 'Ouverture de Sportity…', '正在打开 Sportity…');
const fullName = (p) => displayName(p.name);
const bib = (p) => (p.bib ? '#' + p.bib : '');
const raceLinkLabel = (r) => r.format==='summary' ? t('Results by distance','Résultats par distance','按距离汇总的成绩') : t('Race ', 'Course ', '场次 ') + r.label;
const fieldSig = (r) => text(briefFor(r), detailsFor(r));
const currentMeet = (day) => (day?.meetId ? byMeet.get(day.meetId) : null);

const lookupTitle=()=>t('Compare Your Opponents','Comparez vos adversaires','对手对比');
const manualTitle=()=>t('Sportity code, image or PDF','Code Sportity, image ou PDF','Sportity 代码、图片或 PDF');
function finderRow(href,title,detail,id){
  return `<a class="list-link" data-focus="finder-${esc(id)}" href="${esc(href)}"><span class="grow"><strong>${esc(title)}</strong>${detail?`<small>${esc(detail)}</small>`:''}</span>${icon('chevron-right',17)}</a>`;
}
// Races arrive in document or revision order. Use published dates, times and
// race numbers instead. The order field is only meaningful within one sheet.
const raceNumbers=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
function newestRace(a,b){
  const date=String(b.date||'').localeCompare(String(a.date||''));
  if(date)return date;
  if(a.time&&b.time&&a.time!==b.time)return raceNumbers.compare(b.time,a.time);
  if(a.order_group&&a.order_group===b.order_group&&Number.isInteger(a.order)&&Number.isInteger(b.order)&&a.order!==b.order)return b.order-a.order;
  return raceNumbers.compare(b.label||'',a.label||'');
}
const raceCount=n=>t(n===1?'1 race':n+' races',n===1?'1 course':n+' courses',n+' 场比赛');
const resultCount=n=>t(n+' results',n+' résultats',n+' 项成绩');
const newestLabel=()=>t('Newest first','Plus récentes en premier','最新场次在前');
function athleteHeat(r,person,href,discipline,day){
  const title=discipline==='LT'&&r.label?r.label:
    text(r.distance&&r.distance+' m',roundName(r.stage||r.round))||groupLabel(r.group)||dayTitle();
  const label=r.format==='summary'||r.label&&r.label!==title?raceLinkLabel(r):'';
  const start=r.status==='start';
  const date=r.date_precision==='event'?'':shortDate(r.date);
  const detail=text(date,day&&fresh(day)&&clockFor(r)&&r.time,label,!label&&r.group&&groupLabel(r.group));
  const score=start?{main:statusTitle(r)}:resultLabel(person);
  const line=`<span class="grow"><strong>${esc(title)}</strong><small>${esc(detail)}</small></span>
    <span class="finder-score">${esc(score.main)}${score.detail?`<small>${esc(score.detail)}</small>`:''}</span>`;
  if(!href){
    // A start-only row has no results page yet. Show the published field here.
    return `<details class="finder-start"><summary class="list-link">${line}${icon('chevron-down',17)}</summary>
      <ul>${r.entries.map(p=>`<li>${esc(text(bib(p),humanName(p),p.club))}</li>`).join('')}</ul>
      ${r.source?external(r.source,printOnly()):''}</details>`;
  }
  return `<a class="list-link" data-focus="finder-${esc(r.event_id||'')}-${esc(r.id||r.race_id)}" href="${esc(href)}">${line}${icon('chevron-right',17)}</a>`;
}
async function profileHeats(root,athlete,signal){
  root.innerHTML=busy(t('Loading races…','Chargement des courses…','正在加载场次…'));
  let profile;
  try{profile=await loadProfile(athlete.id)}catch{}
  if(signal.aborted)return;
  const meets=new Map();
  for(const r of profile?.results||[]){
    if(!meets.has(r.event_id))meets.set(r.event_id,[]);
    meets.get(r.event_id).push(r);
  }
  if(!meets.size){
    root.innerHTML=`<p role="status">${t('No results available for this profile. Check a meet roster below.','Aucun résultat disponible pour ce profil. Consultez une liste ci-dessous.','该档案暂无可用成绩，请在下方赛事名单中查找。')}</p>`;
    return;
  }
  const groups=Array.from(meets.values(),rows=>rows.sort(newestRace)).sort((a,b)=>
    String(b[0].date||b[0].event_date||'').localeCompare(String(a[0].date||a[0].event_date||'')));
  const sections=groups.map((rows,i)=>{
    const r=rows[0];
    return `<details class="finder-meet" data-event="${esc(r.event_id)}" ${i?'':'open'}>
      <summary><span class="grow"><strong>${esc(r.event_name)}</strong>
      <small>${esc(text(range(r.event_date,r.event_end_date),rows.every(x=>x.format==='summary')?resultCount(rows.length):raceCount(rows.length)))}</small></span>${icon('chevron-down',18)}</summary>
      <div class="finder-list">${rows.map(r=>athleteHeat(r,r,raceLink(r,athlete.id),r.discipline)).join('')}</div>
    </details>`;
  });
  root.innerHTML=`<h2>${t('Race history','Historique des courses','参赛记录')}</h2>`+sections[0]+
    (sections.length>1?`<details class="finder-older"><summary class="text-link">${t('Earlier competitions','Compétitions précédentes','往期赛事')} (${sections.length-1}) ${icon('chevron-down',16)}</summary>${sections.slice(1).join('')}</details>`:'');
  for(const section of $$('.finder-meet,.finder-older',root)){
    const key=section.dataset.event||'older';
    if(history.state?.finderOpen?.[key]!==undefined)section.open=history.state.finderOpen[key];
    section.ontoggle=()=>{
      if(!signal.aborted)updateState({finderOpen:{...history.state?.finderOpen,[key]:section.open}});
    };
  }
}
function meetPicker(root,skater){
  const meets=archive.filter(m=>m.race_count||m.has_starts).sort((a,b)=>b.date.localeCompare(a.date));
  if(!meets.length)return;
  const label=t('Search by meet, city or year','Compétition, ville ou année','搜索赛事、城市或年份');
  root.innerHTML=`<h2>${t('Find a competition','Trouver une compétition','查找赛事')}</h2>
    <label class="search-field">${icon('search',18)}<input type="search" maxlength="120" autocomplete="off" aria-label="${label}" placeholder="${label}" value="${esc(history.state?.finderMeet||'')}"></label>
    <div class="finder-list"></div><button type="button" class="text-link">${t('More competitions','Plus de compétitions','更多赛事')}${icon('chevron-down',16)}</button>`;
  const input=$('input',root),list=$('.finder-list',root),more=$('button',root);
  let limit=history.state?.finderLimit||4;
  function render(){
    const tokens=normalise(input.value).split(' ');
    const hits=meets.filter(m=>tokens.every(q=>normalise(text(m.name,m.location,m.province,m.date,m.discipline)).includes(q)));
    list.innerHTML=hits.slice(0,limit).map(m=>finderRow(url('#/race',{event:m.id,skater}),m.name,
      text(range(m.date,m.end_date),m.location,m.province,m.race_count&&(m.summary_only?resultCount(m.race_count):raceCount(m.race_count)),m.has_starts&&startTitle()),m.id)).join('')||
      `<p role="status">${t('No matching competitions','Aucune compétition trouvée','未找到相关赛事')}</p>`;
    more.hidden=hits.length<=limit;
  }
  input.oninput=()=>{limit=4;updateState({finderMeet:input.value,finderLimit:limit});render()};
  more.onclick=()=>{const i=limit;limit+=12;updateState({finderLimit:limit});render();$$('a',list)[i]?.focus()};
  render();
}

async function raceFinder(root,{params},signal,athlete){
  const target=$('#race-finder',root);
  const boardKey=params.get('board'),eventId=params.get('event');
  const day=boardKey && prefs.days[boardKey];
  const meet=archive.find(m=>m.id===eventId);
  const skater=params.get('skater');
  const changeSkater=t('Change skater','Changer de patineur','更换选手');
  if(!boardKey&&!eventId){
    target.innerHTML=`<div class="finder-selected skater-scope"><strong>${esc(athlete?humanName(athlete):t('All skaters','Tous les patineurs','全部选手'))}</strong>
      <button type="button" class="text-link" data-change-skater>${athlete?changeSkater:t('Choose skater','Choisir un patineur','选择选手')}</button></div>
      <div class="race-today"></div><div class="finder-profile"></div><div class="finder-meets"></div>`;
    bindSkaterChoice(target,signal,athlete,'#/race',t('Choose from the meet roster','Choisir dans la liste de départ','从参赛名单中选择'));
    const list=$('.race-today',target), slot=$('[data-rink]',root);
    if(athlete)profileHeats($('.finder-profile',target),athlete,signal);
    meetPicker($('.finder-meets',target),skater);
    watchRink(signal,({next,board},pairs)=>{
      const {boards,channels}=racingToday(pairs,[...byMeet.values()]);
      const pinned=!skater&&boards.includes(board)?board:null;
      slot.hidden=!pinned;
      if(pinned){
        const timed=next&&(next.start||next.heats!==null);
        const title=timed?text(next.r.distance&&next.r.distance+'m',roundName(next.r.stage),countdown(next)||next.r.time):
          t('Check today’s start list','Vérifier la liste du jour','查看今日出发名单');
        const info=text(board.name,timed&&next.r.label&&raceLinkLabel(next.r),timed&&next.people.map(fullName).join(', '));
        const href=timed?dayLink(board.key,next.r.id):stateLink(board);
        const markup=finderRow(href,title,info,'next');
        if(slot.dataset.last!==markup){
          const focused=slot.contains(document.activeElement);
          slot.dataset.last=markup;
          slot.innerHTML=markup;
          if(focused)$('a',slot).focus({preventScroll:true});
        }
      }else{
        slot.replaceChildren();
        delete slot.dataset.last;
      }
      // Keep the shortcut to the next pinned start, and a separate path
      // to the full meet even after the last start has finished.
      const rows=[
        ...pairs.filter(({day:d,data})=>!d.hidden&&data?.races.length).map(({day:d,data})=>
          finderRow(url('#/race',{board:d.key,skater}),d.name,
            text(raceCount(data.races.length),fresh(d)?'Sportity':t('Saved board','Liste enregistrée','已保存的看板')),d.key)),
        ...channels.filter(m=>!archive.some(e=>e.id===m.liveEvent&&(e.race_count||e.has_starts))).map(m=>
          finderRow(url('#/race',{meet:m.id,open:1,skater}),m.name,text(m.place,m.province,'Sportity'),m.id))
      ];
      const content=rows.length?`<h2>${t('At the rink','À la patinoire','赛场信息')}</h2>${rows.join('')}`:'';
      if(list.dataset.last!==content){
        const focus=document.activeElement?.dataset.focus;
        list.dataset.last=content;
        list.innerHTML=content;
        if(focus)$$('a',list).find(a=>a.dataset.focus===focus)?.focus({preventScroll:true});
      }
    },true);
    return;
  }
  const change=url('#/race',{skater});
  target.innerHTML=`<div class="finder-selected"><strong>${esc(day?.name||meet?.name||'')}</strong>
    <a class="text-link" href="${change}">${t('Change meet','Changer de compétition','更换赛事')}</a></div>
    <div class="finder-body">${busy(t('Loading races…','Chargement des courses…','正在加载场次…'))}</div>`;
  const body=$('.finder-body',target);
  if(day)window.addEventListener('skaterway-day-change',event=>{
    if(event.detail?.key===boardKey&&event.detail.before!==prefs.days[boardKey]?.revision)refresh();
  },{signal});
  let data;
  try {data=boardKey?(day&&await readDay(boardKey)):(meet&&await loadEvent(meet.id))}catch{}
  if(signal.aborted)return;
  if(!data?.races?.length&&!data?.starts?.length){
    body.innerHTML=empty(t('No race sheet available','Aucune liste disponible','暂无场次表'),printOnly());
    return;
  }
  const races=[...(data.races||[])];
  if(!day){
    // A posted result supersedes the start sheet for that same race.
    const posted=new Set(races.map(r=>String(r.id)));
    for(const r of data.starts||[]){
      if(!posted.has(String(r.id)))races.push({...r,status:'start'});
    }
  }
  const roster=new Map();
  for(const race of races.sort(newestRace)){
    for(const person of day?race.athletes:race.entries){
      const key=day?localIdentity(person):person.athlete_id;
      if(!key)continue;
      if(!roster.has(key))roster.set(key,{key,person,races:new Map()});
      roster.get(key).races.set(race.id,{race,person});
    }
  }
  // An old or empty search must not override the linked skater.
  let automatic=!!athlete && !history.state?.finderManual;
  const exact=automatic ? [...roster.values()].filter(({person})=>
    normalise(humanName(person))===normalise(humanName(athlete))) : [];
  const match=automatic && (day ? (exact.length===1 && exact[0]) : roster.get(athlete.id));
  const label=t('Search by name or bib','Rechercher par nom ou dossard','搜索姓名或号码');
  const switchBar=title=>`<div class="finder-selected skater-scope"><strong role="status">${esc(title)}</strong>
    <button type="button" class="text-link" data-change-skater>${changeSkater}</button></div>`;
  body.innerHTML=`${(day&&!fresh(day))||data.staleSync?`<p role="status">${t('Saved copy. Check the official schedule.','Copie enregistrée. Vérifiez l’horaire officiel.','本地副本，请核对官方赛程。')}</p>`:''}
    <label class="search-field">${icon('search',18)}<input type="search" id="finder-name" maxlength="120" autocomplete="off" placeholder="${label}" aria-label="${label}" value="${esc(automatic?'':history.state?.finderName||'')}"></label>
    <div class="finder-list"></div>
    <a class="text-link" href="${esc(day?dayLink(day.key):meetLink(meet.id,true))}">${allTitle()}${icon('arrow-right',16)}</a>`;
  const input=$('input',body),out=$('.finder-list',body);
  function show(){
    const q=normalise(input.value), tokens=q.split(' ');
    input.closest('label').hidden=automatic;
    if(automatic&&!match&&!exact.length){
      out.innerHTML=switchBar(humanName(athlete))+`<p data-unmatched role="status">${t('No races found for this profile at this meet.','Aucune course trouvée pour ce profil à cette compétition.','该选手在本赛事中暂无场次。')}</p>`;
      return;
    }
    if(!automatic&&!q){
      out.replaceChildren();
      return;
    }
    const hits=automatic?exact:[...roster.values()].filter(({person:p})=>tokens.every(s=>normalise(text(humanName(p),p.bib)).includes(s)));
    const selected=automatic?match:hits.find(x=>x.key===history.state?.finderKey)||
      (q&&hits.length===1?hits[0]:null);
    input.closest('label').hidden=!!selected && !!(automatic||history.state?.finderKey);
    if(!selected){
      // A newly synced roster may use its own IDs. A matching name alone
      // must never silently attach those results to an existing profile.
      const prompt=automatic?switchBar(humanName(athlete))+`<p role="status">${t('Same name on the roster. Confirm the club or bib to see races.','Même nom sur la liste. Vérifiez le club ou le dossard pour voir les courses.','名单中有同名选手。请核对俱乐部或号码后查看场次。')}</p>`:'';
      out.innerHTML=prompt+hits.slice(0,12).map(({person:p,races},i)=>`<button type="button" class="list-link" data-pick="${i}"><span class="grow"><strong>${esc(humanName(p))}</strong><small>${esc(text(p.club,bib(p),raceCount(races.size)))}</small></span>${icon('chevron-right',16)}</button>`).join('')||
        `<p role="status">${t('No matching skater. Check the name or competition.','Aucun patineur. Vérifiez le nom ou la compétition.','未找到选手，请检查姓名或赛事。')}</p>`;
      for(const b of $$('[data-pick]',out))b.onclick=()=>{
        const item=hits[+b.dataset.pick];
        input.value=humanName(item.person);
        automatic=false;
        updateState({finderManual:true,finderName:input.value,finderKey:item.key});show();$('a,summary',out)?.focus();
      };
      return;
    }
    const matches=[...selected.races.values()];
    out.innerHTML=switchBar(text(humanName(selected.person),selected.person.club,bib(selected.person)))+
      `<h3 role="status">${text(raceCount(matches.length),newestLabel())}</h3>`+
      matches.map(({race:r,person})=>{
        const href=day?dayLink(day.key,r.id,{bib:person.bib}):
          r.status==='start'?'':raceLink({event_id:meet.id,race_id:r.id},selected.key);
        return athleteHeat(r,person,href,meet?.discipline,day);
      }).join('');
  }
  out.onclick=e=>{
    if(!e.target.closest('[data-change-skater]'))return;
    input.value='';
    automatic=false;
    updateState({finderManual:true,finderName:'',finderKey:null});
    show();
    input.focus();
  };
  input.oninput=()=>{updateState({finderName:input.value,finderKey:null});show()};
  show();
}

async function createEntry(root, info, signal) {
  const {params}=info;
  const meet = byMeet.get(params.get('meet')),
    explicit = byId.get(params.get('skater')),
    athlete = params.has('skater') ? explicit : byId.get(prefs.personal?.id);
  const seed = meet?.sportityUrl || meet?.sportityCode || '';
  const selected = athlete ? humanName(athlete) : '';
  const manual=!!(meet||params.has('open'));
  root.innerHTML = `<div class="wrap page day-home">
    ${meet || explicit ? back(meet ? meet.name : selected, meet ? meetLink(meet.id) : profileLink(athlete.id)) : ''}
    <div class="heading-line"><h1 tabindex="-1">${dayTitle()}</h1></div>
    <div data-rink hidden></div>
    <section class="panel inset day-lookup">
      ${params.has('board')||params.has('event')?`<h2>${lookupTitle()}</h2>`:''}
      <div id="race-finder"></div>
      <details class="manual-entry" ${manual||history.state?.link?'open':''}><summary>${icon('file-text',18)}${manualTitle()}${icon('chevron-down',18)}</summary>
      ${meet?`<p>${esc(text(meet.name,range(meet.date,meet.end)))}</p>`:''}
        <form id="race-entry" class="stack">
          <label>${t('Sportity code or link', 'Code ou lien Sportity', 'Sportity 代码或链接')}
            <input id="sportity" name="link" maxlength="2048" required autocapitalize="none" spellcheck="false" autocomplete="off" placeholder="${t('Channel, event or public PDF', 'Canal, compétition ou PDF public', '频道、赛事或公开 PDF')}" value="${esc(history.state?.link ?? seed)}"></label>
          <label>${t('Skater name or bib (optional)', 'Nom ou dossard (facultatif)', '运动员姓名或号码（选填）')}
            <input id="skater-name" name="skater" maxlength="120" autocomplete="off" placeholder="${t('Name or number', 'Nom ou numéro', '姓名或号码')}" value="${esc(history.state?.skater ?? selected)}"></label>
          <div class="button-line"><button type="submit" class="btn primary">${icon('search', 18)}${t('Find races', 'Trouver les courses', '查询场次')}</button>
          <span class="muted" role="status"></span></div>
        </form>
        <div id="upload"></div><div id="channel-choice"></div>
        <small>${t('This browser keeps opened boards and pins. Remove them anytime in Saved.', 'Les courses et favoris restent dans ce navigateur. Supprimez-les dans Favoris.', '已打开的比赛和关注选手保存在本浏览器中，可在收藏中移除。')}</small>
      </details>
    </section>
    <div class="button-line finder-tools">
      ${meet?.streamUrl?external(meet.streamUrl,t('Livestream channel','Chaîne de diffusion','直播频道'),'text-link','video'):''}
      <a href="#/tools" class="text-link">${icon('timer',17)}${t('Pace calculator','Calculateur d’allure','配速计算')}</a>
      <a href="#/saved" class="text-link">${icon('bookmark',17)}${t('Saved boards','Courses enregistrées','已保存的比赛看板')}</a>
    </div></div>`;
  if(!manual) await raceFinder(root,info,signal,athlete);
  else $('#race-finder',root).innerHTML=`<a class="text-link" href="#/race">${icon('arrow-left',16)}${t('Today’s races','Courses du jour','今日比赛')}</a>`;
  if(signal.aborted)return;
  const form = $('form', root),
    input = $('#sportity', form),
    person = $('#skater-name', form),
    status = $('[role=status]', form);
  const list = $('#channel-choice', root),
    submit = $('[type=submit]', form);

  screenshot($('#upload',root),input,person,signal);
  function choices(result) {
    const exact = (item) => meet && normalise(item.name) === normalise(meet.name);
    const choices = [...(result.events || [])].sort((a, b) => Number(!!exact(b)) - Number(!!exact(a)));
    list.innerHTML = `<div class="channel-choices"><h3 tabindex="-1">${t('Choose the competition', 'Choisir la compétition', '选择赛事')}</h3>
     ${result.incomplete ? `<p class="muted">${printOnly()}</p>` : ''}
     ${choices.map((item, i) => `<button type="button" class="list-link" data-choose="${i}"><strong class="grow">${esc(item.name)}</strong>${icon('chevron-right', 16)}</button>`).join('')}</div>`;
    list.onclick = (e) => {
      const btn = e.target.closest('[data-choose]');
      if (btn && !submit.disabled) load(choices[+btn.dataset.choose].url);
    };
  }
  if (history.state?.choices) choices(history.state.choices);
  input.oninput = () => {
    list.replaceChildren();
    status.textContent = '';
    updateState({ choices: null });
  };
  async function load(link) {
    const q = person.value.trim(),
      address = input.value.trim();
    const matched = seed && sportityURL(address) === sportityURL(seed);
    updateState({ link: address, skater: q });
    input.readOnly = person.readOnly = submit.disabled = true;
    status.classList.remove('failure');
    status.textContent = syncLabel();
    try {
      const result = await openSportity(link, {
        onProgress: (job) => {
          if (!signal.aborted) status.textContent = syncLabel(job);
        },
      });
      if (signal.aborted) return;
      if (result.kind === 'choose-event') {
        status.textContent = '';
        choices(result);
        updateState({ choices: result });
        $('h3', list).focus();
        return;
      }
      const key = await recordDay(result, matched ? meet.id : '', true);
      if (!signal.aborted && key) {
        if(params.get('open')==='1'||q)navigate(url('#/race',{board:key,skater:params.get('skater'),today:params.get('today')}),athlete&&q===selected?{}:{finderName:q,finderManual:true});
        else navigate(dayLink(key));
      }
    } catch (e) {
      status.textContent = e.message;
      status.classList.add('failure');
      submit.focus({ preventScroll: true });
    } finally {
      input.readOnly = person.readOnly = submit.disabled = false;
    }
  }
  form.onsubmit = (e) => {
    e.preventDefault();
    load(input.value);
  };
  if (params.get('open') === '1' && input.value && !history.state?.autoOpened) {
    updateState({ autoOpened: true });
    load(input.value);
  }
}
function pinsDialog(day, data, query = '') {
  const selected = new Map(day.pins.map((p) => [p.key, p]));
  const all = pinList(data),
    valid = new Set(all.map((p) => p.key));
  const people = [...all, ...day.pins.filter((p) => !valid.has(p.key))];
  const title = pinTitle();
  const d = dialog(
    title,
    `<p class="muted">${t('Match the name, bib and club to the publication. A pin applies to this competition only.', 'Vérifiez le nom, le dossard et le club. La sélection vaut pour cette compétition.', '请确认名单中的姓名、号码和俱乐部。关注仅适用于本次赛事。')}</p>
    <label class="search-field"><span class="sr-only">${t('Skater, bib or club', 'Nom, dossard ou club', '姓名、号码或俱乐部')}</span>${icon('search', 18)}
    <input type="search" value="${esc(query)}" placeholder="${t('Skater, bib or club', 'Nom, dossard ou club', '姓名、号码或俱乐部')}" autocomplete="off"></label>
    <div class="pin-results"></div><div class="pin-bottom"><span class="muted" role="status"></span>
    <button class="btn primary" type="button" data-apply>${t('Done', 'Terminé', '完成')} ${icon('check', 17)}</button></div>`,
    'pin-dialog',
  );
  const input = $('input', d),
    results = $('.pin-results', d),
    count = $('[role=status]', d);
  const status = () =>
    (count.textContent = t(
      selected.size + ' pinned',
      selected.size + ' épinglés',
      '已关注 ' + selected.size + ' 人',
    ));
  function draw() {
    const tokens = normalise(input.value).split(' ');
    const filtered = people
      .map((person, i) => ({ person, i }))
      .filter(({ person: p }) => {
        const haystack = normalise(text(p.name, p.club, p.bib));
        return tokens.every((v) => haystack.includes(v));
      })
      .sort((a, b) => Number(selected.has(b.person.key)) - Number(selected.has(a.person.key)));
    results.innerHTML =
      filtered
        .map(
          ({
            person: p,
            i,
          }) => `<label class="pin-row"><input type="checkbox" data-person="${i}" ${selected.has(p.key) ? 'checked' : ''}>
      <span class="grow"><strong>${esc(p.name)}</strong><small>${esc(text(bib(p), p.club))}</small></span>
      <span class="muted">${
        valid.has(p.key)
          ? t(p.count + ' races', p.count + ' courses', p.count + ' 场')
          : t('No longer listed', 'Retiré de la liste', '名单已变更')
      }</span></label>`,
        )
        .join('') ||
      `<p class="muted">${t('No roster match. Try fewer letters.', 'Aucune correspondance. Essayez moins de lettres.', '名单中无匹配项，请尝试输入更少的字。')}</p>`;
    status();
  }
  results.onchange = (e) => {
    const p = people[+e.target.dataset.person];
    if (!p) return;
    if (e.target.checked) selected.set(p.key, p);
    else selected.delete(p.key);
    status();
  };
  input.oninput = draw;
  $('[data-apply]', d).onclick = () => {
    const active = prefs.days[day.key];
    d.close();
    if (!active) return;
    if (active.revision !== data.revision) {
      refresh();
      toast(
        t(
          'Roster changed. Check your selection.',
          'Liste modifiée. Vérifiez votre sélection.',
          '名单已变更，请重新核对。',
        ),
      );
      return;
    }
    active.pins = [...selected.values()];
    if (!active.pins.length) active.remind = false;
    persist();
    showAlerts();
    if (active.pins.length && route().path.length === 2) {
      setQuery({
        q: '',
        view: 'mine',
        min: '',
        max: '',
        fast: '',
        slow: '',
        group: '',
        date: '',
        program: '',
        distance: '',
        round: '',
        club: '',
        track: '',
      });
    } else if (!active.pins.length) setQuery({ view: '' });
    refresh();
  };
  draw();
  input.focus({ preventScroll: true });
  input.select();
}

function progressSelect(day, data) {
  const orderedRaces = currentHeats(data);
  const groups = new Set(orderedRaces.map((r) => r.order_group));
  const show = (r) => (groups.size > 1 ? text(raceLinkLabel(r), r.distance + ' m', briefFor(r)) : text(raceLinkLabel(r),nameFor(r)));
  const chosen =
    day.progress?.revision === data.revision &&
    day.progress.at <= Date.now() && Date.now() - day.progress.at < MANUAL_AGE &&
    orderedRaces.some((r) => r.id === day.progress.id) ? day.progress.id : '';
  if (!orderedRaces.length || data.scope === 'document') return '';
  return `<div class="manual-race">
    <label>${t('Current heat at the rink', 'Course en cours à la patinoire', '现场当前场次')}
    <select id="current-heat" data-focus="current-heat" ${!fresh(day) ? 'disabled' : ''}>
      ${option('', t('Select a heat', 'Choisir une course', '选择场次'), chosen)}
      ${orderedRaces.map((r) => option(r.id, show(r), chosen)).join('')}</select></label>
    <small>${
      chosen
        ? t(
            'Set by you. Update as the races advance. Resets after 20 minutes or a revision.',
            'Choix manuel. Actualisez-le à chaque course. Il expire après 20 min ou une révision.',
            '当前为手动设置。请随赛程更新，20 分钟后或名单变更时重置。',
          )
        : t(
            'Set this manually to count heats in the same published sequence.',
            'Indiquez la course pour compter les départs de la même séquence publiée.',
            '请手动选择当前场次，仅按同一公布顺序计算间隔。',
          )
    }</small>
  </div>`;
}
function remindersDialog(day, data) {
  const d = dialog(
    alarmTitle(),
    `<form id="reminder-settings" class="stack">
    <p>${t('For pinned skaters in this competition. Reminders appear in Skaterway while the page is open.', 'Pour les patineurs épinglés de cette compétition. Les rappels apparaissent dans Skaterway quand la page est ouverte.', '为本次赛事中关注的运动员提供提醒。页面打开时在 Skaterway 内提示。')}</p>
    <label class="check-row"><input type="checkbox" name="enabled" ${day.remind ? 'checked' : ''}>
      ${t('Show upcoming race reminders', 'Afficher les rappels de course', '开启赛前提醒')}</label>
    <div class="alarm-options">
      <label>${t('Heats before', 'Courses avant', '提前场次')}<select name="lead">${[1, 2, 3, 4, 5, 6, 8, 10].map((n) => option(n, n, day.lead)).join('')}</select></label>
      <label>${t('Minutes before', 'Minutes avant', '提前分钟数')}<select name="minutes">${[5, 10, 15, 20, 30, 45, 60].map((n) => option(n, n, day.minutes)).join('')}</select></label>
    </div>
    <p class="muted">${t('Either threshold can trigger the reminder. Heat counts need a current heat set by you. Clock reminders require a confirmed time zone. Updates run every two minutes while this page is visible.', 'Le premier seuil atteint déclenche le rappel. Pour le décompte, indiquez la course en cours. Le rappel horaire exige un fuseau confirmé. Vérification toutes les deux minutes quand la page est visible.', '达到任一条件即可提醒。场次倒计时需手动选择当前场次，时间提醒需有确切时区。页面可见时每两分钟检查更新。')}</p>
    ${!data.races.some((r) => r.status === 'start' && r.reminder_safe) ? `<p class="callout">${t('No verified upcoming order or start time yet. Reminders wait until one is published.', 'Aucun ordre ni horaire à venir confirmé. Les rappels attendent la publication.', '暂无已核实的后续出发顺序或时间。发布后才可提醒。')}</p>` : ''}
    <button class="btn primary" type="submit">${t('Save reminders', 'Enregistrer les rappels', '保存提醒')}</button>
  </form>`,
  );
  const form = $('form', d);
  form.onsubmit = (e) => {
    e.preventDefault();
    const current = prefs.days[day.key];
    if (!current) {
      d.close();
      return;
    }
    current.remind = form.elements.enabled.checked;
    current.lead = +form.elements.lead.value;
    current.minutes = +form.elements.minutes.value;
    if (current.remind) current.monitor = true;
    persist();
    d.close();
    refresh();
    showAlerts();
  };
}
function nextRaces(day, data) {
  const scheduled = upcoming(day, data).filter((item) => !item.overdue);
  const lost = day.pins.filter(
    (pin) => !data.races.some((r) => r.athletes.some((p) => localIdentity(p) === pin.key)),
  );
  const mode = progressSelect(day, data);
  const num = scheduled.length;
  const exact = scheduled.some((item) => !!item.start || item.heats !== null);
  const hints =
    day.remind && (!fresh(day) || !num || !exact)
      ? !fresh(day)
        ? t(
            'Reminders paused until the next successful check.',
            'Rappels suspendus en attendant une vérification.',
            '提醒已暂停，等待下一次成功核对。',
          )
        : !num
          ? t('Waiting for a new start list.', 'En attente de la prochaine liste.', '等待新的出发名单。')
          : mode
            ? t(
                'Set the current heat to start the countdown.',
                'Indiquez la course en cours pour lancer le décompte.',
                '设置现场当前场次以开启倒计时。',
              )
            : t(
                'No confirmed time or race order yet. Check the organizer.',
                'Aucun horaire ni ordre confirmé. Consultez l’organisateur.',
                '时间和顺序尚未核实，请咨询主办方。',
              )
      : '';
  return `<section class="panel inset next-panel">
    <div class="section-line"><h2>${t('Upcoming starts','Départs à venir','即将出发')}</h2>
      <button class="text-link" type="button" data-pins>${icon('pin', 16)}${t('Edit pins', 'Modifier', '管理关注')}</button></div>
    <p class="pinned-list">${esc(day.pins.map((p) => text(p.name, bib(p))).join('    /    '))}</p>
    ${lost.length ? `<p class="source-note">${icon('triangle-alert', 17)}${esc(t('No longer in this edition', 'Retirés de cette édition', '本次名单中未找到') + ' · ' + lost.map((p) => p.name).join(', '))}</p>` : ''}
    ${
      num
        ? `<div class="next-layout"><div>
        ${scheduled
          .map(
            (item) => `<a class="next-row" href="${esc(dayLink(day.key, item.r.id))}">
          <div class="grow"><strong>${esc(nameFor(item.r))}</strong><small>${esc(text(item.people.map(fullName).join(', '), shortDate(item.r.date, { year: undefined }), item.r.time, item.r.timezone))}</small></div>
          ${fresh(day) && countdown(item) ? `<b>${esc(countdown(item))}</b>` : ''}${icon('chevron-right', 17)}</a>`,
          )
          .join('')}
       </div>${mode}</div>`
        : `<div class="no-starts">${t('No upcoming starts found for these skaters.', 'Aucun départ à venir trouvé pour ces patineurs.', '暂未找到这些选手接下来的场次。')}</div>`
    }
    <a class="text-link" href="${esc(stateLink(day))}">${t('All pinned races', 'Toutes les courses épinglées', '全部关注场次')} ${icon('arrow-right', 15)}</a>
    ${
      data.scope === 'event'
        ? `<div class="alarm-line">
      <button class="text-link" data-reminders>${icon(day.remind ? 'bell-ring' : 'bell', 17)}
        ${day.remind ? t(day.lead + ' heats or ' + day.minutes + ' min', day.lead + ' courses ou ' + day.minutes + ' min', '提前 ' + day.lead + ' 场或 ' + day.minutes + ' 分钟') : alarmTitle()}</button>
      ${hints ? `<small>${esc(hints)}</small>` : ''}
      ${fresh(day) && scheduled.some((item) => !!item.start) ? `<button class="text-link" data-calendar-starts>${icon('calendar-plus', 18)}${t('Add timed heats', 'Ajouter les départs confirmés', '添加已定时场次')}</button>` : ''}
    </div>`
        : ''
    }
  </section>`;
}
function wirePins(root, day, data) {
  const aside = $('[data-my-races]', root);
  if (!aside) return;
  if (!day.pins.length) {
    aside.innerHTML = `<div class="pin-invite">
    <button class="btn navy" data-pins>${icon('pin', 17)}${pinTitle()}</button>
    <span class="muted">${t('Keep a family or team together in My races.', 'Regroupez votre famille ou votre équipe dans Mes courses.', '在“我的比赛”中同时查看家人或队友的场次。')}</span></div>`;
    return;
  }
  // Leave an open menu, keyboard focus and an unchanged list alone on background checks.
  const prior = $('.next-panel', aside),
    next = document.createElement('template');
  next.innerHTML = nextRaces(day, data);
  const panel = next.content.firstElementChild;
  const editing = prior?.contains(document.activeElement) && document.activeElement.id === 'current-heat';
  if (prior) {
    const before = $('.next-layout>div:first-child', prior),
      after = $('.next-layout>div:first-child', panel);
    if (editing && before && after && !before.isEqualNode(after)) before.replaceWith(after.cloneNode(true));
    if (prior.isEqualNode(panel)) return;
  }
  aside.replaceChildren(panel);
  const select = $('#current-heat', root);
  if (editing && select && !select.disabled) select.focus({ preventScroll: true });
  if (select)
    select.onchange = () => {
      if (!prefs.days[day.key] || prefs.days[day.key].revision !== data.revision) return refresh();
      const current = prefs.days[day.key];
      current.progress = select.value ? { id: select.value, at: Date.now(), revision: data.revision } : null;
      persist();
      wirePins(root, current, data);
      showAlerts();
      $('#current-heat', root)?.focus({ preventScroll: true });
    };
  const exportBtn = $('[data-calendar-starts]', root);
  if (exportBtn)
    exportBtn.onclick = () => {
      const active = prefs.days[day.key];
      if (!fresh(active) || active.revision !== data.revision) return refresh();
      const events = upcoming(active, data)
        .filter((item) => item.start && !item.overdue)
        .map(({ r, people }) => ({
          id: r.id,
          date: r.date,
          time: r.time,
          timezone: r.timezone,
          requireTime: true,
          minutes: active.minutes,
          name: text(nameFor(r), people.map(fullName).join(', ')),
          description: text(data.event_name, briefFor(r), r.time_source),
        }));
      if (events.length)
        exportCalendar(
          { id: day.key, name: day.name, place: currentMeet(day)?.place || '', url: data.event_url },
          events,
          false,
        );
    };
}
function metaNotice(day, data) {
  const c = day.changes;
  const changes =
    c &&
    text(
      c.added ? t(c.added + ' new lists', c.added + ' nouvelles listes', c.added + ' 张新名单') : '',
      c.results ? t(c.results + ' results', c.results + ' résultats', c.results + ' 场新成绩') : '',
      c.changed ? t(c.changed + ' changed', c.changed + ' mises à jour', c.changed + ' 场变更') : '',
      c.removed ? t(c.removed + ' no longer listed', c.removed + ' retirées', c.removed + ' 场已移除') : '',
      c.lostAnchor
        ? t('Set the current heat again', 'Indiquez à nouveau la course en cours', '请重新设置当前场次')
        : '',
    );
  const partial =
    data.scope === 'document'
      ? t(
          'Only this PDF was checked. Open the event to check revisions and enable reminders.',
          'Seul ce PDF a été vérifié. Ouvrez la compétition pour voir les révisions et les rappels.',
          '仅核对了这份 PDF。打开赛事页面以检查更新并启用提醒。',
        )
      : data.incomplete
        ? t('Partial coverage', 'Couverture partielle', '部分场次未核实')
        : '';
  const error = day.failed
    ? text(
        lastError(day.key) || t('Last check failed', 'Dernière vérification échouée', '上次核对失败'),
        t(
          'Showing the last saved copy. Reminders paused.',
          'Version précédente affichée. Rappels suspendus.',
          '显示上次保存的内容。提醒已暂停。',
        ),
      )
    : !fresh(day) && !pending(day.key)
      ? t(
          'Saved copy. Refresh before relying on these times.',
          'Version enregistrée. Actualisez pour vérifier les horaires.',
          '当前为已保存副本，请刷新以确认时间。',
        )
      : '';
  return `${changes ? `<div class="callout">${icon('refresh-cw', 17)}<span class="grow">${esc(changes)}</span><button class="icon-btn" aria-label="${t('Dismiss', 'Fermer', '关闭')}" data-clear-changes>${icon('x', 17)}</button></div>` : ''}
    ${error ? `<div class="callout error">${icon('wifi-off', 17)}<span>${esc(error)}</span></div>` : ''}
    ${
      partial
        ? `<div class="partial-line">${icon('circle-alert', 16)}<span>${partial}</span>
      <button class="text-link" data-documents>${t('Review sources', 'Voir les sources', '查看来源')}</button></div>`
        : ''
    }`;
}
function documents(day, data) {
  const schedules = data.schedules || [],
    unchecked = data.unchecked_documents || [],
    withdrawn = data.withdrawn_documents || [];
  const links = (docs) =>
    docs
      .map(
        (
          doc,
        ) => `<div>${external(doc.url || doc, doc.label || t('Open document', 'Ouvrir le document', '打开文件'))}
    ${doc.reason ? `<small>${esc(doc.reason)}</small>` : ''}</div>`,
      )
      .join('');
  dialog(
    t('Published documents', 'Documents publiés', '已发布文件'),
    `<div class="stack">
    <strong>${esc(day.name)}</strong><div>${external(data.event_url, t('Open Sportity', 'Ouvrir Sportity', '打开 Sportity'))}
    <small>${esc(text(t('Checked', 'Vérifié', '已核对'), stamp(data.checked_at), data.documents_checked + ' / ' + data.documents_found))}</small></div>
    ${data.incomplete ? `<p class="muted">${t('Some documents could not be verified. Check the organizer’s publication for missing or revised races.', 'Certains documents n’ont pas pu être vérifiés. Consultez la publication officielle pour les courses absentes ou modifiées.', '部分文件无法核实。如有遗漏或更改，请查阅主办方发布的原件。')}</p>` : ''}
    ${schedules.length ? `<h3>${t('Schedules', 'Horaires', '日程')}</h3><div class="source-list">${links(schedules)}</div>` : ''}
    ${unchecked.length ? `<h3>${t('Needs review', 'À vérifier', '待核实')} · ${unchecked.length}</h3><div class="source-list">${links(unchecked)}</div>` : ''}
    ${withdrawn.length ? `<h3>${t('Removed since the last check', 'Retirés depuis la dernière vérification', '上次核对后已移除')}</h3><div class="source-list">${links(withdrawn)}</div>` : ''}</div>`,
  );
}

function racesIndex(root, day, data, params, records) {
  const races = data.races;
  if (!races.length) {
    root.innerHTML = empty(
      t('No verified races yet', 'Aucune course vérifiée', '暂无已核实的场次'),
      t(
        'Open the publication or try again after the organizer posts new lists.',
        'Ouvrez la publication ou réessayez après de nouvelles annonces.',
        '打开原始文件或等待主办方发布新名单。',
      ),
      external(data.event_url, t('Open Sportity', 'Ouvrir Sportity', '打开 Sportity'), 'btn secondary'),
      'clipboard-list',
    );
    return;
  }
  const groups = {
    all: races,
    start: races.filter((r) => r.status === 'start'),
    result: races.filter((r) => r.status === 'result'),
    mine: availableRaces(day, data).sort(newestRace),
  };
  let mode = ['start', 'result', 'mine'].includes(params.get('view')) ? params.get('view') : 'all';
  let limit = history.state?.limit || 32;
  const mixed = groups.start.length > 0 && groups.result.length > 0;
  if (!mixed && mode !== 'mine' && groups[mode].length === races.length) mode = 'all';
  const sections = {
    all: mixed ? allTitle() : groups.result.length ? resultTitle() : startTitle(),
    start: startTitle(),
    result: resultTitle(),
    mine: mineTitle(),
  };
  const tabs = Object.entries(sections).filter(
    ([key]) =>
      key === 'all' || key === mode || (key === 'mine' && day.pins.length) || (mixed && groups[key].length),
  );
  root.innerHTML = `<div data-my-races></div>
    ${
      tabs.length < 2
        ? ''
        : `<div class="tabs view-tabs day-tabs">${tabs
            .map(
              ([key, label]) =>
                `<button type="button" data-tab="${key}" aria-pressed="${key === mode}">${label}<span>${groups[key].length}</span></button>`,
            )
            .join('')}</div>`
    }
     ${raceFilters(races, params, true)}
     <div class="day-results"></div>`;
  wirePins(root, day, data);
  const holder = $('.day-results', root);
  const pinned = new Set(day.pins.map((pin) => pin.key));
  let currentMatches = [];
  const cache = new Map();
  const rowsFor = (r) => {
    if (!cache.has(r.id))
      cache.set(
        r.id,
        r.athletes.map((p) => dayComparison(day, r, p, records)),
      );
    return cache.get(r.id);
  };
  const display = () => {
    if (!currentMatches.length) {
      holder.innerHTML = noRaces();
      return;
    }
    const items = mode==='mine'?currentMatches:currentMatches.slice(0, limit);
    holder.innerHTML = `<div class="panel">${items
      .map(({ r, matching, showName }) => {
        const names = matching.filter((p) => pinned.has(localIdentity(p)));
        const display = showName || !names.length ? matching : names;
        const best = display.length === 1 ? (r.status === 'result' ? display[0] : display[0].best) : null;
        const score = best && resultLabel(best);
        const chips =
          display
            .slice(0, 3)
            .map((p) => text(fullName(p), bib(p)))
            .join(', ') + (display.length > 3 ? ' +' + (display.length - 3) : '');
        const link = dayLink(day.key, r.id, display.length === 1 ? { bib: display[0].bib } : {});
        return `<a class="race-list-item" href="${esc(link)}" data-focus="published-${esc(r.id)}">
          <span class="heat-number"><strong>${esc(r.distance)} m</strong></span>
          <span class="grow"><strong>${esc(briefFor(r) || statusTitle(r))}</strong>
          <small>${esc(text(detailsFor(r), r.athletes.length + ' ' + t('skaters', 'patineurs', '位选手')))}</small>
          ${chips ? `<span class="matched-name">${names.length ? icon('pin', 14) : ''}${esc(chips)}${best ? `<b>${esc(text(r.status === 'start' ? t('Saved', 'Enregistré', '已收录') : '', score.main, score.timedStatus && score.detail))}</b>` : ''}</span>` : ''}</span>
          <span class="sheet-status">${r.status === 'start' ? icon('flag', 14) : icon('list-ordered', 15)}${statusTitle(r)}</span>${icon('chevron-right', 17)}</a>`;
      })
      .join('')}</div>
      ${currentMatches.length > items.length ? `<button type="button" class="btn secondary show-more" data-next>${t('More races', 'Plus de courses', '更多比赛')}${icon('chevron-down', 15)}</button>` : ''}`;
  };
  const recalc = wireFilters(root, (values, query) => {
    const subset = groups[mode];
    currentMatches = [];
    for (const r of subset) {
      if (!query.eligible(r)) continue;
      const rows = (query.timed && r.status === 'start' ? rowsFor(r) : r.athletes).filter(
        (p) => mode !== 'mine' || pinned.has(localIdentity(p)),
      );
      const matching = rows.filter((p) => query.match(r, p));
      if (matching.length) currentMatches.push({ r, matching, showName: query.active || mode === 'mine' });
    }
    if(values.q)currentMatches.sort((a,b)=>newestRace(a.r,b.r));
    const count = currentMatches.length;
    $('.filter-summary [role=status]', root).textContent = query.invalid
      ? invalidRange()
      : text(
          t(count + ' races', count + ' courses', count + ' 场比赛'),
          query.timed && groups.start.length && !records
            ? t('Saved times unavailable', 'Temps enregistrés indisponibles', '无法加载历史成绩')
            : '',
        );
    display();
  });
  for (const tab of $$('[data-tab]', root))
    tab.onclick = () => {
      mode = tab.dataset.tab;
      limit = 32;
      updateState({ limit });
      setQuery({ view: mode === 'all' ? '' : mode });
      for (const b of $$('[data-tab]', root)) b.setAttribute('aria-pressed', String(b.dataset.tab === mode));
      recalc();
    };
  holder.onclick = (e) => {
    if (!e.target.closest('[data-next]')) return;
    const old = limit;
    limit += 32;
    updateState({ limit });
    display();
    $$('.race-list-item', holder)[old]?.focus({ preventScroll: true });
  };
  recalc();
}
function compareChoice(row) {
  if (row.match === 'ambiguous' || row.candidates.length > 1) {
    return `<label class="match-picker"><span class="sr-only">${esc(t('Choose a profile for ', 'Choisir un profil pour ', '选择档案 ') + fullName(row))}</span>
      <select data-select-profile="${esc(row.key)}" data-focus="pick-${esc(row.key)}">
        ${option('', t('Choose profile', 'Choisir un profil', '选择档案'))}
        ${row.candidates.map((p) => option(p.id, text(humanName(p), p.club, p.scope_meet, p.scope_date ? shortDate(p.scope_date) : '', p.count + ' ' + t('races', 'courses', '场次')), row.profile?.id)).join('')}</select></label>`;
  }
  return '';
}
function comparisonTable(day, r, records, chosen) {
  const roster = r.athletes.map((p) => dayComparison(day, r, p, records));
  return `<div class="roster-head inset"><h2>${r.status === 'result' ? t('Saved comparisons', 'Temps enregistrés', '历史成绩对比') : startTitle()}</h2>
    <p class="muted">${t('A name match alone cannot confirm identity. Times are saved bests for this distance.', 'Un nom seul ne confirme pas l’identité. Les temps sont les meilleurs résultats enregistrés sur cette distance.', '同名不能确认身份。此处展示同距离已收录的最佳成绩。')}
     ${
       r.track_m
         ? t(
             'Only the same track length is included.',
             'Seules les pistes de même longueur sont retenues.',
             '仅限相同赛道长度。',
           )
         : t(
             'The listed track is unknown, so saved track lengths may differ.',
             'La piste actuelle est inconnue. Les longueurs peuvent varier.',
             '本场赛道长度未知，历史赛道可能不同。',
           )
     }
    </p>
    ${!records ? `<p class="callout">${t('Saved results could not load. The organizer’s roster is still available.', 'Impossible de charger les archives. La liste publiée reste disponible.', '历史库加载失败，仍可查看官方名单。')}<button class="text-link" data-reload>${t('Retry', 'Réessayer', '重试')}</button></p>` : ''}</div>
    <table class="comparison-table"><thead><tr>
     <th>${t('Lane', 'Couloir', '道次')}</th><th>${t('Skater', 'Patineur', '运动员')}</th><th class="align-end">${t('Saved best', 'Meilleur temps', '历史最佳')}</th><th class="align-end">km/h</th>
    </tr></thead><tbody>
    ${roster
      .map((p) => {
        const selected = day.pins.some((pin) => pin.key === p.key) || p.bib === chosen;
        const profile = p.profile;
        const rate = p.best?.speed_kmh;
        return `<tr class="${selected ? 'selected' : ''}">
       <td>${esc(p.lane || '—')}</td><th scope="row">
        ${profile ? `<a href="${esc(profileLink(profile.id))}" class="inline-link" data-focus="row-${esc(p.key)}">${esc(fullName(p))}</a>` : esc(fullName(p))}
        <small>${esc(text(bib(p), p.club))}</small>
        <small>${p.match === 'missing' ? t('No saved profile', 'Aucun profil enregistré', '无匹配档案') : p.match === 'name-only' ? t('Name match', 'Même nom', '仅姓名匹配') : p.match === 'chosen' ? t('Selected profile', 'Profil choisi', '已选择档案') : t('Multiple profiles', 'Plusieurs profils', '有多个同名档案')}</small>
        ${compareChoice(p)}
       </th><td class="align-end">
        ${
          p.best
            ? `<a class="numeric inline-link" href="${esc(raceLink(p.best, profile.id))}" data-focus="prior-${esc(p.key)}">${formatTime(p.best.time_ms)}</a>
           <small>${p.best.track ? esc(p.best.track) + ' m' : t('Track unknown', 'Piste inconnue', '赛道未知')}</small>`
            : '—'
        }
       </td><td class="align-end">${rate ? rate.toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '—'}</td></tr>`;
      })
      .join('')}</tbody></table>
    <p class="inset line-note">${esc(text(t('Average speed from the saved time. These figures do not predict this race.', 'Vitesse moyenne selon le temps enregistré. Ces données ne prédisent pas la course.', '按已收录成绩计算的平均速度，仅供对比，不能用于预测本场成绩。'), stamp(catalogue.updated, false)))}</p>`;
}
async function archiveFor(r, eventURL) {
  const bucket = sourceBucket(r.source);
  if (!bucket || r.status !== 'result') return null;
  const meets = archive.filter((m) => m.sportity_folders?.includes(bucket));
  if (!meets.length || meets.length > 8) return null;
  try {
    return archivedResult(r, await Promise.all(meets.map((m) => loadEvent(m.id))), eventURL);
  } catch {
    return null;
  }
}
function archivedLink(matched, focus) {
  if (!matched) return '';
  const { meet, race } = matched;
  const watch = !!race.replay;
  const athlete = focus ? matched.athleteId(focus) : '';
  const link = raceLink({ event_id: meet.id, race_id: race.id }, athlete, watch ? { watch: 1 } : {});
  return `<a class="list-link archive-quick panel" href="${esc(link)}" data-focus="matched-result">
    ${icon(watch ? 'circle-play' : 'archive', 20)}
    <span class="grow"><strong>${watch ? t('Open race video', 'Voir la vidéo de la course', '查看比赛视频') : t('Open archived race', 'Voir la course archivée', '查看归档比赛')}</strong>
      <small>${watch ? clipLabel(race.replay) : esc(meet.name)}</small></span>${icon('arrow-right', 17)}</a>`;
}
function raceBoard(root, day, data, r, records, params, matched) {
  const pinned = new Set(day.pins.map((p) => p.key)),
    chosen = params.get('bib');
  const focus = r.athletes.find((p) => p.bib === chosen) || r.athletes.find((p) => pinned.has(localIdentity(p)));
  const sections = r.status === 'result';
  root.innerHTML = `<div class="two-col day-detail">
    <div class="stack-lg">
      ${sections ? finishPanel(r.athletes, focus) : ''}
      ${archivedLink(matched, focus)}
      ${
        sections
          ? `<section class="panel"><div class="section-line inset"><h2>${resultTitle()}</h2>${external(r.source, t('Result sheet', 'Feuille de résultats', '原始成绩单'))}</div>
        ${board(
          r.athletes.map((p, i) => ({ ...p, athlete_id: 'entry-' + i })),
          focus ? 'entry-' + r.athletes.indexOf(focus) : null,
        )}</section>`
          : ''
      }
      <section class="panel" id="saved-comparisons"></section>
    </div>
    <aside class="stack-lg">
      <section class="panel inset stack">
        <h2>${t('Race details', 'Détails de la course', '比赛详情')}</h2>
        <p>${esc(fieldSig(r))}</p>
        ${external(r.list_source || (!sections ? r.source : ''), t('Published start list', 'Liste de départ publiée', '官方出发名单'))}
        ${r.order_source && r.order_source !== r.list_source ? external(r.order_source, t('Published order', 'Ordre publié', '官方顺序')) : ''}
        ${r.time_source && r.time_source !== r.order_source ? external(r.time_source, t('Schedule', 'Horaire', '日程')) : ''}
        <button type="button" class="btn secondary" data-pins>${icon('pin', 17)}${pinTitle()}</button>
        <button type="button" class="text-link" data-pace="${Number(r.distance)}" data-track="${Number(r.track_m) || 111.12}">${icon('timer', 17)}${t('Pace calculator', 'Calculateur d’allure', '配速计算')}</button>
      </section>
      <a class="plain-action" href="${esc(dayLink(day.key))}">${icon('list-ordered', 19)}${allTitle()}${icon('arrow-right', 18)}</a>
    </aside></div>`;
  const table = $('#saved-comparisons', root);
  const show = () => (table.innerHTML = comparisonTable(prefs.days[day.key], r, records, chosen));
  table.onchange = (e) => {
    const select = e.target.closest('[data-select-profile]');
    if (!select) return;
    const active = prefs.days[day.key],
      key = select.dataset.selectProfile;
    if (!active || active.revision !== data.revision) return refresh();
    const picked = r.athletes.find((p) => localIdentity(p) === key);
    if (!picked) return;
    const value = select.value;
    const matches = dayComparison(active, r, picked, records);
    if (value && !matches.candidates.some((p) => p.id === value)) return;
    if (value) active.choices[key] = { generation: catalogue.generation, id: value };
    else delete active.choices[key];
    persist();
    show();
    $$('[data-select-profile]', table)
      .find((el) => el.dataset.selectProfile === key)
      ?.focus({ preventScroll: true });
  };
  show();
}

export async function raceDayView(root, info, signal) {
  const { section, params, path } = info;
  if (section === 'race') return createEntry(root, info, signal);
  const [, key, id] = path;
  const day = prefs.days[key];
  if (!day || !/^[a-f0-9]{24}$/.test(key)) {
    root.innerHTML = `<div class="wrap page">${empty(
      t('Race board unavailable', 'Liste indisponible', '本机无此场次列表'),
      t(
        'Boards are kept in the browser that opened the publication.',
        'Les listes sont enregistrées dans le navigateur utilisé pour ouvrir la publication.',
        '比赛看板保存在打开该赛事的浏览器中。',
      ),
      `<a class="btn navy" href="#/race">${dayTitle()}</a>`,
      'flag',
    )}</div>`;
    return;
  }
  const [data, records] = await Promise.all([readDay(key), loadComparisons().catch(() => null)]);
  if (signal.aborted) return;
  if (!data) {
    root.innerHTML = `<div class="wrap page">${empty(
      day.name,
      t(
        'This browser has no local sheet. Reopen Sportity to restore it.',
        'Cette feuille n’a pas été conservée. Rouvrez Sportity.',
        '本机未保存名单。请重新读取。',
      ),
      `<div class="button-line"><button type="button" class="btn primary" data-restore>${updateTitle()}</button><a class="btn secondary" href="#/race">${dayTitle()}</a></div>`,
      'file-question',
    )}</div>`;
    $('[data-restore]', root).onclick = async (e) => {
      const btn = e.currentTarget;
      btn.disabled = true;
      const feedback = await syncDay(key, { force: true });
      btn.disabled = false;
      if (signal.aborted) return;
      if (feedback?.data) refresh();
      else toast(lastError(key) || printOnly());
    };
    return;
  }
  day.lastVisit = Date.now();
  const r = id && data.races.find((v) => v.id === id);
  const title = r ? nameFor(r) : day.name;
  const m = currentMeet(day);
  const source = day.scope === 'document' ? t('Source PDF', 'PDF source', '原始 PDF') : 'Sportity';
  const parent = history.state?.parent || '';
  const label = parent.startsWith('#/event/') ? resultTitle() : parent.startsWith('#/race?board=') ? mineTitle() : parent.startsWith('#/saved')
    ? t('Saved', 'Favoris', '收藏')
    : parent.startsWith('#/meet/') && m
      ? m.name
      : parent === '#/'
        ? t('Home', 'Accueil', '主页')
        : r
          ? allTitle()
          : dayTitle();
  document.title = title + ' · Skaterway';
  root.innerHTML = `<article class="wrap page published">
    ${back(label, r ? dayLink(key) : '#/race')}
    <div class="heading-line"><div class="grow">
      ${r ? `<a href="${esc(dayLink(key))}" class="venue-link kicker">${esc(day.name)} ${icon('chevron-right', 17)}</a>` : `<div class="kicker">${dayTitle()} · ${disc('ST')}</div>`}
      <h1 tabindex="-1">${esc(title)}</h1>${r?`<details class="code-detail"><summary>${t('Race code','Code de course','场次代码')}</summary>${esc(r.label)}</details>`:''}</div>
      <button type="button" class="btn secondary" data-update title="${updateTitle()}" aria-label="${updateTitle()}">${icon('refresh-cw', 17)}<span>${updateTitle()}</span></button></div>
    <div class="metadata">
      <span data-checked role="status"></span>
      ${external(data.event_url, source)}
      <button type="button" class="text-link" data-documents>${icon('file-text', 16)}${t('Documents', 'Documents', '文件')} (${Number(data.documents_checked) || 0})</button>
      ${m && r ? `<a class="text-link" href="${esc(meetLink(m.id))}">${t('Competition details', 'Détails de la compétition', '赛事详情')}${icon('chevron-right', 16)}</a>` : ''}
      ${data.scope === 'event' ? `<label class="check-row"><input type="checkbox" data-auto ${day.monitor ? 'checked' : ''}>${t('Check every 2 min', 'Vérifier toutes les 2 min', '每 2 分钟检查')}</label>` : ''}
    </div>
    ${r?'':meetActions({plan:m,board:day,view:'board'})}
    <div class="update-note"></div>
    <div id="publication"></div>
   </article>`;
  const holder = $('#publication', root),
    updated = $('[data-checked]', root),
    button = $('[data-update]', root),
    auto = $('[data-auto]', root);
  if (r) {
    const match = await archiveFor(r, data.event_url);
    if (signal.aborted) return;
    raceBoard(holder, day, data, r, records, params, match);
  } else if (id)
    holder.innerHTML = empty(
      t('This heat is unavailable', 'Cette course n’est plus disponible', '此场次暂不可用'),
      printOnly(),
      `<a class="btn secondary" href="${esc(dayLink(key))}">${allTitle()}</a>`,
      'file-x',
    );
  else {
    racesIndex(holder, day, data, params, records);
    if (params.get('pick') === '1' && pinList(data).length) {
      setQuery({ pick: null });
      pinsDialog(day, data, params.get('q') || '');
    }
  }

  function paintStatus() {
    const current = prefs.days[key];
    if (!current) return;
    button.disabled = pending(key);
    $('.i', button)?.classList.toggle('rotating', pending(key));
    updated.innerHTML = icon('clock-3', 16) + esc(text(t('Checked', 'Vérifié', '已核对'), stamp(current.checked)));
    const target = $('.update-note', root);
    if (current.revision !== data.revision) {
      target.innerHTML = `<div class="callout">${t('A revised list is ready.', 'Une liste révisée est disponible.', '有更新的名单。')} <button type="button" class="text-link" data-apply-list>${t('Show changes', 'Voir les changements', '查看变更')}</button></div>`;
    } else target.innerHTML = metaNotice(current, data);
  }
  button.onclick = async () => {
    button.disabled = true;
    $('.i', button)?.classList.add('rotating');
    updated.textContent = syncLabel();
    const result = await syncDay(key, {
      force: true,
      onProgress: (job) => {
        updated.textContent = syncLabel(job);
      },
    });
    if (signal.aborted) return;
    paintStatus();
    if (!result?.failed && !result?.changed)
      toast(t('No published changes', 'Aucun changement publié', '暂无已公布变更'));
  };
  if (auto)
    auto.onchange = () => {
      const active = prefs.days[key];
      if (!active) return;
      active.monitor = auto.checked;
      if (!active.monitor && active.remind) {
        active.remind = false;
        toast(t('Reminders paused', 'Rappels suspendus', '提醒已暂停'));
      }
      persist();
      showAlerts();
      if (!r && active.revision === data.revision) wirePins(holder, active, data);
    };
  root.addEventListener(
    'click',
    (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      const current = prefs.days[key];
      if (!current) return;
      if (btn.hasAttribute('data-apply-list')) return refresh();
      if (btn.hasAttribute('data-documents')) return documents(day, data);
      if (btn.hasAttribute('data-clear-changes')) {
        current.changes = null;
        persist();
        paintStatus();
      }
      if (current.revision !== data.revision) return;
      if (btn.hasAttribute('data-pins')) pinsDialog(current, data, route().params.get('q') || '');
      if (btn.hasAttribute('data-reminders')) remindersDialog(current, data);
    },
    { signal },
  );
  function changed(e) {
    if (e.detail.key !== key || signal.aborted) return;
    const current = prefs.days[key];
    if (!current) return refresh();
    if (current.revision !== data.revision && !$('#modal').open) return refresh();
    paintStatus();
    if (!id && current.revision === data.revision && data.races.length) wirePins(holder, current, data);
  }
  window.addEventListener('skaterway-day-change', changed, { signal });
  let tick = Date.now(),
    wasFresh = fresh(prefs.days[key]);
  window.addEventListener(
    'skaterway-tick',
    () => {
      if (!prefs.days[key] || signal.aborted) return;
      if (prefs.days[key].revision !== data.revision) {
        if (!$('#modal').open) refresh();
        return;
      }
      const expires = wasFresh && !fresh(prefs.days[key]);
      wasFresh = fresh(prefs.days[key]);
      if (!expires && (pending(key) || Date.now() - tick < 15000)) return;
      tick = Date.now();
      paintStatus();
      if (
        !expires &&
        document.activeElement?.closest('[data-my-races]') &&
        !document.activeElement?.matches('#current-heat')
      )
        return;
      if (!id && prefs.days[key].pins.length && data.races.length) {
        wirePins(holder, prefs.days[key], data);
      }
    },
    { signal },
  );
  paintStatus();
}
