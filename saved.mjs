import {
  $,
  $$,
  t,
  esc,
  icon,
  archive,
  byMeet, future,
  prefs, account,
  byId,
  text,
  shortDate,
  range,
  saveControl,
  empty,
  loadEvent,
  meetLink,
  raceLink,
  formatTime,
  enc,
  refresh,
  persist,
  toast,
  route,
} from './ui.mjs';
import { athleteRow } from './profiles.mjs';
import { meetRows } from './meet-rows.mjs';
import { clipLabel, showScanProgress } from './recordings.mjs';
export const savedName = () => t('Saved', 'Favoris', '收藏');
export function savedDayRows() {
  return Object.values(prefs.days)
    .filter((d) => d && d.name && d.key)
    .sort((a, b) => (b.lastVisit || 0) - (a.lastVisit || 0))
    .map(
      (d) => `<div class="saved-pair">
   <a class="list-link" href="#/day/${enc(d.key)}" data-focus="day-${esc(d.key)}">${icon('flag', 19)}
   <span class="grow"><strong>${esc(d.name)}</strong><small>${esc(text(...(d.pins || []).map((p) => p.name))) || t('View races', 'Voir les courses', '查看场次')}</small></span>
   ${icon('chevron-right', 16)}</a>
   <button type="button" class="icon-btn" data-forget="${esc(d.key)}" aria-label="${esc(t('Remove ', 'Retirer ', '移除') + d.name)}">${icon('x', 18)}</button></div>`,
    )
    .join('');
}
export async function savedView(root, _, signal) {
  const upcoming = Object.keys(prefs.meets)
    .filter((k) => k.startsWith('meet:'))
    .map((k) => byMeet.get(k.slice(5)))
    .filter(Boolean)
    .sort((a, b) => a.date.localeCompare(b.date));
  const past = archive.filter((m) => prefs.meets['event:' + m.id]);
  const athletes = Object.keys(prefs.athletes)
    .map((k) => byId.get(k))
    .filter(Boolean);
  const days = savedDayRows(),
    movies = Object.keys(prefs.videos),
    races = Object.keys(prefs.races);
  const any = upcoming.length + past.length + athletes.length + days.length + movies.length + races.length;
  const section = (title, html) =>
    html ? `<section class="save-section"><h2>${title}</h2><div class="panel">${html}</div></section>` : '';
  const savedRaces = (keys, kind) => Promise.all(
    keys.map(async (key) => {
      const video = kind === 'videos';
      const [mid, rid] = key.split('/');
      try {
        const m = await loadEvent(mid);
        const r = m.races.find((r) => String(r.id) === rid);
        if (r && (!video || r.replay))
          return `<div class="saved-pair"><a class="list-link" href="${esc(raceLink({ event_id: mid, race_id: rid }, null, video ? { watch: 1 } : {}))}" data-focus="${kind}-${esc(key)}">
        ${icon(video ? 'circle-play' : 'flag')}<span class="grow"><strong>${esc(text(r.stage || r.round, r.distance + ' m', !video && r.label, m.name))}</strong>
        <small>${esc(text(range(m.date, m.end_date), video ? clipLabel(r.replay) : r.group))}</small></span>${icon('chevron-right', 16)}</a>${saveControl(kind, key, true)}</div>`;
      } catch {}
      return `<div class="saved-pair"><span>${video ? t('Video no longer available', 'Vidéo indisponible', '视频暂不可用') : t('Race unavailable', 'Course indisponible', '比赛暂不可用')}</span>${saveControl(kind, key, true)}</div>`;
    }),
  );
  const [bookmarks, videos] = await Promise.all([savedRaces(races, 'races'), savedRaces(movies, 'videos')]);
  if (signal.aborted) return;
  const unavailable = Object.keys(prefs.meets)
    .filter((k) => !upcoming.some((m) => k === 'meet:' + m.id) && !past.some((m) => k === 'event:' + m.id))
    .map(
      (k) =>
        `<div class="saved-pair"><span>${esc(prefs.meets[k].name)}<small>${t('No longer in this calendar', 'Retiré du calendrier', '已从日历移除')}</small></span>${saveControl('meets', k, true)}</div>`,
    )
    .join('');
  root.innerHTML = `<div class="wrap page saved-view">
   <div class="heading-line"><h1 tabindex="-1">${savedName()}</h1>
     <a class="text-link account-entry" href="#/account">${icon('circle-user-round',18)}${account ? esc(prefs.name) : t('Sign in', 'Se connecter', '登录')}</a></div>
   ${section(t('Racing Tools', 'Outils de course', '比赛工具'), days)}
   ${section(t('Competitions', 'Compétitions', '赛事'), meetRows(upcoming) + unavailable)}
   ${section(t('Skaters', 'Patineurs', '运动员'), athletes.map((p) => `<div class="saved-pair">${athleteRow(p)}${saveControl('athletes', p.id, true)}</div>`).join(''))}
   ${section(t('Races', 'Courses', '比赛'), bookmarks.join(''))}
   ${section(t('Videos', 'Vidéos', '视频'), videos.join(''))}
   <section class="save-section" data-scan-progress hidden></section>
   ${section(t('Result archives', 'Archives de résultats', '成绩归档'), meetRows(past, true))}
   ${
     any || unavailable
       ? ''
       : empty(
           t('Your saved races go here', 'Retrouvez vos favoris ici', '在这里查看收藏'),
           t(
             'Use the bookmark on a competition, skater, race or video to find it here.',
             'Enregistrez une compétition, un patineur, une course ou une vidéo pour les retrouver ici.',
             '点击赛事、运动员、比赛或视频旁的收藏图标即可添加。',
           ),
           `<a class="btn navy" href="#/competitions">${t('Browse competitions', 'Voir les compétitions', '浏览赛事')}${icon('arrow-right', 17)}</a>`,
           'bookmark',
         )
   }
   </div>`;
  showScanProgress(root, signal);
}
export async function toggleSaved(btn) {
  const { save: kind, id } = btn.dataset;
  if (
    !['meets', 'athletes', 'videos', 'races'].includes(kind) ||
    !id ||
    ['__proto__', 'constructor', 'prototype'].includes(id)
  )
    return;
  const old = prefs[kind][id];
  if (old) delete prefs[kind][id];
  else if (kind === 'meets' && id.startsWith('meet:')) prefs[kind][id] = { name: byMeet.get(id.slice(5))?.name };
  else prefs[kind][id] = true;
  const saved = await persist();
  if (!saved && account) {
    if (old) prefs[kind][id] = old;
    else delete prefs[kind][id];
    return;
  }
  if (saved)
    toast(
      old
        ? t('Removed from Saved', 'Retiré des favoris', '已取消收藏')
        : kind === 'meets' && id.startsWith('meet:') && future().some(m=>'meet:'+m.id===id)
          ? t('Saved · Reminder added to For You', 'Enregistré · Rappel ajouté dans Pour vous', '已收藏 · 提醒已添加到“推荐”')
          : account?.userId ? t('Saved to your account', 'Enregistré dans votre compte', '已保存到账户')
          : t('Saved on this device', 'Enregistré sur cet appareil', '已保存到本机'),
    );
  if (route().section === 'saved' || route().section === 'home') {
    refresh();
    return;
  }
  for (const b of $$('[data-save]'))
    if (b.dataset.save === kind && b.dataset.id === id) {
      const temp = document.createElement('template');
      temp.innerHTML = saveControl(kind, id, b.classList.contains('icon-btn'));
      const next = temp.content.firstElementChild,
        focused = document.activeElement === b;
      b.replaceWith(next);
      if (focused) next.focus({ preventScroll: true });
    }
}
