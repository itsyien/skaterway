// The snapshot is generated locally from organizer listings.
const snapshot = window.SKATERWAY_DATA || {events: [], sources: []};
const today = new Date();
const todayKey = [today.getFullYear(), String(today.getMonth()+1).padStart(2,'0'), String(today.getDate()).padStart(2,'0')].join('-');
const events = snapshot.events.filter(e => e.end >= todayKey);
const list = document.querySelector('#event-list');
const filter = document.querySelector('#province');
const count = document.querySelector('#result-count');
const empty = document.querySelector('#empty');
const escapeHtml = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const localDate = value => { const [y,m,d] = value.split('-').map(Number); return new Date(y,m-1,d); };
const safeLink = value => { try {const u=new URL(value); return u.protocol === 'https:' && !u.username && !u.password ? u.href : null;} catch {return null;} };
const prettyDate = value => {if (!value) return 'date unavailable'; const d=new Date(value); return Number.isNaN(d.getTime()) ? 'date unavailable' : d.toLocaleDateString('en-CA',{year:'numeric',month:'short',day:'numeric'});};
function dateLabel(e) {
  const start = localDate(e.date), end = localDate(e.end);
  const month = start.toLocaleDateString('en-CA',{month:'short'}).toUpperCase();
  let days = String(start.getDate());
  if (e.date !== e.end) days += start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear() ? `&#8211;${end.getDate()}` : ` &#8211; ${end.toLocaleDateString('en-CA',{month:'short',day:'numeric'})}`;
  return `<span class="date">${escapeHtml(month)} <strong>${escapeHtml(days).replace('&amp;#8211;', '&#8211;')}</strong><span>${start.getFullYear()}</span></span>`;
}
function eventDetails(e) {
  const sources=(e.sources || []).filter(s=>safeLink(s.url));
  const references=sources.map(s=>`<li><a href="${escapeHtml(safeLink(s.url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.name)} &#8599;</a> <span> &middot; ${s.stale ? 'Last successful check' : 'Checked'} ${escapeHtml(prettyDate(s.checked))}</span></li>`).join('');
  const regs=(e.registrations || []).map(safeLink).filter(Boolean);
  const docs=(e.requirements || []).map(safeLink).filter(Boolean);
  const registration = regs.length===1 ? `<a href="${escapeHtml(regs[0])}" target="_blank" rel="noopener noreferrer">Open registration &#8599;</a>` : regs.length>1 ? 'See organizer listings below.' : 'Not available';
  const deadlines = [...new Set((e.deadlineReports || []).map(x=>x.date))];
  const deadline = deadlines.length === 1 ? `${escapeHtml(localDate(deadlines[0]).toLocaleDateString('en-CA',{year:'numeric',month:'short',day:'numeric'}))} <span class="deadline-note">(time and time zone not captured)</span>` : 'See organizer listings below.';
  const requirements = docs.length===1 ? `<a href="${escapeHtml(docs[0])}" target="_blank" rel="noopener noreferrer">View event information &#8599;</a>` : 'See organizer listings below.';
  return `<div class="event-details"><p><span class="detail-label">Requirements &amp; schedule</span>${requirements}</p><p><span class="detail-label">Registration</span>${registration}</p><p><span class="detail-label">Registration deadline</span>${deadline}</p><div class="detail-source"><strong>Organizer sources</strong><ul>${references}</ul></div></div>`;
}
function render() {
  const visible = events.filter(e => (filter.value === 'all' || e.province === filter.value) && calendarEventVisible(e)).sort((a,b) => a.date.localeCompare(b.date));
  count.textContent = `${visible.length} ${visible.length === 1 ? 'event' : 'events'}`;
  empty.hidden = visible.length !== 0;
  list.innerHTML = visible.map(e => `<details class="event"><summary>${dateLabel(e)}<span><span class="event-title">${escapeHtml(e.name)}</span><br><span class="meta">${escapeHtml(e.place)} &middot; ${escapeHtml(e.province)} &middot; Short track</span></span><span class="badge ${e.statusReports?.length ? 'closed' : 'unknown'}">${e.statusReports?.some(r=>r.status==='closed') ? 'Source reports registration closed' : e.statusReports?.some(r=>r.status==='late') ? 'Source reports late registration' : 'Registration status unknown'}</span><span class="plus" aria-hidden="true">+</span></summary>${eventDetails(e)}</details>`).join('');
}
const available=snapshot.sources.filter(s=>s.available).length;
const failedSources=snapshot.sources.filter(s=>s.error);
const failed=failedSources.length;
const status=document.querySelector('#data-status');
status.textContent = !snapshot.sources.length || !available ? 'Competition data is unavailable.' : failed ? `Could not update ${failedSources.map(s=>s.name).join(', ')}. Showing previously saved listings where available.` : `Competition listings from ${available} sources. Coverage varies by province.`;
const heroMessage = document.querySelector('#hero-message');
function showHeroMessage(message) { heroMessage.textContent = message; heroMessage.hidden = false; }
document.querySelector('#watch-pro').addEventListener('click', () => { showHeroMessage('Pro racing is not available in this preview yet.'); });

// Check the small local status file while the preview is open; no cloud connection is needed.
const updateStatus=document.querySelector('#update-status');
const updateContainer=document.querySelector('#global-update');
const reloadData=document.querySelector('#reload-data');
function sameAthleteGeneration(statusGeneration,loadedGeneration){
  const pattern=/^(v-[a-f0-9]+)-([a-f0-9]{12})(?:-([a-f0-9]{12}))?-athlete-v(\d+)$/;
  const status=pattern.exec(String(statusGeneration || ''));
  const loaded=pattern.exec(String(loadedGeneration || ''));
  if(!status || !loaded)return statusGeneration===loadedGeneration;
  if(status[1]!==loaded[1] || status[2]!==loaded[2])return false;
  if(status[3] && loaded[3])return status[3]===loaded[3];
  return Number(status[4])<=Number(loaded[4]);
}
reloadData.addEventListener('click',()=>{const target=new URL(location.href);target.searchParams.set('data-version',String(Date.now()));location.assign(target.href);});
async function checkUpdateStatus(){
  if(location.protocol==='file:') return;
  try {
    const response=await fetch('update-status.json',{cache:'no-store'});
    if(!response.ok)return;
    const current=await response.json();
    if(current.state==='running'){updateContainer.hidden=false;updateStatus.hidden=false;reloadData.hidden=true;updateStatus.textContent='Updating local data...';}
    else if(['success','partial'].includes(current.state) && (current.generated!==snapshot.generated || (current.athleteGeneration && !sameAthleteGeneration(current.athleteGeneration,window.SKATERWAY_ATHLETES?.generation)) || (current.athleteUpdated && current.athleteUpdated!==window.SKATERWAY_ATHLETES?.updated))){
      updateContainer.hidden=false;updateStatus.hidden=false;reloadData.hidden=false;
      updateStatus.textContent=current.state==='success'?'Update ready.':'Update finished; some data could not be refreshed.';
    }
    else if(current.state==='error'){updateContainer.hidden=false;updateStatus.hidden=false;reloadData.hidden=true;updateStatus.textContent='Update could not finish. Previous listings are still available.';}
    else {updateContainer.hidden=true;updateStatus.hidden=true;reloadData.hidden=true;}
  } catch { /* Static and offline preview remains usable. */ }
}
checkUpdateStatus();
setInterval(checkUpdateStatus,8000);
