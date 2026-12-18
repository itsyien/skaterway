export async function readSnapshot(path, name, keys) {
  const response = await fetch(path, { cache: 'no-store', signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw Error('Snapshot not available');
  const raw = (await response.text()).trim();
  const marker = 'window.' + name + ' = ';
  const start = raw.indexOf(marker);
  if (start < 0 || !raw.endsWith(';')) throw Error('Unrecognized data');
  const data = JSON.parse(raw.slice(start + marker.length, -1));
  if (!keys.every((k) => Array.isArray(data?.[k]))) throw Error('Incomplete data');
  return data;
}
export const athleteIndex = () => readSnapshot('athletes-index.js', 'SKATERWAY_ATHLETES', ['athletes', 'events']);
