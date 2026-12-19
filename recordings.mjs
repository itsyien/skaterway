import {
  $,
  t,
  esc,
  enc,
  icon,
  external,
  saveControl,
  request,
  serviceError,
  shortDate,
  stamp,
  dialog,
  option,
  toast,
  refresh,
  catalogue,
  meetLink,
  range,
} from './ui.mjs';
import { athleteIndex } from './snapshot.mjs';
import { replayClip, youtubeUrl, youtubeEmbedUrl } from './race-video.mjs';

export function timestamp(seconds) {
  const pad = (n) => String(n).padStart(2, '0');
  return (
    (seconds >= 3600 ? Math.floor(seconds / 3600) + ':' : '') +
    pad(Math.floor((seconds % 3600) / 60)) +
    ':' +
    pad(seconds % 60)
  );
}
export const clipLabel = (r) =>
  r.verification === 'screen'
    ? t('Screen verified', 'Vérifié à l’écran', '画面已核实')
    : t('Video match not verified', 'Correspondance vidéo non vérifiée', '视频对应场次未经核实');
const requestTitle = () => t('Request video index', 'Demander l’indexation vidéo', '申请视频索引');
export const scanButton = () =>
  `<button class="text-link" data-scan>${icon('scan-search', 17)}${requestTitle()}</button>`;
export function recording(m, r) {
  const clip = replayClip(r.replay);
  if (!clip)
    return m.discipline === 'ST'
      ? `<section class="panel inset video-box"><div class="section-line"><h2>${t('Race video', 'Vidéo de la course', '比赛视频')}</h2></div>
      <p class="muted">${t('No indexed video for this race. Scan a broadcast if you have the link.', 'Aucune vidéo indexée. Analysez une diffusion si vous avez son lien.', '本场没有已索引的视频。可通过转播链接进行检索。')}</p>${scanButton()}<div data-job></div></section>`
      : '';
  const screen = clip.verification === 'screen';
  const watch = t('Watch on YouTube', 'Voir sur YouTube', '在 YouTube 观看');
  const start = timestamp(clip.start);
  return `<section class="panel video-box has-clip"><div class="section-line inset"><h2>${t('Race video', 'Vidéo de la course', '比赛视频')}</h2>
      ${saveControl('videos', m.id + '/' + r.id, true)}</div>
      <div class="video-info">
      <div class="clip-flag ${screen ? 'verified' : ''}">${icon(screen ? 'shield-check' : 'circle-alert', 17)}${clipLabel(clip)}</div>
      <p class="muted">${screen ? t('The skaters and results match the broadcast.', 'Les patineurs et les résultats concordent avec la diffusion.', '转播中运动员与成绩相符。') : t('Check the names and race number in the recording.', 'Vérifiez les noms et le numéro de course dans la vidéo.', '请核对视频中的姓名与场次。')}</p>
      <div class="play-row">${!clip.watch_only ? `<button class="btn navy" data-play>${icon('play', 17)}${t('Play', 'Lire', '播放')} ${start}</button>` : ''}
      ${external(youtubeUrl(clip), clip.watch_only ? watch + ' · ' + start : watch, clip.watch_only ? 'btn navy' : 'text-link', 'arrow-up-right')}</div>
      <small>${start} – ${timestamp(clip.end)}${!screen ? ' · ' + t('Archive estimate', 'Estimation des archives', '归档估算') : ''}</small>
      ${screen ? '' : scanButton()}<div data-job></div></div></section>`;
}
const jobLabels = () => ({
  'Scanning the recording': t('Scanning recording', 'Analyse de la vidéo', '扫描视频中'),
  'Reading race information': t('Reading race information', 'Lecture des résultats', '正在识别比赛信息'),
  'Checking starts and finishes': t(
    'Checking starts and finishes',
    'Vérification des départs et des arrivées',
    '正在核对起终点画面',
  ),
  'Reading start and finish details': t(
    'Reading start and finish details',
    'Lecture des détails de course',
    '正在识别起终点信息',
  ),
  'Matching races': t('Matching races', 'Association des courses', '匹配比赛中'),
  'Reconnecting to the recording': t('Reconnecting to recording', 'Reconnexion à la vidéo', '重新连接视频'),
  'Reading lap times': t('Checking lap clocks', 'Vérification des temps au tour', '核对分圈计时'),
  'Checking saved progress': t('Checking saved progress', 'Vérification des données', '核对已保存进度'),
  'Reusing saved progress': t('Using saved frames', 'Reprise des images', '复用已保存画面'),
  'Checking race matches': t('Checking race matches', 'Vérification des courses', '核对场次'),
  'Updating the preview': t('Updating results', 'Mise à jour des résultats', '更新成绩中'),
});
const resumable = (job) =>
  ['interrupted', 'deferred'].includes(job.state) || (job.state === 'partial' && job.scan_complete === false);
function jobText(job, selected = false) {
  if (job.state === 'running')
    return (
      (jobLabels()[job.phase] || t('Scanning video', 'Analyse vidéo', '检索视频中')) +
      (job.total ? ' · ' + job.done + ' / ' + job.total : '')
    );
  if (job.state === 'interrupted')
    return t(
      'Scan interrupted. You can resume.',
      'Analyse interrompue. Vous pouvez la reprendre.',
      '扫描中断，可继续扫描。',
    );
  if (job.state === 'deferred')
    return t(
      'Scan paused. Resume later with the saved frames.',
      'Analyse suspendue. Reprenez-la plus tard à partir des images enregistrées.',
      '扫描已暂停，可稍后从已保存画面继续。',
    );
  if (job.state === 'failed' || job.state === 'error')
    return t(
      job.message || 'Could not complete the scan.',
      'Analyse impossible. Vérifiez la diffusion et réessayez.',
      '检索失败，请检查转播链接后重试。',
    );
  if (job.scan_complete === false)
    return t(
      'Scan incomplete. Resume to check the remaining frames.',
      'Analyse incomplète. Reprenez-la pour vérifier les images restantes.',
      '扫描尚未完成，可继续检查剩余画面。',
    );
  const parts = job.scan_complete === true ? [t('Scan complete', 'Analyse terminée', '扫描完成')] : [];
  if (selected && job.race_found === true)
    parts.push(
      t('This race matched the recording.', 'Cette course correspond à la vidéo.', '视频与本场比赛相符。'),
    );
  if (selected && job.race_found === false)
    parts.push(
      t(
        'Could not verify this race automatically.',
        'Cette course n’a pas pu être confirmée automatiquement.',
        '未能自动核实本场比赛。',
      ),
    );
  if (Number.isInteger(job.screen_matches))
    parts.push(t('Automatic matches', 'Correspondances automatiques', '自动匹配场次') + ' ' + job.screen_matches);
  if (job.roster)
    parts.push(
      t('Races with video (all recordings)', 'Courses avec vidéo (toutes diffusions)', '有视频的场次（所有录像）') + ' ' + (job.indexed || 0) + ' / ' + job.roster,
    );
  if (job.lap_candidates > 0)
    parts.push(t('Lap times awaiting review', 'Temps au tour à vérifier', '分圈时间待复核'));
  if (job.lap_error) parts.push(t('Lap check unavailable', 'Temps au tour non vérifiables', '无法核对分圈计时'));
  return parts.join(' · ') || t('Scan complete', 'Analyse terminée', '扫描完成');
}
async function scanForm(m, r, signal) {
  const d = dialog(
    requestTitle(),
    `<p role="status">${t('Looking for broadcasts…', 'Recherche de diffusions…', '正在查找转播…')}</p>`,
  );
  const body = $('.dialog-body', d);
  try {
    const [job, reply] = await Promise.all([request('/api/status'), request('/api/event?event=' + enc(m.id))]);
    if (signal.aborted || !body.isConnected) return;
    if (job.state === 'running') {
      body.innerHTML = `<h3>${esc(job.event_name)}</h3><p>${esc(jobText(job))}</p><p>${t('One recording at a time. You can leave this page.', 'Une vidéo à la fois. Gardez le service local ouvert.', '每次处理一个视频，请保持本地服务运行。')}</p><a class="btn secondary" href="${esc(meetLink(job.event_id, true))}">${t('View competition', 'Voir la compétition', '查看赛事')}</a>`;
      return;
    }
    const event = reply.event,
      broadcasts = event.broadcasts || [];
    const resume =
      m.id === job.event_id &&
      resumable(job) &&
      job.video_id &&
      job.date &&
      (!r || !job.race_id || String(r.id) === job.race_id);
    const sameDay = r?.date_precision === 'day' && r.date;
    const days = broadcasts.filter((v) => !sameDay || v.date === sameDay);
    const selected = resume ? { youtube_id: job.video_id, date: job.date } : days.length === 1 ? days[0] : null;
    body.innerHTML = `<h3>${esc(event.name)}</h3><p>${esc(range(m.date, m.end_date))}</p>
      <form class="stack" id="recording-form">
      ${days.length ? `<label>${t('Known recording', 'Diffusion connue', '已知转播')}<select name="recorded">${option('', t('Choose a recording', 'Choisir une vidéo', '选择视频'))}${days.map((v, i) => option(i, shortDate(v.date) + ' · ' + v.youtube_id, v.youtube_id === selected?.youtube_id && v.date === selected?.date ? i : '')).join('')}</select></label>` : ''}
      <label>${t('YouTube link or ID', 'Lien ou identifiant YouTube', 'YouTube 链接或编号')}<input name="video" autocomplete="off" autocapitalize="none" spellcheck="false" required maxlength="1024" value="${esc(selected?.youtube_id)}" placeholder="https://youtu.be/…"></label>
      <label>${t('Day of recording', 'Jour de diffusion', '转播日期')}<input type="date" name="day" required min="${esc(sameDay || m.date)}" max="${esc(sameDay || m.end_date)}" value="${esc(sameDay || selected?.date || (m.date === m.end_date ? m.date : ''))}"></label>
      <small>${t('A full broadcast can take hours. You can leave this page. Keep Skaterway running while the video is checked.', 'Une diffusion peut demander plusieurs heures. Vous pouvez quitter cette page. Gardez Skaterway ouvert.', '整场转播需要数小时。可以离开此页面，请保持本地服务运行。')}</small>
      <button class="btn primary" type="submit">${icon('scan-line')}${resume ? t('Resume scan', 'Reprendre', '继续扫描') : requestTitle()}</button><div role="status"></div></form>`;
    const f = $('form', body);
    f.elements.video.focus();
    f.elements.video.select();
    if (f.elements.recorded)
      f.elements.recorded.onchange = (e) => {
        if (!e.target.value) return;
        const v = days[+e.target.value];
        f.elements.video.value = v.youtube_id;
        f.elements.day.value = v.date;
      };
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      const submit = $('[type=submit]', f);
      submit.disabled = true;
      try {
        await request(
          '/api/jobs',
          {
            event: m.id,
            video: f.elements.video.value.trim(),
            date: f.elements.day.value,
            ...(r ? { race: String(r.id) } : {}),
          },
          30000,
        );
        if (!signal.aborted && f.isConnected) {
          d.close();
          refresh();
          toast(t('Video scan started', 'Analyse lancée', '视频扫描已开始'));
        }
      } catch (error) {
        submit.disabled = false;
        $('[role=status]', f).textContent = error.status ? error.message : serviceError();
      }
    };
  } catch (error) {
    if (body.isConnected) body.textContent = error.status ? error.message : serviceError();
  }
}
function openReplay(m,r) {
  const clip = replayClip(r.replay);
  if (!clip) return;
  const src = youtubeEmbedUrl(clip);
  const verified = clip.verification === 'screen';
  const d = dialog(t('Race video','Vidéo de la course','比赛视频') + ' · ' + r.distance + ' m',
    `${src ? `<iframe class="race-player" title="${esc(m.name + ' · ' + r.distance + ' m')}"
      referrerpolicy="strict-origin-when-cross-origin" src="${esc(src)}"
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>` :
      `<p class="inset">${t('This recording is available on YouTube only.', 'Cette vidéo est disponible uniquement sur YouTube.', '此视频仅限在 YouTube 观看。')}</p>`}
    <div class="inset replay-info"><div><strong>${esc(m.name)}</strong>
      <div class="clip-flag ${verified?'verified':''}">${icon(verified?'shield-check':'circle-alert',17)}
        ${clipLabel(clip)} · ${timestamp(clip.start)} – ${timestamp(clip.end)}</div></div>
      ${external(youtubeUrl(clip),t('Watch on YouTube','Voir sur YouTube','在 YouTube 观看'),'btn secondary','arrow-up-right')}</div>`,
    'replay-dialog');
  const frame = $('iframe',d);
  d.addEventListener('close',()=>frame?.remove(),{once:true});
}

export function wireRecording(root, m, r, signal) {
  for (const btn of root.querySelectorAll('[data-play],[data-watch-race]'))
    btn.onclick = () => openReplay(m,r);
  const scan = $('[data-scan]', root);
  if (scan) scan.onclick = () => scanForm(m, r, signal);
  const slot = $('[data-job]', root);
  if (!slot) return;
  let timer,
    hadJob = false;
  const check = async () => {
    if (signal.aborted) return;
    try {
      const job = await request('/api/status');
      if (signal.aborted) return;
      if(job?.managed){if(scan)scan.hidden=true;return;}
      if (job.event_id !== m.id || job.state === 'idle' || (r && job.race_id && String(r.id) !== job.race_id)) {
        if (hadJob) slot.replaceChildren();
        return;
      }
      hadJob = true;
      const changed =
        job.generation &&
        job.generation !== catalogue.generation &&
        (await athleteIndex()
          .then((index) => index.generation !== catalogue.generation)
          .catch(() => false));
      if (signal.aborted) return;
      // A finished meet scan may cover a different race or day. Keep its totals
      // at the meet. A newer local results snapshot still needs a reload prompt.
      if (r && !job.race_id && job.scan_complete === true && !changed && ['complete', 'partial'].includes(job.state)) {
        slot.replaceChildren();
        return;
      }
      slot.innerHTML = `<div class="callout" role="status"><span class="grow">${esc(jobText(job, !!r && !!job.race_id))}</span>
        ${changed ? `<button class="text-link" data-reload>${t('Load update', 'Actualiser', '加载更新')}</button>` : ''}</div>`;
      if (job.state === 'running') timer = setTimeout(check, 8000);
    } catch {
      if (signal.aborted || !hadJob) return;
      slot.innerHTML = `<div class="callout" role="status">${esc(serviceError())}</div>`;
      timer = setTimeout(check, 15000);
    }
  };
  check();
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
}

// The preview also has a minimal recovery notice for a cold start with the
// service unavailable. Never infer that progress is current from this file.
async function recoveryName() {
  try {
    const response = await fetch('video-status.json', { cache: 'no-store', signal: AbortSignal.timeout(3500) });
    if (!response.ok) return '';
    const summary = await response.json();
    if (
      !['running', 'interrupted', 'deferred'].includes(summary?.state) ||
      !/^[a-f0-9]{32}$/.test(summary?.job_id || '') ||
      typeof summary.event_name !== 'string'
    )
      return '';
    return summary.event_name.trim().slice(0, 200);
  } catch {
    return '';
  }
}
// The last job is accessible after leaving a race. No background scan starts here.
export function showScanProgress(root, signal) {
  const slot = $('[data-scan-progress]', root);
  if (!slot) return;
  let timer;
  const poll = async () => {
    if (signal.aborted) return;
    try {
      const job = await request('/api/status');
      if (signal.aborted) return;
      if (
        !['running', 'interrupted', 'partial', 'deferred', 'failed', 'complete'].includes(job.state) ||
        !catalogue.events.some((m) => m.id === job.event_id)
      ) {
        slot.replaceChildren();
        slot.hidden = true;
        return;
      }
      const link = job.race_id
        ? '#/race/' + enc(job.event_id) + '/' + enc(job.race_id)
        : meetLink(job.event_id, true);
      if (!$('a', slot)) {
        slot.innerHTML = `<h2>${t('Video indexing', 'Indexation vidéo', '视频索引')}</h2>
          <div class="panel"><a class="list-link" data-focus="scan-job">${icon('scan-search', 21)}
          <span class="grow"><strong></strong><small></small></span>${icon('chevron-right', 18)}</a></div>`;
      }
      $('a', slot).setAttribute('href', link);
      $('strong', slot).textContent = job.event_name || catalogue.events.find((m) => m.id === job.event_id).name;
      $('small', slot).textContent = jobText(job);
      slot.hidden = false;
      if (job.state === 'running') timer = setTimeout(poll, 8000);
    } catch {
      if (signal.aborted) return;
      if (slot.hidden) {
        const name = await recoveryName();
        if (signal.aborted || !name) return;
        slot.innerHTML = `<h2>${t('Video indexing', 'Indexation vidéo', '视频索引')}</h2>
          <div class="panel inset" role="status"><strong>${esc(name)}</strong><p class="muted"></p></div>`;
        slot.hidden = false;
      }
      const label = $('small', slot) || $('p', slot);
      if (label)
        label.textContent =
          t('Last scan unfinished. ', 'Dernière analyse inachevée. ', '上次扫描未完成。') + serviceError();
      timer = setTimeout(poll, 15000);
    }
  };
  signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
  poll();
}
