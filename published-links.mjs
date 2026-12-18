// Folder membership is only a cheap fetch hint. Require the same publication, page,
// printed race identity and a complete one-to-one set of names, clubs and outcomes.
import { normalise, displayName } from './athlete-model.mjs';
function sourceParts(value) {
  const parts = /^https:\/\/app-cdn\.sportity\.com\/([a-z0-9-]{1,80})\/([^?#\/]+\.pdf)(?:#page=(\d+))?$/i.exec(
    String(value || ''),
  );
  if (!parts) return null;
  try {
    const file = decodeURIComponent(parts[2]);
    if (/[\/\\\x00-\x1f\x7f]/.test(file)) return null;
    return { bucket: parts[1], file, page: parts[3] ? Number(parts[3]) : null };
  } catch {
    return null;
  }
}
export const sourceBucket = (value) => sourceParts(value)?.bucket || '';
const identity = (row) =>
  JSON.stringify([
    normalise(displayName(row.name)),
    normalise(row.club),
    row.rank ?? null,
    row.time_ms ?? null,
    row.status || '',
    !!row.suspect,
  ]);
const stage = (value) => normalise(value).replace(/\s+/g, '');
function samePage(value, doc, page) {
  const src = sourceParts(value);
  return !!src && src.bucket === doc.bucket && src.file === doc.file && src.page === page;
}
// Some archives cite a whole results book and a different individual heat PDF on
// every participant row. The book alone and the generic "open" group prove nothing.
function inBook(item, meet, eventURL, race, doc) {
  if (
    !/^https:\/\/webapp\.sportity\.com\/event\/[a-z0-9_-]+\/[a-z0-9_-]+$/i.test(eventURL || '') ||
    meet.source !== eventURL ||
    race.athletes.length < 2
  )
    return false;
  const book = sourceParts(item.source);
  if (!book || book.bucket !== doc.bucket || !book.page || book.file === doc.file) return false;
  const title = /^[a-f0-9-]+_(?:(Female|Male) End of Competition Results|FinalEndOfDayResults)\.pdf$/i.exec(
    book.file,
  );
  if (!title) return false;
  const group = normalise(race.group);
  const section = /^(?:group [a-z]|open) (male|female)$/.exec(group);
  if (!section || (title[1] && title[1].toLowerCase() !== section[1])) return false;
  const collected = normalise(item.group);
  if (collected !== group && collected !== 'open ' + section[1]) return false;
  // Also require the original spelling. Search aliases cannot establish a page join.
  const exact = (s) =>
    String(s || '')
      .normalize('NFC')
      .trim()
      .toUpperCase()
      .replace(/\s+/g, ' ');
  const printed = new Map(race.athletes.map((p) => [identity(p), p]));
  return item.entries.every((p) => {
    const row = printed.get(identity(p));
    return (
      row &&
      exact(displayName(row.name)) === exact(displayName(p.name)) &&
      exact(row.club) === exact(p.club) &&
      samePage(p.source, doc, race.page)
    );
  });
}
export function archivedResult(race, events, eventURL = '') {
  const doc = sourceParts(race?.source);
  if (
    race?.status !== 'result' ||
    !doc ||
    !race.athletes?.length ||
    !Number.isSafeInteger(race.page) ||
    race.page < 1 ||
    (doc.page !== null && doc.page !== race.page)
  )
    return null;
  const keys = race.athletes.map(identity);
  if (new Set(keys).size !== keys.length) return null;
  let result = null;
  for (const meet of events) {
    if (meet.discipline !== 'ST') continue;
    for (const item of meet.races) {
      if (
        item.label !== race.label ||
        item.distance !== race.distance ||
        stage(item.round) !== stage(race.stage) ||
        item.entries.length !== keys.length
      )
        continue;
      if (item.date_precision === 'day' && race.date && item.date !== race.date) continue;
      if (race.program && item.program && String(race.program) !== String(item.program)) continue;
      const metres = Number(String(item.track || '').replace(/m$/i, ''));
      if (race.track_m && metres > 0 && Math.abs(metres - race.track_m) > 0.15) continue;
      const direct = normalise(item.group) === normalise(race.group) && samePage(item.source, doc, race.page);
      if (!direct && !inBook(item, meet, eventURL, race, doc)) continue;
      const set = new Map(item.entries.map((p) => [identity(p), p]));
      if (set.size !== keys.length || !keys.every((k) => set.has(k))) continue;
      if (result) return null;
      result = { meet, race: item, athleteId: (p) => set.get(identity(p))?.athlete_id };
    }
  }
  return result;
}
