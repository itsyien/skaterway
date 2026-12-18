// Group existing URLs without changing deep links or history.
export function destination({section, path, params}) {
  switch (section) {
    case 'competitions': return ['races', params.get('view') === 'results' ? 'results' : 'competitions'];
    case 'meet': return ['races', 'competitions'];
    case 'event': return ['races', 'results'];
    case 'race': return ['races', path.length === 3 ? 'results' : 'race'];
    case 'day': return ['races', 'race'];
    case 'athlete':
    case 'skaters': return ['explore', 'skaters'];
    case 'rankings':
    case 'compare': return ['explore', section];
    case 'videos': return ['explore', 'videos'];
    case 'me':
    case 'connections':
    case 'performance':
    case 'account':
    case 'saved': return ['me', section];
    case 'tools': return ['me','me'];
    default: return [section];
  }
}
