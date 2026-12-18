import { searchField, bindSearch, resultsView } from './universal.mjs?v=activity1';
import { connectionsView,updateBell } from './community.mjs';
import { personalView } from './personal.mjs';
import { accountView } from './account.mjs';
import { account } from './ui.mjs';
import { loadAvatars } from './avatar.mjs';
let syncSearch;
import {
  $,
  $$,
  area,
  route,
  t,
  esc,
  icon,
  locale,
  prefs,
  toast,
  persist,
  listen,
  updateState,
  navigate,
  refresh,
  busy,
  empty,
  stamp,
  snapshot,
  dialog,
} from './ui.mjs';
import { profileView, searchView } from './profiles.mjs?v=activity1';
import { chartMemory } from './chart.mjs';
import { raceView, eventView } from './results.mjs?v=phase1b';
import { homeView, competitionsView, meetView, coverageDialog } from './discovery.mjs?v=typing1';
import { savedName, savedView, toggleSaved } from './saved.mjs';
import { paceTool } from './tools.mjs';
import { raceDayView, forgetDay, startRaceChecks } from './day.mjs?v=phase1b';
import { calendarUpdate, startCalendarChecks, restoreCalendarState } from './updates.mjs';

import { videoView } from './home.mjs?v=activity1';
import { exploreView } from './explore.mjs';
import { destination } from './navigation.mjs';

const nav = () => [
  ['home', '#/', t('Home', 'Accueil', '首页'), 'house'],
  ['races', '#/competitions', t('Races','Courses','赛事'), 'flag'],
  ['explore', '#/skaters', t('Explore','Explorer','探索'), 'compass'],
  ['me', '#/me', t('Me','Moi','我的'), 'circle-user-round'],
];
function subnav(info) {
  const [key, leaf] = destination(info);
  const links = {
    races: [
      ['competitions','#/competitions',t('Competitions','Compétitions','赛事日历')],
      ['race','#/race',t('Racing Tools','Outils de course','比赛工具')],
      ['results','#/competitions?view=results',t('Results','Résultats','成绩')],
    ],
    explore: [
      ['skaters','#/skaters',t('Skaters','Patineurs','运动员')],
      ['rankings','#/rankings',t('Rankings','Classements','排名')],
      ['compare','#/compare',t('Compare','Comparer','对比')],
      ['videos','#/videos',t('Videos','Vidéos','视频')],
    ],
    me: [
      ['me','#/me',t('Overview','Aperçu','概览')],
      ['performance','#/performance',t('Performance','Performance','表现')],
      ['connections','#/connections',t('Connections','Relations','联系')],
      ['saved','#/saved',savedName()],
      ['account','#/account',t('Account','Compte','账户')],

    ],
  }[key];
  const bar = $('#section-links');
  bar.classList.toggle('explore-links',key==='explore');
  bar.classList.toggle('me-links',key==='me');
  bar.hidden = !links;
  bar.replaceChildren();
  if (links) {
    bar.setAttribute('aria-label',nav().find(([id])=>id===key)[2]);
    bar.innerHTML = links.map(([id,href,label])=>
      `<a href="${href}" data-sub="${id}" data-focus="sub-${id}"${id===leaf?' aria-current="page"':''}>${id==='account'?icon('sliders-horizontal',18)+'<span class="sr-only">'+label+'</span>':label}</a>`
    ).join('');
  }
  return [key, info.section==='tools'?t('Pace calculator','Calculateur d’allure','配速计算'):links?.find(([id])=>id===leaf)?.[2]];
}
function shell() {
  document.documentElement.lang = locale();
  const help = t('Language', 'Langue', '语言');
  const skip = $('.skip');
  skip.textContent = t('Skip to content', 'Aller au contenu', '跳到正文');
  skip.onclick = (e) => {
    e.preventDefault();
    area().focus();
  };
  $('#site-header').innerHTML =
    `<div class="wrap topbar"><a class="brand" href="#/" aria-label="Skaterway · ${nav()[0][2]}"><img src="oval.svg" width="49" height="38" alt=""><span>Skaterway</span></a>
    <nav aria-label="${t('Main', 'Navigation principale', '主导航')}">
      ${nav()
        .map(
          ([key, href, title, glyph]) =>
            `<a data-section="${key}" data-focus="nav-${key}" href="${href}">${icon(glyph, 21)}<span>${title}</span></a>`,
        )
        .join('')}
    </nav>
    ${searchField()}
    <div class="header-tools">
      <a class="icon-btn co-bell" data-inbox href="#/connections?tab=alerts" aria-label="${t('Notifications','Notifications','通知')}">${icon('bell',20)}</a>
      <label class="language"><span class="sr-only">${help}</span>${icon('globe', 17)}
       <select id="language" aria-label="${help}" data-focus="language">
        <option lang="en" value="en" aria-label="EN · English">EN</option><option lang="fr" value="fr" aria-label="FR · Français">FR</option><option lang="zh-CN" value="zh" aria-label="中文 · 简体中文">中文</option>
       </select>${icon('chevron-down', 15)}
      </label>
    </div>
  </div><div role="navigation" id="section-links" class="wrap" hidden></div>`;
  syncSearch = bindSearch();
  $('#language').value = prefs.language;
  $('#language').onchange = (ev) => {
    const value = ev.target.value;
    if (value === prefs.language) return;
    remember(null, 'language');
    prefs.language = value;
    persist();
    shell();
    render(true);
  };
  $('#site-footer').innerHTML = `<div class="wrap footer-line">
      <span>Skaterway <span aria-hidden="true">·</span> ${t('Local preview', 'Aperçu local', '本地预览')}</span>
      <div><button type="button" data-pace>${t('Pace calculator', 'Calculateur d’allure', '配速计算')}</button>
      <button type="button" data-coverage>${t('Data sources', 'Sources', '数据来源')}</button></div></div>`;
}
let controller,
  lastPath = '',
  frame = 0;
function remember(link, key) {
  const el = link || document.activeElement;
  const x = el?.closest?.('[data-focus]')?.dataset.focus || '';
  const marker = key || x || el?.id || '';
  const selection =
    el instanceof HTMLInputElement && Number.isInteger(el.selectionStart)
      ? [el.selectionStart, el.selectionEnd, el.selectionDirection]
      : null;
  updateState({
    ...chartMemory(),
    y: window.scrollY,
    focus: marker,
    selection,
  });
}
function go(hash, state = {}) {
  if (!hash?.startsWith('#/')) return;
  if ($('#modal').open) $('#modal').close();
  if (location.hash === hash) {
    window.scrollTo(0, 0);
    return;
  }
  const parent = location.hash || '#/';
  history.pushState({ parent, ...state }, '', hash);
  render(false);
}
function errored(root) {
  root.innerHTML = `<div class="wrap page">${empty(
    t('This page is unavailable', 'Page indisponible', '此页暂不可用'),
    t(
      'Check the address or reload the saved results.',
      'Vérifiez le lien ou rechargez les résultats.',
      '请检查地址或重新加载已保存成绩。',
    ),
    `<div class="button-line"><button class="btn secondary" data-reload>${t('Try again', 'Réessayer', '重试')}</button><a href="#/" class="btn navy">${nav()[0][2]}</a></div>`,
    'file-question',
  )}</div>`;
}
async function render(restore = false) {
  controller?.abort();
  controller = new AbortController();
  const signal = controller.signal;
  const modal = $('#modal');
  if (modal.open) modal.close();
  if (location.hash.split('?')[0]==='#/training') history.replaceState({},'','#/me');
  const info = route(),
    { path, section } = info;
  const old = history.state || {};
  syncSearch(info,restore);
  const [navKey, sectionTitle] = subnav(info);
  lastPath = location.href;
  document.title = (sectionTitle || (section==='search' ? t('Search','Recherche','搜索') : nav()[0][2])) + ' · Skaterway';
  for (const a of $$('[data-section]'))
    if (a.dataset.section === navKey) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  document.body.dataset.view = section;
  if(['athlete','skaters','saved','rankings'].includes(section)||(section==='account'&&account)||(['me','performance'].includes(section)&&prefs.personal?.id))loadAvatars();
  const root = document.createElement('div');
  root.className = 'screen';
  const main = area();
  main.replaceChildren(root);
  let timer = setTimeout(() => {
    if (!root.childElementCount && !signal.aborted) root.innerHTML = busy(t('Loading…', 'Chargement…', '加载中…'));
  }, 190);
  try {
    if (section === 'home') {
      // Only Back needs the full feed before restoring a story's focus and scroll.
      const feedReady = homeView(root, info, signal);
      if (restore && (old.focus || old.y)) await feedReady;
    }
    else if (section === 'competitions') competitionsView(root, info, signal);
    else if (section === 'search') await resultsView(root, info, signal);
    else if (section === 'skaters') await searchView(root, info, signal);
    else if (section === 'compare'||section === 'rankings') await exploreView(root,info,signal);
    else if (section === 'videos') await videoView(root, info, signal);
    else if (section === 'athlete') await profileView(root, info, signal);
    else if (section === 'meet') meetView(root, info);
    else if (section === 'event') await eventView(root, info, signal);
    else if (section === 'race' && path.length === 3) await raceView(root, info, signal);
    else if (section === 'race' || section === 'day') await raceDayView(root, info, signal);
    else if (section === 'tools') {
      root.innerHTML=`<div class="wrap page"><h1 tabindex="-1">${sectionTitle}</h1>
        <p style="margin-top:8px;color:var(--muted)">${t('These pace estimates may differ from your actual lap times.', 'Ces estimations peuvent différer de vos temps au tour réels.', '配速仅供参考，实际单圈用时可能有所不同。')}</p>
        <section class="panel inset pace-page"><div id="tool-content"></div></section></div>`;
      paceTool(+info.params.get('distance')||500,+info.params.get('track')||111.12,root.querySelector('#tool-content'));
    }
    else if (section === 'me'||section === 'performance') await personalView(root,info,signal);
    else if (section === 'connections') await connectionsView(root,info,signal);
    else if (section === 'account') accountView(root, info, signal);
    else if (section === 'saved') await savedView(root, info, signal);
    else errored(root);
  } catch (err) {
    if (!signal.aborted) {
      errored(root);
      console.warn('Skaterway', err.message);
    }
  } finally {
    clearTimeout(timer);
  }
  if (signal.aborted) return;
  updateBell(signal);
  if (section === 'competitions') restoreCalendarState();
  lastPath = location.href;
  const target =
    restore && old.focus
      ? $$('[data-focus]').find((n) => n.dataset.focus === old.focus) || document.getElementById(old.focus)
      : null;
  const focus =
    target || $('h1', root) || main;
  focus.focus({ preventScroll: true });
  if (
    restore &&
    focus === target &&
    Array.isArray(old.selection) &&
    focus instanceof HTMLInputElement &&
    focus.selectionStart != null
  ) {
    focus.setSelectionRange(...old.selection);
  }
  function position() {
    if (signal.aborted) return;
    window.scrollTo({ top: restore ? old.y || 0 : 0, behavior: 'instant' });
  }
  position();
  if (info.params.get('watch') === '1' && !old.openedReplay) {
    const trigger = $('[data-watch-race]',root);
    trigger?.focus({preventScroll:true});
    if (trigger) {
      history.replaceState({...history.state, openedReplay:true},'',location.href);
      trigger.click();
    }
  }
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(position);
}
function activate() {
  history.scrollRestoration = 'manual';
  if (location.hash && !location.hash.startsWith('#/'))
    history.replaceState({}, '', location.hash === '#competitions' ? '#/competitions' : '#/');
  shell();
  window.addEventListener('skaterway-account', () => {
    shell();
    render(false);
  });
  window.addEventListener('storage', e => {
    if (account && (e.key === account.id || e.key === null)) location.reload();
  });
  const checkAlerts=()=>{
    if(account&&prefs.communityKey&&!document.hidden&&controller)updateBell(controller.signal);
  };
  document.addEventListener('visibilitychange',checkAlerts);
  setInterval(checkAlerts,60000);
  window.addEventListener('pageshow', e => {
    if (account && e.persisted) location.reload();
  });
  window.addEventListener('popstate', () => render(true));
  window.addEventListener('hashchange', () => {
    if (lastPath !== location.href) render(!!history.state?.focus);
  });
  window.addEventListener('skaterway-go', (e) => {
    remember();
    go(e.detail.hash, e.detail.state);
  });
  window.addEventListener('skaterway-refresh', () => {
    remember();
    render(true);
  });
  listen(document, 'click', 'a[href^="#/"]', (ev, link) => {
    if (
      ev.defaultPrevented ||
      ev.ctrlKey ||
      ev.metaKey ||
      ev.altKey ||
      ev.shiftKey ||
      ev.button > 0 ||
      link.getAttribute('target') === '_blank'
    )
      return;
    ev.preventDefault();
    const href = link.getAttribute('href');
    if (link.hasAttribute('data-back') && history.state?.parent) {
      history.back();
      return;
    }
    remember(link);
    go(href);
  });
  listen(document, 'click', '[data-save]', (_, btn) => toggleSaved(btn));
  listen(document, 'click', '[data-pace]', (_, btn) =>
    navigate('#/tools?distance='+(+btn.dataset.pace||500)+'&track='+(+btn.dataset.track||111.12)),
  );
  listen(document, 'click', '[data-coverage]', coverageDialog);
  listen(document, 'click', '[data-reload]', () => location.reload());
  listen(document, 'click', '[data-sync]', calendarUpdate);
  listen(document, 'click', '[data-forget]', (_, btn) => forgetDay(btn.dataset.forget));
  listen(document, 'click', '[data-close]', () => $('#modal').close());
  listen(document, 'click', '[data-copy]', async (_, btn) => {
    try {
      await navigator.clipboard.writeText(btn.dataset.copy);
      toast(t('Copied', 'Copié', '已复制'));
    } catch {
      dialog(
        t('Copy code', 'Copier le code', '复制代码'),
        `<input readonly value="${esc(btn.dataset.copy)}" autofocus>`,
      );
      $('#modal input').select();
    }
  });
  $('#modal').onclick = (e) => {
    const d = e.currentTarget;
    if (e.target !== d) return;
    const b = d.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) d.close();
  };
  render(!!history.state?.focus);
  startCalendarChecks();
  startRaceChecks();
}
activate();
