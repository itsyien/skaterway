import {emailReady} from './auth-config.mjs';
import {
  $, $$, account, avatar, byId, catalogue, dialog, esc, humanName, icon, people, persist,
  prefs, loadProfile, raceDateText, profileLink, refresh, setQuery, shortDate, t, text, toast, useAccount, navigate, url,
} from './ui.mjs';
import { searchPeople, sortedRaces } from './athlete-model.mjs?v=activity1';
import { discardAccountSheets } from './day-store.mjs';
import {disconnect} from './community.mjs';
import { openAccount } from './vault.mjs';

import {client,callback,recovering,checked,signOut,cloudSession} from './auth.mjs';

if (!callback && !location.hash && new URLSearchParams(location.search).get('sync-admin') === '1') {
  const entry = new URL(location.href);
  entry.searchParams.delete('sync-admin');
  entry.hash = '/account?sync=1';
  history.replaceState(history.state, '', entry);
}

let reset=false, issue='', active=false;
if(client){
  try{
    const {session}=await checked(client.auth.getSession());
    if(callback){
      history.replaceState({},'','/#/account');
      if(!session)issue='expired';
    }
    if(session){
      reset=recovering;
      useAccount(await cloudSession(session.user,prefs.language));
    }
  }catch{
    if(callback)history.replaceState({},'','/#/account');
    issue=callback?'expired':'offline';
  }
  client.auth.onAuthStateChange((event,session)=>{
    if(active||event==='INITIAL_SESSION')return;
    if(event==='SIGNED_OUT'&&account?.userId ||
       event==='SIGNED_IN'&&session?.user.id!==account?.userId&&!issue)location.reload();
  });
}
const cloudNote=()=>t('Your profile link and saved items sync across devices. Sign out on shared devices.',
  'Votre profil lié et vos favoris sont synchronisés. Déconnectez-vous sur un appareil partagé.',
  '关联档案与收藏可跨设备同步。在共享设备上请退出登录。');
const cloudHint=()=>t('Use at least 6 characters.','Utilisez au moins 6 caractères.','请至少输入 6 个字符。');
const forgot=()=>t('Forgot password?','Mot de passe oublié ?','忘记密码？');
const sendReset=()=>t('Send reset link','Envoyer le lien de réinitialisation','发送重置链接');
const back=()=>t('Back to sign in','Retour à la connexion','返回登录');
function emailView(root,signal,candidate,mode='login',value=''){
  const signup=mode==='signup', recover=mode==='recover', fresh=mode==='reset', login=mode==='login';
  const syncLogin=login&&new URLSearchParams(location.hash.split('?')[1]).get('sync')==='1';
  const title=signup?create():recover?sendReset():fresh?change():signIn();
  let hasLocal=false;
  try{hasLocal=Object.keys(localStorage).some(k=>k.startsWith('skaterway.account.1.'))}catch{}
  root.innerHTML=`<div class="wrap page account-login"><section class="panel inset stack">
    <h1 tabindex="-1">${syncLogin?t('Sign in to Skaterway Sync','Connexion à Skaterway Sync','登录 Skaterway Sync'):title}</h1>
    ${syncLogin?`<p>${t('Use the confirmed email for your owner or contributor account.','Utilisez le courriel confirmé de votre compte propriétaire ou bénévole.','请使用站长或协作者账户已验证的邮箱。')}</p>` : ''}
    ${candidate?`<p>${esc(humanName(candidate))} · ${t('Review this link after signing in.','Confirmez le lien après connexion.','登录后可确认关联。')}</p>`:''}
    <form class="stack" method="post">
      ${fresh?`<p>${esc(prefs.name)}</p>`:`<label>${t('Email','Adresse courriel','邮箱')}<input id="username" type="email" autocomplete="username" autocapitalize="none" required maxlength="254" value="${esc(value)}"></label>`}
      ${recover?'':signup||fresh?newPassword(true):password('current-pass',t('Password','Mot de passe','密码'))}
      ${submit(title)}
      <button hidden type="button" class="text-link" data-resend>${t('Resend confirmation','Renvoyer le courriel','重新发送验证邮件')}</button>
    </form>
    <div class="auth-links">
      <button class="text-link" data-mode>${login?create():fresh?t('Sign out','Se déconnecter','退出登录'):back()}</button>
      ${login?`<button class="text-link" data-forgot>${forgot()}</button>`:''}
    </div>
    ${login&&hasLocal&&!syncLogin?`<button class="text-link" data-local>${t('Use an existing browser account','Utiliser un compte local existant','使用已有本地账户')}</button>`:''}
    <small class="account-note">${icon('shield-check',18)}<span>${cloudNote()}</span></small>
  </section></div>`;
  if(login&&!syncLogin)emailAlerts(root,signal,new URLSearchParams(location.hash.split('?')[1]).get('notifications')==='1');
  const form=$('form',root),input=$('#username',root),alert=$('[role=alert]',form);
  const show=mode=>emailView(root,signal,candidate,mode,input?.value);
  if(!emailReady&&(signup||recover)){
    alert.hidden=false;
    alert.textContent=t('Email delivery is being set up. Please try again later.', 'Envoi de courriels en configuration. Réessayez plus tard.', '邮件服务正在配置中，请稍后再试。');
    form.querySelector('[type=submit]').disabled=true;
    form.onsubmit=e=>e.preventDefault();
    $('[data-mode]',root).onclick=()=>show('login');
    return;
  }
  if(issue){alert.textContent=problem(issue);alert.hidden=false;issue=''}
  $('[data-mode]',root).onclick=()=>fresh?logout():show(login?'signup':'login');
  if(login){
    const resend=$('[data-resend]',root);
    resend.onclick=async()=>{
      if(!input.reportValidity())return;
      resend.disabled=true;
      try{
        await checked(client.auth.resend({type:'signup',email:input.value.trim(),options:{emailRedirectTo:location.origin+'/'}}));
        resend.hidden=true;
        alert.hidden=true;
        toast(t('Check your inbox','Consultez vos courriels','请查收邮件'));
      }catch(error){alert.textContent=problem(error.message);alert.hidden=false}
      finally{resend.disabled=false}
    };
    $('[data-forgot]',root).onclick=()=>show('recover');
    if(hasLocal&&!syncLogin)$('[data-local]',root).onclick=()=>signedOut(root,signal,candidate);
  }
  bindForm(form,async(current,next)=>{
    const email=input?.value.trim(),redirectTo=location.origin+'/';
    active=true;
    try{
      if(fresh){
        await checked(client.auth.updateUser({password:next}));
        reset=false;
        refresh();
        toast(t('Password changed','Mot de passe modifié','密码已修改'));
        return;
      }
      const result=recover?await checked(client.auth.resetPasswordForEmail(email,{redirectTo})):
        signup?await checked(client.auth.signUp({email,password:next,options:{emailRedirectTo:redirectTo}})):
        await checked(client.auth.signInWithPassword({email,password:current}));
      if(recover||!result.session){
        if(signal.aborted||!form.isConnected)return;
        $('section',root).innerHTML=`<h1 role="status">${t('Check your inbox','Consultez vos courriels','请查收邮件')}</h1>
          <p>${recover?t('If this account exists, use the link to reset your password.','Si le compte existe, utilisez le lien de réinitialisation.','如该账户存在，请使用邮件中的链接重置密码。'):
          t('Open the confirmation link to finish signing up. Already registered? Sign in below.','Ouvrez le lien pour confirmer votre adresse. Déjà inscrit ? Connectez-vous.','请打开邮件中的链接完成注册。已注册？请直接登录。')}</p>
          <button class="btn primary">${back()}</button>`;
        $('button',root).onclick=()=>show('login');
        return;
      }
      useAccount(await cloudSession(result.session.user,prefs.language));
      window.dispatchEvent(new Event('skaterway-account'));
    }finally{active=false}
  });
}
async function logout(){
  await account.flush();
  if(account.userId){
    active=true;
    try{await signOut()}catch{active=false;toast(problem('offline'));return}
  }
  leave();
}

const signIn = () => t('Sign in','Se connecter','登录');
const create = () => t('Create account','Créer un compte','创建账户');
const change = () => t('Change password','Modifier le mot de passe','修改密码');
const remove = () => t('Delete account','Supprimer le compte','删除账户');
const lengthHint = () => t('Use at least 12 characters.','Utilisez au moins 12 caractères.','请至少输入 12 个字符。');
const note = () => t('This browser only. Reloading or closing the tab signs you out.',
  'Ce navigateur uniquement. Actualiser ou fermer l’onglet vous déconnecte.',
  '仅限此浏览器，刷新或关闭标签页将退出登录。');

function problem(code) {
  switch(code) {
    case 'community': return t('Reconnect to remove shared data.','Reconnectez-vous pour effacer les données partagées.','请联网以清除共享数据。');
    case 'invalid_credentials': return t('Check your email and password.','Vérifiez votre courriel et votre mot de passe.','请检查邮箱和密码。');
    case 'email_not_confirmed': return t('Confirm your email before signing in.','Confirmez votre courriel avant de vous connecter.','请先验证邮箱。');
    case 'limited': return t('Too many attempts. Try again later.','Trop de tentatives. Réessayez plus tard.','尝试次数过多，请稍后重试。');
    case 'expired': return t('This link expired. Request a new one.','Ce lien a expiré. Demandez-en un autre.','链接已过期，请重新申请。');
    case 'weak_password': return cloudHint();
    case 'same_password': return t('Choose a different password.','Choisissez un autre mot de passe.','请选择不同的密码。');
    case 'offline': return t('Cannot reach your account. Check your connection and retry.','Compte inaccessible. Vérifiez votre connexion et réessayez.','无法连接账户，请检查网络后重试。');
    case 'credentials': return t('Check your username and password in this browser.','Vérifiez votre identifiant et votre mot de passe dans ce navigateur.','请检查此浏览器中的用户名和密码。');
    case 'exists': return t('That username is taken in this browser. Try signing in.','Cet identifiant existe ici. Essayez de vous connecter.','此浏览器中已有该用户名，请尝试登录。');
    case 'handle': return t('Use 3–32 letters, numbers, dots, dashes or underscores.','Utilisez 3 à 32 lettres, chiffres, points, tirets ou tirets bas.','请输入 3 至 32 个文字、数字、点、短横线或下划线。');
    case 'length': return lengthHint();
    case 'mismatch': return t('Passwords don’t match.','Les mots de passe ne correspondent pas.','两次密码不一致。');
    case 'unsupported': return t('Open Skaterway on localhost or HTTPS in a current browser.','Ouvrez Skaterway sur localhost ou HTTPS dans un navigateur récent.','请使用新版浏览器通过 localhost 或 HTTPS 打开。');
    case 'stale': return t('Account changed in another tab. Reload to sign in again.','Compte modifié ailleurs. Actualisez et reconnectez-vous.','账户已在其他标签页更改，请刷新后重新登录。');
    default: if(client)return problem('offline'); return t('Couldn’t access this account. Check browser storage.','Compte inaccessible. Vérifiez le stockage du navigateur.','无法访问账户，请检查浏览器存储。');
  }
}
function password(id, title, fresh=false) {
  return `<div class="account-password"><label for="${id}">${title}</label>
    <div><input id="${id}" type="password" autocomplete="${fresh?'new':'current'}-password" required maxlength="128">
    <button type="button" class="icon-btn" aria-label="${t('Show password','Afficher le mot de passe','显示密码')}" aria-pressed="false" data-reveal>${icon('eye',18)}</button></div></div>`;
}
function newPassword(cloud=false) {
  return password('new-pass',t('New password','Nouveau mot de passe','新密码'),true) +
    `<small class="account-hint">${cloud?cloudHint():lengthHint()}</small>` +
    password('confirm-pass',t('Confirm password','Confirmer le mot de passe','确认密码'),true);
}
const submit = label => `<p role="alert" hidden></p><button type="submit" class="btn primary">${label}</button>`;

function bindForm(form, action) {
  for (const btn of $$('[data-reveal]',form)) btn.onclick=()=>{
    const input=btn.previousElementSibling, reveal=input.type==='password';
    input.type=reveal?'text':'password';
    btn.setAttribute('aria-pressed',String(reveal));
    btn.innerHTML=icon(reveal?'eye-off':'eye',18);
  };
  const button=$('[type=submit]',form), feedback=$('[role=alert]',form);
  form.onsubmit=async e=>{
    e.preventDefault();
    if(button.disabled)return;
    const title=button.textContent;
    feedback.hidden=true;
    button.disabled=true;
    button.textContent=t('Please wait…','Un instant…','请稍候…');
    try {
      const next=$('#new-pass',form)?.value;
      if(next!==undefined&&client&&(!account||account.userId)&&next.trim().length<6)throw Error('weak_password');
      if(next!==$('#confirm-pass',form)?.value)throw Error('mismatch');
      await action($('#current-pass',form)?.value,next);
    } catch(error) {
      feedback.textContent=problem(error.message);
      const resend=$('[data-resend]',form);
      if(resend)resend.hidden=error.message!=='email_not_confirmed';
      if (error.message==='credentials' && !$('#username',form)) {
        feedback.textContent=t('Incorrect current password.','Mot de passe actuel incorrect.','当前密码错误。');
      }
      feedback.hidden=false;
    } finally {
      button.disabled=false;
      button.textContent=title;
    }
  };
}

function signedOut(root, signal, candidate, signup=false, username='') {
  const title=signup?create():signIn();
  root.innerHTML=`<div class="wrap page account-login"><section class="panel inset stack">
    <h1 tabindex="-1">${title}</h1>
    ${signup?`<p class="account-warning">${t('Only in this browser. There’s no password recovery. Clearing site data deletes this account.','Ce navigateur uniquement. Mot de passe irrécupérable. Effacer les données du site supprime le compte.','账户仅保存在此浏览器。密码无法找回，清除网站数据会删除账户。')}</p>`:
      `<p>${candidate ? esc(text(humanName(candidate), t('Review this link after signing in.','Confirmez le lien après connexion.','登录后可确认关联。'))) :
      t('Keep your skater profile and saved races together.','Retrouvez votre profil et vos courses enregistrées.','集中管理选手档案和收藏的比赛。')}</p>`}
    <form class="stack" method="post">
      <label>${t('Username','Identifiant','用户名')}<input id="username" value="${esc(username)}" maxlength="32" autocapitalize="none" spellcheck="false" autocomplete="username" required></label>
      ${signup?newPassword():password('current-pass',t('Password','Mot de passe','密码'))}
      ${submit(title)}
    </form>
    <button class="text-link" data-switch>${client?back():signup?t('Already registered? Sign in','Déjà un compte ? Se connecter','已有账户？登录'):create()}</button>
    <small class="account-note">${icon('shield-check',18)}<span>${note()}</span></small>
  </section></div>`;
  const input=$('#username',root);
  $('[data-switch]',root).onclick=()=>{
    if(client)return emailView(root,signal,candidate);
    signedOut(root,signal,candidate,!signup,input.value);
    $('#username',root).focus();
  };
  const form=$('form',root);
  bindForm(form,async (current,next)=>{
    const session=await openAccount(input.value,next??current,signup,prefs.language);
    if(signal.aborted || !form.isConnected)return;
    form.reset();
    useAccount(session);
    history.replaceState({},'',location.href);
    window.dispatchEvent(new Event('skaterway-account'));
  });
}

function leave() {
  history.replaceState({},'','#/account');
  location.reload();
}
function credentials(deleting) {
  const title=deleting?remove():change();
  const d=dialog(title,`<form class="stack" method="post">
    <input type="hidden" autocomplete="username" value="${esc(prefs.name)}">
    ${deleting?`<p>${esc(prefs.name)} · ${t('Permanently erase this account, its saved items and profile link. Guest data and public results stay unchanged.','Supprimer définitivement ce compte, ses favoris et son lien. Les données invité et les résultats publics restent intacts.','将永久删除此账户、收藏和档案关联。访客数据和公开成绩不受影响。')}</p>`:''}
    ${password('current-pass',t('Current password','Mot de passe actuel','当前密码'))}
    ${deleting?'':newPassword(account.userId)}
    ${submit(title)}
  </form>`,'account-dialog');
  const form=$('form',d);
  d.addEventListener('close',()=>{form.reset();form.remove();},{once:true});
  bindForm(form,async (current,next)=>{
    if(deleting){
      await account.remove(current,async()=>{try{await disconnect('delete')}catch{throw Error('community')}});
      await discardAccountSheets(prefs.days);
      leave();
    }else{
      await account.changePassword(current,next);
      if(form.isConnected)d.close();
      toast(t('Password changed','Mot de passe modifié','密码已修改'));
    }
  });
}

const details = p => `${avatar(p)}<span class="grow"><strong>${esc(humanName(p))}</strong>
  <small>${esc(text(p.club||p.clubs?.join(' / '),p.scope_meet,p.scope_date && shortDate(p.scope_date),p.count && t(p.count+' results',p.count+' résultats',p.count+' 项成绩')))}</small></span>`;
const privateLink = () => t('This private link personalizes Home. It doesn’t verify identity or change public results.',
  'Ce lien privé personnalise l’accueil. Il ne change pas les résultats publics et ne vérifie pas votre identité.',
  '仅你可见此关联，用于个性化首页，不改变公开成绩，也不代表身份认证。');

async function update(fields) {
  const previous={...prefs};
  Object.assign(prefs,fields);
  if(await persist())return true;
  for(const key of Object.keys(fields))prefs[key]=previous[key];
  return false;
}
function confirmLink(person) {
  const unlink=!person, old=byId.get(prefs.personal.id);
  const title=unlink?t('Unlink profile','Dissocier le profil','解除关联'):
    old?t('Switch profile','Changer de profil','切换档案'):t('Link profile','Lier le profil','关联档案');
  const d=dialog(title,`<div class="stack">
    ${person?`<a class="sw-row" href="${esc(profileLink(person.id))}">${details(person)}${icon('chevron-right',18)}</a>`:''}
    ${old?`<p>${esc(humanName(old))} · ${t('This link will be removed. Saved items stay in your account.','Ce lien sera supprimé. Vos favoris restent dans votre compte.','将解除此关联，保留账户中的收藏。')}</p>`:''}
    ${person?`<p data-recent-meet role="status">${t('Checking latest result…','Vérification du dernier résultat…','正在查看最近成绩…')}</p>`:''}
    <p>${privateLink()}</p>
    ${prefs.personal.id&&prefs.personal.id!==person?.id&&account?.userId?`<p>${t('Switching or unlinking removes your followers and their reactions.','Changer ou retirer le profil supprime vos abonnés et leurs réactions.','更换或解除关联会移除粉丝及其互动。')}</p>`:''}
    <div class="button-line"><button class="btn primary" data-confirm>${title}</button>
      <button class="btn secondary" data-close>${t('Cancel','Annuler','取消')}</button></div>
  </div>`,'account-dialog');
  if(person){
    const meet=$('[data-recent-meet]',d), confirm=$('[data-confirm]',d);
    confirm.disabled=true;
    loadProfile(person.id).then(profile=>{
      const last=sortedRaces(profile.results)[0];
      if(!last)throw Error('missing');
      meet.textContent=text(t('Latest result','Dernier résultat','最近成绩'),last.event_name,raceDateText(last));
      confirm.disabled=false;
    }).catch(()=>{
      meet.textContent=t('Results unavailable. Reopen this profile to try again.','Résultats indisponibles. Rouvrez ce profil pour réessayer.','成绩不可用，请重新打开档案重试。');
    });
  }
  $('[data-confirm]',d).onclick=async e=>{
    const btn=e.currentTarget;
    btn.disabled=true;
    if(prefs.personal.id&&prefs.personal.id!==person?.id&&account?.userId){
      try{await disconnect('private')}catch{toast(problem('community'));btn.disabled=false;return}
    }
    if(await update({personal:{...prefs.personal,id:person?.id||''}})){
      d.close();
      refresh();
      toast(unlink?t('Profile unlinked','Profil dissocié','已解除关联'):t('Profile linked','Profil lié','档案已关联'));
    } else btn.disabled=false;
  };
}
export function skaterPicker(slot,signal,onPick,current) {
  if(!people.length){
    slot.textContent=t('Skater records are unavailable. Reload to try again.','Profils indisponibles. Actualisez la page.','选手档案不可用，请刷新重试。');
    return;
  }
  slot.innerHTML=`<label class="search-field">${icon('search',18)}
    <input type="search" autocomplete="off" maxlength="100" aria-label="${t('Find a skater','Trouver un patineur','查找选手')}" placeholder="${t('Skater name or club','Nom ou club','姓名或俱乐部')}"></label>
    <div class="account-matches" aria-live="polite"></div>`;
  const input=$('input',slot), list=$('.account-matches',slot);
  let timer;
  signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});
  input.oninput=()=>{
    clearTimeout(timer);
    list.replaceChildren();
    if(!input.value.trim())return;
    timer=setTimeout(()=>{
      const matches=searchPeople(people,input.value,catalogue.activity);
      list.innerHTML=matches.slice(0,10).map(p=>`<button class="sw-row" data-person="${esc(p.id)}" ${p.id===current?'disabled':''}>
        ${details(p)}${icon(p.id===current?'check':'chevron-right',18)}</button>`).join('') ||
        `<p>${t('No match. Try a surname or club.','Aucun résultat. Essayez un nom ou un club.','未找到匹配选手，请尝试姓氏或俱乐部。')}</p>`;
      if(matches.length>10)list.insertAdjacentHTML('beforeend',`<p>${t('Enter more of the name to narrow the list.','Précisez le nom pour réduire la liste.','输入更多文字缩小范围。')}</p>`);
    },150);
  };
  list.onclick=e=>{
    const btn=e.target.closest('[data-person]');
    if(btn)onPick(byId.get(btn.dataset.person));
  };
}
// The choice belongs to this search route only. The account link stays private.
export function bindSkaterChoice(root,signal,person,path,all){
  const button=$('[data-change-skater]',root);
  if(!button)return;
  const linked=byId.get(prefs.personal?.id);
  button.onclick=()=>{
    const d=dialog(button.textContent,`<div class="stack"><div data-picker></div>
      ${linked&&linked!==person?`<a class="text-link" href="${path}">${esc(humanName(linked))}</a>`:''}
      ${person?`<a class="btn secondary" href="${path}?skater=other">${all}</a>`:''}</div>`,'sw-picker');
    skaterPicker($('[data-picker]',d),signal,p=>{
      d.close();
      navigate(url(path,{skater:p===linked?null:p.id}));
    },person?.id);
    $('input',d)?.focus();
  };
}
function emailAlerts(root,signal,targeted){
  const cloud=!!account?.userId;
  const heading=t('Email notifications','Notifications par courriel','邮件通知');
  const choices=[
    ['saved',t('Saved races','Courses enregistrées','收藏的比赛'),
      t('New or updated results, replays and changes to competition dates.',
        'Résultats et vidéos ajoutés ou modifiés et changements de dates des compétitions.',
        '成绩或回放发布、更新，以及赛事日期变更。')],
    ['followed',t('Skaters you follow','Patineurs suivis','关注的选手'),
      t('New results for skaters you follow.','Nouveaux résultats des patineurs que vous suivez.','关注选手有新成绩时通知我。')]
  ];
  const panel=document.createElement('section');
  panel.className='panel inset email-alerts';
  panel.setAttribute('aria-labelledby','email-title');
  panel.innerHTML=`<h2 tabindex="-1" id="email-title">${heading}</h2>
    ${cloud?'':`<p>${t('Sign in with email to choose which updates you receive.',
      'Connectez-vous avec votre courriel pour choisir vos notifications.','请使用邮箱登录以选择要接收的通知。')}</p>`}
    ${choices.map(([key,title,detail])=>`<label>
      <span><strong id="email-${key}">${title}</strong><small id="about-${key}">${detail}</small></span>
      <input role="switch" type="checkbox" aria-labelledby="email-${key}" aria-describedby="about-${key}"
        data-notify="${key}" ${cloud?'':'disabled'} ${cloud&&prefs.emailAlerts?.[key]===true?'checked':''}>
    </label>`).join('')}
    ${emailReady?'':`<p class="email-pending">${t('Email delivery is pending. Your choices will apply when delivery starts.',
       'L’envoi de courriels est en préparation. Vos choix prendront effet dès son activation.',
       '邮件服务正在配置中，开通后将按你的设置发送通知。')}</p>`}
    <small role="status" aria-live="polite"></small>`;
  const wrap=$('.account-settings,.account-login',root);
  if(!wrap)return;
  if(cloud)$('.account-head + section',wrap).after(panel);
  else wrap.append(panel);
  if(targeted)requestAnimationFrame(()=>requestAnimationFrame(()=>{
    if(signal.aborted||!panel.isConnected)return;
    $('h2',panel).focus({preventScroll:true});
    panel.scrollIntoView({block:'center',behavior:'instant'});
  }));
  if(!cloud)return;
  const inputs=$$('input',panel),status=$('[role=status]',panel);
  panel.onchange=async e=>{
    const toggle=e.target;
    if(!inputs.includes(toggle))return;
    const previous=prefs.emailAlerts;
    const next=Object.fromEntries(inputs.map(input=>[input.dataset.notify,input.checked]));
    const focused=document.activeElement===toggle;
    inputs.forEach(input=>input.disabled=true);
    status.textContent=t('Saving…','Enregistrement…','正在保存…');
    prefs.emailAlerts=next;
    let saved=false;
    try{saved=await persist()}catch{}
    if(!saved){
      if(prefs.emailAlerts===next)prefs.emailAlerts=previous;
      inputs.forEach(input=>input.checked=previous?.[input.dataset.notify]===true);
    }
    inputs.forEach(input=>input.disabled=false);
    if(focused&&document.activeElement===document.body&&toggle.isConnected)toggle.focus({preventScroll:true});
    status.textContent=saved?t('Preferences saved','Préférences enregistrées','通知设置已保存'):
      t('Couldn’t save. Try again.','Échec de l’enregistrement. Réessayez.','保存失败，请重试。');
  };
}

export function accountView(root, {params}, signal) {
  const requested=params.get('skater'), candidate=byId.get(requested);
  if(client&&(!account||reset))return emailView(root,signal,candidate,reset?'reset':params.get('signup')==='1'?'signup':'login');
  if(!account){
    signedOut(root,signal,candidate,params.get('signup')==='1');
    return emailAlerts(root,signal,params.get('notifications')==='1');
  }
  if(account.userId && params.get('sync')==='1'){
    root.innerHTML=`<div class="wrap page"><h1 tabindex="-1">Skaterway Sync</h1><p role="status">${t('Checking access…','Vérification de l’accès…','正在验证权限…')}</p></div>`;
    import('./sync-admin.mjs').then(({syncAdmin})=>{
      if(!signal.aborted)syncAdmin(root,signal);
    }).catch(()=>{
      if(!signal.aborted)root.innerHTML=`<div class="wrap page"><h1>Skaterway Sync</h1><button data-reload class="btn secondary">${t('Retry','Réessayer','重试')}</button></div>`;
    });
    return;
  }
  const linked=byId.get(prefs.personal.id);
  root.innerHTML=`<div class="wrap page account-settings stack-lg">
    <div class="account-head"><div><small>${t('Signed in as','Connecté en tant que','当前账户')}</small>
      <h1 tabindex="-1">${esc(prefs.name)}</h1></div><button class="btn secondary" data-signout>${t('Sign out','Se déconnecter','退出登录')}</button></div>
    <section class="panel inset stack">
      <h2>${t('My skater profile','Mon profil de patinage','我的选手档案')}</h2>
      ${linked?`<a class="sw-row" href="${esc(profileLink(linked.id))}">${details(linked)}${icon('chevron-right',18)}</a>`:
        prefs.personal.id?`<p>${t('Your linked record is unavailable.','Profil associé indisponible.','关联档案暂不可用。')}</p>`:''}
      <p>${privateLink()}</p>
      ${prefs.personal.id?`<div class="button-line"><button class="btn secondary" data-switch>${t('Switch profile','Changer de profil','切换档案')}</button>
        <button class="text-link" data-unlink>${t('Unlink','Dissocier','解除关联')}</button></div>`:''}
      <div data-picker hidden></div>
    </section>
    <section class="panel inset stack">
      <h2>${t('Privacy & security','Confidentialité et sécurité','隐私与安全')}</h2>
      <a class="text-link" href="#/connections?tab=privacy">${t('Follower privacy and notifications','Confidentialité des abonnements et notifications','粉丝隐私及通知')}</a>
      <label class="account-toggle"><input type="checkbox" ${prefs.remember?'checked':''}>
        <span>${t('Remember recent searches','Mémoriser les recherches récentes','保留最近搜索')}
        <small>${t('Turning this off clears this account’s search list. Your browser may still keep visited pages.','La désactivation efface la liste du compte. Le navigateur peut garder les pages visitées.','关闭后将清空此账户的搜索记录。浏览器仍可能保留访问历史。')}</small></span></label>
      <div class="account-note">${icon('shield-check',19)}<small>${account.userId?cloudNote():note()} ${t('Guest data stays separate.','Les données invité restent séparées.','访客数据单独保留。')}</small></div>
      <div class="account-actions"><button class="text-link" data-change>${change()}</button>${account.userId?'':`<button class="text-link" data-delete>${remove()}</button>`}</div>
    </section>
  </div>`;
  emailAlerts(root,signal,!requested&&params.get('notifications')==='1');
  if(account.userId)import('./sync-admin.mjs').then(({installSyncLink})=>installSyncLink(root,signal)).catch(()=>{});
  $('[data-signout]',root).onclick=logout;
  $('[data-change]',root).onclick=()=>credentials(false);
  if(!account.userId)$('[data-delete]',root).onclick=()=>credentials(true);
  const checkbox=$('.account-toggle input',root);
  checkbox.onchange=async ()=>{
    checkbox.disabled=true;
    const remember=checkbox.checked;
    if(!await update({remember,recent:remember?prefs.recent:[]}))checkbox.checked=!remember;
    checkbox.disabled=false;
  };
  const slot=$('[data-picker]',root);
  function showPicker(){
    slot.hidden=false;
    skaterPicker(slot,signal,confirmLink,prefs.personal.id);
  }
  if(!prefs.personal.id)showPicker();
  else {
    $('[data-switch]',root).onclick=()=>{showPicker();$('input',slot)?.focus();};
    $('[data-unlink]',root).onclick=()=>confirmLink(null);
  }
  if(requested){
    setQuery({skater:null});
    if(!candidate)toast(t('Profile unavailable','Profil indisponible','档案不可用'));
    else if(candidate.id!==linked?.id)confirmLink(candidate);
  }
}
