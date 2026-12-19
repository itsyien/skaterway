import { defaultStyle, picture } from './skater-art.mjs';
// Shared formatting, navigation and device-only preferences across destinations.
import { icon } from './icons.mjs';
import { displayName, formatTime, hasValidTime } from './athlete-model.mjs';
import { dayKey, validDay, parseTime } from './race-model.mjs';
export { icon, displayName, formatTime, hasValidTime };
export const $ = (selector, base = document) => base.querySelector(selector);
export const $$ = (selector, base = document) => Array.from(base.querySelectorAll(selector));
export const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
export const enc = encodeURIComponent;
export const text = (...parts) => parts.filter(Boolean).join(' · ');
export const langCodes = { en: 'en-CA', fr: 'fr-CA', zh: 'zh-CN' };
export const catalogue = window.SKATERWAY_ATHLETES || { athletes: [], events: [] };
export const snapshot = window.SKATERWAY_DATA || { events: [], sources: [] };
export const archive = catalogue.events || [];
export const people = catalogue.athletes || [];
export const byId = new Map(people.map((p) => [p.id, p]));
export const byMeet = new Map((snapshot.events || []).map((e) => [e.id, e]));
export const future = () =>
  [...byMeet.values()]
    .filter((e) => e.end >= dayKey(new Date(), e.timezone))
    .sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
export const storageKey = 'skaterway.device.1';
function guestData() {
  let obj = {};
  try {
    obj = JSON.parse(localStorage.getItem(storageKey) || '{}') || {};
  } catch {}
  return obj;
}
function preferences(obj) {
  const group = (k) => (obj[k] && typeof obj[k] === 'object' && !Array.isArray(obj[k]) ? obj[k] : {});
  return {
    language: ['en', 'fr', 'zh'].includes(obj.language) ? obj.language : 'en',
    meets: group('meets'),
    athletes: group('athletes'),
    days: group('days'),
    alarms: group('alarms'),
    follows: group('follows'),
    alerts: group('alerts'),
    reactions: group('reactions'),
    readUpdates: Array.isArray(obj.readUpdates)?obj.readUpdates:[],
    videos: group('videos'),
    races: group('races'),
    links: group('links'),
  };
}
export let prefs = preferences(guestData());
export let account = null;
export function useAccount(session) {
  account = session;
  prefs = { ...session.state, ...preferences(session.state) };
}
export const t = (en, fr, zh) => (prefs.language === 'fr' ? fr : prefs.language === 'zh' ? zh : en);
export const locale = () => langCodes[prefs.language];
export function persist(state = prefs) {
  try {
    // A first read can succeed without either store. A later preference edit
    // must never publish its temporary metadata, links or reminder state.
    const days = { ...state.days }, links = { ...state.links }, alarms = { ...state.alarms };
    for (const [key, day] of Object.entries(days)) {
      if (!day?.temporary) continue;
      delete days[key];
      delete alarms[key];
      for (const [id, ref] of Object.entries(links)) if (ref === key) delete links[id];
    }
    const snapshot = { ...state, days, links, alarms };
    if (account) return account.save(snapshot).then(() => true, () => {
      toast(t('Could not save changes to this account.', 'Impossible d’enregistrer les changements.', '无法保存账户更改。'));
      return false;
    });
    localStorage.setItem(storageKey, JSON.stringify(snapshot));
    return true;
  } catch {
    toast(
      t(
        'Saved for this visit only. Browser storage is unavailable.',
        'Enregistrement temporaire. Le stockage est indisponible.',
        '浏览器存储不可用，本次访问期间暂存。',
      ),
    );
    return false;
  }
}
export const area = () => $('#main-content');
export const route = () => {
  const hash = location.hash.slice(1) || '/';
  const [raw, ...query] = hash.split('?');
  let path;
  try {
    path = raw.split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    path = ['unknown'];
  }
  return { path, section: path[0] || 'home', params: new URLSearchParams(query.join('?')) };
};
export function url(path, params = {}) {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== '' && v != null) search.set(k, v);
  return path + (search.size ? '?' + search : '');
}
export const profileLink = (id, q = '') => url('#/athlete/' + enc(id), { q });
export const meetLink = (id, archived = false) => '#/' + (archived ? 'event/' : 'meet/') + enc(id);
export const raceLink = (row, athlete, extras = {}) =>
  url('#/race/' + enc(row.event_id) + '/' + enc(row.race_id), { athlete, ...extras });
export const safeURL = (value) => {
  try {
    const u = new URL(value);
    if ((u.protocol === 'https:' || u.protocol === 'http:') && !u.username && !u.password) return u.href;
  } catch {}
  return '';
};
export function external(value, label, cls = 'text-link', glyph = 'arrow-up-right', context = '') {
  const href = safeURL(value);
  if (!href) return '';
  return `<a target="_blank" rel="noopener noreferrer" class="${cls}" href="${esc(href)}">${esc(label)}${icon(glyph, 16)}<span class="sr-only">${context ? ' · ' + esc(context) : ''}${t(' (opens a new tab)', ' (nouvel onglet)', '（新标签页）')}</span></a>`;
}
export function shortDate(day, options = {}) {
  if (!validDay(day)) return '';
  return new Intl.DateTimeFormat(locale(), {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...options,
    timeZone: 'UTC',
  }).format(new Date(day + 'T12:00Z'));
}
export function range(start, end, brief = false) {
  if (!validDay(start)) return '';
  const fmt = new Intl.DateTimeFormat(locale(), {
    day: 'numeric',
    month: 'short',
    ...(brief ? {} : { year: 'numeric' }),
    timeZone: 'UTC',
  });
  const s = new Date(start + 'T12:00Z');
  return validDay(end) && end > start ? fmt.formatRange(s, new Date(end + 'T12:00Z')) : fmt.format(s);
}
export function raceDateText(row) {
  if (row.date_precision === 'event' || !row.date) {
    const dates = range(row.event_date || row.date, row.event_end_date);
    return dates
      ? text(dates, t('Meet dates', 'Dates de la compétition', '赛事日期'))
      : t('Date unavailable', 'Date indisponible', '日期未公布');
  }
  return shortDate(row.date);
}
export function stamp(when, withTime = true) {
  if (!when) return '';
  if (validDay(when)) return shortDate(when);
  const date = new Date(when);
  if (!Number.isFinite(+date)) return '';
  return date.toLocaleString(locale(), { dateStyle: 'medium', ...(withTime ? { timeStyle: 'short' } : {}) });
}
export const disc = (d) =>
  d === 'LT' ? t('Long track', 'Longue piste', '大道速滑') : t('Short track', 'Courte piste', '短道速滑');
export const roundName = (value) => {
  const rounds = {
    Final: t('Final', 'Finale', '决赛'),
    Semifinal: t('Semifinal', 'Demi-finale', '半决赛'),
    Quarterfinal: t('Quarterfinal', 'Quart de finale', '四分之一决赛'),
    Heat: t('Heat', 'Série', '预赛'),
    Results: t('Standings', 'Classement', '排名'),
  };
  return Object.hasOwn(rounds, value) ? rounds[value] : String(value || '');
};
export const missing = () => t('Not published', 'Non publié', '尚未公布');
export const unknown = () => t('Unavailable', 'Indisponible', '暂无信息');
export const raceTitle = (label) => t('Race ' + label, 'Course ' + label, '第 ' + label + ' 场');
export function resultLabel(row) {
  const status = String(row.status || '').toUpperCase();
  const messages = {
    DNS: t('Did not start', 'Non partant', '未出发'),
    PEN: t('Penalty', 'Pénalité', '判罚'),
    DNF: t('Did not finish', 'Abandon', '未完赛'),
    DQ: t('Disqualified', 'Disqualification', '取消资格'),
    DSQ: t('Disqualified', 'Disqualification', '取消资格'),
    NT: t('No time', 'Sans temps', '无成绩'),
    'FIN-NT': t('Finished without a time', 'Arrivée sans temps', '完赛无计时'),
    ADV: t('Advanced', 'Qualifié', '晋级'),
    YC: t('Yellow card', 'Carton jaune', '黄牌'),
    RC: t('Red card', 'Carton rouge', '红牌'),
    WD: t('Withdrawn', 'Retrait', '退赛'),
    WDR: t('Withdrawn', 'Retrait', '退赛'),
    UNVERIFIED: t('Under review', 'En révision', '核实中'),
  };
  if (hasValidTime(row)) return { main: formatTime(row.time_ms), detail: place(row.rank) };
  if (row.suspect || status === 'UNVERIFIED')
    return { main: t('Review', 'Révision', '核实中'), detail: messages.UNVERIFIED };
  // Some result codes retain a printed clock without being
  // eligible for a best, a comparison, a gap or the plotted time scale.
  if (
    /^(?:ADV|ADD)(?:-[A-Z0-9]+)?$/.test(status) &&
    Number.isSafeInteger(row.time_ms) && row.time_ms > 0 && row.time_ms < 1800000 &&
    (row.time_raw == null || parseTime(row.time_raw) === row.time_ms)
  )
    return {
      main: row.time_raw ?? formatTime(row.time_ms),
      detail: status,
      timedStatus: true,
      explanation: messages[status.split('-')[0]],
    };
  return { main: status || '—', detail: messages[status] || messages[status.split('-')[0]] || messages.NT };
}
export const place = (rank) => (rank ? t('Place ' + rank, 'Rang ' + rank, '第 ' + rank + ' 名') : '');
export const humanName = (person) => displayName(person?.name || '');
let sharedStyles = {}, avatarFacts;
export const portrait = (id, style = sharedStyles[id] || defaultStyle(id)) =>
  picture(style, avatarFacts?.get(id)?.gender);
export function setAvatars(styles = sharedStyles, facts = avatarFacts) {
  if(styles === sharedStyles && facts === avatarFacts)return;
  sharedStyles = styles;
  avatarFacts = facts;
  for (const img of $$('img[data-portrait]')) {
    const src = portrait(img.dataset.portrait);
    if (img.src !== src) img.src = src;
  }
}
export const avatar = (person, cls = '') =>
  `<img class="avatar ${cls}" data-portrait="${esc(person.id)}" src="${portrait(person.id)}" alt="">`;
export const option = (key, label, chosen) =>
  `<option value="${esc(key)}"${String(key) === String(chosen) ? ' selected' : ''}>${esc(label)}</option>`;
export const listen = (root, event, selector, handler, options = {}) => {
  root.addEventListener(
    event,
    (e) => {
      const match = e.target.closest(selector);
      if (match && root.contains(match)) handler(e, match);
    },
    options,
  );
};
export const busy = (label) => `<div class="busy" role="status">${icon('loader-circle')}${esc(label)}</div>`;
export const empty = (label, explanation = '', action = '', glyph = 'search') =>
  `<div class="empty">${icon(glyph, 28)}<strong>${esc(label)}</strong>${explanation ? `<p>${esc(explanation)}</p>` : ''}${action}</div>`;
export function saveControl(kind, id, labelOnly = false) {
  const saved = !!prefs[kind]?.[id];
  const txt = kind === 'races'
    ? saved ? t('Unsave race', 'Retirer la course', '取消收藏比赛') : t('Save race', 'Enregistrer la course', '收藏比赛')
    : saved ? t('Saved', 'Enregistré', '已收藏') : t('Save', 'Enregistrer', '收藏');
  return `<button type="button" class="save ${labelOnly ? 'icon-btn' : 'btn secondary'}" data-save="${kind}" data-id="${esc(id)}" aria-pressed="${saved}" title="${txt}" aria-label="${txt}">${icon(saved ? 'bookmark-check' : 'bookmark', 19)}${labelOnly ? '' : txt}</button>`;
}
let toastTimer;
export function toast(value) {
  const target = $('#toast');
  clearTimeout(toastTimer);
  target.hidden = false;
  target.textContent = value;
  toastTimer = setTimeout(() => {
    target.hidden = true;
  }, 3400);
}
export function dialog(title, content, cls = '') {
  const d = $('#modal');
  if (d.open) d.close();
  d.className = cls;
  d.innerHTML = `<div class="dialog-head"><h2 id="dialog-title">${esc(title)}</h2><button type="button" class="icon-btn" aria-label="${t('Close', 'Fermer', '关闭')}" data-close>${icon('x')}</button></div><div class="dialog-body">${content}</div>`;
  d.showModal();
  return d;
}
export function updateState(changes) {
  if (Object.keys(changes).every((key) => Object.is(changes[key], history.state?.[key]))) return;
  history.replaceState({ ...history.state, ...changes }, '', location.href);
}
export function setQuery(changes) {
  const { params } = route();
  for (const [k, v] of Object.entries(changes))
    if (v == null || v === '') params.delete(k);
    else params.set(k, v);
  const target = location.hash.split('?')[0] + (params.size ? '?' + params : '');
  if (location.hash !== target) history.replaceState(history.state, '', target);
}
export function back(label, fallback) {
  return `<a class="back" data-back href="${esc(fallback)}">${icon('arrow-left', 17)}${esc(label)}</a>`;
}
export function navigate(hash, state = {}) {
  window.dispatchEvent(new CustomEvent('skaterway-go', { detail: { hash, state } }));
}
export function refresh() {
  window.dispatchEvent(new CustomEvent('skaterway-refresh'));
}
export function serviceError(){
 return t('Live lookup is unavailable here. Use the official meet link.', 'Recherche en direct indisponible. Consultez le lien officiel.', '暂不支持实时查询，请查看官方赛事链接。');
}
export const serviceBase = '';
export {request} from './cloud.mjs';
// A race and its profile must come from the exact files indexed together.
export async function verifiedRecord(name) {
  const expected = catalogue.files?.[name];
  if (
    !/^[a-z0-9-]+$/.test(catalogue.generation) ||
    !/^(?:events\/)?[a-z0-9-]+\.json$/.test(name) ||
    !/^[a-f0-9]{64}$/.test(expected)
  )
    throw Error('Record missing from the active snapshot');
  const response = await fetch('athlete-data/' + catalogue.generation + '/' + name, {
    cache: 'no-cache',
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw Error('Missing record');
  const bytes = await response.arrayBuffer();
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  const actual = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
  if (actual !== expected) throw Error('Record no longer matches the active snapshot');
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}
const cache = new Map();
async function read(path, id, field) {
  if (!/^[a-z0-9-]+$/.test(id) || !/^[a-z0-9-]+$/.test(catalogue.generation))
    throw Error('Invalid saved reference');
  const key = path + id;
  if (!cache.has(key)) {
    if (cache.size >= 50) cache.delete(cache.keys().next().value);
    const promise = verifiedRecord(path + id + '.json')
      .then((obj) => {
        if (obj.id !== id || !Array.isArray(obj[field])) throw Error('Incorrect record');
        return obj;
      })
      .catch((err) => {
        cache.delete(key);
        throw err;
      });
    cache.set(key, promise);
  }
  return cache.get(key);
}
import {connectFeed,eventData,profileData} from './sync-feed.mjs';
connectFeed({archive,people,byId,byMeet,snapshot,refresh,route});
export async function loadProfile(id){
  const base=catalogue.files?.[id+'.json']?await read('',id,'results').catch(()=>null):null;
  return profileData(id,base);
}
export async function loadEvent(id){
  const base=catalogue.files?.['events/'+id+'.json']?await read('events/',id,'races').catch(()=>null):null;
  return eventData(id,base);
}
