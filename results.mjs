import {raceTitle as syncedTitle} from './ui.mjs';
import {syncStrip,wireSuggestions,jumpLink} from './sync-race.mjs';
import {meetActions} from './meet-actions.mjs?v=phase1b';
import {
  $,
  $$,
  t,
  esc,
  icon,
  text,
  displayName,
  prefs,
  enc,
  option,
  shortDate,
  range,
  profileLink,
  raceLink,
  meetLink,
  stamp,
  resultLabel,
  roundName,
  saveControl,
  back,
  formatTime,
  hasValidTime,
  byId,
  loadEvent,
  disc,
  external,
  humanName,
  empty,
  avatar,
  setQuery,
  url,
  updateState,
  locale,
  raceDateText,
} from './ui.mjs';
import { normalise } from './athlete-model.mjs';
import { finishPanel, raceShortcuts, jumps } from './finish.mjs';
import { exactRace, sourceSegments, parseTime } from './race-model.mjs';
import { clipLabel, recording, scanButton, timestamp, wireRecording } from './recordings.mjs';
import { youtubeUrl, replayClip } from './race-video.mjs';

export function groupLabel(group = '') {
  const raw = String(group || '').trim().replace(/\b(female|male|feminin|masculin)\s+\1\b/gi, '$1');
  const style = raw.match(/\s*·\s*(Olympic Style|Mass Start|Group start)$/i);
  if (style) return text(groupLabel(raw.slice(0,style.index)), /^Olympic/i.test(style[1])
    ? t('Olympic style','Style olympique','奥运赛制') : t('Mass start','Départ groupé','集体出发'));
  const suffix = raw.match(/\s*(mixed genders|female|male|feminin|masculin)$/i);
  if (!suffix) return raw;
  const sex = /female|feminin/i.test(suffix[1])
    ? t('Women', 'Femmes', '女子')
    : /mixed/i.test(suffix[1])
      ? t('Mixed', 'Mixte', '混合')
      : t('Men', 'Hommes', '男子');
  let name = raw.slice(0, suffix.index).trim();
  if (!name || /^(men|women|hommes|femmes)$/.test(name)) return sex;
  name = name
    .toUpperCase()
    .replace(/^GROUP /, t('Group ', 'Groupe ', '组 '))
    .replace(/^OPEN$/, t('Open', 'Ouverte', '公开组'))
    .replace(/^ABILITY /, t('Ability ', 'Niveau ', '能力组 '));
  return text(name, sex);
}
export const timeText = (time, broadcast) => (broadcast ? formatTime(time).replace(/0$/, '') : formatTime(time));
const archivedLink = (m, r, a, extras) => raceLink({ event_id: m.id, race_id: r.id }, a, extras);
const raceOrder = (a, b) =>
  (a.date && b.date && a.date.localeCompare(b.date)) ||
  String(a.label).localeCompare(String(b.label), 'en', { numeric: true }) ||
  (a.program || 0) - (b.program || 0) ||
  a.id.localeCompare(b.id);
const clockGap = (diff, precision = 3) =>
  diff === 0 ? '±0' : (diff > 0 ? '+' : '−') + (Math.abs(diff) / 1000).toFixed(precision);
export function board(entries, focus, summary = false) {
  const first = !summary && entries.find((row) => Number(row.rank) === 1 && hasValidTime(row));
  return `<table class="standings"><thead><tr>
    <th scope="col">${t('Pl.', 'Rg', '名次')}</th>
    <th scope="col">${t('Skater', 'Patineur', '运动员')}</th><th scope="col" class="align-end">${t('Time', 'Temps', '用时')}</th>
    <th scope="col" class="align-end gap-col"${summary ? ' hidden' : ''}>${t('Gap', 'Écart', '差距')}</th>
    </tr></thead><tbody>${entries
      .map((row, i) => {
        const valid = hasValidTime(row),
          result = resultLabel(row),
          selected = row.athlete_id === focus;
        const gap =
          first && valid && row.rank && Number(row.rank) > 1 && row.time_ms >= first.time_ms
            ? clockGap(row.time_ms - first.time_ms)
            : '—';
        const name = esc(humanName(row));
        const link = row.athlete_id && byId.has(row.athlete_id);
        return `<tr data-entrant="${i}" class="${selected ? 'selected' : ''}">
        <td class="position">${esc(row.rank || '–')}</td>
        <th scope="row"><span class="entrant">${link ? `<a class="inline-link" href="${esc(profileLink(row.athlete_id))}" data-focus="entrant-${i}">${name}</a>` : name}${selected ? `<span class="sr-only"> ${t('Selected', 'Sélection', '已选中')}</span>` : ''}</span>
        ${row.club ? `<small>${esc(row.club)}</small>` : ''}</th>
        <td class="align-end"><span class="${valid || result.timedStatus ? 'numeric' : 'result-code'}">${esc(result.main)}</span>${valid ? '' : `<small>${esc(result.detail)}</small>`}</td>
        <td class="align-end gap-col"${summary ? ' hidden' : ''}>${esc(gap)}</td></tr>`;
      })
      .join('')}</tbody></table>`;
}
function splits(row, track) {
  if (row.splits?.length) return sourceSegments(row.splits, parseFloat(track));
  if (!row.broadcast?.observations?.length) return [];
  let total = 0;
  return row.broadcast.observations.map((p, i) => {
    total += p.time_ms;
    return {
      time: p.time_ms,
      total,
      at_ms: p.at_ms,
      kind: i || row.broadcast.opening_fraction === 1 ? 'lap' : 'opening',
      fraction: row.broadcast.opening_fraction,
    };
  });
}
function mountSplits(root, race, chosen) {
  const enabled = race.entries.filter(
    (p) => (p.splits?.length || p.broadcast?.observations?.length) && hasValidTime(p),
  );
  const title = t('Lap times', 'Temps par tour', '每圈用时');
  if (!enabled.length) {
    root.hidden = true;
    root.innerHTML = `<h2>${title}</h2><p class="muted">${t('No published splits or verified video splits are available for this race.', 'Aucun temps intermédiaire publié ou vérifié par vidéo pour cette course.', '本场暂无官方分段用时或已核实的视频分段数据。')}</p>`;
    return;
  }
  const index = enabled.findIndex((p) => chosen && p.athlete_id === chosen);
  const current = Math.max(0, index);
  const others = (i) => enabled.map((row, j) => (j === i ? '' : option(j, humanName(row)))).join('');
  root.innerHTML = `<div class="section-line"><h2>${title}</h2><span class="subtle" data-origin></span></div>
      ${chosen && index < 0 ? `<p class="muted">${t('No splits for the selected skater. Other recorded splits are shown below.', 'Aucun tour pour la sélection. Les autres temps disponibles figurent ci-dessous.', '所选运动员无分段数据。下方提供其他选手的分段数据。')}</p>` : ''}
      <div class="split-select">
      <label>${t('Skater', 'Patineur', '运动员')}<select id="split-person">${enabled.map((p, i) => option(i, humanName(p), current)).join('')}</select></label>
      ${enabled.length > 1 ? `<label>${t('Compare with', 'Comparer avec', '对比运动员')}<select id="compare-person">${option('', t('No comparison', 'Aucune comparaison', '无对比'))}${others(current)}</select></label>` : ''}</div>
      <div id="splits" aria-live="polite"></div>`;
  const primary = $('#split-person', root),
    secondary = $('#compare-person', root);
  function paint() {
    const row = enabled[+primary.value],
      source = !!row.broadcast && !row.splits;
    const data = splits(row, race.track);
    const other = secondary?.value ? enabled[+secondary.value] : null;
    const comparison = other ? splits(other, race.track) : [];
    const compare =
      other &&
      data.length === comparison.length &&
      data.every(
        (p, i) =>
          p.kind === comparison[i].kind &&
          p.metres === comparison[i].metres &&
          p.fraction === comparison[i].fraction,
      );
    $('[data-origin]', root).textContent = source
      ? t('Broadcast · Unofficial', 'Diffusion · Non officiel', '视频识别 · 非官方')
      : t('Published splits', 'Temps publiés', '官方分段成绩');
    const timeLabel = t('Split', 'Temps', '分段用时');
    const difference = data.at(-1).total - row.time_ms;
    let lap = 0;
    $('#splits', root).innerHTML = `<table class="split-table"><thead><tr>
      <th scope="col">${t('Segment', 'Segment', '分段')}</th><th scope="col">${timeLabel}</th>
      ${compare ? `<th scope="col">${t('Other', 'Autre', '对方')}</th><th scope="col">${t('Gap', 'Écart', '差距')}</th>` : `<th scope="col">${t('Total', 'Cumul', '累计')}</th>`}
      ${source ? `<th scope="col">${t('Video', 'Vidéo', '视频')}</th>` : ''}</tr></thead><tbody>
      ${data
        .map((p, i) => {
          const label =
            p.kind === 'opening'
              ? p.fraction === 0.5
                ? t('Half lap', 'Demi-tour', '半圈')
                : p.metres
                  ? p.metres + ' m'
                  : t('Start', 'Départ', '起步')
              : p.kind === 'lap'
                ? t('Lap ', 'Tour ', '第 ') + ++lap + t('', '', ' 圈')
                : p.metres + ' m';
          const at = Math.floor(p.at_ms / 1000);
          const href =
            source && at >= race.replay?.start && at < race.replay?.end
              ? youtubeUrl({ ...race.replay, start: at })
              : '';
          return `<tr data-segment><th scope="row">${esc(label)}${p.kind === 'interval' ? `<small>${t('Combined', 'Combiné', '合并计时')}</small>` : ''}</th>
          <td>${timeText(p.time, source)}</td>${compare ? `<td>${timeText(comparison[i].time, source)}</td><td>${clockGap(p.time - comparison[i].time, source ? 2 : 3)}</td>` : `<td>${timeText(p.total, source)}</td>`}
          ${source ? `<td>${href ? external(href, timestamp(at), 'time-link', 'play', text(t('Video', 'Vidéo', '视频'), humanName(row), label)) : '–'}</td>` : ''}</tr>`;
        })
        .join('')}</tbody></table>
      ${
        compare
          ? `<p class="muted">${esc(humanName(row))} − ${esc(humanName(other))} · ${t('Negative means faster on that segment.', 'Un écart négatif indique un segment plus rapide.', '负值表示该段更快。')}</p>`
          : other
            ? `<p class="muted">${t('The segment distances differ.', 'Les distances des segments diffèrent.', '两位选手的分段距离不同。')}</p>`
            : ''
      }
      ${
        source
          ? `<p class="muted">${t('Video links jump to the displayed split. The timing graphic can appear after the crossing.', 'Les liens mènent au chrono affiché, parfois après le passage.', '视频链接定位到计时字幕，字幕可能晚于实际过线时刻。')}</p>
      <div class="totals"><span>${t('Split sum', 'Cumul des tours', '分段总和')} <strong>${timeText(data.at(-1).total, true)}</strong></span><span>${t('Official finish', 'Temps officiel', '官方成绩')} <strong>${formatTime(row.time_ms)}</strong></span><span>${t('Difference', 'Écart', '相差')} ${clockGap(difference)} s</span></div>`
          : ''
      }`;
  }
  primary.onchange = () => {
    if (secondary)
      secondary.innerHTML =
        option('', t('No comparison', 'Aucune comparaison', '无对比')) + others(+primary.value);
    paint();
  };
  if (secondary) secondary.onchange = paint;
  paint();
}

export async function raceView(root, { path, params }, signal) {
  const [, eventId, id] = path,
    chosen = params.get('athlete') || '';
  const m = await loadEvent(eventId);
  if (signal.aborted) return;
  const r = exactRace(m, eventId, id, chosen);
  if (!r) throw Error('Race unavailable');
  const others = m.races
    .filter((rr) => rr.distance === r.distance && rr.id !== id && rr.group === r.group && rr.program === r.program)
    .sort((a, b) => Number(b.round === r.round) - Number(a.round === r.round) || raceOrder(a, b))
    .slice(0, 5);
  const lt = m.discipline === 'LT',
    selected = r.entries.find((p) => p.athlete_id === chosen);
  const title = lt ? r.label : text(r.distance + ' m', roundName(r.round));
  const titleParts = title.toLowerCase().split(/\s*·\s*/);
  const hasPart = v => v && titleParts.includes(String(v).trim().toLowerCase());
  const pairStandings = lt && r.format !== 'mass-start';
  const context = esc(
    text(
      lt && !hasPart(r.round) && roundName(r.round),
      !hasPart(r.group) && groupLabel(r.group),
      r.program ? t('Program ', 'Programme ', '赛程 ') + r.program : '',
      r.track && r.track !== 'unknown' ? r.track.replace(/m$/, ' m') : '',
    ),
  );
  const summary = r.format === 'summary', source = selected?.source || r.source || m.source;
  const parent = history.state?.parent || '';
  document.title = title + ' · ' + m.name + ' · Skaterway';
  const fallback = selected ? profileLink(chosen) : meetLink(m.id, true);
  const backText = parent.startsWith('#/rankings') ? t('Rankings','Classements','排名') : parent.startsWith('#/compare') ? t('Compare','Comparer','对比') : parent.startsWith('#/race?event=') ? t('My races','Mes courses','我的比赛') : parent.startsWith('#/search')
    ? t('Search results', 'Résultats de recherche', '搜索结果')
    : parent.startsWith('#/videos')
    ? t('Videos', 'Vidéos', '视频')
    : parent.startsWith('#/event/')
    ? t('Competition results', 'Résultats de la compétition', '赛事成绩')
    : parent === '#/race' || parent.startsWith('#/race?') || parent.startsWith('#/day/')
      ? t('Racing Tools', 'Outils de course', '比赛工具')
      : parent.startsWith('#/saved')
        ? t('Saved', 'Favoris', '收藏')
        : parent.startsWith('#/race/')
          ? t('Previous race', 'Course précédente', '上一场')
          : selected
            ? humanName(selected)
            : t('Competition results', 'Résultats de la compétition', '赛事成绩');
  const date = raceDateText({ ...r, event_date: m.date, event_end_date: m.end_date });
  root.innerHTML = `<article class="wrap page race-detail${m.rev?' sw-live-race':''}">
    ${back(backText, fallback)}
    <div class="race-heading"><div class="grow">
      <a class="kicker venue-link" href="${esc(meetLink(m.id, true))}">${esc(m.name)}${icon('chevron-right', 17)}</a>
      <h1 tabindex="-1">${esc(title)}</h1><div class="race-context">${context}</div>
      ${lt||summary?'':m.rev?'<span class="sw-code">'+esc(syncedTitle(r.label))+'</span>':`<details class="code-detail"><summary>${t('Race code','Code de course','场次代码')}</summary>${esc(r.label)}</details>`}
      <div class="metadata"><span>${icon('map-pin', 16)} ${esc(text(m.location, m.province, disc(m.discipline)))}</span><span>${icon('calendar-days', 16)}${esc(date)}</span></div>
    </div>${raceShortcuts(r, m.id)}</div>
    ${syncStrip(m,r)}
    <div class="race-content stack-lg">
      <div class="stack-lg">
        <section class="panel">
          <div class="section-line inset"><h2>${summary ? t('Results by distance','Résultats par distance','按距离汇总的成绩') : pairStandings ? t('Group standings', 'Classement du groupe', '分组排名') : t('Race results', 'Résultats', '本场成绩')}</h2>
              ${external(source, r.source ? t('Source sheet', 'Feuille source', '原始成绩单') : t('Organizer', 'Organisateur', '主办方'))}</div>
          ${summary ? `<p class="inset line-note">${t("These results can include different heats. Any places shown are from the organizer’s results.", "Ces résultats peuvent regrouper plusieurs courses. Les places affichées proviennent des résultats de l’organisateur.", "此处可能包含不同场次，名次来自主办方的成绩单。")}</p>` : pairStandings ? `<p class="inset line-note">${t('These skaters are in the same standings. They may have skated in different pairs.', 'Ces patineurs figurent au même classement et peuvent avoir couru dans des paires différentes.', '以下是同组排名，选手可能分属不同出发组。')}</p>` : ''}
          ${board(summary && selected ? [selected, ...r.entries.filter(x=>x!==selected)] : r.entries, chosen, summary)}
        </section>
        <section id="lap-section" class="panel inset"></section>
      </div>
      <details class="race-more panel">
        <summary>${t('More race details','Plus de détails sur la course','更多比赛详情')}${icon('chevron-down',19)}</summary>
        <div class="stack-lg inset">
        ${summary ? '' : finishPanel(r.entries, selected)}
        ${summary||m.rev&&!r.replay?'':recording(m, r)}
        ${
          others.length
            ? `<section class="panel">
          <h2 class="inset">${t('Other races', 'Autres courses', '其他场次')}</h2>${others
            .map(
              (
                rr,
              ) => `<a class="list-link" href="${esc(archivedLink(m, rr))}"><strong class="grow">${esc(lt ? rr.label : text(rr.distance+' m', groupLabel(rr.group), rr.entries.slice(0,2).map(humanName).join(', ')))}</strong>
            <span class="muted">${esc(roundName(rr.round))}</span>${icon('chevron-right', 16)}</a>`,
            )
            .join('')}
          <a class="more-link" href="${esc(meetLink(m.id, true))}">${t('All results', 'Tous les résultats', '全部成绩')} ${icon('arrow-right', 16)}</a></section>`
            : ''
        }
        <button class="plain-action" data-pace="${esc(r.distance)}" data-track="${parseFloat(r.track) || 111.12}">${icon('calculator', 19)}${t('Pace calculator', 'Calculateur d’allure', '配速计算')}${icon('chevron-right', 16)}</button>
        </div>
      </details>
    </div>
  </article>`;
  jumps(root);
  if (summary) { $('#lap-section',root).hidden = true; return; }
  mountSplits($('#lap-section', root), r, chosen);
  wireRecording(root, m, r, signal);
  wireSuggestions(root,m,r,signal).catch(()=>{});
}
export function uniqueOptions(vals, label, chosen, format = (v) => v) {
  return (
    option('', label, chosen) +
    [...new Set(vals.filter((v) => v || v === 0))]
      .sort((a, b) => String(a).localeCompare(String(b), locale(), { numeric: true }))
      .map((v) => option(v, format(v), chosen))
      .join('')
  );
}
export function raceFilters(races, params, day = false) {
  const q = params.get('q') || '';
  const choices = (key, text, list, fmt) =>
    `<label>${esc(text)}<select name="${key}">${uniqueOptions(list, t('All', 'Tous', '全部'), params.get(key), fmt)}</select></label>`;
  const field = (name, label, placeholder, inputmode = 'decimal') =>
    `<label>${label}<input name="${name}" value="${esc(params.get(name))}" maxlength="12" inputmode="${inputmode}" placeholder="${esc(placeholder)}"></label>`;
  const advanced = ['heat','group', 'track', 'date', 'min', 'max', 'slow', 'fast', 'club', 'program'];
  return `<form class="race-filters filters" role="search">
    <div class="filter-line">
      <label class="search-field grow"><span class="sr-only">${t('Search races', 'Chercher une course', '搜索场次')}</span>${icon('search', 18)}<input type="search" autocomplete="off" name="q" value="${esc(q)}" placeholder="${t('Name, bib, club or race', 'Nom, dossard, club ou course', '姓名、号码、俱乐部或场次')}"></label>
      <label><span class="sr-only">${t('Distance', 'Distance', '距离')}</span><select name="distance">${uniqueOptions(
        races.map((r) => r.distance),
        t('Distance', 'Distance', '全部距离'),
        params.get('distance'),
        (v) => v + ' m',
      )}</select></label>
      <label><span class="sr-only">${t('Round', 'Ronde', '轮次')}</span><select name="round">${uniqueOptions(
        races.map((r) => r.round || r.stage),
        t('Round', 'Ronde', '全部轮次'),
        params.get('round'),
        roundName,
      )}</select></label>
      <button class="btn secondary" type="button" aria-label="${t('Filters', 'Filtres', '筛选')}" data-advanced aria-expanded="${advanced.some((k) => params.has(k))}">${icon('sliders-horizontal', 17)}${t('Filters', 'Filtres', '筛选')}</button>
    </div>
    <div class="advanced" ${advanced.some((k) => params.has(k)) ? '' : 'hidden'}>
      ${choices('heat',t('Race code','Code de course','场次代码'),races.map(r=>r.label))}
      ${choices(
        'group',
        t('Division', 'Division', '组别'),
        races.map((r) => r.group),
        groupLabel,
      )}
      ${choices(
        'track',
        t('Track length', 'Piste', '赛道长度'),
        races.map((r) => (r.track_m ? String(r.track_m) + 'm' : r.track)),
        (v) => (v === 'unknown' ? t('Unknown', 'Inconnue', '未知') : v),
      )}
      ${choices(
        'date',
        t('Day', 'Jour', '日期'),
        races.map((r) => r.date),
        (d) => shortDate(d),
      )}
      ${choices(
        'program',
        t('Program', 'Programme', '赛程'),
        races.map((r) => r.program),
      )}
      <label>${t('Club', 'Club', '俱乐部')}<input name="club" value="${esc(params.get('club'))}" type="search" maxlength="100"></label>
      ${field('min', t('Time from', 'Temps min.', '最短用时'), '42.000', 'text')}${field('max', t('Time to', 'Temps max.', '最长用时'), '1:30.0', 'text')}
      ${field('slow', t('Min km/h', 'Min. km/h', '最低千米/时'), '30')}${field('fast', t('Max km/h', 'Max. km/h', '最高千米/时'), '45')}
      <p class="filter-note">${day ? t('Time and speed refer to one skater’s published result or same-distance saved time.', 'Le temps et la vitesse concernent le résultat publié ou enregistré sur la même distance d’un même patineur.', '时间和速度按同一选手的公布成绩或同距离已保存成绩筛选。') : t('Time and average speed must match the same result. Use seconds or m:ss.', 'Le temps et la vitesse moyenne doivent correspondre au même résultat. Format en secondes ou m:ss.', '时间和平均速度须符合同一成绩。输入秒数或分:秒。')}</p>
    </div>
    <div class="filter-summary"><span role="status"></span><button class="text-link" type="reset">${t('Clear filters', 'Effacer les filtres', '清除筛选')}</button></div></form>`;
}
export function raceQuery(values) {
  const q = normalise(values.q),
    club = normalise(values.club);
  const speed = (x) => (x && /^\d{1,3}(?:[.,]\d{1,3})?$/.test(x) ? +x.replace(',', '.') : null);
  const min = parseTime(values.min),
    max = parseTime(values.max),
    slow = speed(values.slow),
    fast = speed(values.fast);
  const invalid =
    (values.min && !min) ||
    (values.max && !max) ||
    (values.slow && !slow) ||
    (values.fast && !fast) ||
    (min && max && min > max) ||
    (slow && fast && slow > fast);
  const timed = !!(min || max || slow || fast);
  function eligible(r) {
    if (invalid) return false;
    const track = r.track_m ? String(r.track_m) + 'm' : r.track;
    const same = (key, v) => !values[key] || values[key] === String(v);
    return (
      same('heat',r.label) &&
      same('distance', r.distance) &&
      same('group', r.group) &&
      same('round', r.round || r.stage) &&
      same('date', r.date) &&
      same('track', track) &&
      same('program', r.program)
    );
  }
  function match(r, p) {
    if (club && !normalise(p.club).includes(club)) return false;
    if (q) {
      const blob = normalise(
        [p.name, p.club, p.bib, r.label, r.group, r.round, r.stage].filter(Boolean).join(' '),
      );
      if (!q.split(' ').every((token) => blob.includes(token))) return false;
    }
    if (!timed) return true;
    const ms = hasValidTime(p) ? p.time_ms : r.status === 'start' ? p.best?.time_ms : null;
    if (!(ms > 0)) return false;
    const v = (r.distance * 3600) / ms;
    return (!min || min <= ms) && (!max || max >= ms) && (!slow || v >= slow) && (!fast || v <= fast);
  }
  return { invalid, timed, eligible, match, active: !!(q || club || timed) };
}
export function wireFilters(root, draw) {
  const form = $('.race-filters', root),
    button = $('[data-advanced]', form),
    options = $('.advanced', form);
  for (const field of form.elements) if (field.name) field.dataset.focus = 'race-filter-' + field.name;
  button.dataset.focus = 'race-filter-toggle';
  button.onclick = () => {
    options.hidden = !options.hidden;
    button.setAttribute('aria-expanded', String(!options.hidden));
    updateState({ expanded: !options.hidden });
  };
  function recalc() {
    const values = Object.fromEntries(new FormData(form));
    setQuery(values);
    updateState({ expanded: !options.hidden });
    draw(values, raceQuery(values));
  }
  form.oninput = recalc;
  form.onsubmit = (e) => {
    e.preventDefault();
    recalc();
  };
  form.onreset = (e) => {
    e.preventDefault();
    for (const control of form.elements) if (control.name) control.value = '';
    recalc();
  };
  if (history.state?.expanded && options.hidden) button.click();
  return recalc;
}

export const invalidRange = () =>
  t('Check the time and speed ranges.', 'Vérifiez les plages de temps et de vitesse.', '请检查用时与速度范围。');
export const noRaces = () =>
  empty(
    t('No matching races', 'Aucune course correspondante', '没有符合的场次'),
    t(
      'Try another name, distance or round.',
      'Essayez un autre nom, une autre distance ou une autre ronde.',
      '请尝试其他姓名、距离或轮次。',
    ),
  );
export async function eventView(root, { path, params }, signal) {
  const m = await loadEvent(path[1]);
  if (signal.aborted) return;
  const races = [...m.races].sort(raceOrder);
  let mode = params.get('view') === 'videos' ? 'videos' : 'all';
  const lt = m.discipline === 'LT',
    videoTotal = races.filter((r) => r.marker||replayClip(r.replay)).length;
  document.title = m.name + ' · Skaterway';
  const parent = history.state?.parent || '';
  root.innerHTML = `<article class="wrap page event-detail">
    ${back(parent.startsWith('#/meet/') ? t('Meet details','Détails','赛事详情') : parent.startsWith('#/race?event=') ? t('My races','Mes courses','我的比赛') : parent.startsWith('#/competitions') && new URLSearchParams(parent.split('?')[1]).get('view')==='results' ? t('Results','Résultats','成绩') : parent.startsWith('#/search') ? t('Search results', 'Résultats de recherche', '搜索结果') : parent.startsWith('#/race/') ? t('Back to race', 'Retour à la course', '返回比赛') : parent.startsWith('#/day/') ? t('Racing Tools', 'Outils de course', '比赛工具') : parent.startsWith('#/saved') ? t('Saved', 'Favoris', '收藏') : t('Competitions', 'Compétitions', '赛事'), '#/competitions?view=results')}
    <div class="heading-line"><div class="grow">
      <div class="kicker">${disc(m.discipline)} · ${esc(m.season)}</div><h1 tabindex="-1">${esc(m.name)}</h1></div>
      ${saveControl('meets', 'event:' + m.id)}</div>
    <div class="metadata">
      <span>${icon('map-pin', 16)} ${esc(text(m.location, m.province))}</span>
      <span>${icon('calendar-days', 16)}${esc(range(m.date, m.end_date))}</span>
      ${external(m.index_source || m.source, t('Organizer', 'Organisateur', '主办方'))}
      ${!lt&&!m.rev ? scanButton() : ''}</div>
    ${meetActions({event:m,view:'review'})}
    ${syncStrip(m)}
    <div data-job></div>
    ${m.coverage !== 'complete' ? `<p class="source-note">${icon('info', 16)}${t('This archive may be missing races. Check the organizer for the full results.', 'Certaines courses peuvent manquer. Consultez les résultats de l’organisateur.', '归档可能缺少部分场次。请向主办方查询完整成绩。')}</p>` : ''}
    <div class="tabs view-tabs">
     <button type="button" data-view="all" aria-pressed="${mode === 'all'}">${t('Results', 'Résultats', '成绩')} <span>${races.length}</span></button>
     ${videoTotal ? `<button type="button" data-view="videos" aria-pressed="${mode === 'videos'}">${icon('video', 17)}${t('Videos', 'Vidéos', '视频')} <span>${videoTotal}</span></button>` : ''}</div>
    ${raceFilters(races, params)}
    <div class="event-races"></div></article>`;
  const rows = $('.event-races', root);
  const recalc = wireFilters(root, (values, query) => {
    const list = races
      .map((r) => ({
        r,
        matched:
          query.eligible(r) && (mode === 'all' || r.marker || replayClip(r.replay))
            ? r.entries.filter((p) => query.match(r, p))
            : [],
      }))
      .filter((o) => o.matched.length > 0);
    $('.filter-summary [role=status]', root).textContent = query.invalid
      ? invalidRange()
      : races.every(r=>r.format==='summary') ? t(list.length+' result sheets',list.length+' feuilles de résultats',list.length+' 份成绩单') : t(list.length + ' races', list.length + ' courses', list.length + ' 场比赛');
    rows.innerHTML = list.length
      ? `<div class="panel">${list
          .map(({ r, matched }) => {
            const selected = query.active && matched.length === 1 ? matched[0].athlete_id : '';
            const winner = !query.active && r.format !== 'summary'
              ? r.entries.find((row) => Number(row.rank) === 1 && hasValidTime(row))
              : null;
            const subtitle = query.active
              ? matched.slice(0, 3).map(humanName).join(', ') +
                (matched.length > 3 ? ' +' + (matched.length - 3) : '')
              : winner
                ? text(humanName(winner), formatTime(winner.time_ms))
                : '';
            const title = lt ? r.label : r.distance+' m';
            return `<div class="result-row">
        <a class="history-main" data-focus="archive-${esc(r.id)}" href="${esc(archivedLink(m, r, selected))}">
        <span class="race-no">${esc(title)}</span><span class="grow"><strong>${esc(text(roundName(r.round), groupLabel(r.group)) || disc(m.discipline))}</strong>
        <small>${esc(text(r.date_precision==='event' ? '' : shortDate(r.date), r.program ? t('Program ', 'Programme ', '赛程 ') + r.program : '', subtitle))}</small></span>
        <span class="counter">${icon('users', 14)}${r.entries.length}</span>${icon('chevron-right', 16)}</a>
        ${
          r.marker ? jumpLink(r) : replayClip(r.replay)
            ? `<a class="video-shortcut" href="${esc(archivedLink(m, r, selected, { watch: 1 }))}" data-focus="movie-${esc(r.id)}">
          ${icon('circle-play', 19)}<span>${r.replay.verification === 'screen' ? t('Watch', 'Voir', '播放') : t('Unverified video', 'Vidéo non vérifiée', '未核实视频')}</span></a>`
            : ''
        }
      </div>`;
          })
          .join('')}</div>`
      : m.rev&&!races.length?empty(t('Awaiting results','En attente des résultats','等待成绩'),t('Check the organizer for the latest publication.','Consultez la dernière publication de l’organisateur.','请查看主办方的最新公告。')):noRaces();
  });
  for (const btn of $$('[data-view]', root))
    btn.onclick = () => {
      mode = btn.dataset.view;
      setQuery({ view: mode === 'all' ? '' : mode });
      for (const v of $$('[data-view]', root)) v.setAttribute('aria-pressed', String(v.dataset.view === mode));
      recalc();
    };
  recalc();
  wireRecording(root, m, null, signal);
}
