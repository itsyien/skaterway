import { localizedField, localizedLine } from './meet-locales.mjs';
import { t, esc, prefs, text, shortDate, range, icon, option, disc, meetLink, saveControl } from './ui.mjs';
import { regions } from './race-model.mjs';

export const provinceNames = () =>
  Object.fromEntries(Object.entries(regions).map(([code, names]) => [code, t(...names)]));
export const provinces = (chosen, heading = t('All Canada', 'Tout le pays', '所有省区')) =>
  option('', heading) +
  Object.entries(provinceNames())
    .map(([k, v]) => option(k, v, chosen))
    .join('');
export const translated = (m, key) => localizedField(m, key, prefs.language);
export const translateLine = (value) => localizedLine(value, prefs.language);
export const levelName = translateLine;
export const registrationLabels = () => ({
  lastClosed: t('Last reported closed', 'Fermeture signalée', '上次确认为已截止'),
  closed: t('Registration closed', 'Inscriptions closes', '报名已截止'),
  late: t('Late registration', 'Inscriptions tardives', '延迟报名'),
  link: t('Registration link', 'Lien d’inscription', '报名链接'),
  open: t('Registration open', 'Inscriptions ouvertes', '报名中'),
  unknown: t('Status unavailable', 'Statut inconnu', '报名状态不详'),
});
export const dateTile = (start, end) => {
  const sameMonth = end && end.slice(0, 7) === start.slice(0, 7);
  const month = shortDate(start, { year: undefined, day: undefined, month: 'short' }).replace(/\.$/, '');
  const days = sameMonth && end !== start ? +start.slice(8) + '–' + +end.slice(8) : +start.slice(8);
  return `<time class="date-tile" datetime="${esc(start)}"><b>${esc(month)}</b><span class="numeric${String(days).length > 2 ? ' multi' : ''}">${days}</span></time>`;
};
export function meetRows(list, past = false) {
  return list
    .map((m) => {
      const end = m.end_date || m.end || m.date;
      const href = meetLink(m.id, past);
      const key = (past ? 'event:' : 'meet:') + m.id;
      const province = provinceNames()[m.province] || m.province;
      return `<div class="meet-row"><a class="meet-link" data-focus="${esc(key)}" href="${esc(href)}">
      <span class="meet-info grow"><strong>${esc(m.name)} <span class="track-badge ${m.discipline === 'LT' ? 'track-long' : 'track-short'}">${esc(disc(m.discipline))}</span></strong>
      <small class="preview-line">${esc(text(province,range(m.date,end)))}</small></span>
      ${icon('chevron-right', 17)}</a>${saveControl('meets', key, true)}</div>`;
    })
    .join('');
}
