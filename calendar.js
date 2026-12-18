// Event date boundaries are explicit local calendar dates.
const calendarGrid = document.querySelector('#calendar-grid');
const monthHeading = document.querySelector('#calendar-month');
const clearDate = document.querySelector('#calendar-clear');
const firstDate = (events.map(e => e.date).sort()[0] || todayKey).split('-').map(Number);
let calendarMonth = new Date(firstDate[0], firstDate[1] - 1, 1);
let selectedDate = null;
const two = n => String(n).padStart(2, '0');
const dateKey = (year, month, day) => `${year}-${two(month + 1)}-${two(day)}`;
function eventEnd(e) { return e.end; }
function includesDate(e, day) { return e.date <= day && eventEnd(e) >= day; }
function calendarEventVisible(e) {
  const start = dateKey(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
  const end = dateKey(calendarMonth.getFullYear(), calendarMonth.getMonth(), new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate());
  return selectedDate ? includesDate(e, selectedDate) : e.date <= end && eventEnd(e) >= start;
}
function renderCalendar() {
  const year = calendarMonth.getFullYear(), month = calendarMonth.getMonth();
  monthHeading.textContent = calendarMonth.toLocaleDateString('en-CA', {month:'long', year:'numeric'});
  clearDate.hidden = !selectedDate;
  const matches = events.filter(e => filter.value === 'all' || e.province === filter.value);
  const offset = new Date(year, month, 1).getDay();
  const days = new Date(year, month + 1, 0).getDate();
  calendarGrid.innerHTML = '<span class="calendar-blank" aria-hidden="true"></span>'.repeat(offset) + Array.from({length:days}, (_, index) => {
    const day = index + 1, key = dateKey(year, month, day);
    const n = matches.filter(e => includesDate(e, key)).length;
    const label = new Date(year, month, day).toLocaleDateString('en-CA', {weekday:'long', month:'long', day:'numeric', year:'numeric'});
    return `<button type="button" class="calendar-day${n ? ' has-event' : ''}" data-date="${key}" aria-pressed="${selectedDate === key}" aria-label="${label}, ${n} ${n === 1 ? 'event' : 'events'}"><span>${day}</span>${n ? '<i aria-hidden="true"></i>' : ''}</button>`;
  }).join('');
  render();
}
calendarGrid.addEventListener('click', event => {
  const button = event.target.closest('button[data-date]');
  if (!button) return;
  selectedDate = selectedDate === button.dataset.date ? null : button.dataset.date;
  renderCalendar();
  calendarGrid.querySelector(`[data-date="${button.dataset.date}"]`)?.focus();
});
document.querySelector('#calendar-prev').addEventListener('click', () => { calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1); selectedDate = null; renderCalendar(); });
document.querySelector('#calendar-next').addEventListener('click', () => { calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1); selectedDate = null; renderCalendar(); });
clearDate.addEventListener('click', () => { selectedDate = null; renderCalendar(); document.querySelector('#calendar-month').focus(); });
filter.addEventListener('change', renderCalendar);
renderCalendar();
