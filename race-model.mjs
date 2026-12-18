// Values crossing this boundary are durations in milliseconds or venue-local ISO dates.
import { normalise } from './athlete-model.mjs';

export function exactRace(event, eventId, raceId, athleteId) {
  if (event?.id !== eventId || !Array.isArray(event?.races)) return null;
  const matches = event.races.filter((r) => String(r.id) === String(raceId));
  const race = matches[0];
  if (matches.length !== 1 || !Array.isArray(race.entries)) return null;
  if (athleteId && race.entries.filter((p) => p.athlete_id === athleteId).length !== 1) return null;
  return race;
}
export function parseTime(text) {
  const match = /^(?:(\d{1,3}):([0-5]\d)|(\d{1,5}))(?:[.,](\d{1,3}))?$/.exec(String(text).trim());
  if (!match) return null;
  const value =
    (Number(match[1] || 0) * 60 + Number(match[2] || match[3])) * 1000 + Number((match[4] || '').padEnd(3, '0'));
  return value > 0 ? value : null;
}
// 500 m on 111.12 m ice. Opening half-lap in milliseconds, grouped by
// whole finish second. The supplied 50.xx strong threshold was obscured.
const halfLap500 = [
  [6760,6900,7020], [6880,7020,7160], [7020,7180,7320], [7130,7300,7470],
  [7320,7490,7690], [7470,7630,7820], [7520,7750,7970], [7730,7900,8100],
  [7840,8000,8160], [7960,8150,8370], [null,8260,8440],
];

// Mean of the two World Cup day profiles, Konings & Hettinga, Table 2.
// The first crossing is half a lap for 500/1500, a full lap for 1000.
// Normalize the lap weights rather than assuming published rounded means sum exactly.
const worldCup = {
  500: [7.23, 9.235, 8.775, 8.935, 9.18],
  1000: [13.58, 10.28, 9.92, 9.675, 9.615, 9.485, 9.435, 9.455, 9.66],
  1500: [9.88, 13.415, 12.285, 11.59, 10.985, 10.60, 10.23, 9.985, 9.84, 9.66, 9.56, 9.51, 9.645, 9.90],
};
const sum = values => values.reduce((a,b) => a+b, 0);

// Medians from complete 400 m track records. See Review/2026-12-18/pace.
// Five finish-time groups per distance: [finish seconds, opening share, ...lap weights].
const longTrack = {
  500: [
    [36.4, 0.2808259, 1.0],
    [38.99, 0.2790229, 1.0],
    [41.51, 0.2769305, 1.0],
    [44.46, 0.2725486, 1.0],
    [49.47, 0.2641108, 1.0]
  ],
  1000: [
    [71.14, 0.2410751, 0.963711, 1.036289],
    [76.34, 0.240228, 0.964855, 1.035145],
    [81.305, 0.2387758, 0.963109, 1.036891],
    [87.18, 0.2359237, 0.966022, 1.033978],
    [97.045, 0.2302579, 0.965494, 1.034506]
  ],
  1500: [
    [109.935, 0.2236563, 0.943554, 0.995601, 1.060845],
    [118.035, 0.2197213, 0.93992, 0.99924, 1.06084],
    [125.83, 0.2175128, 0.940351, 1.001321, 1.058328],
    [135.68, 0.2142055, 0.940288, 1.005279, 1.054432],
    [152.215, 0.2092463, 0.944765, 1.01209, 1.043144]
  ],
  3000: [
    [236.86, 0.0840127, 0.977642, 0.980466, 0.989635, 0.995341, 1.004937, 1.018676, 1.033301],
    [254.82, 0.0820947, 0.958149, 0.969936, 0.985041, 0.996149, 1.012347, 1.031797, 1.046581],
    [266.45, 0.0810916, 0.95724, 0.972883, 0.98534, 0.997785, 1.013543, 1.031942, 1.041268],
    [280.69, 0.079536, 0.947146, 0.96846, 0.987097, 1.000882, 1.018823, 1.036032, 1.041559],
    [304.875, 0.0762544, 0.930063, 0.965994, 0.990564, 1.010198, 1.026752, 1.039472, 1.036956]
  ],
  5000: [
    [397.79, 0.0502674, 0.979376, 0.984879, 0.991059, 0.992407, 0.992319, 0.993798, 0.997773, 1.000542, 1.006112, 1.014229, 1.021024, 1.026481],
    [409.31, 0.0493663, 0.971285, 0.981788, 0.99112, 0.990134, 0.992026, 0.994419, 0.998546, 1.001144, 1.005527, 1.014915, 1.026055, 1.033042],
    [423.6, 0.0490287, 0.967165, 0.978659, 0.984028, 0.986684, 0.990488, 0.994765, 0.997815, 1.003377, 1.011661, 1.019798, 1.031424, 1.034135],
    [440.83, 0.0482106, 0.957534, 0.974056, 0.98084, 0.983541, 0.985367, 0.991615, 0.999971, 1.0077, 1.019302, 1.027372, 1.036866, 1.035836],
    [474.11, 0.0468587, 0.938058, 0.965722, 0.97963, 0.982022, 0.990125, 0.999593, 1.007505, 1.017539, 1.024525, 1.031829, 1.036978, 1.026474]
  ],
};
// One recorded 1500 m heat, offered only as an alternative to pack pacing.
const quick1500 = [8.155, 9.935, 9.3, 9.43, 9.755, 9.925, 9.975, 9.975, 9.99, 10.145, 10.085, 10.3, 10.54, 10.67];

function racePlan(metres, track, ms, count, fraction, quick) {
  const standard = Math.abs(track - 111.12) < 0.15;
  if (standard && Object.hasOwn(worldCup,metres)) {
    const weights = metres === 1500 && quick ? quick1500 : worldCup[metres];
    const row = metres === 500 && halfLap500[Math.floor(ms / 1000) - 40];
    if (row) {
      const [strong, average, slower] = row;
      return {source:'benchmark', starts:{strong, average, slower}, opening:average, weights:weights.slice(1)};
    }
    const opening = metres === 500
      ? Math.round(ms < 40000 ? ms * 6900 / 40000 : ms * 8260 / 51000)
      : Math.round(ms * weights[0] / sum(weights));
    return {source:metres === 500 ? 'scaled500' : weights === quick1500 ? 'quick1500' : 'worldCup', opening, weights:weights.slice(1)};
  }
  const groups = track === 400 && longTrack[metres];
  if (groups) {
    const target = ms / 1000;
    const upper = groups.findIndex(([finish]) => finish >= target);
    const high = upper < 0 ? groups.at(-1) : groups[upper];
    const low = upper > 0 ? groups[upper-1] : high;
    const mix = low === high ? 0 : (target-low[0]) / (high[0]-low[0]);
    const [, share, ...weights] = low.map((v,i) => v + (high[i]-v) * mix);
    return {source:'longTrack', opening:Math.round(ms*share), weights};
  }
  // For non-standard events give the first crossing an acceleration allowance.
  // Approximate a sprint start, then a gradual build and slight late fade.
  const sprint = metres <= 500;
  const first = fraction + (track === 400 ? 0.14 : sprint ? 0.31 : 0.39) * Math.min(1, Math.sqrt(2*fraction));
  const weights = Array.from({length:count-1}, (_,i) => {
    const lap = i / Math.max(1,count-2);
    return sprint ? 1 + 0.05 * (lap - 0.4) ** 2 + (i === 0 ? 0.02 : 0)
      : 1 + 0.07 * (1-lap) ** 3 + 0.03 * lap ** 5;
  });
  return {source:'estimate', opening:Math.round(ms * first / (first + sum(weights))), weights};
}

export function pace(metres, track, ms, {customStart = null, quick = false} = {}) {
  if (![metres, track, ms].every(v => Number.isFinite(v) && v > 0) || !Number.isSafeInteger(ms)) return null;
  // Round named distances like 333 m and 777 m to their full short-track laps.
  const standard = Math.abs(track - 111.12) < 0.15;
  const exact = standard ? metres * 9 / 1000 : metres / track;
  const laps = standard && exact >= 0.99 && Math.abs(exact - Math.round(exact)) < 0.01 ? Math.round(exact) : exact;
  if (laps > 100 || laps < 0.01 || ms / laps < 1 || ms / laps > 3600000) return null;
  const n = Math.ceil(laps), fraction = laps - n + 1;
  const plan = n === 1 ? {source:'single',opening:ms,weights:[]} : racePlan(metres,track,ms,n,fraction,quick);
  const start = customStart ?? plan.opening;
  if (!Number.isSafeInteger(start) || start <= 0 || (n === 1 ? start !== ms : start >= ms)) return null;
  const parts = [{fraction, time:start, total:start, metres:metres*fraction/laps}];
  const weight = sum(plan.weights);
  let elapsedWeight = 0, previous = start;
  for (let i = 1; i < n; i++) {
    elapsedWeight += plan.weights[i-1];
    const total = i === n-1 ? ms : start + Math.round((ms-start) * elapsedWeight / weight);
    if (total <= previous) return null;
    parts.push({fraction:1, time:total-previous, total, metres:metres*(fraction+i)/laps});
    previous = total;
  }
  return {laps, parts, average:Math.round(ms/laps), speed:metres*3600/ms, source:plan.source,
    starts:plan.starts, suggested:plan.opening, remaining:n>1 ? Math.round((ms-start)/(n-1)) : null};
}
export function sourceSegments(points, track) {
  let lastTime = 0,
    lastDistance = 0;
  return points.map((p, i) => {
    const metres = p.distance_m - lastDistance,
      time = p.time_ms - lastTime;
    lastTime = p.time_ms;
    lastDistance = p.distance_m;
    return {
      metres,
      time,
      total: lastTime,
      at: lastDistance,
      kind: metres === track ? 'lap' : !i && metres < track ? 'opening' : 'interval',
    };
  });
}
export function validDay(day) {
  return (
    /^\d{4}-\d\d-\d\d$/.test(day) &&
    !Number.isNaN(Date.parse(day)) &&
    new Date(day).toISOString().slice(0, 10) === day
  );
}
export function dayKey(date = new Date(), tz) {
  if (tz)
    try {
      const p = new Intl.DateTimeFormat('en-CA', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        timeZone: tz,
      }).formatToParts(date);
      return ['year', 'month', 'day'].map((k) => p.find((f) => f.type === k).value).join('-');
    } catch {}
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map((x) => String(x).padStart(2, '0'))
    .join('-');
}
export function addDays(day, count) {
  return new Date(Date.parse(day + 'T00:00Z') + count * 86400000).toISOString().slice(0, 10);
}
const clocks = new Map();
export function instant(date, time, timezone) {
  if (!validDay(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || !timezone) return null;
  const key = [date, time, timezone].join('|');
  if (clocks.has(key)) return clocks.get(key);
  try {
    const fmt = new Intl.DateTimeFormat('en-CA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: timezone,
      hourCycle: 'h23',
    });
    const local = (epoch) => {
      const p = Object.fromEntries(fmt.formatToParts(epoch).map((t) => [t.type, t.value]));
      return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
    };
    const target = Date.parse(date + 'T' + time + 'Z');
    // Try both sides of a clock transition. Skipped or repeated wall times need clarification.
    const candidates = [
      ...new Set(
        [-1, 0, 1].map((d) => {
          const probe = target + 86400000 * d;
          return target - (local(probe) - probe);
        }),
      ),
    ].filter((x) => local(x) === target);
    const value = candidates.length === 1 ? new Date(candidates[0]).toISOString() : null;
    if (clocks.size > 4096) clocks.clear();
    clocks.set(key, value);
    return value;
  } catch {
    return null;
  }
}
function calendarText(value) {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r\n?|\n/g, '\\n')
    .replace(/[;,]/g, '\\$&');
}
function foldLine(line) {
  const encoder = new TextEncoder();
  let out = '',
    size = 0;
  for (const ch of line) {
    const bytes = encoder.encode(ch).length;
    if (size + bytes > 75) {
      out += '\r\n ';
      size = 1;
    }
    out += ch;
    size += bytes;
  }
  return out;
}
function compact(value) {
  return value.replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
}
export function calendarFile(meet, extras = [], includeMeet = true) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Skaterway//Competition calendar//EN',
    'CALSCALE:GREGORIAN',
  ];
  const now = compact(new Date().toISOString());
  for (const [i, event] of [includeMeet && meet, ...extras].entries()) {
    if (!event || !validDay(event.date)) continue;
    const start = instant(event.date, event.time, event.timezone);
    if (event.requireTime && !start) continue;
    const id = encodeURIComponent([meet.id, event.id || i].join('/'));
    lines.push('BEGIN:VEVENT', 'UID:' + id + '@skaterway.local', 'DTSTAMP:' + now);
    if (start) {
      lines.push('DTSTART:' + compact(start));
    } else {
      const last = validDay(event.end) && event.end >= event.date ? event.end : event.date;
      lines.push('DTSTART;VALUE=DATE:' + compact(event.date), 'DTEND;VALUE=DATE:' + compact(addDays(last, 1)));
    }
    const name = calendarText(event.name);
    lines.push('SUMMARY:' + name, 'LOCATION:' + calendarText(meet.place));
    if (meet.url && /^https:\/\/[^\s\\]+$/i.test(meet.url)) lines.push('URL:' + meet.url);
    if (event.description) lines.push('DESCRIPTION:' + calendarText(event.description));
    const minutes = Number(event.minutes);
    const trigger =
      start && Number.isInteger(minutes) && minutes > 0 && minutes <= 10080 ? '-PT' + minutes + 'M' : '-P1D';
    lines.push(
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:' + name,
      'TRIGGER:' + trigger,
      'END:VALARM',
      'END:VEVENT',
    );
  }
  return [...lines, 'END:VCALENDAR', ''].map(foldLine).join('\r\n');
}
export function registrationStatus(meet) {
  const reports = (meet.statusReports || []).filter((r) => !r.stale);
  if (reports.some((r) => r.status === 'closed')) return 'closed';
  if ((meet.statusReports || []).some((r) => r.status === 'closed' && r.stale)) return 'lastClosed';
  if (reports.some((r) => r.status === 'late')) return 'late';
  if (reports.some((r) => r.status === 'open')) return 'open';
  return meet.registrations?.length ? 'link' : 'unknown';
}
export const regions = {
  AB: ['Alberta', 'Alberta', '阿尔伯塔'],
  BC: ['British Columbia', 'Colombie-Britannique', '不列颠哥伦比亚'],
  MB: ['Manitoba', 'Manitoba', '曼尼托巴'],
  NB: ['New Brunswick', 'Nouveau-Brunswick', '新不伦瑞克'],
  NL: ['Newfoundland and Labrador', 'Terre-Neuve-et-Labrador', '纽芬兰与拉布拉多'],
  NS: ['Nova Scotia', 'Nouvelle-Écosse', '新斯科舍'],
  NT: ['Northwest Territories', 'Territoires du Nord-Ouest', '西北地区'],
  NU: ['Nunavut', 'Nunavut', '努纳武特'],
  ON: ['Ontario', 'Ontario', '安大略'],
  PE: ['Prince Edward Island', 'Île-du-Prince-Édouard', '爱德华王子岛'],
  QC: ['Québec', 'Québec', '魁北克'],
  SK: ['Saskatchewan', 'Saskatchewan', '萨斯喀彻温'],
  YT: ['Yukon', 'Yukon', '育空'],
};
export function matchMeets(
  events,
  { q, day, month, province, distance, status, level, from, to, discipline } = {},
) {
  const tokens = normalise(q).split(' ').filter(Boolean);
  return events.filter((m) => {
    const end = m.end || m.end_date || m.date;
    if (
      (province && m.province !== province) ||
      (level && m.level !== level) ||
      (distance && !m.distances?.includes(+distance))
    )
      return false;
    if (discipline && m.discipline !== discipline) return false;
    if ((day && (day < m.date || day > end)) || (from && from > end) || (to && to < m.date)) return false;
    if (month && (month < m.date?.slice(0, 7) || month > end?.slice(0, 7))) return false;
    if (
      status &&
      (status === 'link'
        ? !m.registrations?.length || ['closed', 'lastClosed'].includes(registrationStatus(m))
        : registrationStatus(m) !== status)
    )
      return false;
    if (!tokens.length) return true;
    const haystack = normalise(
      [
        m.name,
        m.place,
        m.location,
        m.province,
        ...(regions[m.province] || []),
        m.level,
        m.season,
        m.sportityCode,
        ...(m.divisions || []),
      ]
        .filter(Boolean)
        .join(' '),
    );
    return tokens.every((t) => haystack.includes(t));
  });
}
