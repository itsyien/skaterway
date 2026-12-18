import { normalise, displayName } from './athlete-model.mjs';
import { instant, dayKey, validDay } from './race-model.mjs';

export const REFRESH_MS = 120000;
export const MAX_AGE = 300000;
export const MANUAL_AGE = 1200000;
export function sportityURL(input) {
  const value = String(input ?? '').trim();
  if (/^[A-Za-z0-9_-]{1,80}$/.test(value)) return 'https://webapp.sportity.com/channel/' + value;
  if (value.length > 2048 || /[\u0000-\u001f\\]/.test(value)) return '';
  try {
    const u = new URL(value);
    if (u.protocol !== 'https:' || u.username || u.password || u.port || u.search) return '';
    u.hash = '';
    if (
      u.hostname === 'webapp.sportity.com' &&
      /^\/(?:channel\/[a-z0-9_-]{1,80}|event\/[a-z0-9_-]{1,80}\/[a-z0-9_-]{1,80})\/?$/i.test(u.pathname)
    ) {
      return u.href.replace(/\/$/, '');
    }
    if (
      u.hostname === 'app-cdn.sportity.com' &&
      /^\/[a-z0-9-]{1,80}\/[^/\\\x00-\x1f]{1,500}\.pdf$/i.test(decodeURIComponent(u.pathname))
    )
      return u.href;
  } catch {}
  return '';
}
const canonicalName = (person) => normalise(displayName(person.name));
export const localIdentity = (person) =>
  [canonicalName(person), String(person.bib || ''), normalise(person.club)].join('|');
export function pinList(snapshot) {
  const roster = new Map();
  for (const r of snapshot.races)
    for (const p of r.athletes) {
      const key = localIdentity(p);
      if (!roster.has(key))
        roster.set(key, { key, name: displayName(p.name), bib: p.bib, club: p.club, count: 0 });
      roster.get(key).count++;
    }
  return [...roster.values()].sort((a, b) => a.name.localeCompare(b.name));
}
export function profileMap(people) {
  const names = new Map();
  for (const person of people) {
    const key = canonicalName(person);
    if (!key.includes(' ')) continue;
    if (!names.has(key)) names.set(key, []);
    names.get(key).push(person);
  }
  return names;
}
export function matchCandidate(names, p, selection, generation) {
  const candidates = names.get(canonicalName(p)) || [];
  const manual = selection?.generation === generation && candidates.find((person) => person.id === selection?.id);
  const profile = manual || (candidates.length === 1 ? candidates[0] : null);
  return {
    profile,
    candidates,
    match: manual ? 'chosen' : profile ? 'name-only' : candidates.length ? 'ambiguous' : 'missing',
  };
}
export function comparison(refs, race) {
  let best = null;
  for (const row of refs || []) {
    const [distance, track, ms, event_id, race_id] = row;
    if (distance !== race.distance || !Number.isSafeInteger(ms) || ms <= 0) continue;
    if (race.track_m && (!track || Math.abs((race.track_m === 111 ? 111.12 : race.track_m) - track) > 0.15))
      continue;
    if (!best || ms < best.time_ms)
      best = { time_ms: ms, event_id, race_id, track, speed_kmh: Math.round((distance * 360000) / ms) / 100 };
  }
  return best;
}
export function newDay(prior, data, key, meetId) {
  const same = !!prior && prior.revision === data.revision;
  const progress = same && prior.progress?.revision === data.revision &&
    [...remainingStarts(data)].some((r) => r.id === prior.progress.id) ? prior.progress : null;
  return {
    key,
    url: data.event_url,
    name: data.event_name,
    checked: data.checked_at,
    revision: data.revision,
    meetId: meetId || prior?.meetId || '',
    lastVisit: prior?.lastVisit || Date.now(),
    failed: false,
    pins: prior?.pins || [],
    choices: prior?.choices || {},
    remind: prior?.remind === true,
    lead: prior?.lead ?? 3,
    minutes: prior?.minutes ?? 15,
    progress,
    scope: data.scope,
    // Avoid opening historical sheets in IndexedDB on every Racing Tools visit.
    raceDates: [...new Set(data.races.map(r => r.date).filter(validDay))],
    current: data.races.some((r) => r.status === 'start' && r.date && r.date === dayKey(new Date(), r.timezone)),
    monitor: prior?.monitor ?? data.scope === 'event',
    changes: prior?.changes || null,
  };
}
export function delta(old, data) {
  if (!old || old.revision === data.revision) return null;
  const previous = new Map(old.races.map((r) => [r.id, r]));
  const summary = { added: 0, results: 0, changed: 0, removed: 0 };
  // An amended schedule may move a start to a different day without replacing its heat sheet.
  const fields = [
    'source_revision',
    'date',
    'time',
    'timezone',
    'time_source',
    'order_source',
    'order_group',
    'order',
    'reminder_safe',
    'status',
  ];
  for (const r of data.races) {
    const was = previous.get(r.id);
    if (r.status === 'result' && was?.status !== 'result') summary.results++;
    else if (!was) summary.added++;
    else if (fields.some((k) => was[k] !== r[k])) summary.changed++;
    previous.delete(r.id);
  }
  summary.removed = previous.size;
  return summary;
}
export function fresh(day, now = Date.now()) {
  const age = now - Date.parse(day?.checked);
  return !!day && !day.failed && age >= -30000 && age <= MAX_AGE;
}
export function availableRaces(day, data) {
  const pins = new Set(day.pins.map((p) => p.key));
  return data.races.filter((r) => r.athletes.some((p) => pins.has(localIdentity(p))));
}
export function clockFor(r) {
  if (r.status !== 'start' || !r.reminder_safe || !r.time_source) return null;
  return instant(r.date, r.time, r.timezone);
}
// A partial results posting can preserve the original printed order. No
// start through that finish can still be current in the same day's sequence.
function remainingStarts(data) {
  const last = new Map();
  const sequence = (r) => r.order_group + '/' + r.date;
  for (const r of data.races) {
    if (r.status !== 'result' || !r.order_group || !Number.isInteger(r.order)) continue;
    const key = sequence(r);
    last.set(key, Math.max(last.get(key) || 0, r.order));
  }
  return new Set(data.races.filter((r) =>
    r.status === 'start' && (!r.order_group || !last.has(sequence(r)) || r.order > last.get(sequence(r))),
  ));
}
// Only published starts can keep a saved board on today's list.
export function todayStarts(day, data, now = Date.now()) {
  if (!data || day.hidden || day.revision !== data.revision) return [];
  const date = new Date(now);
  const starts = remainingStarts(data);
  const dates = new Map();
  return [...starts].filter(r => {
    if (!dates.has(r.timezone)) dates.set(r.timezone, dayKey(date, r.timezone));
    return r.date === dates.get(r.timezone) && (progressFor(r, day, data, now, starts) ?? 0) >= 0;
  });
}
export function racingToday(pairs, meets, now = Date.now()) {
  const date = new Date(now);
  const boards = pairs.filter(({day, data}) => todayStarts(day, data, now).length).map(({day}) => day);
  const channels = meets.filter(m => {
    if (!(m.sportityUrl || m.sportityCode)) return false;
    const today = dayKey(date, m.timezone);
    if (!(m.date <= today && today <= (m.end || m.date))) return false;
    // A previous day's sheet must not hide the next day of a multi-day meet.
    return !pairs.some(({day, data}) => !day.hidden && day.meetId === m.id &&
      data && day.revision === data.revision && data.races.some(r => r.date === today));
  });
  return { boards, channels };
}

export function currentHeats(data, now = Date.now()) {
  return [...remainingStarts(data)].filter((r) => ordered(r, now));
}
export function ordered(r, now = Date.now()) {
  return (
    r?.status === 'start' &&
    r.reminder_safe === true &&
    !!r.order_group &&
    Number.isInteger(r.order) &&
    r.order > 0 &&
    !!r.order_source &&
    validDay(r.date) &&
    r.date === dayKey(new Date(now), r.timezone)
  );
}
export function progressFor(r, day, data, now = Date.now(), starts = remainingStarts(data)) {
  if (
    !fresh(day, now) ||
    data.revision !== day.revision ||
    !day.progress ||
    day.progress.revision !== data.revision ||
    !Number.isFinite(day.progress.at) ||
    day.progress.at > now ||
    now - day.progress.at > MANUAL_AGE ||
    !starts.has(r) ||
    !ordered(r, now)
  )
    return null;
  const current = data.races.find((item) => item.id === day.progress.id);
  if (!starts.has(current) || !ordered(current, now) || r.order_group !== current.order_group || r.date !== current.date) return null;
  const low = Math.min(r.order, current.order),
    high = Math.max(r.order, current.order);
  const same = data.races.filter(
    (item) => item.order_group === r.order_group && item.order >= low && item.order <= high,
  );
  if (
    same.length !== high - low + 1 ||
    new Set(same.map((item) => item.order)).size !== same.length ||
    same.some((item) => item.date !== r.date || !item.reminder_safe)
  )
    return null;
  return r.order - current.order;
}
export function upcoming(day, data, now = Date.now()) {
  const pins = new Set(day.pins.map((p) => p.key));
  const starts = remainingStarts(data);
  return availableRaces(day, data)
    .filter((r) => starts.has(r) && (!r.date || r.date >= dayKey(new Date(now), r.timezone)))
    .map((r) => {
      const people = r.athletes.filter((p) => pins.has(localIdentity(p)));
      const start = clockFor(r),
        heats = progressFor(r, day, data, now, starts);
      const minutes = start ? Math.ceil((Date.parse(start) - now) / 60000) : null;
      const overdue = heats !== null ? heats < 0 : !!start && Date.parse(start) <= now;
      return { r, people, start, heats, minutes, overdue };
    })
    .sort((a, b) => {
      if (!!a.overdue !== !!b.overdue) return a.overdue ? 1 : -1;
      if ((a.heats != null) !== (b.heats != null)) return a.heats != null ? -1 : 1;
      if (a.heats != null && b.heats != null) return a.heats - b.heats;
      if (a.start && b.start) return a.start.localeCompare(b.start);
      return (
        (a.r.date || '9999').localeCompare(b.r.date || '9999') ||
        (a.r.order_group && a.r.order_group === b.r.order_group ? a.r.order - b.r.order : 0)
      );
    });
}
export function reminderTargets(day, data, now = Date.now()) {
  if (
    !day?.remind ||
    !day.monitor ||
    !fresh(day, now) ||
    !data ||
    data.scope !== 'event' ||
    day.revision !== data.revision
  )
    return [];
  return upcoming(day, data, now).filter(({ r, people, start, minutes, heats, overdue }) => {
    if (!r.reminder_safe || overdue || heats === 0 || new Set(people.map(localIdentity)).size !== people.length)
      return false;
    if (start && minutes <= day.minutes && minutes > 0) return true;
    return heats !== null && heats > 0 && heats <= day.lead;
  });
}

// A channel can cover several competitions. Its code alone never establishes a link.
export function publishedMatch(meet, sheet) {
  if (!meet || sheet?.scope !== 'event' || !validDay(meet.date) || !Array.isArray(sheet.races)) return false;
  const official = sportityURL(meet.sportityUrl || meet.sportityCode);
  const address = sportityURL(sheet.event_url);
  if (!official || !address.includes('sportity.com/event/')) return false;
  if (
    sheet.races.some(
      (r) => r.date && (!validDay(r.date) || r.date < meet.date || r.date > (meet.end || meet.date)),
    )
  )
    return false;
  if (official.includes('/event/')) return official === address;
  return (
    official.includes('/channel/') &&
    address.startsWith(official.replace('/channel/', '/event/') + '/') &&
    !!meet.name &&
    normalise(meet.name) === normalise(sheet.event_name)
  );
}

// Home only promises a countdown for reliable, same-day evidence. Unknown ordering
// sends the skater to the whole list rather than picking an arbitrary "next" race.
export function nextAtRink(pairs, now = Date.now()) {
  const candidates = [];
  for (const { day, data } of pairs) {
    if (!data || !fresh(day, now) || data.revision !== day.revision || !day.pins?.length || day.hidden) continue;
    for (const slot of upcoming(day, data, now)) {
      const { r, people, overdue } = slot;
      if (
        overdue ||
        !r.date ||
        r.date !== dayKey(new Date(now), r.timezone) ||
        !people.length ||
        new Set(people.map(localIdentity)).size !== people.length
      )
        continue;
      candidates.push({ ...slot, day });
    }
  }
  const priority = (x) =>
    x.heats === 0
      ? 0
      : x.heats > 0 && x.heats <= x.day.lead
        ? 1
        : x.start && x.minutes > 0 && x.minutes <= x.day.minutes
          ? 2
          : x.heats > 0
            ? 3
            : x.start
              ? 4
              : 5;
  return (
    candidates.sort(
      (a, b) =>
        priority(a) - priority(b) ||
        (a.heats != null && b.heats != null ? a.heats - b.heats : 0) ||
        (a.start && b.start ? a.start.localeCompare(b.start) : 0) ||
        (b.day.lastVisit || 0) - (a.day.lastVisit || 0),
    )[0] || null
  );
}

// Never associate editions by a name, a channel code or a calendar date alone.
export function relatedMeet(origin, candidates) {
  if (!origin || !validDay(origin.date) || origin.discipline === 'LT') return null;
  const sources = m => [m.source, m.index_source, m.sportityUrl, ...(m.sources || []).map(s => s.url)]
    .filter(value => {
      try {
        const u = new URL(value);
        return u.protocol === 'https:' && u.pathname !== '/' &&
          (u.hostname !== 'webapp.sportity.com' || sportityURL(value).includes('/event/'));
      } catch { return false; }
    });
  const links = new Set(sources(origin));
  const end = m => m.end || m.end_date || m.date;
  const matches = candidates.filter(m => m.discipline !== 'LT' && m.date === origin.date &&
    end(m) === end(origin) && m.province === origin.province && sources(m).some(s => links.has(s)));
  return matches.length === 1 ? matches[0] : null;
}

export function meetBoard(plan, event, boards) {
  const source = event?.discipline === 'ST' && sportityURL(event.source);
  const matches = boards.filter(d => d?.key && !d.hidden &&
    ((plan && d.meetId === plan.id) || (source && source.includes('/event/') && sportityURL(d.url) === source)));
  return matches.length === 1 ? matches[0] : null;
}

export function rinkStatus(pairs, now = Date.now()) {
  const next = nextAtRink(pairs, now);
  const date = new Date(now);
  const pending = pairs.find(({day, data}) => !day.hidden && day.pins?.length &&
    (data?.races.some(r => r.status === 'start' && r.date === dayKey(date,r.timezone)) ||
      (!data && day.current && day.checked?.slice(0,10) === dayKey(date))));
  return {next, board:next?.day || pending?.day || null};
}

export function boardArchive(board, events) {
  if (!board || board.hidden) return null;
  const matches = events.filter(event => meetBoard(null,event,[board]));
  return matches.length === 1 ? matches[0] : null;
}
