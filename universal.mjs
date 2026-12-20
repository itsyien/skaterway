import { $, $$, t, text, esc, icon, avatar, people, archive, future, catalogue, humanName, shortDate, range,
  raceDateText, resultLabel, raceTitle, roundName, profileLink, meetLink, raceLink, url, navigate,
  updateState, busy, empty, stamp, account, prefs, persist } from './ui.mjs';
import { replayClip } from './race-video.mjs';
import { dayKey } from './race-model.mjs';
import { directoryFacts } from './explore-model.mjs';
import { buildIndex, matches, recentWith } from './universal-model.mjs?v=activity1';

const names=()=>({
  all:t('All','Tout','全部'),skaters:t('Skaters','Patineurs','运动员'),
  competitions:t('Competitions','Compétitions','赛事'),races:t('Races','Courses','场次'),
  results:t('Results','Résultats','成绩')
});
const searchURL=(q,category)=>url('#/search',{q,category:category==='all'?null:category});
const heading=()=>t('Search results','Résultats de recherche','搜索结果');
const hint=()=>t('Try a name, a meet or “Calgary 500m”.','Essayez un nom, une compétition ou « Calgary 500m ».','试试姓名、赛事名称或“Calgary 500m”。');
const noMatch=()=>t('No matches','Aucun résultat','没有匹配项');
const loading=()=>busy(t('Searching…','Recherche…','搜索中…'));
const recentKey='skaterway.recent.search.1';
let recent=[];
try {
  const saved=JSON.parse(localStorage.getItem(recentKey));
  if(Array.isArray(saved)) recent=saved.filter(s=>typeof s==='string' && s.trim()).slice(0,10);
} catch {}
const historyItems = () => account ? prefs.recent : recent;
function save(list) {
  if (account) {
    if (!prefs.remember) return;
    prefs.recent = list;
    persist();
    return;
  }
  recent=list;
  try { localStorage.setItem(recentKey,JSON.stringify(list)); } catch {}
}

import {generation as liveVersion,cachedRaces,searchBehind} from './sync-feed.mjs';
const savedRaceCount=archive.reduce((n,m)=>n+m.race_count,0);
let pending,built=-1;
let baseRows;
async function load() {
  if(baseRows)return buildIndex(people,future(),archive,await cachedRaces(baseRows),catalogue.activity);
  const hash=catalogue.search_sha256;
  if(!/^[a-z0-9-]+$/.test(catalogue.generation)||!/^[a-f0-9]{64}$/.test(hash)) throw Error('Missing search index');
  const response=await fetch('athlete-data/'+catalogue.generation+'/search-'+hash+'.bin',{signal:AbortSignal.timeout(25000)});
  if(!response.ok) throw Error('Search unavailable');
  const bytes=await response.arrayBuffer();
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')!==hash)
    throw Error('Invalid search index');
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const {generation,rows}=await new Response(stream).json();
  if(generation!==catalogue.generation || rows.length!==savedRaceCount)
    throw Error('Old search index');
  baseRows=rows;
  return buildIndex(people,future(),archive,await cachedRaces(rows),catalogue.activity);
}
export function searchIndex(){
  if(built!==liveVersion){pending=null;facts=null;built=liveVersion}
  return pending??=load().catch(error=>{pending=null;throw error;});
}
let facts;
export async function skaterFacts(){
  const index=await searchIndex();
  return facts??=directoryFacts(index.races);
}
async function search(q) {
  let index,warning='';
  try { index=await searchIndex(); }
  catch {
    index=buildIndex(people,future(),archive,[],catalogue.activity);
    warning='<p class="us-note" role="status">'+t('Race and result search is unavailable. Reload to retry.',
      'Recherche de courses et résultats indisponible. Rechargez la page.','场次和成绩搜索暂不可用，请刷新重试。')+'</p>';
  }
  if(searchBehind&&!warning)warning='<p class="us-note" role="status">'+t('Recent results are temporarily unavailable. Showing saved results.','Résultats récents indisponibles. Résultats enregistrés affichés.','近期成绩暂时不可用，正在显示已保存的成绩。')+'</p>';
  return {groups:matches(index,q),warning};
}

function row(kind,data,q,id,compact) {
  let title,info,href,extra='',glyph,skater;
  if(kind==='skaters') {
    const p=data.person;
    title=humanName(p);
    info=text(p.club||p.clubs?.join(' / '),p.scope_meet,shortDate(p.scope_date));
    href=profileLink(p.id,q);
    skater=p;
  } else if(kind==='competitions') {
    const {meet:m,archived}=data;
    title=m.name;
    const status=archived?t('Archived','Archives','已归档'):m.date<=dayKey(new Date(),m.timezone)
      ?t('In progress','En cours','进行中'):t('Upcoming','À venir','即将举行');
    info=text(range(m.date,m.end_date||m.end),m.location||m.place,m.province,status);
    href=meetLink(m.id,archived);
    glyph='calendar';
  } else {
    const {race:r,meet:m}=data.item||data;
    const entry=data.entry;
    const person=entry?.skater.person;
    const race=m.discipline==='LT'||r.format==='summary'?text(r.label,roundName(r.round)):text(raceTitle(r.label),r.distance && r.distance+' m',roundName(r.round));
    const link={event_id:m.id,race_id:r.id};
    href=raceLink(link,person?.id);
    title=person?humanName(person):race;
    info=text(person && race,m.name,m.location,raceDateText({...r,event_date:m.date,event_end_date:m.end_date}));
    skater=person; glyph='flag';
    if(entry) {
      const result=resultLabel(entry);
      extra='<strong class="us-time">'+esc(text(result.main,result.detail))+'</strong>';
    }
    const clip=replayClip(r.replay);
    if(clip) {
      const label=clip.verification==='screen'?t('Verified video','Vidéo vérifiée','已核实视频'):t('Unverified video','Vidéo non vérifiée','未核实视频');
      extra+=' <span class="us-video">'+icon('circle-play',16)+esc(label)+'</span>';
    }
  }
  return `<a class="us-row" data-focus="${compact?'suggest':'us'}-${kind}-${id}" href="${esc(href)}">
    ${skater?avatar(skater):icon(glyph,19)}<span><strong>${esc(title)}</strong> ${extra}<small>${esc(info)}</small></span>${icon('chevron-right',16)}</a>`;
}
function sections(groups,q,category,limit,compact=false) {
  const labels=names();
  const order=groups.results.length && !groups.skaters.length &&
    groups.results.every(({entry})=>entry.skater===groups.results[0].entry.skater)
    ? ['competitions','results','races','skaters'] : Object.keys(groups);
  return order.map(key=>{
    const items=groups[key];
    if(!items.length || (category!=='all' && category!==key)) return '';
    const more=category==='all' && items.length>limit;
    return `<section class="us-group">
      <div class="us-head"><h2>${labels[key]} <span>${items.length}</span></h2>
      ${more?`<a href="${esc(searchURL(q,key))}">${t('See all','Tout voir','查看全部')}${icon('chevron-right',14)}</a>`:''}</div>
      ${items.slice(0,limit).map((item,i)=>row(key,item,q,i,compact)).join('')}</section>`;
  }).join('');
}
export async function resultsView(root,{params},signal) {
  const q=(params.get('q')||'').trim();
  const labels=names();
  const category=params.get('category')||({skaters:'skaters',upcoming:'competitions',results:'competitions'}[params.get('kind')])||'all';
  const selected=Object.hasOwn(labels,category)?category:'all';
  const page=document.createElement('div');
  page.className='wrap page us-page';
  root.append(page);
  const title=`<h1 tabindex="-1">${heading()}${q?' <span>“'+esc(q)+'”</span>':''}</h1>`;
  if(!q) { page.innerHTML=title+'<p class="us-note">'+hint()+'</p>'; return; }
  page.innerHTML=loading();
  const {groups,warning}=await search(q);
  if(signal.aborted) return;
  if(params.get('kind')==='upcoming'||params.get('kind')==='results')
    groups.competitions=groups.competitions.filter(x=>x.archived===(params.get('kind')==='results'));
  let limit=selected==='all'?3:history.state?.searchLimit||30;
  const tabs=Object.entries(labels).map(([key,label])=>
    `<a href="${esc(searchURL(q,key))}" ${key===selected?'aria-current="page"':''}>${label}</a>`).join('');
  page.innerHTML=title+`<div class="us-tabs" role="navigation" aria-label="${heading()}">${tabs}</div>`+warning+
    '<div id="us-list"></div><p class="us-note">'+esc(text(t('Archive updated','Archives mises à jour','档案更新'),stamp(catalogue.updated,false)))+'</p>';
  const list=$('#us-list',page);
  function show() {
    list.innerHTML=sections(groups,q,selected,limit) || empty(noMatch(),hint());
    if(groups[selected]?.length>limit) {
      const btn=document.createElement('button');
      btn.className='btn secondary';
      btn.textContent=t('Show more','Voir plus','显示更多');
      btn.onclick=()=>{
        const old=limit;
        limit+=30;
        updateState({searchLimit:limit});
        show();
        $$('.us-row',list)[old]?.focus();
      };
      list.append(btn);
    }
  }
  show();
}

export function searchField() {
  const label=t('Search skaters, meets, races and results','Chercher des patineurs, compétitions, courses et résultats','搜索运动员、赛事、场次和成绩');
  return `<form id="universal" role="search" aria-label="${label}">
    <div class="us-field">${icon('search',19)}
    <input id="us-input" data-focus="nav-search" type="search" maxlength="140" autocomplete="off" enterkeyhint="search"
      aria-label="${label}" placeholder="${t('Search skaters, meets, races…','Patineurs, compétitions, courses…','搜索运动员、赛事、场次和成绩')}"
      aria-controls="us-popup" aria-expanded="false">
    <button type="button" id="us-close" hidden aria-label="${t('Close search','Fermer la recherche','关闭搜索')}">${icon('x',18)}</button></div>
    <div id="us-popup" hidden></div><span id="us-announcement" class="sr-only" role="status"></span></form>`;
}
let dispose;
export function bindSearch() {
  dispose?.();
  const form=$('#universal'), input=$('#us-input'), popup=$('#us-popup'), close=$('#us-close');
  let timer,sequence=0;
  const controller=new AbortController();
  const options={signal:controller.signal};
  dispose=()=>{controller.abort();clearTimeout(timer);};
  function hide() {
    clearTimeout(timer);
    sequence++;
    popup.hidden=close.hidden=true;
    $('#us-announcement').textContent='';
    input.setAttribute('aria-expanded','false');
  }
  function size() {
    if(!popup.hidden) popup.style.maxHeight=Math.max(120,(window.visualViewport?.height||innerHeight)-popup.getBoundingClientRect().top-12)+'px';
  }
  function historyMenu() {
    if(!historyItems().length) return '<p class="us-note">'+hint()+'</p>';
    return `<div class="us-head"><h2>${t('Recent searches','Recherches récentes','最近搜索')}</h2>
      <button type="button" data-clear>${t('Clear all','Tout effacer','全部清除')}</button></div>`+
      historyItems().map((q,i)=>`<div class="us-recent"><a href="${esc(searchURL(q))}" data-recent="${i}">${icon('clock',17)}${esc(q)}</a>
      <button type="button" data-remove="${i}" aria-label="${t('Remove','Supprimer','删除')} ${esc(q)}">${icon('x',16)}</button></div>`).join('');
  }
  function suggest() {
    clearTimeout(timer);
    const request=++sequence, q=input.value.trim();
    close.setAttribute('aria-label',input.value?t('Clear search','Effacer la recherche','清空搜索'):t('Close search','Fermer la recherche','关闭搜索'));
    input.setAttribute('aria-expanded','true');
    popup.hidden=close.hidden=false;
    popup.scrollTop=0;
    size();
    if(!q) { popup.innerHTML=historyMenu(); return; }
    popup.innerHTML='';
    popup.hidden=true;
    timer=setTimeout(async()=>{
      popup.hidden=false;
      size();
      const wait=setTimeout(()=>{
        if(request!==sequence)return;
        // The photo directory is ready before the larger race archive finishes downloading.
        const quick=matches(buildIndex(people,[],[],[],catalogue.activity),q);
        popup.innerHTML=sections(quick,q,'all',2,true)+loading();
      },180);
      const {groups,warning}=await search(q);
      clearTimeout(wait);
      if(request!==sequence) return;
      const focused=popup.contains(document.activeElement)?document.activeElement.getAttribute('data-focus'):'';
      const rows=sections(groups,q,'all',2,true);
      $('#us-announcement').textContent=rows?Object.entries(groups).filter(([,items])=>items.length)
        .map(([key,items])=>names()[key]+' '+items.length).join(', '):noMatch();
      popup.innerHTML=warning+(rows||'<p class="us-note" role="status">'+noMatch()+'. '+hint()+'</p>')+
        `<a class="us-all" href="${esc(searchURL(q))}">${t('View all results for','Tous les résultats pour','查看全部结果')} “${esc(q)}” ${icon('arrow-right',17)}</a>`;
      if(focused)popup.querySelector('[data-focus="'+CSS.escape(focused)+'"]')?.focus({preventScroll:true});
    },150);
  }
  form.onsubmit=e=>{
    e.preventDefault();
    const q=input.value.trim();
    if(!q) return suggest();
    save(recentWith(historyItems(),q));
    hide();
    input.blur();
    navigate(searchURL(q));
  };
  form.onclick=e=>{
    const link=e.target.closest('a');
    const remove=e.target.closest('[data-remove]');
    if(link) {
      const q=historyItems()[link.dataset.recent]||input.value.trim();
      if(link.dataset.focus) updateState({suggestionQuery:q});
      save(recentWith(historyItems(),q));
      hide();
    } else if(remove||e.target.closest('[data-clear]')) {
      save(remove?historyItems().filter((_,i)=>i!==Number(remove.dataset.remove)):[]);
      input.focus();
      suggest();
    } else if(e.target.closest('#us-close')) {
      if(input.value) { input.value=''; input.focus(); suggest(); }
      else { hide(); input.blur(); }
    }
  };
  input.onfocus=e=>{
    if(form.contains(e.relatedTarget) && !close.hidden) return;
    input.select();
    suggest();
  };
  input.onclick=()=>{if(close.hidden) suggest();};
  input.oninput=e=>{if(!e.isComposing) suggest();};
  input.oncompositionend=suggest;
  form.onkeydown=e=>{
    if(e.isComposing) return;
    if(e.key==='Escape') {
      e.preventDefault();
      input.focus();
      hide();
    } else if(['ArrowDown','ArrowUp'].includes(e.key)) {
      e.preventDefault();
      if(close.hidden) suggest();
      const nodes=[input,...$$('.us-row,.us-recent a,.us-all',popup)];
      const i=nodes.indexOf(document.activeElement);
      nodes[(i+(e.key==='ArrowDown'?1:-1)+nodes.length)%nodes.length].focus();
    }
  };
  for(const event of ['pointerdown','focusin']) document.addEventListener(event,e=>{
    if(!form.contains(e.target)) hide();
  },options);
  (window.visualViewport||window).addEventListener('resize',size,options);
  return (info,restore)=>{
    hide();
    const old=history.state;
    input.value=restore && old?.focus?.startsWith('suggest-') ? old.suggestionQuery||'' :
      info.section==='search'?info.params.get('q')||'':'';
  };
}
