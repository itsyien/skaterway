// Meeting documents stay in IndexedDB. Pins use only a published roster row on this device.
import {
  $,
  t,
  esc,
  enc,
  request,
  prefs,
  persist,
  byMeet,
  people,
  catalogue,
  toast,
  route,
  refresh,
  text,
  icon,
  serviceError,
  displayName,
  storageKey, account,
  url,
  dialog,
  navigate,
  verifiedRecord,
} from './ui.mjs';
import {
  newDay,
  delta,
  profileMap,
  matchCandidate,
  comparison,
  REFRESH_MS,
  reminderTargets,
  sportityURL,
  localIdentity,
  fresh,
  publishedMatch,
} from './race-day-model.mjs';

let database, speeds, rosterMap;
const recent = new Map(),
  ongoing = new Map(),
  errors = new Map();
const keyFor = async (link) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(link)))]
    .slice(0, 12)
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('');
function db() {
  if (!database)
    database = new Promise((ok, fail) => {
      const open = indexedDB.open('skaterway.publication', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('meets');
      open.onsuccess = () => ok(open.result);
      open.onerror = open.onblocked = () => fail(open.error || Error('Storage blocked'));
    });
  return database.catch((error) => {
    database = null;
    throw error;
  });
}
async function transact(mode, fn) {
  const handle = await db();
  return new Promise((resolve, reject) => {
    const tx = handle.transaction('meets', mode);
    const req = fn(tx.objectStore('meets'));
    tx.onabort = tx.onerror = () => reject(tx.error || Error('Storage failure'));
    tx.oncomplete = () => resolve(req.result);
  });
}
// Old boards used the meet key itself. New sheets are immutable until the
// preferences pointer commits, even if only the check timestamp changed.
const sheetKey = (key, day) => day?.sheetKey || key;
async function discardSheet(key) {
  try {
    await transact('readwrite', (s) => s.delete(key));
  } catch {}
}
export async function readDay(key) {
  if (!/^[a-f0-9]{24}$/.test(key || '') || !prefs.days[key]) return null;
  // IndexedDB and localStorage commit separately. Never pair one revision's
  // timings or pins with a different set of printed heats after a failed write.
  const matches = (data) => {
    const day = prefs.days[key];
    return (
      day &&
      data &&
      data.event_url === day.url &&
      data.revision === day.revision &&
      data.checked_at === day.checked &&
      Array.isArray(data.races)
    );
  };
  if (matches(recent.get(key))) return recent.get(key);
  try {
    const pointer = sheetKey(key, prefs.days[key]);
    const data = await transact('readonly', (s) => s.get(pointer));
    if (!matches(data) || pointer !== sheetKey(key, prefs.days[key])) return null;
    if (data.offlineOnly) Object.assign(prefs.days[key], { failed: true, progress: null });
    recent.set(key, data);
    return data;
  } catch {
    return null;
  }
}
function saveError() {
  return t(
    'Could not save the updated race list',
    'Impossible d’enregistrer la liste mise à jour',
    '无法保存更新后的场次表',
  );
}
let busy = false;
export const isLoading = () => busy;
export const pending = (key) => ongoing.has(key);
export const lastError = (key) => errors.get(key);
function waitForPoll(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
export async function openSportity(link, { force = false, onProgress = () => {} } = {}) {
  const normalized = sportityURL(link);
  if (!normalized)
    throw Error(
      t(
        'Enter a Sportity code, public event link or PDF.',
        'Saisissez un code, un lien public ou un PDF Sportity.',
        '请输入 Sportity 代码、公开赛事链接或 PDF。',
      ),
    );
  if (busy)
    throw Error(
      t(
        'Another competition is loading. Try again shortly.',
        'Une compétition est déjà en cours de chargement. Réessayez dans un instant.',
        '另一场赛事正在加载，请稍后再试。',
      ),
    );
  busy = true;
  const start = Date.now();
  try {
    let job = await request('/api/meet', { url: normalized, force });
    while (job.state === 'running' && Date.now() - start < 130000) {
      onProgress(job);
      await waitForPoll(job.total ? 900 : 550);
      job = await request('/api/meet?job=' + enc(job.job_id));
    }
    if (job.state === 'complete' && job.result && ['meet', 'choose-event'].includes(job.result.kind))
      return job.result;
    throw Object.assign(
      Error(
        t(
          'Unable to read the publication. Check the source or try again.',
          'Lecture impossible. Vérifiez la source ou réessayez.',
          '无法读取已发布内容。请检查来源或重试。',
        ),
      ),
      { status: 422 },
    );
  } catch (err) {
    if (err.status === 409)
      throw Error(
        t(
          'A competition is already loading. Try again shortly.',
          'Chargement en cours. Réessayez dans un instant.',
          '赛事加载中，请稍后再试。',
        ),
      );
    if (err.status === 400)
      throw Error(
        t(
          'Use a public Sportity event, channel or PDF link.',
          'Utilisez le lien public d’une compétition, d’un canal ou d’un PDF Sportity.',
          '请使用公开的 Sportity 赛事、频道或 PDF 链接。',
        ),
      );
    throw Error(err.status ? err.message : serviceError());
  } finally {
    busy = false;
  }
}
export async function recordDay(data, meetId = '', initial = false) {
  const canonical = sportityURL(data.event_url);
  if (!canonical || !Array.isArray(data.races) || !data.revision || !data.checked_at)
    throw Error(t('Read failed', 'Échec de lecture', '读取失败'));
  const owner = prefs;
  const key = await keyFor(canonical),
    prior = prefs.days[key],
    old = prior && (await readDay(key));
  if (old && Date.parse(old.checked_at) > Date.parse(data.checked_at)) return key;
  if (old?.races?.length && !data.races.length && data.incomplete) {
    throw Error(
      t(
        'No current sheets could be verified. Keeping your previous copy.',
        'Aucune nouvelle feuille n’a pu être vérifiée. La version précédente est conservée.',
        '未能核实本次场次表，已保留上次数据。',
      ),
    );
  }
  const candidate = meetId || prior?.meetId;
  const linked = publishedMatch(byMeet.get(candidate), data) ? candidate : '';
  const next = newDay(prior, data, key, linked);
  next.meetId = linked;
  if (initial) next.lastVisit = Date.now();
  const changes = delta(old, data);
  if (changes) next.changes = { ...changes, checked: data.checked_at, lostAnchor: !!prior?.progress };
  const pointer = key + ':' + crypto.randomUUID();
  let staged = false;
  try {
    await transact('readwrite', (s) => s.put(data, pointer));
    staged = true;
    next.sheetKey = pointer;
  } catch {}
  if (owner !== prefs || prior !== prefs.days[key]) {
    if (staged) await discardSheet(pointer);
    return owner === prefs && prefs.days[key] ? key : '';
  }
  const days = { ...prefs.days, [key]: next };
  const links = { ...prefs.links }, alarms = { ...prefs.alarms };
  for (const [id, ref] of Object.entries(links)) if (ref === key && id !== linked) delete links[id];
  if (linked) links[linked] = key;
  if (!prior || prior.revision !== data.revision) delete alarms[key];
  // Make the pending account revision visible to any edits queued behind it.
  const previous = {days:prefs.days, links:prefs.links, alarms:prefs.alarms};
  if (account && staged) Object.assign(prefs, {days, links, alarms});
  const committed = staged && await persist({ ...prefs, days, links, alarms });
  if (!committed && account && staged) Object.assign(prefs, previous);
  if (!committed && prior && !prior.temporary) {
    // Keep the previous pair. If preference writes are blocked, invalidate
    // old alerts on disk in the store that did accept the new publication.
    Object.assign(prior, { failed: true, progress: null });
    if (staged) {
      try {
        await transact('readwrite', (s) => {
          const removed = s.delete(pointer);
          if (old) s.put({ ...old, offlineOnly: true }, sheetKey(key, prior));
          return removed;
        });
      } catch {}
    }
    persist();
    errors.set(key, saveError());
    throw Error(saveError());
  }
  if (!committed) {
    delete next.sheetKey;
    next.temporary = true;
    if (!staged)
      toast(t('Browser storage unavailable. This race list is temporary.',
        'Stockage indisponible. La liste est temporaire.', '存储不可用，场次列表仅本次有效。'));
  }
  Object.assign(prefs, { days, links, alarms });
  recent.set(key, data);
  errors.delete(key);
  if (!committed && staged) await discardSheet(pointer);
  if (committed && prior && !prior.temporary) await discardSheet(sheetKey(key, prior));
  return key;
}
export async function syncDay(key, { force = false, onProgress = () => {} } = {}) {
  if (ongoing.has(key)) return ongoing.get(key);
  const owner = prefs;
  const day = prefs.days[key];
  if (!day) return null;
  if (busy && !force) return null;
  const task = (async () => {
    const before = day.revision;
    try {
      const next = await openSportity(day.url, { force, onProgress });
      if (owner !== prefs || !prefs.days[key]) return null;
      if (next.kind !== 'meet' || (await keyFor(sportityURL(next.event_url))) !== key)
        throw Error(
          t(
            'The event link changed. Open the competition again.',
            'Le lien de la compétition a changé. Ouvrez-la de nouveau.',
            '赛事链接已变化，请重新打开赛事。',
          ),
        );
      if (owner !== prefs) return null;
      await recordDay(next, day.meetId);
      return { changed: before !== next.revision, data: next };
    } catch (error) {
      if (owner !== prefs || !prefs.days[key]) return null;
      errors.set(key, error.message);
      prefs.days[key].failed = true;
      persist();
      return { failed: true };
    } finally {
      ongoing.delete(key);
      window.dispatchEvent(new CustomEvent('skaterway-day-change', { detail: { key, before } }));
    }
  })();
  ongoing.set(key, task);
  return task;
}
export async function loadComparisons() {
  if (!speeds) {
    if (!/^[a-z0-9-]+$/.test(catalogue.generation)) throw Error('generation');
    speeds = verifiedRecord('comparisons.json')
      .then((data) => {
        if (!data.records || data.generation !== catalogue.generation) throw Error('generation');
        return data.records;
      })
      .catch((err) => {
        speeds = null;
        throw err;
      });
  }
  return speeds;
}
export function dayComparison(day, race, person, records) {
  rosterMap ??= profileMap(people);
  const key = localIdentity(person);
  const match = matchCandidate(rosterMap, person, day.choices?.[key], catalogue.generation);
  const best = match.profile && records ? comparison(records[match.profile.id], race) : null;
  return { ...person, ...match, best, key };
}
export function forgetDay(key) {
  const info = prefs.days[key];
  if (!info) return;
  const d = dialog(
    t('Remove race board?', 'Supprimer ces courses ?', '移除比赛看板？'),
    `<p>${esc(info.name)}</p><p>${t('This removes the saved sheets, pins and reminders for this competition from this browser.', 'Les listes, les favoris et les rappels de cette compétition seront supprimés de ce navigateur.', '将删除本浏览器中该赛事的场次表、关注选手及提醒。')}</p>
    <div class="button-line"><button type="button" class="btn secondary" data-close>${t('Cancel', 'Annuler', '取消')}</button>
    <button type="button" class="btn primary" data-confirm>${t('Remove', 'Supprimer', '移除')}</button></div>`,
  );
  $('[data-confirm]', d).onclick = async () => {
    d.close();
    delete prefs.days[key];
    delete prefs.alarms[key];
    for (const [meetId, ref] of Object.entries(prefs.links)) if (ref === key) delete prefs.links[meetId];
    const removed = await persist();
    recent.delete(key);
    if (removed && !info.temporary) await discardSheet(sheetKey(key, info));
    if (route().section === 'day' && route().path[1] === key) navigate('#/race');
    else refresh();
    showAlerts();
  };
}

const lastAttempt = new Map();
let alertToken = 0,
  alertHTML = '';
export function countdown(item) {
  if (item.heats === 0) return t('Current heat', 'Course en cours', '当前场次');
  if (item.overdue) return t('Confirm with officials', 'À confirmer sur place', '请现场核实');
  if (item.heats === 1) return t('1 heat away', '1 course avant le départ', '还有 1 场');
  if (item.heats > 0)
    return t(item.heats + ' heats away', item.heats + ' courses avant le départ', '还有 ' + item.heats + ' 场');
  if (item.minutes > 0 && item.minutes <= 120)
    return t('In ' + item.minutes + ' min', 'Dans ' + item.minutes + ' min', item.minutes + ' 分钟后');
  return '';
}
export async function showAlerts() {
  const slot = $('#alerts'),
    token = ++alertToken;
  const list = [];
  for (const info of Object.values(prefs.days)) {
    if (!info?.remind || !fresh(info)) continue;
    const data = await readDay(info.key);
    for (const item of reminderTargets(info, data)) {
      const { r, people } = item;
      const identity = [r.id, r.source_revision, ...people.map(localIdentity).sort()].join('/');
      if (prefs.alarms[info.key]?.[identity]) continue;
      list.push({
        identity,
        key: info.key,
        title: people.map((p) => displayName(p.name)).join(', '),
        description: text(r.stage || r.round, r.distance + ' m', countdown(item), info.name),
        href: '#/day/' + enc(info.key) + '/' + enc(r.id),
      });
    }
  }
  if (token !== alertToken) return;
  const html = list
    .map(
      (
        alert,
        i,
      ) => `<div class="race-alert"><a href="${esc(alert.href)}">${icon('bell-ring')}<span><strong>${esc(alert.title)}</strong><small>${esc(alert.description)}</small></span></a>
      <button type="button" class="icon-btn" aria-label="${t('Dismiss reminder', 'Fermer le rappel', '关闭提醒')}" data-dismiss="${i}">${icon('x', 18)}</button></div>`,
    )
    .join('');
  if (alertHTML === html) return;
  alertHTML = html;
  slot.innerHTML = html;
  slot.onclick = (e) => {
    const btn = e.target.closest('[data-dismiss]');
    if (!btn) return;
    const alert = list[+btn.dataset.dismiss];
    prefs.alarms[alert.key] ??= {};
    prefs.alarms[alert.key][alert.identity] = Date.now();
    persist();
    showAlerts();
  };
}
async function check() {
  if (document.hidden) return;
  // Expire old alerts as soon as the tab wakes, before waiting for the reader.
  await showAlerts();
  window.dispatchEvent(new Event('skaterway-tick'));
  if (busy || document.hidden) return;
  const current = route().section === 'day' ? route().path[1] : '';
  const all = Object.values(prefs.days).filter(
    (info) =>
      info?.monitor &&
      info.scope === 'event' &&
      (info.key === current || info.remind || (info.current && info.pins.length)),
  );
  const due = all.filter(
    (day) => Date.now() - Math.max(Date.parse(day.checked) || 0, lastAttempt.get(day.key) || 0) >= REFRESH_MS,
  );
  due.sort((a, b) =>
    a.key === current ? -1 : b.key === current ? 1 : Date.parse(a.checked) - Date.parse(b.checked),
  );
  for (const info of due) {
    if (document.hidden || busy) break;
    lastAttempt.set(info.key, Date.now());
    await syncDay(info.key);
  }
}
export async function discardAccountSheets(days) {
  await Promise.all(Object.values(days).filter(day => day.sheetKey).map(day => discardSheet(day.sheetKey)));
}
export function startRaceChecks() {
  window.addEventListener('skaterway-account', () => {
    recent.clear();
    lastAttempt.clear();
    errors.clear();
    showAlerts();
  });
  const alerts = $('#alerts');
  new ResizeObserver(() =>
    document.documentElement.style.setProperty('--alerts-height', alerts.offsetHeight + 'px'),
  ).observe(alerts);
  window.addEventListener('skaterway-day-change', showAlerts);
  setInterval(check, 15000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) check();
  });
  window.addEventListener('storage', (ev) => {
    if (account || ev.key !== storageKey) return;
    try {
      const newer = JSON.parse(ev.newValue);
      if (!newer?.days) return;
      for (const [key, day] of Object.entries(prefs.days)) {
        if (day.temporary && !newer.days[key]) {
          newer.days[key] = day;
          if (day.meetId && newer.links) newer.links[day.meetId] ??= key;
        } else recent.delete(key);
      }
      for (const field of ['meets', 'athletes', 'alarms', 'days', 'videos', 'links'])
        if (newer[field]) prefs[field] = newer[field];
      const section = route().section;
      if (['day', 'saved', 'home'].includes(section) && document.activeElement === document.body) refresh();
      else window.dispatchEvent(new Event('skaterway-tick'));
      showAlerts();
    } catch {}
  });
  check();
}
