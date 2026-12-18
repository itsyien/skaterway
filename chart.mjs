import { graphTypes, performanceData, timelinePositions } from './athlete-model.mjs';
import {
  icon,
  t,
  esc,
  $,
  $$,
  disc,
  option,
  shortDate,
  raceDateText,
  resultLabel,
  formatTime,
  text,
  raceLink,
  roundName,
  hasValidTime,
  setQuery,
  empty,
  navigate,
} from './ui.mjs';

// Capture once at navigation. Writing history for every wheel, focus and step can
// exhaust WebKit's history quota before the user opens a race.
export function chartMemory() {
  const root = $('#performance-chart');
  const mark = root && $('.graph-mark.active', root);
  if (!mark) return {};
  return {
    chart: {
      key: $('#performance-event', root).value,
      chosen: +mark.dataset.point,
      left: $('.graph-scroll', root).scrollLeft,
    },
  };
}
function axis(low, high) {
  if (low === null) return [0, 1];
  const margin = Math.max((high - low) * 0.09, low * 0.004, 180);
  const range = high - low + 2 * margin;
  const unit = 10 ** Math.floor(Math.log10(range / 3));
  const step = [1, 2, 2.5, 5, 10].map((f) => f * unit).find((v) => v >= range / 4) || unit * 10;
  const first = Math.max(1, Math.floor((low - margin) / step) * step);
  const n = Math.max(2, Math.ceil((high + margin - first) / step));
  return Array.from({ length: n + 1 }, (_, i) => first + step * i);
}
function chartShape(data, width, person, index) {
  const rows = data.rows;
  const times = axis(data.low, data.high);
  const first = times[0],
    last = times.at(-1);
  const { width: w, positions, groups } = timelinePositions(rows, width, 44, 44, 53);
  const top = rows.some((r) => !hasValidTime(r)) ? 62 : 29;
  const bottom = 201,
    h = 250;
  const y = (value) => top + ((value - first) / (last - first)) * (bottom - top);
  const lines =
    data.low === null ? '' : times.map((num) => `<path d="M0 ${y(num)}h${w}" class="gridline"/>`).join('');
  const scale =
    data.low === null
      ? ''
      : times
          .map(
            (num) =>
              `<span style="top:${y(num)}px">${formatTime(num)
                .replace(/\.000$/, '')
                .replace(/(\.\d)00$/, '$1')
                .replace(/(\.\d\d)0$/, '$1')}</span>`,
          )
          .join('');
  const runs = [];
  let segment = [];
  const end = () => {
    if (segment.length > 1) {
      const path = segment.map(([x, y], i) => (i ? 'L' : 'M') + x + ' ' + y).join('');
      runs.push(
        `<path class="graph-fill" d="${path}L${segment.at(-1)[0]} ${bottom}H${segment[0][0]}Z" fill="url(#fade-graph)"/><path d="${path}" class="graph-line"/>`,
      );
    }
    segment = [];
  };
  const marks = rows.map((row, i) => {
    const x = positions[i],
      good = hasValidTime(row),
      out = data.outliers.has(row);
    const state = resultLabel(row);
    const py = good ? (out ? (row.time_ms > data.high ? bottom + 13 : top - 11) : y(row.time_ms)) : 22;
    if (good && !out) segment.push([x, py]);
    else end();
    const inner = good
      ? out
        ? `<path class="graph-triangle" transform="rotate(${py > bottom ? 0 : 180})" d="M-7 -5H7L0 6Z"/>`
        : '<circle class="graph-dot" r="5"/>'
      : `<rect class="graph-status" x="-24" y="-11" rx="4" width="48" height="22"/><text class="status-label" y="4" text-anchor="middle">${esc(row.suspect || row.status === 'UNVERIFIED' ? 'REV' : row.status || '—')}</text>`;
    const video =
      row.replay && good
        ? '<path aria-hidden="true" class="graph-film" d="M8 -18h10v8H8zm11 2L23 -18v8l-4 -2z"/>'
        : '';
    const label = text(
      t('Open', 'Voir', '查看'),
      
      roundName(row.round),
      state.main,
      state.detail,
      row.event_name,
      raceDateText(row),
      row.replay ? t('Video', 'Vidéo', '视频') : '',
    );
    return `<g class="mark-wrap"><path class="guide" d="M${x} ${top}V${bottom}"/><a class="graph-mark${i === index ? ' active' : ''}" data-point="${i}" data-x="${x}" data-focus="dot-${i}" href="${esc(raceLink(row, person.id))}" tabindex="${i === index ? '0' : '-1'}" aria-label="${esc(label)}" transform="translate(${x},${py})"><circle class="point-ring" r="11"/>${inner}${video}<rect x="-23" y="-23" width="46" height="46" class="graph-hit"/></a></g>`;
  });
  end();
  const ticks = [];
  for (const group of groups) {
    if (!ticks.length || group.x - ticks.at(-1).x >= 102) ticks.push(group);
    else if (group === groups.at(-1)) ticks[ticks.length - 1] = group;
  }
  const labels = ticks
    .map(
      (g) =>
        `<text x="${g.x}" y="243" class="axis-label" text-anchor="middle">${esc(shortDate(g.date, { year: t('2-digit', '2-digit', 'numeric') }))}</text>`,
    )
    .join('');
  const diagram = `<svg class="performance-svg" role="group" aria-label="${t('Results in date order', 'Résultats par date', '按日期排列的成绩')}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <defs><linearGradient id="fade-graph" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#d62828" stop-opacity=".10"/><stop offset="1" stop-color="#d62828" stop-opacity=".005"/></linearGradient></defs>
    ${lines}${runs.join('')}${labels}${marks.join('')}</svg>`;
  return { diagram, scale };
}
export function mountChart(root, rows, person, params) {
  const types = graphTypes(rows);
  if (!types.length) {
    root.innerHTML = empty(t('No dated results', 'Aucun résultat daté', '没有注明日期的成绩'));
    return () => {};
  }
  const options = types.map((x) => x.key);
  const key = options.includes(params.get('distance'))
    ? params.get('distance')
    : ['ST:500', 'LT:500'].find((k) => options.includes(k)) || options[0];
  const saved = history.state?.chart;
  let data,
    chosen,
    width = 0,
    released = false;
  root.innerHTML = `<div class="row-heading chart-top"><h2 id="performance-title">${t('Performance', 'Progression', '成绩趋势')}</h2>
    <label class="inline-select"><span class="sr-only">${t('Distance and track', 'Distance et piste', '距离与赛道')}</span>
    <select id="performance-event" data-focus="distance">${types.map((x) => option(x.key, disc(x.discipline) + ' · ' + x.distance + ' m', key)).join('')}</select>${icon('chevron-down', 16)}</label></div>
    <div class="chart-tools">
      <span class="small">${t('Open any point for race results', 'Sélectionnez un point pour les résultats', '选择数据点查看比赛成绩')}</span>
      <div class="stepper">
        <button type="button" class="icon-btn" data-shift="-1" aria-label="${t('Previous result', 'Résultat précédent', '上一次成绩')}">${icon('chevron-left', 18)}</button>
        <span class="step-count"></span>
        <button type="button" class="icon-btn" data-shift="1" aria-label="${t('Next result', 'Résultat suivant', '下一次成绩')}">${icon('chevron-right', 18)}</button>
      </div></div>
    <div class="graph-frame"><div class="graph-scale" aria-hidden="true"></div><div class="graph-scroll" role="region" aria-label="${t('Performance graph', 'Graphique des résultats', '成绩图表')}"></div></div>
    <div id="graph-detail" class="graph-detail" aria-live="polite" aria-atomic="true"></div>
    <p class="graph-help small"></p>`;
  const scroll = $('.graph-scroll', root),
    scale = $('.graph-scale', root),
    detail = $('#graph-detail', root),
    select = $('select', root);
  function reveal(i) {
    const row = data.rows[i];
    if (!row) return;
    chosen = i;
    const active = $('[data-point="' + i + '"]', scroll);
    for (const a of $$('.active', scroll)) {
      a.classList.remove('active');
      a.setAttribute('tabindex', '-1');
    }
    active?.classList.add('active');
    active?.setAttribute('tabindex', '0');
    const res = resultLabel(row);
    detail.innerHTML = `<a class="graph-result" href="${esc(raceLink(row, person.id))}" data-focus="chart-result">
      <span class="chart-summary"><b>${esc(res.main)}</b>${esc(res.detail)}</span>
      <span class="grow"><strong>${esc(row.event_name)}</strong><small>${esc(text( roundName(row.round), raceDateText(row)))}</small></span>
      <span class="link-label">${t('View race', 'Voir la course', '查看比赛')}${icon('arrow-right', 16)}</span></a>`;
    $('.step-count', root).textContent = chosen + 1 + ' / ' + data.rows.length;
    for (const button of $$('[data-shift]', root)) {
      const next = chosen + Number(button.dataset.shift);
      button.setAttribute('aria-disabled', String(next < 0 || next >= data.rows.length));
    }
  }
  function draw(initial = false) {
    if (released || !scroll.isConnected) return;
    const prior = initial ? (saved?.key === select.value ? saved : null) : { chosen, left: scroll.scrollLeft };
    const focused = scroll.contains(document.activeElement);
    width = scroll.clientWidth;
    data = performanceData(rows, select.value);
    chosen = prior?.chosen >= 0 && prior.chosen < data.rows.length ? prior.chosen : data.rows.length - 1;
    detail.innerHTML = '';
    $('.chart-tools', root).hidden = chosen < 0;
    if (chosen < 0) {
      scale.innerHTML = '';
      scroll.innerHTML = empty(t('No race dates available', 'Dates indisponibles', '无比赛日期'));
      $('.graph-help', root).textContent = '';
      return;
    }
    const chart = chartShape(data, width, person, chosen);
    scale.innerHTML = chart.scale;
    scroll.innerHTML = chart.diagram;
    scroll.scrollLeft = prior?.left ?? scroll.scrollWidth;
    reveal(chosen);
    if (focused) $('.active', scroll)?.focus({ preventScroll: true });
    const notes = [];
    if (data.outliers.size)
      notes.push(
        t(
          'Triangles mark times outside the scale.',
          'Les triangles signalent les temps hors échelle.',
          '三角形表示超出刻度的成绩。',
        ),
      );
    if (data.rows.some((r) => r.date_precision === 'event' || !r.date))
      notes.push(
        t(
          'Meet dates fill in missing race dates.',
          'La date de début remplace les dates de course inconnues.',
          '比赛日期不详时按赛事开始日期排列。',
        ),
      );
    $('.graph-help', root).textContent = notes.join(' ');
  }
  select.onchange = () => {
    setQuery({ distance: select.value });
    draw(true);
    scroll.scrollLeft = scroll.scrollWidth;
    reveal(data.rows.length - 1);
  };
  for (const button of $$('[data-shift]', root))
    button.onclick = () => {
      const next = chosen + Number(button.dataset.shift);
      if (next < 0 || next >= data.rows.length) return;
      reveal(next);
      const active = $('[data-point="' + next + '"]', scroll);
      if (active)
        scroll.scrollTo({
          left: Number(active.dataset.x) - scroll.clientWidth / 2,
          behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth',
        });
    };
  let holding = false,
    drag = false,
    origin;
  scroll.addEventListener('pointerdown', (e) => {
    holding = true;
    drag = false;
    origin = [e.clientX, e.clientY];
  });
  scroll.addEventListener('pointermove', (e) => {
    if (holding && Math.hypot(e.clientX - origin[0], e.clientY - origin[1]) > 8) drag = true;
  });
  scroll.addEventListener('pointercancel', () => {
    holding = false;
    drag = true;
  });
  scroll.addEventListener('pointerup', () => {
    holding = false;
  });
  scroll.addEventListener('click', (e) => {
    const mark = e.target.closest('[data-point]');
    if (!mark) return;
    if (drag && e.detail) {
      e.preventDefault();
      drag = false;
      return;
    }
    reveal(+mark.dataset.point);
    mark.focus({ preventScroll: true });
  });
  scroll.addEventListener('focusin', (e) => {
    const mark = e.target.closest('[data-point]');
    if (mark) reveal(+mark.dataset.point);
  });
  scroll.addEventListener('pointerover', (e) => {
    const mark = e.target.closest('[data-point]');
    if (
      mark &&
      e.pointerType !== 'touch' &&
      !holding &&
      !scroll.contains(document.activeElement) &&
      +mark.dataset.point !== chosen
    )
      reveal(+mark.dataset.point);
  });
  scroll.addEventListener('keydown', (e) => {
    const mark = e.target.closest('[data-point]');
    if (!mark) return;
    const i = +mark.dataset.point;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      reveal(i);
      navigate(mark.getAttribute('href'));
      return;
    }
    const end = data.rows.length - 1;
    const next = { ArrowLeft: Math.max(0, i - 1), ArrowRight: Math.min(end, i + 1), Home: 0, End: end }[e.key];
    if (typeof next === 'number') {
      e.preventDefault();
      const target = $('[data-point="' + next + '"]', scroll);
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  });
  draw(true);
  const observer = new ResizeObserver(() => {
    if (!released && Math.abs(scroll.clientWidth - width) > 1) draw();
  });
  observer.observe(scroll);
  return () => {
    released = true;
    observer.disconnect();
  };
}
