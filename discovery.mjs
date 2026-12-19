import {meetActions} from './meet-actions.mjs?v=phase1b';
import { startHome } from './home.mjs?v=activity1';
import {
  $,
  $$,
  t,
  esc,
  icon,
  prefs,
  text,
  shortDate,
  range,
  stamp,
  future,
  snapshot,
  archive,
  byMeet,
  meetLink,
  option,
  empty,
  url,
  setQuery,
  navigate,
  locale,
  updateState,
  disc,
  refresh,
  enc,
  dialog,
  external,
  back,
  saveControl,
  missing,
  toast,
} from './ui.mjs';
import { matchMeets, dayKey, addDays, validDay, registrationStatus, instant } from './race-model.mjs';
import { meetRows, provinces, levelName, registrationLabels, translated, translateLine } from './meet-rows.mjs';
import { deadlineLabel, meetCalendar } from './tools.mjs';
import { uniqueOptions } from './results.mjs?v=phase1b';
const strMeet = () => t('Competitions', 'Compétitions', '赛事');
const strProvince = () => t('Province or territory', 'Province ou territoire', '省或地区');
const strPace = () => t('Pace calculator', 'Calculateur d’allure', '配速计算');
const strRaceDay = () => t('Racing Tools', 'Outils de course', '比赛工具');
const strEmpty = () => t('No competitions found', 'Aucune compétition trouvée', '没有符合的赛事');
const noMeets = () =>
  empty(
    strEmpty(),
    t(
      'Try another province or date. Some regions have no published events in this calendar.',
      'Essayez une autre province ou date. Certaines régions n’ont aucune épreuve publiée dans ce calendrier.',
      '请尝试其他省区或日期。部分地区暂未收录公开赛事。',
    ),
    `<button class="btn secondary" data-all>${t('Clear filters','Effacer les filtres','清除筛选')}</button>`,
    'calendar-x',
  );
const strSource = () => t('Organizer', 'Organisateur', '主办方');
const strSchedule = () => t('Schedule', 'Horaire', '日程');
const strRegistration = () => t('Registration', 'Inscription', '报名');
const monthKey = (d) => d.slice(0, 7);
const moveMonth = (month, offset) => {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + offset, 1)).toISOString().slice(0, 7);
};
const monthName = (month) => shortDate(month + '-01', { month: 'long', day: undefined });
export function calendar(container, list, initial, selected, onDay, key = 'month', firstAllowed, lastAllowed) {
  const today = dayKey();
  const dates = list
      .map((m) => m.date)
      .filter(validDay)
      .sort(),
    ends = list
      .map((m) => m.end || m.end_date || m.date)
      .filter(validDay)
      .sort();
  const first = monthKey(firstAllowed || dates[0] || today),
    last = monthKey(lastAllowed || ends.at(-1) || today);
  let month = validDay(initial + '-01') ? initial : monthKey(selected || today);
  if (month > last) month = last;
  if (month < first) month = first;
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Date(Date.UTC(2026, 0, 4 + i))
      .toLocaleDateString(locale(), { weekday: 'short', timeZone: 'UTC' })
      .replace(/\.$/, ''),
  );
  function draw(restore) {
    const start = month + '-01';
    const lead = new Date(start + 'T00:00Z').getUTCDay();
    const n = new Date(moveMonth(month, 1) + '-01T00:00Z').getTime() - Date.parse(start + 'T00:00Z');
    const length = Math.round(n / 86400000);
    const cells = Array.from({ length: Math.ceil((lead + length) / 7) * 7 }, (_, i) => {
      const day = addDays(start, i - lead);
      const outside = monthKey(day) !== month;
      const count = list.filter((m) => m.date <= day && (m.end || m.end_date || m.date) >= day).length;
      const label = text(
        shortDate(day, { weekday: 'long' }),
        count ? t(count + ' competitions', count + ' compétitions', count + ' 场赛事') : '',
      );
      const inner = `<span>${+day.slice(8)}</span>${count && !outside ? `<i class="event-dots" aria-hidden="true">${'<i></i>'.repeat(Math.min(3, count))}</i>` : ''}`;
      return outside
        ? `<span class="outside" aria-hidden="true"></span>`
        : count
          ? `<button type="button" data-date="${day}" data-focus="date-${day}" class="date-cell has-races ${today === day ? 'today' : ''}" aria-label="${esc(label)}" ${today === day ? 'aria-current="date"' : ''} aria-pressed="${selected === day}">${inner}</button>`
          : `<span class="date-cell ${today === day ? 'today' : ''}" ${today === day ? 'aria-current="date"' : ''}>${inner}</span>`;
    }).join('');
    container.innerHTML = `<div class="cal-head">
       <h2 aria-live="polite">${esc(monthName(month))}</h2>
       <div><button type="button" class="icon-btn" aria-label="${t('Previous month', 'Mois précédent', '上个月')}" data-month="-1" ${month <= first ? 'disabled' : ''}>${icon('chevron-left', 19)}</button>
       <button type="button" class="icon-btn" aria-label="${t('Next month', 'Mois suivant', '下个月')}" data-month="1" ${month >= last ? 'disabled' : ''}>${icon('chevron-right', 19)}</button></div>
     </div>
     <div class="cal-grid">${weekdays.map((d) => `<span class="weekday">${esc(d)}</span>`).join('')}${cells}</div>
     <div class="cal-key"><span><i></i>${t('Competition day', 'Jour de compétition', '有比赛')}</span>
       ${selected ? `<button class="text-link" data-clear>${t('Clear date', 'Effacer la date', '清除日期')}</button>` : ''}
       ${!selected && month !== monthKey(today) && monthKey(today) >= first && monthKey(today) <= last ? `<button class="text-link" data-month="0">${t('Today', 'Aujourd’hui', '今天')}</button>` : ''}</div>`;
    if (restore)
      (
        $('[data-month="' + restore + '"]:not(:disabled)', container) ||
        $('[data-month]:not(:disabled)', container)
      )?.focus({ preventScroll: true });
  }
  container.onclick = (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    if (btn.hasAttribute('data-month')) {
      const move = +btn.dataset.month;
      month = move ? moveMonth(month, move) : monthKey(today);
      updateState({ [key]: month });
      draw(move || 1);
    } else if (btn.hasAttribute('data-clear')) onDay('');
    else if (btn.dataset.date) onDay(btn.dataset.date === selected ? '' : btn.dataset.date);
  };
  draw();
}
export function homeView(root, info, signal) {
  return startHome(root,signal);
}

export function competitionsView(root, { params }, signal) {
  const past = params.get('view') === 'results';
  const view = past ? 'results' : 'upcoming';
  const data = past ? archive : future().map(m=>({...m,discipline:m.discipline||'ST'}));
  const refreshLabel = t('Refresh calendar', 'Actualiser le calendrier', '更新日历');
  const title = past ? t('Results','Résultats','成绩') : t('Upcoming Competitions','Compétitions à venir','即将举行的赛事');
  const param = (key) => params.get(key) || '';
  const select = (name, label, options) => `<label>${label}<select name="${name}">${options}</select></label>`;
  const advanced = ['from', 'to', 'distance', 'status', 'level'].some((k) => param(k));
  const currentDay = validDay(param('day')) ? param('day') : '';
  const distances = [...new Set(data.flatMap((m) => m.distances || []))];
  const statuses = registrationLabels();
  const all = t('All', 'Tous', '全部');
  const p = param('province');
  root.innerHTML = `<div class="wrap page competition-index">
    <div class="heading-line"><h1 tabindex="-1">${title}</h1>
      ${!past ? `<button type="button" class="text-link" data-sync title="${refreshLabel}" aria-label="${refreshLabel}">${icon('refresh-cw', 17)}<span>${refreshLabel}</span></button>` : ''}</div>
      <form class="filters" role="search">
        <div class="filter-line"><label class="search-field grow"><span class="sr-only">${title}</span>${icon('search', 18)}
          <input type="search" name="q" maxlength="180" value="${esc(param('q'))}" autocomplete="off" placeholder="${past?t('Search past competitions','Compétitions passées','搜索历史赛事'):t('Search upcoming competitions', 'Rechercher une compétition à venir', '搜索即将举行的赛事')}"></label>
        <label><span class="sr-only">${strProvince()}</span><select name="province">${provinces(p)}</select></label>
        <label><span class="sr-only">${t('Track type','Type de piste','赛道类型')}</span><select name="discipline">${uniqueOptions(['ST','LT'],t('All tracks','Toute piste','全部赛道'),param('discipline'),disc)}</select></label>
        <button type="button" class="btn secondary" data-advanced aria-label="${t('Filters','Filtres','筛选')}" aria-expanded="${advanced}">${icon('sliders-horizontal', 17)} ${t('Filters', 'Filtres', '筛选')}</button>
        </div>
        <div class="advanced" ${advanced ? '' : 'hidden'}>
          <button type="button" class="btn secondary small-cal" data-popup-cal>${icon('calendar-days', 18)}${t('Choose date', 'Choisir une date', '选择日期')}</button>
          <label>${t('From', 'Du', '从')}<input type="date" name="from" value="${esc(param('from'))}"></label>
          <label>${t('To', 'Au', '至')}<input type="date" name="to" value="${esc(param('to'))}"></label>
          ${select(
            'distance',
            t('Distance', 'Distance', '距离'),
            uniqueOptions(distances, all, param('distance'), (v) => v + ' m'),
          )}
          ${
            select(
                  'level',
                  t('Level', 'Niveau', '级别'),
                  uniqueOptions(
                    data.map((m) => m.level),
                    all,
                    param('level'),
                    levelName,
                  ),
                ) +
                select(
                  'status',
                  strRegistration(),
                  option('', all) +
                    Object.entries(statuses)
                      .filter(([k]) => k !== 'lastClosed' || data.some((m) => registrationStatus(m) === k))
                      .map(([key, v]) => option(key, v, param('status')))
                      .join(''),
                )
          }
          <p class="filter-note">${t('Filters use published fields. A missing distance can hide a meet.', 'Les filtres utilisent les renseignements publiés. Une distance manquante peut exclure une compétition.', '筛选按已公布信息匹配。未列明距离的赛事可能被过滤。')}</p>
        </div>
        <div class="filter-summary"><span role="status"></span><button type="reset" class="text-link">${t('Clear filters', 'Effacer les filtres', '清除筛选')}</button></div>
      </form>
      <div class="browse-grid"><section><div id="meet-results"></div></section>
      <aside class="browsing-rail">
        <div class="calendar panel"></div>
        <div class="source-note">${icon('info', 16)}<div>${
          t('Upcoming meets cover Canadian short track. Results include both disciplines.', 'Les compétitions à venir couvrent la courte piste au Canada. Les résultats incluent les deux disciplines.', '预告涵盖加拿大短道赛事，成绩包括短道和大道。')
        } <button type="button" class="text-link" data-coverage>${t('Sources and coverage','Sources et couverture','来源与覆盖范围')}</button></div></div>
      </aside>
    </div>
  </div>`;
  const form = $('form', root),
    out = $('#meet-results', root),
    more = $('[data-advanced]', root),
    advancedFields = $('.advanced', form);
  let day = currentDay,
    filtered = [];
  const toggle = () => {
    advancedFields.hidden = !advancedFields.hidden;
    more.setAttribute('aria-expanded', String(!advancedFields.hidden));
  };
  more.onclick = toggle;
  const choose = (value) => {
    day = value;
    if (day) updateState({ browseMonth: monthKey(day) });
    draw();
    if ($('#modal')?.open) $('#modal').close();
    const target = $('[data-clear-day]', form) || $('.filter-summary span', form);
    target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  };
  const paint = (target) =>
    calendar(
      target,
      filtered,
      history.state?.browseMonth || monthKey(day || filtered[0]?.date || dayKey()),
      day,
      choose,
      'browseMonth',
      view === 'upcoming' ? dayKey() : undefined,
    );
  let pending, rendered;
  const rows = new Map();
  signal.addEventListener('abort', () => clearTimeout(pending), {once:true});
  function draw(typing = false) {
    clearTimeout(pending);
    pending = null;
    const filter = Object.fromEntries(new FormData(form));
    const other = document.querySelector(past?'[data-sub="competitions"]':'[data-sub="results"]');
    if(other) other.setAttribute('href',url('#/competitions',{...filter,day,view:past?'upcoming':'results',status:'',level:''}));
    setQuery({ ...filter, day,view });
    $('.filter-summary',form).hidden=!(day||Object.values(filter).some(Boolean));
    // Keep links and Back current immediately, but render only the latest input.
    if (typing && filter.q) pending = setTimeout(() => renderMatches(filter), 120);
    else renderMatches(filter);
  }
  function renderMatches(filter) {
    pending = null;
    const invalid = filter.from && filter.to && filter.to < filter.from;
    filtered = invalid ? [] : matchMeets(data, filter);
    const list = day ? matchMeets(filtered, { day }) : filtered;
    const label = invalid
      ? t(
          'Choose an end date on or after the start.',
          'La date de fin doit suivre le début.',
          '结束日期不得早于开始日期。',
        )
      : '';
    $('.filter-summary span', form).innerHTML =
      esc(label) +
      (day
        ? `<button type="button" class="pill-removable" data-clear-day>${esc(shortDate(day))}${icon('x', 14)}</button>`
        : '');
    if (day) $('[data-clear-day]', form).onclick = () => choose('');
    const signature = [view,day,...list.map(m=>m.id)].join('|');
    if (rendered !== signature) {
      rendered = signature;
      let last = '';
      out.innerHTML = list.length
        ? list
            .map((m, i) => {
              const header =
                monthKey(m.date) === last
                  ? ''
                  : (i ? '</div>' : '') +
                    `<h2 class="month-title">${esc(monthName(monthKey(m.date)))}</h2><div class="panel">`;
              last = monthKey(m.date);
              const saved = !!prefs.meets[(past?'event:':'meet:')+m.id];
              if (rows.get(m)?.saved !== saved) rows.set(m,{saved,html:meetRows([m],past)});
              return header + rows.get(m).html;
            })
            .join('') + '</div>'
        : noMeets();
    }
    paint($('.calendar', root));
  }
  $('[data-popup-cal]', form).onclick = () => {
    if (pending) draw();
    const d = dialog(
      t('Choose a competition day', 'Choisir un jour de compétition', '选择比赛日'),
      '<div class="calendar"></div>',
    );
    paint($('.calendar', d));
  };
  form.oninput = e => {
    if (e.isComposing) return;
    if(e.target.name==='q'){
      day='';
    }
    updateState({ browseMonth: null });
    draw(e.target.name==='q');
  };
  form.elements.q.oncompositionend = e => form.oninput(e);
  form.onreset = (e) => {
    e.preventDefault();
    for (const control of form.elements) if (control.name) control.value = '';
    day = '';
    updateState({ browseMonth: null });
    draw();
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    draw();
    $('a', out)?.focus();
  };
  out.onclick = (e) => {
    if (e.target.closest('[data-all]')) form.reset();
  };
  draw();
}
export function coverageDialog() {
  const all = snapshot.sources || [],
    list = future(),
    provinceCount = new Set(list.map((m) => m.province)).size;
  const count = list.filter((m) => m.registrations?.length).length;
  dialog(
    t('Calendar coverage', 'Couverture du calendrier', '日历覆盖范围'),
    `<div class="stack">
    <p>${esc(
      t(
        list.length +
          ' meets in ' +
          provinceCount +
          ' provinces or territories. ' +
          count +
          ' have entry links. Organizers may publish changes or other meets elsewhere.',
        list.length +
          ' compétitions dans ' +
          provinceCount +
          ' provinces ou territoires. ' +
          count +
          ' ont un lien d’inscription. D’autres annonces peuvent être publiées ailleurs.',
        '收录 ' +
          provinceCount +
          ' 个省区的 ' +
          list.length +
          ' 场赛事。其中 ' +
          count +
          ' 场提供报名链接。部分变更和其他赛事可能在别处公布。',
      ),
    )}</p>
    <div class="section-line"><small>${t('Calendar updated', 'Mise à jour', '日历更新于')} ${esc(stamp(snapshot.generated))}</small>
    <button type="button" class="text-link" data-sync>${icon('refresh-cw', 16)}${t('Refresh', 'Actualiser', '刷新')}</button></div>
    <div class="source-list">${all
      .map(
        (s) => `<div><strong>${esc(s.name)}</strong>
     <small>${esc(text(!s.available ? t('Unavailable', 'Indisponible', '不可用') : s.error ? t('Previous data', 'Données précédentes', '上次数据') : t('Checked', 'Vérifié', '已检查'), stamp(s.checked)))}</small></div>`,
      )
      .join('')}</div></div>`,
  );
}

function sourceText(s) {
  if (!s) return '';
  return text(
    s.source || s.name,
    s.stale ? t('Previous copy', 'Copie antérieure', '历史副本') : t('Checked', 'Vérifié', '已核对'),
    stamp(s.checked, false),
  );
}
function linkedEvidence(m) {
  const details = {
    purpose: t('Purpose', 'But', '目的'),
    eligibility: t('Entry rules', 'Conditions', '报名要求'),
    qualifying: t('Qualifying times', 'Temps de qualification', '达标时间'),
    level: t('Level', 'Niveau', '级别'),
    distances: t('Distances', 'Distances', '距离'),
    schedule: strSchedule(),
    divisions: t('Divisions', 'Divisions', '组别'),
    sportityCode: 'Sportity',
    sportityUrl: 'Sportity',
    streamUrl: t('Livestream', 'Webdiffusion', '直播'),
    scheduleUrl: strSchedule(),
    registrationMethod: strRegistration(),
    timezone: t('Time zone', 'Fuseau horaire', '时区'),
  };
  const grouped = new Map();
  function add(value, label = '') {
    if (!value?.url) return;
    const key = value.url + ' ' + value.checked + ' ' + value.stale;
    if (!grouped.has(key)) grouped.set(key, { ...value, labels: new Set() });
    if (label) grouped.get(key).labels.add(label);
  }
  for (const s of m.sources || []) add(s, strSource());
  for (const [key, src] of Object.entries(m.fieldSources || {})) if (details[key]) add(src, details[key]);
  for (const report of m.deadlineReports || []) add(report, deadlineLabel(report));
  for (const report of m.statusReports || []) add(report, registrationLabels()[report.status]);
  for (const check of m.registrationChecks || []) if (check.result === 'verified') add(check, strRegistration());
  const original = [];
  for (const k of ['purpose', 'eligibility', 'qualifying', 'registrationMethod']) {
    const translatedText = translated(m, k);
    if (m[k] && translatedText !== m[k]) original.push([k, 'en-CA', m[k]]);
    const fr = m.translations?.fr?.[k];
    if (fr && translatedText !== fr && m[k] !== fr) original.push([k, 'fr-CA', fr]);
  }
  const summary = !original.length
    ? ''
    : `<div class="source-summary">
    <h3>${t('Original summaries', 'Résumés d’origine', '原始摘要')}</h3>
    ${original.map(([k, lang, v]) => `<p><strong>${details[k]}</strong> <span lang="${lang}">${esc(v)}</span></p>`).join('')}</div>`;
  return `<details class="panel disclosure"><summary>${icon('file-text', 18)}${t('Sources and check dates', 'Sources et dates de vérification', '来源与核对日期')}${icon('chevron-down', 17)}</summary>
    <div class="source-list">${[...grouped.values()]
      .map(
        (s) => `<div>${external(s.url, [...s.labels].join(' · ') || strSource())}
    <small>${esc(sourceText(s))}</small></div>`,
      )
      .join('')}${summary}</div></details>`;
}
function signup(m) {
  const status = registrationStatus(m),
    closed = ['closed', 'lastClosed'].includes(status);
  const staleClosure = (m.statusReports || []).find((r) => r.status === 'closed' && r.stale);
  const deadlines = m.deadlineReports || [],
    official = m.sources?.[0];
  const instructions = closed ? '' : translated(m, 'registrationMethod');
  const guidance =
    status === 'lastClosed'
      ? text(
          t('Last reported closed', 'Fermeture signalée', '上次确认为已截止'),
          stamp(staleClosure?.checked),
          t('Check with the organizer.', 'Vérifiez auprès de l’organisateur.', '请向主办方确认。'),
        )
      : closed
        ? t(
            'Registration is closed. Contact the organizer about any changes.',
            'Les inscriptions sont closes. Adressez-vous à l’organisateur pour tout changement.',
            '报名已截止。变更请联系主办方。',
          )
        : t(
            'No verified entry link. Check the organizer’s page or ask your club.',
            'Aucun lien d’inscription vérifié. Consultez l’organisateur ou votre club.',
            '暂无已核实的报名链接。请查看主办方页面或咨询俱乐部。',
          );
  return `<section class="panel inset entry-box">
     <div class="section-line"><h2>${strRegistration()}</h2>
       ${status !== 'unknown' && status !== 'link' ? `<span class="status-flag ${status === 'closed' ? 'closed' : ''}">${registrationLabels()[status]}</span>` : ''}</div>
     <div class="deadlines">${
       deadlines.length
         ? deadlines
             .map((rep) => {
               const date = shortDate(rep.date, { weekday: 'short' }),
                 tz = rep.time ? rep.timezone || t('Zone unspecified', 'Fuseau non précisé', '时区未公布') : '';
               const moment = instant(rep.date, rep.time, rep.timezone);
               const over = moment ? Date.parse(moment) < Date.now() : rep.date < dayKey(new Date(), rep.timezone);
               return `<div><span>${esc(text(deadlineLabel(rep), rep.stale ? t('Previous', 'Précédente', '历史信息') : over ? t('Past', 'Passée', '已过') : ''))}</span>
         <strong>${esc(date)}</strong><small>${esc(rep.time ? text(rep.time, tz) : t('Time not specified', 'Heure non précisée', '具体时间未公布'))}</small></div>`;
             })
             .join('')
         : `<div><span>${t('Entry deadline', 'Fin des inscriptions', '报名截止')}</span><strong>${missing()}</strong></div>`
     }</div>
     ${instructions ? `<p>${esc(instructions)}</p>` : ''}
     ${
       !closed && m.registrations?.length
         ? m.registrations
             .map((link, i) =>
               external(
                 link,
                 t('Open registration', 'Inscription officielle', '打开报名页面') + (i ? ' ' + (i + 1) : ''),
                 'btn primary wide',
               ),
             )
             .join('')
         : `<p class="muted">${guidance}</p>${external(official?.url, t('Official information', 'Informations officielles', '官方信息'), 'btn secondary wide')}`
     }
     <details class="guide"><summary>${icon('book-open', 17)}${t('How to register', 'Comment s’inscrire', '如何报名')} ${icon('chevron-down', 17)}</summary>
       <ol><li>${t('Confirm the meet, division, requirements and deadline in the organizer’s notice.', 'Confirmez la compétition, la division, les critères et la date dans l’avis officiel.', '在竞赛通知中核对赛事、组别、报名要求及截止时间。')}</li>
       <li>${t('Use the official entry form or the club process specified in the notice. Choose the requested events and provide any qualifying times.', 'Utilisez le formulaire officiel ou suivez la procédure de votre club. Choisissez les épreuves et indiquez les temps demandés.', '使用官方表格或按俱乐部要求报名。选择项目并填写所需达标成绩。')}</li>
       <li>${t('Complete any payment with the organizer. Keep your confirmation. Saving a meet in Skaterway adds a reminder to For You and does not register you.', 'Payez les frais éventuels auprès de l’organisateur. Gardez votre confirmation. Enregistrer une compétition ajoute un rappel dans Pour vous et ne vous inscrit pas.', '在主办方页面完成所需缴费。请保留报名确认信息。收藏赛事会在“推荐”中添加提醒，不代表已报名。')}</li></ol>
     </details>
     <button class="btn secondary wide" data-calendar-export>${icon('calendar-plus', 19)}${t('Add to calendar', 'Ajouter au calendrier', '添加到日历')}</button>
     <small>${t('Google Calendar, Apple Calendar or Outlook', 'Google Agenda, Calendrier Apple ou Outlook', 'Google 日历、Apple 日历或 Outlook')}</small></section>`;
}
function sportityPanel(m) {
  const id = m.id;
  const day = prefs.links[id];
  const saved = day && prefs.days[day] && !prefs.days[day].hidden;
  const sportity =
    m.sportityUrl || (m.sportityCode ? 'https://webapp.sportity.com/channel/' + enc(m.sportityCode) : '');
  if(!sportity && !m.streamUrl)return '';
  return `<section class="panel inset sportity-info">
    <div class="section-line"><h2>${strRaceDay()}</h2>${icon('flag', 19)}</div>
    ${
      m.sportityCode
        ? `<div class="copy-code"><div><small>${t('Sportity code', 'Code Sportity', 'Sportity 代码')}</small><strong>${esc(m.sportityCode)}</strong></div>
     <button type="button" class="icon-btn" data-copy="${esc(m.sportityCode)}" aria-label="${t('Copy code', 'Copier le code', '复制代码')}">${icon('copy', 17)}</button></div>`
        : ''
    }
    <div class="stack-sm">
      ${external(sportity, t('Open Sportity', 'Ouvrir Sportity', '打开 Sportity'))}
      ${external(m.streamUrl, t('Livestream channel', 'Chaîne de diffusion', '直播频道'), 'text-link', 'video')}
    </div>
    ${!sportity || !m.streamUrl ? `<p class="muted">${esc(text(!sportity ? t('Sportity link unavailable', 'Lien Sportity non disponible', '暂无 Sportity 链接') : '', !m.streamUrl ? t('No published stream', 'Aucune diffusion publiée', '暂无已公布直播') : ''))}</p>` : ''}
    ${!sportity && !saved ? `<small>${t('You can enter a Sportity link or code from your club.', 'Vous pouvez saisir un lien ou un code Sportity fourni par votre club.', '可输入俱乐部提供的 Sportity 链接或代码。')}</small>` : ''}
    </section>`;
}
function meetFacts(m) {
  const mainSource = m.sources?.[0]?.url;
  const values = [
    [t('Purpose', 'But', '赛事目的'), translated(m, 'purpose')],
    [t('Level', 'Niveau', '级别'), levelName(m.level)],
    [t('Divisions', 'Divisions', '组别'), m.divisions?.map(translateLine).join(' · ')],
    [t('Distances', 'Distances', '距离'), m.distances?.map((x) => x + ' m').join(' · ')],
    [t('Entry requirements', 'Critères d’inscription', '报名要求'), translated(m, 'eligibility')],
    [t('Qualifying times', 'Temps de qualification', '达标成绩'), translated(m, 'qualifying')],
  ];
  return `<section class="panel inset facts">
   <div class="section-line"><h2>${t('Competition details', 'Détails de la compétition', '赛事详情')}</h2>${external(mainSource, strSource())}</div>
   <dl>${values
     .filter(([, val], i) => val || i >= 4)
     .map(
       ([key, v]) =>
         `<div><dt>${key}</dt><dd>${v ? esc(v) : `<span class="muted">${t('Check the organizer’s notice', 'Consulter l’avis officiel', '请查阅主办方通知')}</span>`}</dd></div>`,
     )
     .join('')}</dl>
   ${(m.requirements || []).map((u, i) => external(u, t('Competition notice', 'Avis de compétition', '竞赛通知') + (i ? ' ' + (i + 1) : ''), 'text-link', 'file-text')).join(' ')}
   </section>
   <section class="panel inset schedule">
    <div class="section-line"><h2>${strSchedule()}</h2>
      ${external(m.scheduleUrl, t('View schedule', 'Voir l’horaire', '查看日程'))}</div>
    ${
      m.schedule?.length
        ? `<ol>${m.schedule
            .map(
              (
                row,
              ) => `<li><div><strong>${esc(shortDate(row.date, { weekday: 'short', year: undefined }))}</strong><span>${esc(row.time)}</span></div>
      <span>${esc(translateLine(row.label))}</span></li>`,
            )
            .join('')}</ol>
      ${m.schedule.some((s) => s.time) ? `<small>${t('Venue time', 'Heure du site', '场馆当地时间')} ${esc(m.timezone || '')}</small>` : ''}`
        : `<p class="muted">${
            m.scheduleUrl
              ? t(
                  'See the organizer’s schedule for times.',
                  'Les heures figurent dans l’horaire officiel.',
                  '时间详见官方日程。',
                )
              : t(
                  'A detailed schedule is unavailable. Check the organizer before travelling.',
                  'L’horaire détaillé n’est pas disponible. Vérifiez auprès de l’organisateur avant de partir.',
                  '暂无详细日程。出发前请向主办方确认。',
                )
          }</p>`
    }
   </section>`;
}
export function meetView(root, { path }) {
  const m = byMeet.get(path[1]);
  if (!m) throw Error('Meet unavailable');
  const dayFirst =
    ['closed', 'lastClosed'].includes(registrationStatus(m)) ||
    m.date <= dayKey(new Date(), m.timezone);
  document.title = m.name + ' · Skaterway';
  const parent = history.state?.parent || '';
  const stale =
    m.sources?.some((s) => s.stale) ||
    m.statusReports?.some((s) => s.stale) ||
    Object.values(m.fieldSources || {}).some((v) => v.stale);
  root.innerHTML = `<article class="wrap page meet-page${dayFirst ? ' day-first' : ''}">
    ${back(parent.startsWith('#/day/') ? strRaceDay() : parent.startsWith('#/event/') ? t('Results','Résultats','成绩') : parent.startsWith('#/search') ? t('Search results', 'Résultats de recherche', '搜索结果') : parent.startsWith('#/saved') ? t('Saved', 'Favoris', '收藏') : parent === '#/' ? t('Home', 'Accueil', '主页') : strMeet(), '#/competitions')}
    <div class="heading-line"><div class="grow"><div class="kicker">${esc(text(disc(m.discipline||'ST'), levelName(m.level)))}</div>
    <h1 tabindex="-1">${esc(m.name)}</h1></div>${saveControl('meets', 'meet:' + m.id)}</div>
    <div class="metadata"><span>${icon('calendar-days', 17)}${esc(range(m.date, m.end))}</span><span>${icon('map-pin', 17)}${esc(text(m.place, m.province))}</span>
</div>
    ${meetActions({plan:m,view:"plan"})}
    ${stale ? `<p class="callout">${t('Some updates failed. Confirm these saved details with the organizer.', 'Certaines mises à jour ont échoué. Confirmez ces données auprès de l’organisateur.', '部分来源未能更新，请向主办方核实已保存信息。')}</p>` : ''}
    <div class="two-col meet-body"><div class="stack-lg meet-facts">${meetFacts(m)}${linkedEvidence(m)}</div>
     <aside class="stack-lg">${dayFirst ? sportityPanel(m) + signup(m) : signup(m) + sportityPanel(m)}</aside></div>
  </article>`;
  for (const button of $$('[data-calendar-export]', root)) button.onclick = () => meetCalendar(m);
}
