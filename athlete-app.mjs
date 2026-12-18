import { readSnapshot, athleteIndex } from './snapshot.mjs';
// The versioned athlete and race resources can be cached. Always revalidate both pointers.
const notice = document.getElementById('boot-notice');
let language = 'en';
try {
  language = JSON.parse(localStorage.getItem('skaterway.device.1'))?.language || 'en';
} catch {}
const t = (en, fr, zh) => (language === 'fr' ? fr : language === 'zh' ? zh : en);
const reload = document.querySelector('[data-boot-retry]');
reload.textContent = t('Try again', 'Réessayer', '重试');
reload.onclick = () => location.reload();

function error(message) {
  notice.hidden = false;
  notice.querySelector('span').textContent = message;
}
async function start() {
  const [calendar, athletes] = await Promise.allSettled([
    readSnapshot('events-data.js', 'SKATERWAY_DATA', ['sources', 'events']),
    athleteIndex(),
  ]);
  if (calendar.status === 'fulfilled') window.SKATERWAY_DATA = calendar.value;
  if (athletes.status === 'fulfilled') window.SKATERWAY_ATHLETES = athletes.value;
  if (!window.SKATERWAY_DATA && !window.SKATERWAY_ATHLETES) throw Error('No local snapshots');
  if (!window.SKATERWAY_DATA)
    error(
      t(
        'The calendar could not load. Saved results are still available.',
        'Le calendrier est indisponible. Les résultats archivés sont accessibles.',
        '日历加载失败，仍可查看已保存成绩。',
      ),
    );
  if (!window.SKATERWAY_ATHLETES)
    error(
      t(
        'Saved results could not load. The calendar is available.',
        'Archives indisponibles. Le calendrier reste accessible.',
        '已保存成绩加载失败，仍可查看赛事日历。',
      ),
    );
  await import('./shell.mjs?v=phase4a');
}
start().catch(() => {
  document.documentElement.lang = language === 'zh' ? 'zh-CN' : language === 'fr' ? 'fr-CA' : 'en-CA';
  document.getElementById('main-content').replaceChildren();
  error(
    t(
      'Skaterway could not load. Check the local preview and try again.',
      'Impossible de charger Skaterway. Vérifiez le service local et réessayez.',
      '无法加载 Skaterway，请检查本地服务并重试。',
    ),
  );
});
