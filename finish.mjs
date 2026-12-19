import {replayClip} from './race-video.mjs';
import { $, $$, saveControl, esc, icon, text, displayName, hasValidTime, resultLabel, t, place, formatTime } from './ui.mjs';

// A result needs a clear focal point even on a phone with the roster below the fold.
export function finishPanel(entries, focus) {
  const leaders = entries.filter((row) => row.rank === 1 && hasValidTime(row));
  const first = leaders.length === 1 ? leaders[0] : null;
  const selected = focus || first;
  if (!selected) return '';
  const state = resultLabel(selected);
  const valid = hasValidTime(selected);
  const difference = valid && first && selected.time_ms > first.time_ms ? selected.time_ms - first.time_ms : null;
  const timeGap = difference ? '+' + (difference / 1000).toFixed(3) + ' s' : '';
  const caption = valid ? text(place(selected.rank), timeGap) : text(state.detail, state.explanation);
  return `<div class="finish-panel">
      <div class="finish-name"><span>${focus ? t('Selected skater', 'Patineur sélectionné', '所选运动员') : t('First place', 'Première place', '第一名')}</span>
      <strong>${esc(displayName(selected.name))}</strong></div>
      <div class="finish-score"><strong class="numeric">${esc(state.main)}</strong><span>${esc(caption)}</span></div>
    </div>`;
}
export function raceShortcuts(race, eventId) {
  const video = replayClip(race.replay),
    hasSplits = race.entries?.some((p) => hasValidTime(p) && (p.broadcast?.observations?.length || p.splits?.length));
  return `<div class="race-shortcuts">
      ${
        video
          ? `<button type="button" class="btn primary watch-race" aria-haspopup="dialog" data-watch-race>${icon('circle-play', 23)}
        ${race.replay.verification === 'screen' ? t('Watch race', 'Voir la course', '观看比赛') : t('Watch video', 'Voir la vidéo', '观看视频')}</button>`
          : ''
      }
      ${saveControl('races', eventId + '/' + race.id)}
      ${hasSplits ? `<button type="button" class="text-link" data-jump="#lap-section">${icon('timer', 17)}${t('Lap times', 'Temps par tour', '每圈用时')}</button>` : ''}
    </div>`;
}
export function jumps(root) {
  for (const btn of $$('[data-jump]', root))
    btn.onclick = () => {
      const target = $(btn.dataset.jump, root);
      if (!target) return;
      const heading = $('h2', target) || target;
      heading.setAttribute('tabindex', '-1');
      heading.focus({ preventScroll: true });
      target.scrollIntoView({
        block: 'start',
        behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'instant' : 'smooth',
      });
    };
}
