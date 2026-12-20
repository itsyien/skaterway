import {
  $,
  $$,
  t,
  esc,
  enc,
  icon,
  byId,
  people,
  catalogue,
  url,
  profileLink,
  raceLink,
  roundName,
  disc,
  stamp,
  shortDate,
  raceDateText,
  resultLabel,
  avatar,
  text,
  option,
  empty,
  back,
  loadProfile,
  setQuery,
  humanName,
  formatTime,
  updateState,

  prefs,
} from './ui.mjs';
import { normalise, compareActivity, sortedRaces, searchPeople, personalBests, graphTypes } from './athlete-model.mjs?v=activity1';
import { mountChart } from './chart.mjs';
import { videoRows } from './race-video.mjs';

export function athleteRow(person, q = '') {
  const meet = person.scope_meet ? text(person.scope_meet, shortDate(person.scope_date)) : '';
  const info = text(person.club || person.clubs?.join(' / '), meet);
  return `<a class="list-link athlete-row" href="${esc(profileLink(person.id, q))}" data-focus="skater-${esc(person.id)}">${avatar(person)}
      <span class="grow"><strong>${esc(humanName(person))}</strong>${info ? `<small>${esc(info)}</small>` : ''}</span>
      <span class="secondary-text">${Number(person.count) || 0} ${t('results', 'résultats', '项成绩')}</span>${icon('chevron-right', 18)}</a>`;
}

import {profileAvatar, editAvatar} from './avatar.mjs';
import {bindFollow} from './community.mjs';
import { provinceOf } from './explore-model.mjs';
import {ageGroups} from './opponents-model.mjs';
import {ageLabel,opponentView,opponentTitle,pbRow,skaterBests} from './opponents.mjs';
import { skaterFacts } from './universal.mjs?v=activity1';

export async function searchView(root,{params},signal){
  if(params.get('view')!=='all'&&!['q','age','gender','club'].some(k=>params.has(k)))return opponentView(root,signal);
  let facts,bests;
  const fields=[
    ['age',t('Age','Âge','年龄')],
    ['club',t('Club / Province','Club / Province','俱乐部 / 省份')],
    ['gender',t('Gender','Genre','性别')]
  ];
  root.innerHTML=`<div class="wrap page directory">
    <div class="heading-line"><h1 tabindex="-1">${t('All skaters','Tous les patineurs','全部选手')}</h1><a class="text-link" href="#/skaters">${opponentTitle()}${icon('arrow-right',16)}</a></div>
    <form class="searchbar" role="search">
      ${icon('search',21)}<input type="search" autocomplete="off" id="directory-query" value="${esc(params.get('q')||'')}" aria-label="${t('Skater or club','Patineur ou club','运动员或俱乐部')}" placeholder="${t('Skater or club','Patineur ou club','运动员或俱乐部')}">
      <button type="submit" class="btn primary">${t('Search','Chercher','搜索')}</button></form>
    <div class="directory-filters">${fields.map(([key,label])=>`<select name="${key}" aria-label="${label}" disabled>${option('',label,'')}</select>`).join('')}</div>
    <div class="result-summary" role="status"></div>
    <div id="directory-list"></div></div>`;
  const input=$('#directory-query',root),summary=$('.result-summary',root),results=$('#directory-list',root);
  const [age,club,gender]=$$('.directory-filters select',root);
  const clubs=p=>[...new Set([p.club,...(p.clubs||[])].filter(Boolean))];
  const names=[...new Set(people.flatMap(clubs))].sort((a,b)=>a.localeCompare(b));
  const provinces=[...new Set(names.map(provinceOf).filter(Boolean))].sort();
  function fill(select,options){
    select.insertAdjacentHTML('beforeend',options);
    const value=params.get(select.name);
    if(value&&[...select.options].some(o=>o.value===value))select.value=value;
    else if(value)select.add(new Option(t('Unavailable','Indisponible','不可用'),value,true,true));
    select.disabled=false;
  }
  fill(club,`<optgroup label="${t('Province','Province','省份')}">${provinces.map(v=>option('p:'+v,v)).join('')}</optgroup>
    <optgroup label="${t('Clubs','Clubs','俱乐部')}">${names.filter(v=>v!==provinceOf(v)).map(v=>option('c:'+v,v)).join('')}</optgroup>`);
  const ages=new Map();
  let limit=history.state?.limit||30,loading=true;
  function draw(){
    const q=input.value.trim();
    results.replaceChildren();
    summary.replaceChildren();
    if(loading&&(params.get('age')||params.get('gender'))){
      summary.textContent=t('Loading categories…','Chargement des catégories…','正在加载组别…');
      return;
    }
    const source=q?searchPeople(people,q,catalogue.activity):people.slice().sort((a,b)=>compareActivity(a,b,catalogue.activity));
    const matched=source.filter(p=>{
      const f=facts?.get(p.id);
      return (!age.value||[...f?.ages||[]].some(([season,v])=>v!=='conflict'&&season+':'+v===age.value))&&
        (!gender.value||(['F','M'].includes(gender.value)&&f?.gender===gender.value))&&
        (!club.value||clubs(p).some(c=>'c:'+c===club.value||provinceOf(c)&&'p:'+provinceOf(c)===club.value));
    });
    summary.textContent=text(t(matched.length+' skaters',matched.length+' patineurs',matched.length+' 位运动员'),
      age.value&&ages.get(age.value),club.value&&club.selectedOptions[0].textContent,
      (age.value||gender.value)&&t('Published race categories only','Catégories de course publiées','仅按已公布比赛组别'));
    results.innerHTML=matched.length?`<div class="panel op-list">${bests?`<div class="op-label">${t('Personal bests on record','Records personnels enregistrés','收录的个人最佳成绩')}</div>`:''}${matched.slice(0,limit).map(p=>bests?pbRow(p,bests.get(p.id)||[],q):athleteRow(p,q)).join('')}</div>
      ${matched.length>limit?`<button class="btn secondary show-more" data-more>${t('More skaters','Plus de patineurs','更多运动员')}</button>`:''}`:
      empty(t('No matching skaters','Aucun patineur trouvé','没有匹配的运动员'),'',`<a class="btn secondary" href="#/skaters?view=all">${t('Clear search','Réinitialiser','清空搜索')}</a>`);
  }
  function change(){
    limit=30;updateState({limit});
    setQuery({view:'all',q:input.value.trim(),club:club.value,...(loading?{}:{age:age.value,gender:gender.value})});
    draw();
  }
  input.oninput=change;
  $('.directory-filters',root).onchange=change;
  $('form',root).onsubmit=e=>{e.preventDefault();draw();$('a',results)?.focus()};
  results.onclick=e=>{
    if(!e.target.closest('[data-more]'))return;
    const old=limit;limit+=30;updateState({limit});draw();
    $$('a[data-focus]',results)[old]?.focus({preventScroll:true});
  };
  draw();
  try{
    [facts,bests]=await Promise.all([skaterFacts(),skaterBests()]);
  }catch{
    if(signal.aborted)return;
    $('.directory-filters',root).insertAdjacentHTML('afterend',`<p class="muted">${t('Age and gender unavailable. Reload to retry.','Âge et genre indisponibles. Rechargez la page.','年龄及性别不可用，请刷新。')}</p>`);
    return;
  }
  if(signal.aborted)return;
  for(const [key,pair] of ageGroups(facts))ages.set(key,ageLabel(pair));
  fill(age,[...ages].map(([k,v])=>option(k,v)).join(''));
  fill(gender,option('F',t('Female','Féminin','女子'))+option('M',t('Male','Masculin','男子')));
  loading=false;
  draw();
}

function historySection(rows, person, params) {
  const indexed = new Set(videoRows(rows));
  const events = new Map(sortedRaces(rows).map((r) => [r.event_id, text(r.event_name, r.season)]));
  const all = t('All meets', 'Compétitions', '全部赛事');
  const active = params.get('view') === 'videos';
  return `<section class="profile-history" id="history">
      <div class="history-top"><div class="tabs">
        <button type="button" data-history="all" aria-pressed="${!active}">${t('Race history', 'Historique', '比赛记录')} <span>${rows.length}</span></button>
        <button type="button" data-history="videos" aria-pressed="${active}">${icon('video', 17)}${t('Videos', 'Vidéos', '视频')} <span>${indexed.size}</span></button></div>
      <div class="field-row">
        <label><span class="sr-only">${all}</span><select name="competition">${option('', all)}${Array.from(events, ([id, title]) => option(id, title, params.get('competition'))).join('')}</select></label>
        <label><span class="sr-only">${t('Distance', 'Distance', '距离')}</span><select name="event">${option('', t('Distance', 'Distance', '全部距离'))}${graphTypes(
          rows,
        )
          .map((x) => option(x.key, text(disc(x.discipline), x.distance + ' m'), params.get('event')))
          .join('')}</select></label>
      </div></div>
      <div id="history-items"></div></section>`;
}
function personalBestList(bests, rows, id) {
  const disciplines = ['ST','LT'];
  const row = (discipline, distance, best) => {
    const title = `<span><strong>${distance} m</strong><small>${disc(discipline)}</small></span>`;
    if (!best) return `<div class="best-row best-missing" data-track="${discipline}">${title}<span>${t('No time','Aucun temps','暂无成绩')}</span></div>`;
    return `<a class="best-row" data-track="${discipline}" href="${esc(raceLink(best,id))}" data-focus="best-${discipline}-${distance}">
      ${title}<span class="numeric">${formatTime(best.time_ms)}</span>${icon('chevron-right',16)}</a>`;
  };
  const featured = disciplines.map(d => row(d,500,bests.find(r=>r.discipline===d && Number(r.distance)===500)));
  const other = disciplines.flatMap(d=>bests.filter(r=>r.discipline===d && Number(r.distance)!==500));
  const expanded = history.state?.bestDistances === id;
  const more = other.length ? `<details${expanded?' open':''}><summary>${t('Other distances','Autres distances','其他距离')} (${other.length})</summary>
    ${other.map(r=>row(r.discipline,Number(r.distance),r)).join('')}</details>` : '';
  const note = !bests.length && rows.some(r=>r.format==='summary')
    ? t('Personal bests require individual race results. Distance summaries are in the race history.', 'Les records exigent des résultats individuels. Les sommaires figurent dans l’historique.', '个人最佳仅采用个人项目成绩单。按距离汇总的成绩见比赛记录。')
    : t('Fastest recorded times. Track and timing conditions may differ.', 'Meilleurs temps enregistrés. Les conditions et le chronométrage peuvent varier.', '采用已收录的最快有效成绩。赛道与计时条件可能有所不同。');
  return `<div class="best-list">${featured.join('')}${more}</div><p class="small">${note}</p>`;
}

export async function profileView(root, { path, params }, signal, personal=null) {
  const person = byId.get(path[1]),
    q = params.get('q') || '';
  if (!person) throw new Error('not found');
  const profile = await loadProfile(person.id);
  if (signal.aborted) return;
  const rows = sortedRaces(profile.results),
    bests = personalBests(rows),
    videoSet = new Set(videoRows(rows));
  const name = humanName(person);
  if(!personal)document.title = name + ' · Skaterway';
  const previous = history.state?.parent || '';
  const fallback = q ? url('#/skaters', { q }) : '#/skaters';
  const subtitle = text(person.club || person.clubs?.join(' / '), person.scope_meet, shortDate(person.scope_date));
  const key=normalise(name);
  const related=people.filter(p=>p.id!==person.id&&normalise(humanName(p))===key)
    .sort((a,b)=>compareActivity(a,b,catalogue.activity)||b.count-a.count);
  const relatedList=related.length ? `<details class="panel inset">
    <summary>${t('Other profiles with this name','Autres profils du même nom','其他同名档案')} (${related.length})</summary>
    <p class="line-note">${t('These results are kept separate because the records may belong to different skaters.', 'Ces résultats sont séparés, car ils peuvent appartenir à des athlètes différents.', '这些成绩可能属于不同的运动员，因此分开列出。')}</p>
    ${related.map(p=>athleteRow(p,name)).join('')}</details>` : '';
  root.innerHTML = `<article class="wrap page profile">
    ${personal ? personal.heading : `${back(previous.startsWith('#/rankings') ? t('Rankings','Classements','排名') : previous.startsWith('#/compare') ? t('Compare','Comparer','对比') : previous.startsWith('#/race/') ? t('Back to race', 'Retour à la course', '返回比赛') : previous.startsWith('#/day/') ? t('Racing Tools', 'Outils de course', '比赛工具') : q ? t('Search results', 'Résultats de recherche', '搜索结果') : t('Skaters', 'Patineurs', '运动员'), fallback)}
    <div class="identity">${profileAvatar(person)}<div class="grow"><h1 tabindex="-1">${esc(name)}</h1>
      <div class="identity-desc">${esc(text(subtitle, t(rows.length + ' results', rows.length + ' résultats', rows.length + ' 项成绩')))}</div>
      <a class="text-link profile-account" href="${esc(url('#/account',{skater:person.id}))}">${prefs.personal?.id === person.id ? t('Linked to my account','Lié à mon compte','已关联我的账户') : t('Link to my account','Lier à mon compte','关联到我的账户')}</a></div>
      <div class="identity-actions"><a class="btn secondary" href="${esc(url('#/compare',{a:person.id}))}">${t('Compare','Comparer','对比')}</a>
        <button type="button" class="btn primary" data-follow></button></div></div>
    `}
    <div class="profile-top"><section id="performance-chart" class="panel chart" aria-labelledby="performance-title"></section>
      <section class="panel bests"><div class="row-heading"><h2>${t('Personal bests', 'Records personnels', '个人最佳')}</h2>${icon('medal', 20)}</div>
      ${personalBestList(bests,rows,person.id)}</section></div>
    ${personal?.milestones||''}
    ${relatedList}
    ${historySection(rows, person, params)}
    <p class="source-note small">${esc(text(t('Results last updated', 'Dernière mise à jour des résultats', '成绩更新时间'), stamp(catalogue.updated)))}</p>
    </article>`;
  const distances = $('.best-list details',root);
  if(distances) distances.ontoggle=()=>{
    if(!signal.aborted && distances.isConnected) updateState({bestDistances:distances.open ? person.id : null});
  };
  if(!personal){
    bindFollow(root,person.id);
    const edit=$('[data-edit-avatar]',root);
    if(edit)edit.onclick=()=>editAvatar(person);
  }
  const cleanup = mountChart($('#performance-chart', root), rows, person, params);
  signal.addEventListener('abort', cleanup, { once: true });
  const historyRoot = $('#history', root),
    list = $('#history-items', root);
  const event = $('[name="event"]', historyRoot),
    competition = $('[name="competition"]', historyRoot);
  let mode = params.get('view') === 'videos' ? 'videos' : 'all',
    limit = history.state?.rowsLimit || 20;
  function show() {
    for (const btn of $$('[data-history]', historyRoot))
      btn.setAttribute('aria-pressed', String(btn.dataset.history === mode));
    const visible = rows.filter(
      (r) =>
        (mode === 'all' || videoSet.has(r)) &&
        (!event.value || event.value === r.discipline + ':' + r.distance) &&
        (!competition.value || competition.value === r.event_id),
    );
    if (!visible.length) {
      list.innerHTML = empty(
        mode === 'videos'
          ? t('No indexed videos here', 'Aucune vidéo indexée', '没有已索引视频')
          : t('No matching races', 'Aucune course correspondante', '没有对应比赛'),
        t(
          'Try another distance or competition.',
          'Essayez une autre distance ou compétition.',
          '试试其他距离或赛事。',
        ),
        `<button class="btn secondary" data-reset>${t('Show all races', 'Toutes les courses', '查看全部比赛')}</button>`,
        mode === 'videos' ? 'video' : 'search',
      );
      return;
    }
    list.innerHTML = `<div class="panel list history-table">${visible
      .slice(0, limit)
      .map((row) => {
        const result = resultLabel(row),
          hasVideo = videoSet.has(row);
        const link = raceLink(row, person.id);
        return `<div class="history-line">
        <a href="${esc(link)}" class="history-main" data-focus="h-${esc(row.event_id)}-${esc(row.race_id)}">
        <span class="history-distance"><strong>${esc(row.distance)} m</strong><small>${disc(row.discipline)}</small></span>
        <span class="grow"><strong>${esc(row.event_name)}</strong><small>${esc(text(raceDateText(row), row.format==='summary' ? t('Distance summary','Sommaire par distance','按距离汇总') : roundName(row.round)))}</small></span>
        <span class="history-score"><b class="numeric">${esc(result.main)}</b><small>${esc(result.detail)}</small></span>
        ${icon('chevron-right', 17)}</a>
        ${hasVideo ? `<a class="video-shortcut" href="${esc(raceLink(row, person.id, { watch: 1 }))}" data-focus="v-${esc(row.event_id)}-${esc(row.race_id)}">${icon('circle-play', 18)}<span>${row.replay.verification === 'screen' ? t('Watch', 'Voir', '播放') : t('Unverified video', 'Vidéo non vérifiée', '未核实视频')}</span></a>` : ''}
        </div>`;
      })
      .join('')}</div>
    ${visible.length > limit ? `<button type="button" class="btn secondary show-more" data-more-races>${t('Show more races', 'Plus de courses', '查看更多比赛')} ${icon('chevron-down', 16)}</button>` : ''}`;
  }
  function change() {
    limit = 20;
    updateState({ rowsLimit: limit });
    setQuery({ event: event.value, competition: competition.value, view: mode === 'all' ? '' : mode });
    show();
  }
  historyRoot.onchange = change;
  historyRoot.onclick = (e) => {
    const hit = e.target.closest('button');
    if (!hit) return;
    if (hit.dataset.history) {
      mode = hit.dataset.history;
      change();
    }
    if (hit.hasAttribute('data-reset')) {
      event.value = competition.value = '';
      mode = 'all';
      change();
      $('[data-history="all"]', historyRoot).focus();
    }
    if (hit.hasAttribute('data-more-races')) {
      const old = limit;
      limit += 20;
      updateState({ rowsLimit: limit });
      show();
      $$('.history-main', list)[old]?.focus({ preventScroll: true });
    }
  };
  show();
}
