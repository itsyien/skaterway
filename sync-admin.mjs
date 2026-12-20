// Owner actions are checked again by skaterway_control. Never infer privileges from preferences.
import { $, $$, account, busy, dialog, esc, external, icon, locale, prefs, t, toast } from './ui.mjs';
import { client } from './auth.mjs';

const dashboard = '#/account?sync=1';
const statusTitle = () => t('Server status', 'État du serveur', '服务器状态');
const submitTitle = () => t('Suggest a start time', 'Proposer un début de course', '建议起始时间');
const cancel = () => t('Cancel','Annuler','取消');
const waiting = () => t('Waiting for server', 'En attente du serveur', '等待服务器确认');
const disabled = () => t('Server offline', 'Serveur hors ligne', '服务器离线');
const pause = () => t('Paused', 'En pause', '已暂停');
const accessError = () => t('This account does not have access.', 'Ce compte ne dispose pas de cet accès.', '此账户暂无权限。');
const failed = () => t('Could not reach Skaterway. Check your connection and try again.', 'Connexion impossible. Vérifiez votre réseau et réessayez.', '无法连接 Skaterway，请检查网络并重试。');
const late = () => t('The request timed out. Refresh to check whether it was received.', 'Délai dépassé. Actualisez pour vérifier si la demande a été reçue.', '请求超时，请刷新查看是否已收到。');
const validVideo = id => typeof id==='string' && /^[A-Za-z0-9_-]{11}$/.test(id);
const elapsed = seconds => [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
const asTime = iso => {
  const date = new Date(iso);
  if(!iso || !Number.isFinite(+date))return '—';
  return date.toLocaleString(locale(),{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit'});
};
const stamp = iso => iso?`<time datetime="${esc(iso)}">${esc(asTime(iso))}</time>`:'—';
const isFresh = d => d && Date.parse(d.seen)>Date.now()-75000 && d.status?.online!==false;

function errorMessage(reason, action) {
  if(reason?.name==='TimeoutError')return late();
  const code=String(reason?.message||reason?.code||'').toLowerCase();
  if(/timeout|abort/.test(code))return late();
  if(action==='settings'&&/conflict|stale/.test(code))return t('Another device changed these settings. Compare the two versions below.', 'Un autre appareil a modifié les réglages. Comparez les deux versions.', '另一个设备已更改设置，请比较下方的两个版本。');
  if(/rate limit|too many|limited|try again in a minute/.test(code))return t('Too many attempts. Wait a few minutes before trying again.', 'Trop de tentatives. Patientez quelques minutes.', '操作频繁，请稍后重试。');
  if(/matching official/.test(code))return t('Reopen the race and select its official broadcast.','Rouvrez la course et choisissez sa diffusion officielle.','请重新打开比赛并选择官方视频。');
  if(/no longer available|review conflict/.test(code))return t('This submission has already changed. Refresh to see the latest review.', 'Ce repère a déjà été modifié. Actualisez pour afficher sa révision.', '此标记已更改，请刷新查看最新审核结果。');
  if(reason?.network || /fetch|network|offline|connection/.test(code))return failed();
  if(/jwt|unauthor|sign in with a confirmed/.test(code))return t('Sign in again with your confirmed email.','Reconnectez-vous avec votre adresse confirmée.','请使用已验证的邮箱重新登录。');
  if(action==='claim'&&/invalid or used setup/.test(code))return t('This owner code is incorrect or has already been used. Refresh to check your access.', 'Ce code propriétaire est incorrect ou déjà utilisé. Actualisez la page pour vérifier votre accès.', '站长代码不正确或已使用。请刷新页面查看权限。');
  if(action==='pair'&&/enter the code displayed/.test(code))return pairingHint();
  if(action==='grant')return t('Check the address and make sure the account email is confirmed.', 'Vérifiez l’adresse et la confirmation du courriel du compte.', '请检查地址并确保该账户已确认邮箱。');
  if(/permission|forbidden|denied|unauthor|owner|jwt/.test(code))return accessError();
  if(action==='status')return failed();
  return t('Could not confirm this change. Refresh and try again.', 'Impossible de confirmer cette modification. Actualisez et réessayez.', '无法确认此项更改，请刷新后重试。');
}

let knownRole;
async function rpc(action,body={}) {
  const uid=account?.userId;
  if(!client||!uid)throw Error('unauthorized');
  const {data,error,status}=await client.rpc('skaterway_control',{action,body}).abortSignal(AbortSignal.timeout(13000));
  if(uid!==account?.userId)throw Error('unauthorized');
  if(error)throw Object.assign(Error(error.message||error.code),{network:!status});
  if(data?.error)throw Error(data.error);
  if(action==='status') {
    if(!['owner','user','contributor'].includes(data?.role))throw Error('unavailable');
    knownRole={uid,role:data.role,until:Date.now()+30000};
  }else{
    knownRole=null;
    if(!data?.ok)throw Error('unconfirmed');
  }
  return data;
}
export async function canSuggest(){
  if(!account?.userId)return false;
  try {
    const role=knownRole?.uid===account.userId && knownRole.until>Date.now() ? knownRole.role : (await rpc('status')).role;
    return role==='owner'||role==='contributor';
  }catch{return false}
}
export async function installSyncLink(root,signal) {
  if(signal.aborted||!account?.userId)return;
  const {role}=await rpc('status');
  const heading=$('.account-head',root);
  if(signal.aborted || !heading || role==='user')return;
  const label=role==='owner'?t('Manage sync','Gérer la synchronisation','管理同步'):t('My timestamps','Mes repères vidéo','我的时间标记');
  heading.insertAdjacentHTML('afterend',`<a class="panel inset section-line sy-entry" href="${dashboard}">${icon(role==='owner'?'gauge':'video')}<strong class="grow">${label}</strong>${icon('chevron-right',18)}</a>`);
}

function parseTime(value){
  const m=/^(?:(\d{1,2}):)?(\d{1,2}):([0-5]\d)$/.exec(value.trim());
  if(!m||m[1] && +m[2]>=60)return null;
  const total=Number(m[1]||0)*3600+Number(m[2])*60+Number(m[3]);
  return total<=172800 ? total : null;
}
function watch(id,seconds){
  return validVideo(id) && Number.isInteger(seconds) && seconds>=0 && seconds<=172800 ?
    external('https://www.youtube.com/watch?v='+id+'&t='+seconds+'s',
      t('Preview on YouTube','Voir sur YouTube','在 YouTube 预览')+' · '+elapsed(seconds),'text-link','arrow-up-right'):'';
}
function markerLabel(marker) {
  return `<div class="stack-sm"><strong>${esc(marker.meet||marker.event_id)}</strong><small>${esc(marker.heat||marker.race_id)}</small></div>`;
}
export async function suggestTimestamp({event_id,race_id,video_id,meet,heat}={}) {
  if(!event_id||!race_id||!validVideo(video_id)||!meet||!heat){
    toast(t('Choose an official race broadcast first.','Choisissez d’abord la diffusion officielle.','请先选择官方比赛视频。'));
    return;
  }
  const {href}=location;
  if(!await canSuggest()){
    if(location.href===href)toast(accessError());
    return;
  }
  if(location.href!==href)return;
  const d=dialog(submitTitle(),`<form class="stack sy-form" method="post">
    ${markerLabel({meet,heat})}
    <label>${t('Start in video','Début dans la vidéo','视频开始时间')}
      <input name="start" autofocus required autocomplete="off" maxlength="8" placeholder="1:12:00" aria-describedby="sy-hint">
      <small id="sy-hint">${t('Enter MM:SS or HH:MM:SS from the video player.','Entrez MM:SS ou HH:MM:SS selon le lecteur vidéo.','请按播放器时间填写 MM:SS 或 HH:MM:SS。')}</small>
    </label>
    <div data-preview></div>
    <small>${t('Only you and the site owner can see your suggestion until it is approved.', 'Seuls vous et le propriétaire du site pouvez voir votre proposition avant son approbation.', '建议需经站长批准后才会公开。')}</small>
    <p role="alert" hidden></p>
    <div class="button-line"><button type="submit" class="btn primary">${t('Send for review','Envoyer pour révision','提交审核')}</button>
    <button type="button" data-close class="btn secondary">${cancel()}</button></div>
  </form>`,'sy-dialog');
  const form=$('form',d),input=$('input',form),slot=$('[data-preview]',form);
  const send=$('[type=submit]',form),alert=$('[role=alert]',form);
  input.oninput=()=>{
    const seconds=parseTime(input.value);
    send.disabled=seconds===null;
    alert.hidden=true;
    slot.innerHTML=seconds!==null?watch(video_id,seconds):external('https://www.youtube.com/watch?v='+video_id,t('Open broadcast','Ouvrir la diffusion','打开视频'));
    input.setAttribute('aria-invalid',String(!!input.value && seconds===null));
  };
  input.oninput();
  input.onblur=()=>{
    if(input.value&&parseTime(input.value)===null){
      alert.textContent=t('Use a time like 02:15 or 1:12:00, up to 48 hours.', 'Entrez 02:15 ou 1:12:00 par exemple, jusqu’à 48 heures.', '请输入 02:15 或 1:12:00 等格式，最长 48 小时。');
      alert.hidden=false;
    }
  };
  form.onsubmit=async ev=>{
    ev.preventDefault();
    const seconds=parseTime(input.value);
    if(send.disabled||seconds===null)return;
    send.disabled=input.disabled=true;
    try{
      await rpc('submit',{event_id,race_id,video_id,meet,heat,seconds});
      if(form.isConnected && d.open)d.close();
      toast(t('Timestamp sent for review','Repère envoyé pour révision','时间标记已送审'));
      window.dispatchEvent(new Event('skaterway-markers'));
    }catch(e){
      alert.textContent=errorMessage(e,'submit');
      alert.hidden=false;
      send.disabled=input.disabled=false;
    }
  };
}

const intervals=()=>[
  ['results',t('Live results','Résultats en direct','实时成绩'),15,900],
  ['schedules',t('Start lists & schedules','Départs et horaires','出发名单及日程'),30,1800],
  ['streams',t('Livestreams','Diffusions en direct','直播'),60,1800],
  ['markers',t('Race timestamps','Repères vidéo','比赛时间标记'),60,1800],
  ['replays',t('Replay checks','Vérification des vidéos','回放复查'),300,3600],
  ['calendar',t('Upcoming meets','Prochaines compétitions','即将举办的赛事'),1800,1800],
];
const historyModes=()=>[
  ['idle',t('Background (1.4+) · When idle (older versions)','Arrière-plan (1.4+) · Au repos (anciennes versions)','后台检查（1.4 起）· 旧版空闲时检查')],
  ['night',t('Overnight','La nuit','夜间')],
  ['paused',pause()]
];
const pauseLabel=()=>t('Pause collection','Suspendre la collecte','暂停采集');
const day=()=>t('Race day','En course','比赛时');
const idle=()=>t('Off hours','Hors course','非比赛时');
const history=()=>t('Historical results','Résultats passés','历史成绩');
const fields=()=>intervals().flatMap(([id,label,a,b])=>[[id,label+' · '+day(),a],[id+'_idle',label+' · '+idle(),b]])
  .concat([['history',history(),'idle'],['paused',pauseLabel(),false]]);
const defaults=()=>Object.fromEntries(fields().map(([id,,value])=>[id,value]));
const diff=(a,b)=>fields().filter(([id])=>a[id]!==b[id]);
function interval(n) {
  if(!n)return t('0 sec','0 s','0 秒');
  return n%3600===0 ? (n/3600)+t(' hr',' h',' 小时') : n%60===0 ? (n/60)+t(' min',' min',' 分钟') : n+t(' sec',' s',' 秒');
}
function display(id,v){
  if(id==='history')return historyModes().find(([key])=>key===v)?.[1]||'—';
  if(id==='paused')return v?pause():t('Running','En marche','运行中');
  return interval(v);
}
function intervalsControl(key,val,aria) {
  const values=[...new Set([15,30,45,60,90,120,300,600,900,1800,3600,7200,21600,43200,86400,val])].sort((a,b)=>a-b);
  return `<select name="${key}" aria-label="${esc(aria)}">${values.map(n=>`<option value="${n}" ${n===val?'selected':''}>${interval(n)}</option>`).join('')}</select>`;
}
function settingsForm(values) {
  return `<form method="post" class="sy-timing panel inset" data-settings>
    <div class="stack-sm"><h2>${t('Adaptive schedule','Fréquence adaptative','自适应同步')}</h2>
    <p>${t('Each meet follows its local schedule. Source limits can delay checks.', 'Les contrôles suivent l’heure locale de chaque compétition et les limites des sources.', '按赛事当地时间调整检查频率。数据来源的限制可能导致延迟。')}</p></div>
    <div class="sy-line sy-hd" aria-hidden="true"><span>${t('Check frequency','Fréquence','检查频率')}</span><span>${day()}</span><span>${idle()}</span></div>
    ${intervals().map(([id,label])=>`<div class="sy-line"><span>${label}</span>${intervalsControl(id,values[id],label+' · '+day())}${intervalsControl(id+'_idle',values[id+'_idle'],label+' · '+idle())}</div>`).join('')}
    <label class="sy-history"><span>${history()}</span><select name="history">${historyModes().map(([id,label])=>`<option value="${id}" ${id===values.history?'selected':''}>${label}</option>`).join('')}</select></label>
    <label class="sy-pause"><input type="checkbox" name="paused" ${values.paused?'checked':''}><span>${pauseLabel()}<small>${t('The server keeps reporting its status.','Le serveur continue de signaler son état.','服务器仍会报告状态。')}</small></span></label>
    <div data-conflict></div>
    <div class="section-line sy-end"><div data-state role="status" class="grow"></div>
      <div class="button-line"><button type="button" data-undo class="btn secondary"></button>
        <button type="submit" class="btn navy">${t('Apply changes','Appliquer','应用更改')}</button></div></div>
  </form>`;
}
function readSettings(form) {
  return Object.fromEntries(fields().map(([id])=>{
    const field=form.elements.namedItem(id);
    return [id,id==='paused'?field.checked:id==='history'?field.value:Number(field.value)];
  }));
}

const pair=()=>t('Pair a PC','Associer un PC','配对电脑');
const connect=()=>t('Pair in preview','Associer en aperçu','配对并预览');
const activate=()=>t('Make publisher','Activer la publication','设为发布端');
const disconnect=()=>t('Disconnect','Dissocier','解除配对');
const access=()=>t('Contributor access','Accès des bénévoles','协作者权限');
const grant=()=>t('Grant access','Autoriser','授权');
const revoke=()=>t('Remove access','Retirer l’accès','取消授权');
const verify=()=>t('Verify final replay','Valider la rediffusion','确认最终回放');
const approve=()=>t('Approve','Approuver','批准');
const reject=()=>t('Reject','Rejeter','拒绝');
const remove=()=>t('Withdraw approval','Retirer l’approbation','撤销批准');
const stateNames=()=>({
  pending:t('Pending','En attente','待审核'),
  approved:t('Approved','Approuvé','已批准'),
  rejected:t('Rejected','Rejeté','已拒绝'),
  verified:t('Verified','Vérifié','已确认')
});
const panels=()=>({
  summary:t('Status','État','状态'),
  schedule:t('Schedule','Réglages','频率'),
  review:t('Review','Révision','审核'),
  people:t('Access','Accès','权限')
});
const pairCode=()=>t('Pairing code','Code de jumelage','配对码');
const online=()=>t('Online','En ligne','在线');
const preview=()=>t('Preview','Aperçu','预览');
const publisher=()=>t('Publisher','Publication','发布端');
const lastReport=()=>t('Last report','Dernier signal','最后报告');
const latest=()=>t('Current','Actuel','当前');
const drafted=()=>t('Your edit','Modification','修改');
const useLatest=()=>t('Load current settings','Utiliser les réglages actuels','采用当前设置');
const useDraft=()=>t('Keep my edits','Conserver mes changements','保留我的更改');
const defaultText=()=>t('Restore defaults','Par défaut','恢复默认');
const discard=()=>t('Discard','Annuler','放弃');
const changeNote=()=>t('Unsaved changes','Modifications non enregistrées','更改尚未保存');
const refreshTitle=()=>t('Refresh','Actualiser','刷新');
const noInfo=()=>t('No report yet','Aucun signal reçu','尚未报告');
const ownerHint=()=>t('Use the 32-character code from Private Owner Setup.txt on your original computer.', 'Utilisez le code de 32 caractères de Private Owner Setup.txt sur votre ordinateur d’origine.', '请使用原电脑上 Private Owner Setup.txt 文件中的 32 位站长代码。');
const pairingHint=()=>t('Enter the current 12-character code from Skaterway Sync on the new PC.', 'Entrez le code actuel de 12 caractères de Skaterway Sync sur le nouveau PC.', '请输入新电脑上 Skaterway Sync 显示的 12 位配对码。');
const cleanCode=value=>value.normalize('NFKC').replace(/[\s\u200b-\u200f\u2010-\u2015-]/gu,'');
function codeForm(claim=false){
  const title=claim?t('Set up the owner account','Configurer le compte propriétaire','设置站长账户'):pair();
  return `<form class="panel inset stack sy-code" method="post" data-command="${claim?'claim':'pair'}">
    <div class="stack-sm"><h2>${title}</h2>
    <p>${claim?
      t('Check the owner account below. You’ll pair the Windows PC next.', 'Vérifiez le compte propriétaire ci-dessous. Vous associerez le PC Windows ensuite.', '请先核对下方的站长账户，下一步再配对 Windows 电脑。'):
      t('Enter the 12-character code shown by Skaterway Sync on the new PC. It expires in 15 minutes. Pairing leaves the current publisher in place.',
      'Entrez le code de 12 caractères affiché sur le nouveau PC. Il expire après 15 minutes. Le serveur actuel continue de publier.',
      '请输入新电脑上显示的 12 位代码。代码 15 分钟有效；配对不会切换发布端。')}</p></div>
    ${claim?`<strong>${esc(prefs.name)}</strong>
      <div class="stack-sm"><p>${ownerHint()}</p>
      <div><button type="button" class="text-link" data-owner-file>${t('Choose Private Owner Setup.txt','Choisir Private Owner Setup.txt','选择 Private Owner Setup.txt')}</button>
      <input hidden type="file" accept=".txt" data-owner-picker></div>
      <small role="status" data-code-status>${t('The file stays on this device. You can also paste the code below.', 'Le fichier reste sur cet appareil. Vous pouvez aussi coller le code ci-dessous.', '文件仅在此设备上读取。也可以在下方粘贴代码。')}</small></div>`:''}
    <p id="sy-code-error" role="alert" hidden></p>
    <div class="sy-codebox"><label>${claim?t('Owner setup code','Code propriétaire','站长设置代码'):pairCode()}
      <input type="${claim?'password':'text'}" name="code" required autocomplete="off" spellcheck="false" autocapitalize="characters" maxlength="96" aria-describedby="sy-code-error" placeholder="${claim?t('32 characters','32 caractères','32 位站长代码'):t('12 characters','12 caractères','12 位配对码')}"></label>
      <button class="btn navy" type="submit">${claim?t('Set owner','Confirmer','确认站长'):connect()}</button>
    </div>
  </form>`;
}
function notice(text,warning=false){
  return `<div class="sy-note${warning?' sy-warning':''}">${icon(warning?'triangle-alert':'info',17)}<span>${esc(text)}</span></div>`;
}
const deviceName=d=>d.name||d.status?.name||String(d.id).slice(0,10);
const detail=(label,value)=>`<div><dt>${label}</dt><dd>${value}</dd></div>`;
function monitoring(device){
  const w=device.watch,s=device.status||{};
  const age=Date.now()-Date.parse(w?.checked);
  const fresh=Number.isFinite(age)&&Math.abs(age)<180000;
  const state=fresh?t('Cloud monitor','Surveillance en ligne','云端监控'):t('Cloud check overdue','Vérification en retard','云端检查已延迟');
  const protection=s.guard==='1.1'?t('Automatic recovery on','Récupération automatique active','自动恢复已开启'):
    t('Install Sync 1.1 on this PC for automatic stall recovery and alternate Oval feeds.', 'Installez Sync 1.1 pour relancer les tâches bloquées et utiliser les autres sources de l’Oval.', '请在这台电脑上安装 Sync 1.1，以便自动恢复停滞任务并使用速滑馆备用数据源。');
  const labels={
    offline:t('PC offline','PC hors ligne','电脑离线'),source:t('Source unavailable','Source indisponible','数据源不可用'),
    worker:t('Worker error','Erreur de collecte','同步程序异常'),stuck:t('Checks stalled','Vérifications bloquées','检查停滞'),
    publishing:t('Publication stalled','Publication bloquée','发布停滞')};
  return `<p class="${fresh?'':'sy-danger'}">${icon('timer',17)}<span>${w?.checked?state+' · '+stamp(w.checked):t('Awaiting cloud check','En attente de vérification','等待云端检查')} ${fresh?' · '+t('Owner email after 5 min offline','Courriel après 5 min hors ligne','离线 5 分钟后邮件通知站长'):''}</span></p>
    <p>${icon('sliders-horizontal',17)}<span>${protection}</span></p>
    ${s.retrying?`<p class="sy-danger">${t('Retrying','Nouvel essai','正在重试')} · ${esc(s.retrying)}</p>`:''}
    ${s.last_recovery?`<p>${esc(s.last_recovery)}</p>`:''}
    ${(w?.issues||[]).map(i=>`<p class="sy-danger">${labels[i.kind]||'Sync'} · ${i.retry?t('Email retry pending','Nouvel envoi en attente','邮件等待重试'):i.clearing?t('Checking recovery','Vérification du rétablissement','正在验证恢复状态'):i.emailed?t('Owner alert sent','Alerte envoyée','已通知站长'):t('Alert pending','Alerte en attente','等待发送提醒')}</p>`).join('')}`;
}
const countText=v=>Number.isSafeInteger(v)&&v>=0?v.toLocaleString(locale()):'—';
function jobName(key){
  const names={
    results:t('Race results','Résultats','比赛成绩'),schedules:t('Start lists','Listes de départ','出发名单'),
    calendar:t('Meet calendar','Calendrier','赛事日历'),streams:t('Live video','Vidéos en direct','直播'),
    markers:t('Race timestamps','Repères vidéo','视频时间点'),replays:t('Replay checks','Rediffusions','回放检查'),
    history:t('Archives','Archives','历史赛事'),upload:t('Publishing','Publication','发布'),
    lookup:t('Race lookup','Recherche de course','比赛查询')
  };
  return names[String(key).replace(/^lookup\d+$/,'lookup')]||t('Sync','Synchronisation','同步');
}
function activity(s,live,settings,applied){
  const jobs=Array.isArray(s.active_jobs)?s.active_jobs:null;
  const rows=Array.isArray(s.last_jobs)?s.last_jobs:[];
  const recent=s.results_check||s.last_check;
  const cadence=settings[s.active_meets>0?'results':'results_idle'];
  const title=!live?t('Last known activity','Dernière activité connue','最近一次活动'):
    s.paused?pause():jobs?.length?t('In progress','En cours','正在处理'):
    jobs?t('Between checks','Entre deux vérifications','等待下次检查'):
    t('Result checks','Vérifications des résultats','成绩检查');
  const plan=live&&!s.paused&&applied&&cadence?
    t('Check interval · ','Intervalle · ','检查间隔 · ')+interval(cadence):'';
  const active=Number.isFinite(s.active_meets)?t('Meets monitored','Compétitions suivies','重点监控赛事')+' · '+countText(s.active_meets):'';
  const changed=j=>j.job==='upload'?t('Published','Publiés','已发布')+' '+countText(j.changes):
    String(j.job).startsWith('lookup')?'':t('Reports','Rapports','报告')+' '+countText(j.items)+' · '+t('Changes','Modifications','变更')+' '+countText(j.changes);
  return `<section class="sy-activity">
    <div class="sy-row"><h3>${title}</h3><small>${[active,plan].filter(Boolean).join(' · ')}</small></div>
    ${live&&!s.paused&&jobs?.length?jobs.map(j=>`<div class="sy-row sy-running">
      <strong>${esc(jobName(j.job))} ${j.meet?' · '+esc(j.meet):''}</strong>
      <small>${j.job==='upload'?t('Sending','Envoi','上传中')+' '+countText(j.items)+' · ':j.items&&!String(j.job).startsWith('lookup')?changed(j)+' · ':''}${t('Started','Début','开始')} ${stamp(j.since)}</small>
    </div>`).join(''):''}
    <dl class="sy-times">
      ${detail(s.results_check?t('Last result check','Dernier contrôle des résultats','上次成绩检查'):t('Last check','Dernière vérification','上次检查'),stamp(recent))}
      ${detail(t('Last upload','Dernier envoi','上次上传'),stamp(s.last_publish))}
      ${detail(t('Next scheduled check','Prochain contrôle prévu','下次计划检查'),live&&!s.paused?(Date.parse(s.next_check)<Date.now()?t('Awaiting report','En attente du rapport','等待报告'):stamp(s.next_check)):'—')}
    </dl>
    ${rows.length?`<details class="sy-readings" data-part="jobs"><summary>${t('Recent activity','Activité récente','最近活动')}</summary>
      ${rows.map(j=>`<div class="sy-row sy-job"><strong>${esc(jobName(j.job))}</strong>
        <small class="${j.ok?'':'sy-danger'}">${j.ok?changed(j)||t('Complete','Terminé','完成'):t('Failed','Échec','失败')}</small>
        <small>${stamp(j.at)}</small></div>`).join('')}</details>`:''}
  </section>`;
}
function queueSummary(s,site,settings,applied,live){
  const match=/^(\d+) archive checks waiting/.exec(s.history||'');
  const pending=s.history_pending??(match?Number(match[1]):null);
  const held=!live?t('Last report','Dernier rapport','上次报告'):
    s.paused||applied&&settings.history==='paused'?pause():
    s.feed_mb>=3500||s.db_mb>=390?t('Usage limit','Limite atteinte','用量已达上限'):
    s.queue>5500?t('Uploads first','Envois prioritaires','优先上传'):
    s.active_meets>0&&/^1\.[0-3]\./.test(s.build||'1.0.')?t('Waiting for meets to finish','En attente de la fin des compétitions','等待赛事结束'):
    applied&&settings.history==='night'?t('Overnight only','La nuit uniquement','仅夜间检查'):
    s.active_meets>0?t('Background checks · Live results first','En arrière-plan · Priorité au direct','后台检查 · 实时成绩优先'):
    t('Background checks','En arrière-plan','后台检查');
  const card=(label,n,hint)=>`<div><dt>${label}</dt><dd>${countText(n)}</dd><small>${hint}</small></div>`;
  const parts=s.queue===0||Number.isFinite(s.queue_heats)?
    [t('Races','Courses','比赛')+' '+countText(s.queue_heats??0),t('Meets','Compétitions','赛事')+' '+countText(s.queue_meets??0)]:
    [t('Races and meet updates','Courses et compétitions','比赛和赛事更新')];
  if(s.queue_retry>0)parts.push(t('Retrying','À réessayer','待重试')+' '+countText(s.queue_retry));
  return `<dl class="sy-queues">
    ${card(t('Upload queue','Envois en attente','待上传'),s.queue,parts.join(' · '))}
    ${card(t('Archive checks','Archives en attente','待检查历史赛事'),pending,pending===0?t('Up to date','À jour','已完成'):held)}
    ${site?.lookups?card(t('Lookups waiting','Recherches en attente','等待查询'),site.lookups.waiting,t('In progress','En cours','处理中')+' '+countText(site.lookups.working)):''}
  </dl>`;
}
function published(s,site){
  const data=site||s;
  return `<section class="sy-published">
    <div class="sy-row"><h3>${site?t('Synced to skaterway.ca','Synchronisé avec skaterway.ca','已同步到 skaterway.ca'):t('Stored on this PC','Sur ce PC','本机已保存')}</h3>
    ${site?.published?`<small>${t('Last change','Dernière mise à jour','上次变更')} · ${stamp(site.published)}</small>`:''}</div>
    <dl class="sy-metrics">
      ${detail(t('Meets','Compétitions','赛事'),countText(data.meets))}
      ${detail(t('Races','Courses','比赛'),countText(data.races))}
      ${site?detail(t('Skaters','Patineurs','运动员'),countText(data.people)):''}
      ${detail(t('Videos','Vidéos','视频'),countText(data.videos))}
    </dl>
    ${(site?.recent||[]).map(m=>`<a class="sy-row sy-result" href="#/event/${encodeURIComponent(m.id)}">
      <strong>${esc(m.name)}</strong><span>${esc(m.day)} · ${t('Races','Courses','比赛')} ${countText(m.races)} ›</span></a>`).join('')}
  </section>`;
}
function health(device,revision,offline,settings={}) {
  if(!device)return '';
  const s=device.status||{},live=isFresh(device)&&!offline, capacity=s.db_mb>=390;
  const applied=+device.applied===+revision,site=device.active?device.watch?.live:null;
  const monitorLate=!(Math.abs(Date.now()-Date.parse(device.watch?.checked))<180000);
  const delayed=monitorLate||s.error||s.sources_failed>0||capacity||s.retrying||device.watch?.issues?.some(i=>!i.clearing);
  const state=!live ? offline?t('Status unavailable','État indisponible','状态不可用'):device.seen?disabled():noInfo() :
    s.paused ? pause() : delayed ? t('Needs attention','À vérifier','需要检查') : s.oval_degraded||s.long_oval?t('Online · Limited coverage','En ligne · Couverture partielle','在线 · 部分来源不可用'):online();
  const chip=live && !s.paused && !delayed && !s.oval_degraded && !s.long_oval ? 'sy-good' : 'sy-late';
  const report=device.seen?lastReport()+' · '+stamp(device.seen):noInfo();
  const lag=s.lag!=null && Number.isFinite(s.lag) && s.lag>=0 ? interval(s.lag) : '—';
  const n=countText;
  const backup=/^(?:Oval timing unavailable).*?([0-9]+) meets on Sportity/.exec(s.long_oval||'');
  const oval=backup?t('Calgary Oval timing unavailable. Retrying automatically. Sportity lists '+backup[1]+' meets.',
    'Chronométrage de Calgary inaccessible. Nouvel essai automatique. Sportity liste '+backup[1]+' compétitions.',
    '卡尔加里速滑馆计时服务不可用，正在自动重试。Sportity 列出了 '+backup[1]+' 场赛事。'):s.long_oval;
  return `<article class="sy-report panel">
    <div class="section-line">
      <div class="stack-sm"><div class="sy-device-title"><h2>${esc(deviceName(device))}</h2>
        <span class="sy-badge ${chip}">${esc(state)}</span></div>
        <small>${device.active?publisher():preview()}${s.build?' · v'+esc(s.build):''} · ${report} · ${t('Refreshes every 15 sec','Actualisation toutes les 15 s','每 15 秒刷新')}</small>
      </div>
      ${device.active && +device.applied!==+revision?`<span class="status-flag">${waiting()}</span>`:''}
    </div>
    ${!device.active ? notice(t('Preview only. This PC cannot publish results or send alerts.', 'En aperçu, ce PC ne publie aucun résultat et n’envoie aucune alerte.', '仅供预览。此电脑无法发布成绩或发送通知。')):''}
    ${capacity ? notice(t('Database space is low. Historical uploads are on hold to leave room for live results. Review storage before upgrading.',
      'Espace limité. Les anciens résultats restent en attente pour privilégier le direct. Vérifiez le stockage avant de changer de forfait.',
      '数据库空间不足。已暂停历史成绩上传，优先保留实时成绩。升级前请检查存储空间。'),true):''}
    ${s.error?notice(s.error,true):''}
    ${oval?notice(oval,true):''}
    ${monitorLate?notice(t('Cloud monitor check overdue. Email alerts may be delayed.','Vérification en retard. Les courriels peuvent être retardés.','云端检查已延迟，邮件通知可能延后。'),true):''}
    ${activity(s,live,settings,applied)}
    ${queueSummary(s,site,settings,applied,live)}
    ${published(s,site)}
    ${!Array.isArray(s.active_jobs)&&s.build?notice(t('Install Sync 1.2 on '+deviceName(device)+' to see running tasks and a breakdown of pending uploads.',
      'Installez Sync 1.2 sur '+deviceName(device)+' pour voir les tâches en cours et le détail des envois.',
      '在 '+deviceName(device)+' 上安装 Sync 1.2 可查看当前任务和待上传明细。')):''}
    <div class="sy-diagnostics">
      ${site?`<p>${icon('layers-3',17)}<span>${t('Stored on ','Stocké sur ','存储在 ')+esc(deviceName(device))} · ${t('Meets','Compétitions','赛事')} ${n(s.meets)} · ${t('Races','Courses','比赛')} ${n(s.races)} · ${t('Videos','Vidéos','视频')} ${n(s.videos)}</span></p>`:''}
      ${s.lag>=0?`<p>${icon('timer',17)}<span>${t('Latest result from detection to publication','Dernier résultat, de la détection à la publication','最新成绩从发现到发布')} · <strong>${lag}</strong></span></p>`:''}
      ${s.recent?.length?`<details class="sy-readings" data-part="meets"><summary>${t('Recent meets and start lists','Compétitions et listes de départ','近期赛事和出发名单')}</summary>
        ${s.recent.slice(0,6).map(m=>`<div class="sy-item"><div class="grow"><strong>${esc(m.name)}</strong>
        <small>${esc([m.day,m.region,m.track].filter(Boolean).join(' · '))}</small>
        <small>${n(m.starts)} ${t('start lists','listes de départ','出发名单')} · ${n(m.races)} ${t('results','résultats','成绩')} · ${n(m.videos)} ${t('videos','vidéos','视频')}</small></div></div>`).join('')}</details>`:''}
      ${s.coverage?`<p>${icon('globe',17)}<span>${t('Meets with results / listed','Avec résultats / inscrites','有成绩的赛事 / 已列出')} · ${esc(s.coverage)}</span></p>`:''}
      ${monitoring(device)}
      ${Array.isArray(s.issues)?s.issues.map(v=>`<p class="sy-danger">${String(v).startsWith('long-oval · URLError')?t('Calgary Oval timing server unreachable. Other sources are still running.', 'Chronométrage de Calgary inaccessible. Les autres sources restent actives.', '卡尔加里速滑馆计时服务暂时无法连接。其他数据源仍在运行。'):esc(v)}</p>`).join(''):''}
      ${s.sources_failed>0?`<p class="sy-danger">${icon('triangle-alert',17)}<span>${t('Sources to check','Sources à vérifier','待检查的来源')} · ${n(s.sources_failed)}</span></p>`:''}
      ${Number.isFinite(s.feed_mb)?`<p>${icon('globe',17)}<span>${t('Estimated public feed traffic · 30 days','Trafic estimé du flux public · 30 jours','公共数据流量估算 · 30 天')} · ${n(s.feed_mb)} MB</span></p>`:''}
      ${s.feed_mb>=3500||s.db_mb>=390?`<p class="sy-danger">${t('Historical uploads are on hold. Check usage in Supabase before resuming.','Import historique suspendu. Vérifiez la consommation dans Supabase.','历史上传已暂停。请先查看 Supabase 用量。')}</p>`:''}
      ${Number.isFinite(s.db_mb)?`<p>${icon('layers-3',17)}<span>${t('Database usage','Base de données','数据库用量')} · ${n(s.db_mb)} MB</span></p>`:''}
    </div>
  </article>`;
}

function deviceList(devices,selected,offline) {
  if(!devices.length)return '';
  return `<section class="panel inset"><h2>${t('Paired computers','Ordinateurs associés','已配对电脑')}</h2>
    ${devices.map(d=>`<div class="sy-item">
      <div class="grow"><strong>${esc(deviceName(d))}</strong>
      <small>${d.active?publisher():preview()} · ${d.seen?stamp(d.seen):noInfo()} · ${esc(String(d.id).slice(-6))}</small></div>
      <div class="button-line">
        ${devices.length>1?`<button class="text-link" type="button" data-view-pc="${esc(d.id)}" aria-pressed="${d.id===selected}">${d.id===selected?icon('check',16):''}${statusTitle()}</button>`:''}
        ${!d.active?`<button class="btn secondary" type="button" data-cmd="activate" data-id="${esc(d.id)}" ${isFresh(d)&&!offline?'':'disabled'}>${activate()}</button>`:''}
        <button class="text-link" type="button" data-cmd="disconnect" data-id="${esc(d.id)}">${disconnect()}</button>
      </div></div>`).join('')}
    </section>`;
}

function peopleForm(){
  return `<form class="panel inset stack" method="post" data-command="grant">
    <div class="stack-sm"><h2>${access()}</h2>
      <p>${t('Trusted contributors can suggest race timestamps. Only the owner can publish them or change server settings.',
        'Les bénévoles peuvent proposer des repères. Seul le propriétaire peut les publier ou modifier le serveur.',
        '可信协作者可以建议时间标记。只有站长可以发布标记或更改服务器设置。')}</p></div>
    <div class="sy-codebox"><label>${t('Confirmed account email','Courriel du compte confirmé','已验证的账户邮箱')}
      <input type="email" autocomplete="off" required name="email" maxlength="254"></label>
      <button class="btn navy" type="submit">${grant()}</button>
    </div><p role="alert" hidden></p></form>`;
}
function peopleList(rows) {
  return `<section class="panel inset"><h2>${t('Trusted contributors','Bénévoles autorisés','可信协作者')} · ${rows.length}</h2>
    ${rows.map(c=>`<div class="sy-item"><div class="grow">${esc(c.email)}</div>
    <button class="text-link" type="button" data-cmd="revoke" data-id="${esc(c.id)}">${revoke()}</button></div>`).join('') ||
      `<p class="sy-muted">${t('No contributors yet.','Aucun bénévole pour le moment.','暂无协作者。')}</p>`}
  </section>`;
}
function markerList(rows,owner,filter) {
  const states=stateNames(),groups=owner?['pending','approved','verified']:['pending','approved','verified','rejected'];
  const category=r=>r.state==='approved'&&r.verified?'verified':r.state;
  const inGroup=key=>rows.filter(r=>category(r)===key);
  const visible=inGroup(filter);
  const byHeat=new Map();
  const heatKey=r=>r.event_id+'/'+r.race_id;
  const position=r=>r.video_id+'/'+r.seconds;
  for(const row of rows)if(row.state!=='rejected'){
    const key=heatKey(row);
    if(!byHeat.has(key))byHeat.set(key,new Map());
    byHeat.get(key).set(position(row),row);
  }
  const act=(cmd,label,row,cls='secondary')=>`<button type="button" class="btn ${cls}" data-cmd="${cmd}" data-id="${esc(row.id)}">${label}</button>`;
  const unset=filter==='pending'?t('No timestamps awaiting review.','Aucun repère en attente.','暂无待审核标记。'):t('No timestamps in this group.','Aucun repère dans ce groupe.','本组暂无标记。');
  return `<section class="panel inset">
    <div class="stack-sm"><h2>${owner?t('Race timestamps','Repères vidéo','比赛时间标记'):t('My timestamps','Mes repères vidéo','我的时间标记')}</h2>
    <p>${owner?t('Check the heat start before approving a live marker. After the meet, verify the final replay to show the marker in the archive.',
      'Vérifiez le départ avant d’approuver un repère en direct. Après la compétition, validez la rediffusion pour afficher le repère dans les archives.',
      '批准直播标记前请核对每场比赛的起始时间。赛事结束后，标记需经最终回放确认才会出现在档案中。'):
      t('Open a race with an official broadcast to suggest its start time. The owner reviews every edit.',
      'Ouvrez une course avec diffusion officielle pour proposer son début. Le propriétaire examine chaque modification.',
      '打开有官方视频的比赛以建议时间标记。每次编辑均需站长审批。')}</p></div>
    <div class="sy-filters">${groups.map(key=>`<button type="button" aria-pressed="${key===filter}" data-group="${key}">${states[key]} · ${inGroup(key).length}</button>`).join('')}</div>
    ${visible.map(m=>{
      const alternatives=filter==='pending'?[...byHeat.get(heatKey(m)).values()].filter(r=>position(r)!==position(m)):[];
      return `<article class="sy-marker stack-sm">
        <div class="section-line">${markerLabel(m)}<small>${stamp(m.created)}</small></div>
        ${alternatives.length ? `<details class="sy-conflict"><summary>${icon('triangle-alert',16)}${t('Compare other timestamps for this heat','Comparer les autres repères de cette course','比较此场比赛的其他时间标记')} · ${alternatives.length}</summary>
        ${alternatives.map(a=>`<div class="section-line"><span>${states[category(a)]}</span>${watch(a.video_id,a.seconds)}</div>`).join('')}</details>` : ''}
        <div class="section-line">
          ${watch(m.video_id,m.seconds)}
          ${owner?`<div class="button-line">
          ${filter==='pending'?act('approve',approve(),m,'navy')+act('reject',reject(),m):
            filter==='approved'?act('verify',verify(),m,'navy')+act('withdraw',remove(),m):
            filter==='verified'?act('withdraw',remove(),m):''}</div>`:''}
        </div>
      </article>`;
    }).join('') || `<p class="sy-muted">${unset}</p>`}
  </section>`;
}

function confirmation(title,details,accept,ack=false){
  return new Promise(resolve=>{
    const modal=dialog(title,`<div class="stack sy-confirm">${details}
    ${ack?`<label class="sy-pause"><input type="checkbox"><span>${t('I have stopped the old publisher and checked this PC in preview.', 'J’ai arrêté la publication précédente et testé ce PC en aperçu.', '我已停用旧发布端并检查此电脑的预览。')}</span></label>`:''}
    <div class="button-line"><button class="btn secondary" autofocus data-close type="button">${cancel()}</button>
    <button class="btn primary" data-confirm type="button" ${ack?'disabled':''}>${esc(accept)}</button></div></div>`,'sy-dialog');
    const ok=$('[data-confirm]',modal);
    if(ack)$('input',modal).onchange=ev=>ok.disabled=!ev.target.checked;
    let accepted=false;
    ok.onclick=()=>{accepted=true;modal.close()};
    modal.addEventListener('close',()=>resolve(accepted),{once:true});
  });
}

async function decision(command,id,data) {
  const dev=data.devices?.find(d=>d.id===id);
  if(dev && (command==='activate'||command==='disconnect')){
    const start=command==='activate',label=start?activate():disconnect();
    const warning=start?t('Only this PC will be allowed to publish. First disable the old GitHub publisher and its startup tasks.',
      'Seul ce PC pourra publier. Désactivez d’abord l’ancien service GitHub et ses tâches au démarrage.',
      '仅此电脑将有权发布。请先停用旧的 GitHub 发布程序及其启动任务。'):
      dev.active?t('Publishing will stop. Pair this PC again to restore its access.', 'La publication sera arrêtée. Associez à nouveau le PC pour rétablir son accès.', '发布将停止。需重新配对才能恢复权限。'):
      t('This PC will need a new pairing code to reconnect.', 'Un nouveau code sera nécessaire pour reconnecter cet ordinateur.', '再次连接需新的配对码。');
    if(await confirmation(label,`<strong>${esc(deviceName(dev))} · ${esc(id.slice(-6))}</strong><p>${warning}</p>`,label,start))return [command,{id}];
    return;
  }
  if(command==='revoke'){
    const c=data.contributors.find(r=>r.id===id);
    if(c && await confirmation(revoke(),`<strong>${esc(c.email)}</strong><p>${t('This also rejects their pending submissions.','Les propositions en attente de cette personne seront aussi rejetées.','该协作者的待审建议也会被拒绝。')}</p>`,revoke()))return [command,{id}];
    return;
  }
  const m=data.markers.find(r=>String(r.id)===id);
  if(!m)return;
  const config={
    approve:[approve(),t('This replaces any approved timestamp for this race. Verify the final replay later to notify subscribers.',
      'Ce repère remplace le repère publié. Validez la rediffusion finale pour prévenir les abonnés.',
      '此标记将替换已发布的时间标记。稍后确认最终回放即可通知订阅者。')],
    withdraw:[remove(),t('This hides the current timestamp from viewers.', 'Ce repère sera masqué.', '此时间标记将停止公开。')],
    reject:[reject(),t('This suggestion will remain private.', 'Cette proposition restera privée.', '此建议不会公开。')],
    verify:[verify(),t('Confirm the start in the final recording. This can send a replay alert to subscribers who saved this race.',
      'Confirmez le début de la course dans la vidéo finale. Les abonnés ayant enregistré la course pourront recevoir un courriel.',
      '请核实最终录像中的起始时间。确认后可能会向收藏此比赛的订阅者发送邮件。')]
  }[command];
  if(!config)return;
  const [title,hint]=config;
  if(await confirmation(title,markerLabel(m)+watch(m.video_id,m.seconds)+`<p>${hint}</p>`,title))
    return command==='verify'?['verify',{id:m.id}]:['review',{id:m.id,approve:command==='approve'}];
}

function scheduleConflict(base,draft,latestValues) {
  const different=diff(base,draft).filter(([id])=>latestValues[id]!==draft[id]&&latestValues[id]!==base[id]);
  if(!different.length)return '';
  return `<div class="sy-conflict stack">
    <strong>${t('Settings also changed on another device.','Réglages modifiés sur un autre appareil.','其他设备也更改了设置。')}</strong>
    ${different.map(([id,label])=>`<div>${esc(label)}<small>${latest()} · ${esc(display(id,latestValues[id]))} &nbsp; / &nbsp; ${drafted()} · ${esc(display(id,draft[id]))}</small></div>`).join('')}
    <div class="button-line"><button class="btn secondary" type="button" data-latest>${useLatest()}</button><button class="btn secondary" type="button" data-draft>${useDraft()}</button></div>
  </div>`;
}

function initSchedule(slot,send) {
  let base,revision,form,server={},conflict='',allow=false,inflight=false;
  function initialize(values) {
    slot.innerHTML=settingsForm(values);
    form=$('form',slot);
    form.onchange=sync;
    $('[data-undo]',form).onclick=()=>{
      initialize(diff(base,readSettings(form)).length?base:{...defaults(),paused:base.paused});
      sync();
    };
    form.onsubmit=async ev=>{
      ev.preventDefault();
      if(inflight||conflict||!allow||!diff(base,readSettings(form)).length)return;
      const settings=readSettings(form);
      inflight=true;
      for(const node of $$('button,select,input',form))node.disabled=true;
      $('[data-state]',form).textContent=t('Sending changes…','Envoi…','正在发送…');
      try{
        await send('settings',{revision,settings});
      }finally{
        inflight=false;
        for(const node of $$('button,select,input',form))node.disabled=false;
        sync();
      }
    };
  }
  function sync(){
    if(!form||inflight)return;
    const {offline,data}=server;
    const worker=data.devices?.find(d=>d.active)||data.devices?.find(isFresh)||data.devices?.[0];
    const next=data.settings;
    const draft=readSettings(form);
    const edits=diff(base,draft);
    conflict=revision===data.revision?'':scheduleConflict(base,draft,next);
    const merge=()=>{
      const merged={...next};
      for(const [id] of edits)merged[id]=draft[id];
      return merged;
    };
    if(!conflict && revision!==data.revision){
      const combined=merge();
      base=next;
      revision=data.revision;
      initialize(combined);
    }
    const changes=$('[data-conflict]',form);
    replaceIfChanged(changes,conflict);
    if(conflict){
      $('[data-latest]',changes).onclick=()=>{initialize(next);sync()};
      $('[data-draft]',changes).onclick=()=>{
        const combined=merge();
        base=next;revision=data.revision;
        initialize(combined);sync();
      };
    }
    allow=!offline && !!isFresh(worker);
    const dirty=diff(base,readSettings(form)).length>0;
    const stale=worker && +worker.applied!==+data.revision;
    form.classList.toggle('sy-changed',dirty&&!conflict);
    const summary=!allow?(dirty?t('Draft only. Reconnect to apply changes.', 'Brouillon. Reconnectez-vous pour appliquer.', '草稿已保留，请恢复连接后应用。'):
      !worker?t('Pair a PC first.','Associez un PC pour commencer.','请先配对电脑。'):disabled()):
      dirty?changeNote():stale?waiting():t('Settings applied','Réglages appliqués','设置已应用');
    $('[data-state]',form).textContent=summary;
    const undo=$('[data-undo]',form);
    undo.textContent=dirty?discard():defaultText();
    undo.disabled=!!conflict||!dirty&&!diff(base,{...defaults(),paused:base.paused}).length;
    $('[type=submit]',form).disabled=!!conflict||!dirty||!allow;
  }
  return (data,offline)=>{
    server={data,offline};
    if(!form){
      base=data.settings;
      revision=data.revision;
      initialize(base);
    }
    sync();
  };
}

// While polling, leave forms, focus, drafts and open confirmations in place.
function replaceIfChanged(el,html){
  if(el._syHtml===html)return;
  const focused=el.contains(document.activeElement) ? document.activeElement : null;
  const expanded=$$('.sy-readings[open]',el).map(d=>d.dataset.part);
  const summary=focused?.closest('.sy-readings')?.dataset.part;
  el.innerHTML=html;
  el._syHtml=html;
  for(const d of $$('.sy-readings',el)){
    if(expanded.includes(d.dataset.part))d.open=true;
    if(summary===d.dataset.part)d.querySelector('summary')?.focus({preventScroll:true});
  }
  if(focused?.matches('.sy-result'))$$('.sy-result',el).find(a=>a.href===focused.href)?.focus({preventScroll:true});
  if(focused){
    const match=$$('button',el).find(btn=>focused.dataset.viewPc?btn.dataset.viewPc===focused.dataset.viewPc:
      focused.dataset.group?btn.dataset.group===focused.dataset.group:
      focused.dataset.cmd && btn.dataset.id===focused.dataset.id && btn.dataset.cmd===focused.dataset.cmd);
    match?.focus({preventScroll:true});
  }
}
export function syncAdmin(root,signal) {
  document.title='Skaterway Sync · '+t('Account','Compte','账户');
  root.innerHTML=`<div class="wrap page sy-admin stack">
    <a class="back" href="#/account">${icon('arrow-left',17)}${t('Account','Compte','账户')}</a>
    <div class="section-line"><h1 tabindex="-1">Skaterway Sync</h1>
      <button class="btn secondary" type="button" data-poll>${icon('refresh-cw',17)}${refreshTitle()}</button></div>
    <div data-problem role="alert" hidden></div>
    <div data-info role="status" hidden></div>
    <div data-main class="stack">${busy(t('Checking access…','Vérification de l’accès…','正在验证权限…'))}</div>
  </div>`;
  const main=$('[data-main]',root),poll=$('[data-poll]',root),problem=$('[data-problem]',root),info=$('[data-info]',root);
  const message=(el,txt)=>{el.hidden=!txt;el.textContent=txt||''};
  let data,offline=false,mode='',tab='summary',filter='pending',schedule,viewPC;
  let version=0,loading=false,writing=false,timer,pairedAt=0,priorPCs;
  const stale=()=>signal.aborted||!root.isConnected;
  const selectTab=key=>{
    tab=key;
    for(const el of $$('[data-pane]',main))el.hidden=el.dataset.pane!==tab;
    for(const el of $$('[data-section-key]',main))el.setAttribute('aria-pressed',String(el.dataset.sectionKey===tab));
  };
  function update() {
    const nextMode=data.role==='user'&&data.setup?'setup':data.role,owner=nextMode==='owner';
    if(mode!==nextMode){
      mode=nextMode;
      tab='summary';
      filter='pending';
      if(mode==='setup')main.innerHTML=codeForm(true);
      else if(mode==='user')main.innerHTML=`<div class="panel inset stack"><h2>${accessError()}</h2><p>${esc(prefs.name)}</p><a href="#/account" class="text-link">${t('Back to account','Retour au compte','返回账户')}</a></div>`;
      else if(!owner)main.innerHTML='<div data-review></div>';
      else{
        main.innerHTML=`<div class="sy-tabs">
          ${Object.entries(panels()).map(([k,label])=>`<button type="button" data-section-key="${k}">${label}${k==='review'?'<b data-count hidden></b>':''}</button>`).join('')}
          </div>
          <div class="stack" data-pane="summary">
            <div data-health hidden></div>
            <div data-devices hidden></div>
            <details data-pair><summary>${icon('plus',17)}${pair()}</summary>${codeForm()}</details>
          </div>
          <div class="stack" data-pane="schedule"></div>
          <div data-pane="review" data-review></div>
          <div class="stack" data-pane="people">${peopleForm()}<div data-people></div></div>`;
        schedule=initSchedule($('[data-pane=schedule]',main),send);
        selectTab(tab);
      }
    }
    if(owner){
      const {devices,contributors,markers,revision}=data;
      const current=devices.find(d=>d.id===viewPC)||devices.find(d=>d.active)||devices[0];
      viewPC=current?.id;
      const pairPanel=$('[data-pair]',main);
      $('summary',pairPanel).hidden=!current;
      if(!current)pairPanel.open=true;
      const count=$('[data-count]',main),total=markers.filter(m=>m.state==='pending').length;
      count.textContent=total;
      count.hidden=!total;
      const report=$('[data-health]',main),list=$('[data-devices]',main);
      list.hidden=report.hidden=!current;
      replaceIfChanged(report,health(current,revision,offline,data.settings));
      replaceIfChanged(list,deviceList(devices,viewPC,offline));
      replaceIfChanged($('[data-people]',main),peopleList(contributors));
      if(pairedAt && devices.some(d=>!priorPCs.has(d.id))){
        message(info,t('PC paired in preview.','PC associé en aperçu.','电脑已配对，当前为预览模式。'));
        pairedAt=0;
        $('[data-pair]',main).open=false;
      }else if(pairedAt && Date.now()-pairedAt>900000){
        message(info,t('Pairing expired. Use a new code.','Jumelage expiré. Utilisez un nouveau code.','配对超时，请使用新代码。'));
        pairedAt=0;
      }
      schedule(data,offline);
    }
    const review=$('[data-review]',main);
    if(review)replaceIfChanged(review,markerList(data.markers||[],owner,filter));
  }
  function later(){
    clearTimeout(timer);
    if(stale()||document.hidden||!['owner','contributor'].includes(mode))return;
    timer=setTimeout(()=>read(),pairedAt?5000:mode==='owner'?15000:45000);
  }
  async function read(force=false) {
    if(stale() || (loading||writing)&&!force)return;
    clearTimeout(timer);
    const ticket=++version;
    loading=poll.disabled=true;
    try{
      const incoming=await rpc('status');
      if(stale()||ticket!==version)return;
      if(offline||force)message(problem,'');
      data=incoming;
      offline=false;
      update();
    }catch(e){
      if(stale()||ticket!==version)return;
      offline=true;
      message(problem,errorMessage(e,'status'));
      if(data)update();
      else main.replaceChildren();
    }finally{
      if(!stale()&&ticket===version){
        loading=false;
        poll.disabled=writing;
        later();
      }
    }
  }
  async function send(action,body,form) {
    if(stale()||writing)return;
    const errorSlot=form?$('[role=alert]',form):problem;
    message(errorSlot,'');
    message(problem,'');
    if(!pairedAt)message(info,'');
    clearTimeout(timer);
    ++version;
    writing=poll.disabled=true;
    loading=false;
    main.setAttribute('aria-busy','true');
    if(form)for(const b of $$('button,input',form))b.disabled=true;
    try{
      await rpc(action,body);
      if(stale())return;
      form?.reset();
      if(action==='pair'){
        pairedAt=Date.now();
        priorPCs=new Set(data.devices.map(d=>d.id));
        message(info,t('Code accepted. Waiting for the PC to connect in preview.', 'Code accepté. En attente de la connexion du PC en aperçu.', '代码已接受，正在等待电脑连接预览。'));
      }else if(action!=='settings'){
        if(action==='activate')viewPC=body.id;
        toast(t('Saved','Enregistré','已保存'));
      }
      await read(true);
    }catch(e){
      if(stale())return;
      const conflict=action==='settings'&&/conflict|stale/i.test(e.message);
      if(conflict||e.network)await read(true);
      if(conflict&&!offline) {
        const box=$('[data-conflict]',main);
        if(box?.childElementCount)box.scrollIntoView({block:'nearest'});
      }else{
        message(errorSlot,errorMessage(e,action));
        if(form?.matches('.sy-code'))errorSlot.scrollIntoView({block:'center'});
      }
    }finally{
      writing=poll.disabled=false;
      main.removeAttribute('aria-busy');
      if(form)for(const b of $$('button,input',form))b.disabled=false;
      later();
    }
  }
  main.addEventListener('input',ev=>{
    const input=ev.target;
    if(!input.matches('.sy-code [name=code]'))return;
    message($('[role=alert]',input.form),'');
    input.removeAttribute('aria-invalid');
    const status=$('[data-code-status]',input.form);
    if(status)status.textContent='';
  });
  main.addEventListener('change',async ev=>{
    const picker=ev.target;
    if(!picker.matches('[data-owner-picker]')||!picker.files.length)return;
    const form=picker.form,file=picker.files[0],input=form.elements.code;
    picker.value='';
    input.value='';
    input.dispatchEvent(new Event('input',{bubbles:true}));
    let code;
    try{
      if(file.size<=4096){
        const lines=(await file.text()).split(/\r?\n/).map(x=>x.trim());
        const label=lines.indexOf('Owner code (use once)');
        if(label>=0&&/^Skaterway\s*\|\s*Private Owner Setup$/i.test(lines[0]))code=lines[label+1];
      }
    }catch{}
    if(!form.isConnected||input.value||writing)return;
    if(!code||!/^[a-f0-9]{32}$/i.test(code)){
      message($('[role=alert]',form),t('Couldn’t read the setup file. Paste the 32-character owner code below.', 'Fichier illisible. Collez le code propriétaire de 32 caractères.', '无法读取设置文件。请粘贴 32 位站长代码。'));
      return;
    }
    input.value=code;
    $('[data-code-status]',form).textContent=t('Code loaded. Check your account, then select Set owner.', 'Code chargé. Vérifiez votre compte avant de confirmer.', '代码已读取。请核对账户，然后选择“确认站长”。');
    $('[type=submit]',form).focus();
  });
  main.onsubmit=async ev=>{
    ev.preventDefault();
    const form=ev.target,action=form.dataset.command;
    if(!action||writing)return;
    const alert=$('[role=alert]',form);
    if(action==='grant'){
      const email=form.elements.email.value.trim();
      if(await confirmation(grant(),`<p>${esc(email)}</p><p>${t('This account will be able to suggest timestamps.','Ce compte pourra proposer des repères.','此账户将可以建议时间标记。')}</p>`,grant()))send(action,{email},form);
    }else{
      const claim=action==='claim',input=form.elements.code,code=cleanCode(input.value);
      if(!(claim?/^[a-f0-9]{32}$/i:/^[a-z0-9]{12}$/i).test(code)){
        const wrongStep=claim&&/^[a-z0-9]{12}$/i.test(code);
        const hint=wrongStep?t('That looks like a PC pairing code. Save it for the next step.', 'Ce code de jumelage sert à l’étape suivante.', '这是电脑配对码，下一步才会用到。')+' ':'';
        if(!claim&&code.length>12)input.value='';
        message(alert,hint+(claim?ownerHint():pairingHint()));
        input.setAttribute('aria-invalid','true');
        input.focus();input.select();
        alert.scrollIntoView({block:'center'});
        return;
      }
      send(action,{code},form);
    }
  };
  main.onclick=async ev=>{
    const button=ev.target.closest('button');
    if(!button||!data)return;
    if(button.hasAttribute('data-owner-file'))return $('[data-owner-picker]',button.form).click();
    const {sectionKey,group,cmd,id,viewPc}=button.dataset;
    if(sectionKey)selectTab(sectionKey);
    if(viewPc){
      viewPC=viewPc;
      update();
      $('[data-health]',main).scrollIntoView({block:'nearest'});
    }
    if(group){filter=group;update()}
    if(cmd && !writing){
      const args=await decision(cmd,id,data);
      if(!args||stale())return;
      button.disabled=true;
      await send(...args);
      button.disabled=false;
    }
  };
  poll.onclick=()=>read(true);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!writing)read();else clearTimeout(timer)},{signal});
  window.addEventListener('online',()=>read(),{signal});
  window.addEventListener('offline',()=>{offline=true;if(data)update();message(problem,failed())},{signal});
  window.addEventListener('skaterway-markers',()=>read(),{signal});
  signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});
  read();
}
