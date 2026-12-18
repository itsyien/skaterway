import { $, $$, t, esc, icon, request, snapshot, serviceError, toast } from './ui.mjs';

let checking = false,
  timer,
  owner = false,
  updating = false;
export function restoreCalendarState() {
  enable(updating);
}
const prompt = () => t('Load changes', 'Charger les nouveautés', '加载更新');
const oneDay = 86400_000;
const checkAge = () => Date.now() - Date.parse(snapshot.generated);
const expired = () => checkAge() > oneDay || !Number.isFinite(checkAge());
function inform(text, action = '') {
  const slot = $('#updates');
  slot.innerHTML = text
    ? `<div class="callout">${icon(action === 'reload' ? 'calendar-check' : action === 'retry' ? 'wifi-off' : 'refresh-cw', 17)}
    <span class="grow">${esc(text)}</span>
    ${action === 'reload' ? `<button class="text-link" data-reload>${prompt()}</button>` : action === 'retry' ? `<button class="text-link" data-sync>${t('Try again', 'Réessayer', '重试')}</button>` : ''}
    <button class="icon-btn" aria-label="${t('Close', 'Fermer', '关闭')}" data-hide>${icon('x', 16)}</button></div>`
    : '';
  if (text) $('[data-hide]', slot).onclick = () => slot.replaceChildren();
}
function enable(busy) {
  updating = busy;
  for (const btn of $$('[data-sync]')) {
    btn.disabled = busy;
    btn.setAttribute('aria-busy', String(busy));
    $('.i', btn)?.classList.toggle('rotating', busy);
  }
}
let lastAttempt = 0;
async function check(manual = false, poll = false) {
  if (checking) return;
  checking = true;
  clearTimeout(timer);
  try {
    let status;
    owner = manual;
    {
      const response = await fetch('update-status.json', { cache: 'no-store', signal: AbortSignal.timeout(5000) });
      if (!response.ok) throw Error('status');
      status = await response.json();
      if (status.state === 'running' && !status.started) status.started = response.headers.get('Last-Modified');
    }
    if (status.state === 'running') {
      enable(true);
      if (
        !owner &&
        (!Number.isFinite(Date.parse(status.started)) || Date.now() - Date.parse(status.started) > 21 * 60_000)
      ) {
        inform(
          t(
            'The last update was interrupted. Saved events are still available.',
            'Dernière mise à jour interrompue. Les données enregistrées sont disponibles.',
            '上次更新中断，仍可查看已保存赛事。',
          ),
          'retry',
        );
        enable(false);
        return;
      }
      timer = setTimeout(() => check(false, true), 3500);
      return;
    }
    enable(false);
    if (status.state === 'error' || status.state === 'failed') {
      inform(
        t(
          'Could not refresh the calendar. Using the previous copy.',
          'Échec de la mise à jour. Les dernières données sont conservées.',
          '日历更新失败，已保留上次数据。',
        ),
        'retry',
      );
    } else if (Date.parse(status.generated) > Date.parse(snapshot.generated)) {
      inform(
        status.athleteError
          ? t(
              'Calendar updated. Saved skater results could not be refreshed.',
              'Calendrier à jour. Les résultats archivés n’ont pas pu être actualisés.',
              '日历已更新，运动员历史成绩刷新失败。',
            )
          : status.state === 'partial'
            ? t(
                'Some sources updated. A previous copy was kept for the others.',
                'Mise à jour partielle. Les données antérieures sont conservées pour les autres sources.',
                '部分来源更新，其他来源已保留旧副本。',
              )
            : t('An updated calendar is ready.', 'Le calendrier a été mis à jour.', '新日历已就绪。'),
        'reload',
      );
    } else if (owner) {
      inform('');
      toast(t('Calendar checked', 'Calendrier vérifié', '日历已核对'));
    }
    owner = false;
  } catch {
    if (owner || manual) inform(serviceError(), 'retry');
    enable(false);
    owner = false;
  } finally {
    checking = false;
  }
}
export function calendarUpdate() {
  if ($('#modal').open) $('#modal').close();
  check(true);
}
export function startCalendarChecks() {
  if (!window.SKATERWAY_DATA) return;
  check();
  setInterval(() => {
    if (!document.hidden && !owner) check();
  }, 5 * 60_000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !owner) check();
  });
}
