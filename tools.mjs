import {
  t,
  esc,
  icon,
  formatTime,
  option,
  $,
  dialog,
  toast,
  external,
  safeURL,
  locale,
  range,
  shortDate,
  text,
  stamp,
  prefs,
} from './ui.mjs';
import { pace, parseTime, calendarFile, dayKey, instant, validDay, addDays } from './race-model.mjs';

function paceSource(source, custom) {
  const paper = external('https://repository.essex.ac.uk/22090/1/KoningsHettinga-2018-IJSPP-PrecedingRaceEffortsAffectPacingandShort-TrackSpeedSkatingPerformance.pdf#page=15',
    t('World Cup splits · Table 2','Temps de Coupe du monde · Tableau 2','世界杯分段数据 · 表 2'));
  if (source === 'quick1500') return t('Based on four skaters in one recorded final.','Estimation basée sur quatre patineurs dans une seule finale.','参考一场决赛中四位选手的分段用时。') +
    ` <a class="text-link" href="#/race/st-43dc70268d65b9c3f7/r-c41de93d5ca38b">Single Distance Series 4 ${icon('arrow-right',15)}</a>`;
  if (source === 'longTrack') return t('Based on published 400 m track splits for this distance, grouped by finish time.','D’après les temps publiés sur piste de 400 m pour cette distance, regroupés par temps final.','按完赛时间分组，参考 400 米赛道该项目的公开分段成绩。');
  if (source === 'estimate') return t('Estimated from a standing start. No benchmark is available for this event.','Estimation avec départ arrêté. Aucune référence pour cette épreuve.','此项目暂无参考数据，按静止起跑估算。');
  if (custom) return t('Your opening split is fixed. The remaining laps use World Cup pacing.', 'Votre départ est fixé. Les tours suivants reprennent le profil de Coupe du monde.', '已固定你的起步用时，后续圈速参考世界杯。') + ' ' + paper;
  const note = source === 'benchmark'
    ? t('The opening half-lap uses 500 m benchmarks by finish second. The full laps follow World Cup pacing.','Le départ sur un demi-tour suit les repères du 500 m par seconde de temps final. Les tours suivants reprennent le profil de Coupe du monde.','按 500 米完赛秒数匹配起步半圈，后续圈速参考世界杯。')
    : source === 'scaled500'
      ? t('Opening estimated outside the 40–50.99 s benchmark range.','Départ estimé hors de la plage de référence de 40 à 50,99 s.','目标超出 40 至 50.99 秒参考范围，起步用时为估算值。')
      : t('World Cup lap averages scaled to your goal. Pack tactics can change the start.','Moyennes de Coupe du monde adaptées à votre objectif. Le départ varie selon la tactique du peloton.','按目标时间换算世界杯平均分段，跟滑战术会影响起步速度。');
  return note + ' ' + paper;
}

export function paceTool(distance = 500, track = 111.12, host = null) {
  const title = t('Pace calculator', 'Calculateur d’allure', '配速计算');
  const markup = `<form id="pace">
    <div class="pace-inputs">
      <label>${t('Distance (m)','Distance (m)','距离（米）')}<input type="number" required min="1" max="10000" step="1" value="${Number(distance)||500}" name="metres"></label>
      <label>${t('Track','Piste','赛道')}<select name="track">${[111.12,100,400].map(n=>option(n,n+' m',track)).join('')}</select></label>
      <label>${t('Finish goal','Temps visé','完赛目标')}<input type="text" name="goal" required maxlength="10" autocomplete="off"></label>
    </div>
    <button class="btn primary" type="submit">${t('Calculate pace','Calculer l’allure','计算配速')} ${icon('arrow-right',17)}</button>
    <small role="alert"></small>
  </form><div id="pace-results"></div>`;
  const d = host || dialog(title,markup);
  if(host) host.innerHTML=markup;
  const form = $('#pace',d), output = $('#pace-results',d);
  const {metres,track:ice,goal} = form.elements;
  const error = $('small',form);
  const hint = () => {
    const examples = +ice.value === 400
      ? {500:'41.00',1000:'1:21.00',1500:'2:05.00',3000:'4:25.00',5000:'7:05.00',10000:'14:30.00'}
      : {500:'45.00',1000:'1:30.00',1500:'2:20.00',3000:'4:50.00'};
    goal.placeholder = examples[metres.value] || 'm:ss.00';
  };
  hint();
  if(!host) goal.focus();
  form.oninput = () => { hint(); output.replaceChildren(); error.textContent=''; };
  form.onsubmit = e => {
    e.preventDefault();
    const m=+metres.value, track=+ice.value, ms=parseTime(goal.value);
    const plan=pace(m,track,ms);
    if(!plan){
      error.textContent=t('Enter a finish time like 45.25 or 1:32.500.','Saisissez un temps comme 45,25 ou 1:32,500.','请输入有效时间，如 45.25 或 1:32.500。');
      goal.focus();
      return;
    }
    error.textContent='';
    const single=plan.parts.length===1, first=plan.parts[0], half=first.fraction===0.5;
    const startLabel = single ? t('Finish','Arrivée','完赛') : half ? t('Opening ½ lap','Premier ½ tour','起步半圈') :
      first.fraction===1 ? t('First lap','Premier tour','第一圈') : t('First ','Départ · ','起步 ')+Number(first.metres.toFixed(1))+' m';
    const quickOption = plan.source==='worldCup' && m===1500;
    const presets = plan.starts ? [
      ['strong',t('Strong','Rapide','快速')],['average',t('Average','Moyen','平均')],['slower',t('Slower','Lent','较慢')]
    ].filter(([key])=>plan.starts[key]) : quickOption ? [['pack',t('Pack','Peloton','跟滑')],['quick',t('Fast start','Départ rapide','快起步')]] : [];
    const customLabel = t('My start','Mon départ','我的起步');
    const preset = plan.starts ? 'average' : quickOption ? 'pack' : 'auto';
    if (!single && !presets.length) presets.push(['auto',t('Suggested','Suggéré','建议值')]);
    if (!single) presets.push(['custom',customLabel]);
    output.innerHTML=`${single?'':`<div class="pace-choice" role="group" aria-label="${t('Start','Départ','起步')}">
      ${presets.map(([key,label])=>`<button type="button" data-start="${key}">${label}${plan.starts?.[key]?`<small>${(plan.starts[key]/1000).toFixed(2)} s</small>`:''}</button>`).join('')}
      </div>
      <label class="pace-custom" hidden><span>${startLabel} (s)<small></small></span><input type="text" maxlength="10" inputmode="decimal" autocomplete="off" aria-describedby="pace-invalid"></label>
      <small id="pace-invalid" role="alert"></small>`}<div class="plan"></div>`;
    const custom=$('.pace-custom',output), field=$('input',output), target=$('.plan',output);
    let quick=false, visibleStart=first.time;
    function draw(result){
      if(!single) $('#pace-invalid',output).textContent=result?'':t('Enter a positive split below your finish time.','Le départ doit être positif et inférieur au temps visé.','起步用时须大于零且小于完赛时间。');
      if(!result){target.replaceChildren();return;}
      visibleStart=result.parts[0].time;
      const summary=(label,value)=>`<div><small>${label}</small><b class="numeric">${value}</b></div>`;
      const speed=result.speed.toLocaleString(locale(),{maximumFractionDigits:2})+' km/h';
      target.innerHTML=`<div class="pace-values" role="status">
        ${summary(startLabel,formatTime(result.parts[0].time))}
        ${single?'':summary(t('Remaining avg.','Moy. par tour restant','后续平均圈时'),formatTime(result.remaining))}
        ${summary(t('Avg. speed','Vitesse moy.','平均速度'),speed)}
      </div>
      ${single?'':`<table class="data-table"><thead><tr><th>${t('Crossing','Passage','过线')}</th><th>${t('Split','Partiel','分段')}</th><th>${t('Elapsed','Cumul','累计')}</th></tr></thead>
        <tbody>${result.parts.map((part,i)=>{
          const label=i===0?startLabel:t('Lap ','Tour ','圈次 ')+(i+(first.fraction===1?1:0));
          return `<tr><th scope="row">${label}</th><td>${formatTime(part.time)}</td><td>${formatTime(part.total)}</td></tr>`;
        }).join('')}</tbody></table>
        <details class="pace-note"><summary>${t('How these splits are estimated','Méthode de calcul','配速估算方法')}</summary>
          ${paceSource(result.source,!custom.hidden)}</details>`}`;
    }
    function select(key){
      for(const button of output.querySelectorAll('[data-start]')) button.setAttribute('aria-pressed',String(button.dataset.start===key));
      if(single)return draw(plan);
      custom.hidden=key!=='custom';
      if(!custom.hidden){
        field.value=(visibleStart/1000).toFixed(3);
        if(quickOption) $('small',custom).textContent=quick
          ? t('Fast-start profile','Profil de départ rapide','快起步配速')
          : t('Pack profile','Profil de peloton','跟滑配速');
        field.focus(); field.select(); field.oninput();
      }else{
        quick=key==='quick';
        draw(pace(m,track,ms,{quick,customStart:plan.starts?.[key]}));
      }
    }
    if(field)field.oninput=()=>draw(pace(m,track,ms,{quick,customStart:parseTime(field.value)||0}));
    output.onclick=event=>{
      const button=event.target.closest('[data-start]');
      if(button)select(button.dataset.start);
    };
    select(preset);
    if(host && output.getBoundingClientRect().top > window.innerHeight*0.53) {
      const header = document.getElementById('site-header');
      const top = Math.max(0,header?.getBoundingClientRect().bottom || 0);
      window.scrollBy({top:output.getBoundingClientRect().top-top-60,behavior:'instant'});
    }
  };
}
function calendarDownload(item, extras, includeMeet = true) {
  const file = calendarFile(item, extras, includeMeet);
  if (!file.includes('BEGIN:VEVENT')) {
    toast(t('Start time unavailable.', 'Heure de départ inconnue.', '出发时间未公布。'));
    return;
  }
  const u = URL.createObjectURL(new Blob([file], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = u;
  a.download = 'Skaterway-' + String(item.id).replace(/[^\w-]/g, '-') + '.ics';
  return a;
}
export function exportCalendar(item, extras, includeMeet = true) {
  const a = calendarDownload(item, extras, includeMeet);
  if (!a) return;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  toast(
    t(
      'Import the file into your calendar to set the reminders.',
      'Importez le fichier dans votre calendrier pour activer les rappels.',
      '请将文件导入日历以设置提醒。',
    ),
  );
}
export function deadlineLabel(d) {
  return d.kind === 'regular'
    ? t('Regular deadline', 'Date limite', '常规截止时间')
    : d.kind === 'late'
      ? t('Late deadline', 'Date limite tardive', '延迟报名截止时间')
      : t('Entry deadline', 'Fin des inscriptions', '报名截止时间');
}
export function googleMeetURL(item) {
  if (!validDay(item.date)) return '';
  const end = validDay(item.end) && item.end >= item.date ? item.end : item.date;
  const query = new URLSearchParams({
    action: 'TEMPLATE',
    text: item.name,
    dates: (item.date + '/' + addDays(end, 1)).replaceAll('-', ''),
    location: item.place || '',
    details: [item.description, safeURL(item.url)].filter(Boolean).join('\n'),
  });
  return 'https://calendar.google.com/calendar/render?' + query;
}

export function meetCalendar(m) {
  const reminders = [];
  for (const d of m.deadlineReports || []) {
    if (d.stale || d.date < dayKey(new Date(), d.timezone)) continue;
    const start = instant(d.date, d.time, d.timezone);
    if (start && Date.parse(start) < Date.now()) continue;
    if (
      reminders.some(
        (r) => r.date === d.date && r.time === d.time && r.kind === d.kind && r.timezone === d.timezone,
      )
    )
      continue;
    reminders.push({
      ...d,
      id: ['deadline', d.kind, d.date, d.time, d.timezone].filter(Boolean).join('-'),
      name: deadlineLabel(d) + ' · ' + m.name,
      minutes: 1440,
      description: text(
        d.time && !start
          ? text(
              d.time,
              d.timezone,
              t(
                'No confirmed time zone or exact instant.',
                'Fuseau ou heure exacte à confirmer.',
                '时区或准确时刻待确认。',
              ),
            )
          : '',
        t(
          'Verify the cutoff time with the organizer.',
          'Confirmez l’heure limite auprès de l’organisateur.',
          '请向主办方确认具体截止时间。',
        ),
      ),
    });
  }
  const item = {
    ...m,
    url: safeURL(m.sources?.[0]?.url),
    description: t(
      'Check the organizer for schedule changes.',
      'Vérifiez les modifications auprès de l’organisateur.',
      '请向主办方确认最新日程。',
    ),
  };
  const google = googleMeetURL(item);
  if (!google) return toast(t('Meet date unavailable.', 'Date indisponible.', '赛事日期暂不可用。'));
  const download = calendarDownload(item, reminders);
  const d = dialog(
    t('Add to calendar', 'Ajouter au calendrier', '添加到日历'),
    `<div class="stack">
      <div class="stack-sm"><strong>${esc(m.name)}</strong><span class="muted">${esc(text(range(m.date,m.end),m.place))}</span></div>
      <div class="stack-sm">
        ${external(google, t('Google Calendar','Google Agenda','Google 日历'), 'btn navy wide')}
        <small>${t('Set a reminder, then choose Save.', 'Ajoutez un rappel, puis enregistrez.', '设置提醒后点击保存。')}</small>
      </div>
      <div class="stack-sm">
        <a class="btn secondary wide" href="${esc(download.href)}" download="${esc(download.download)}">${icon('download',17)}${t('Download .ics','Télécharger le fichier .ics','下载 .ics 文件')}</a>
        <small>${t('Open the file in Apple Calendar or Outlook. It includes a reminder one day before the meet.', 'Ouvrez le fichier dans Calendrier Apple ou Outlook. Un rappel est prévu la veille.', '在 Apple 日历或 Outlook 中打开文件，内含赛前一天提醒。')}</small>
      </div>
    </div>`,
  );
  d.addEventListener('close', () => setTimeout(() => URL.revokeObjectURL(download.href), 10000), {once:true});
}
