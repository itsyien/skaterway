import {
  $, $$, account, avatar, byId, catalogue, dialog, esc, humanName, icon, people, persist,
  prefs, loadProfile, raceDateText, profileLink, refresh, setQuery, shortDate, t, text, toast, useAccount, navigate, url,
} from './ui.mjs';
import { searchPeople, sortedRaces } from './athlete-model.mjs?v=activity1';
import { discardAccountSheets } from './day-store.mjs';
import {disconnect} from './community.mjs';
import { openAccount } from './vault.mjs';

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
    case 'community': return t('Reconnect to the LAN to remove shared data first.','Reconnectez-vous au réseau pour effacer les données partagées.','请先连接局域网以清除共享数据。');
    case 'credentials': return t('Check your username and password in this browser.','Vérifiez votre identifiant et votre mot de passe dans ce navigateur.','请检查此浏览器中的用户名和密码。');
    case 'exists': return t('That username is taken in this browser. Try signing in.','Cet identifiant existe ici. Essayez de vous connecter.','此浏览器中已有该用户名，请尝试登录。');
    case 'handle': return t('Use 3–32 letters, numbers, dots, dashes or underscores.','Utilisez 3 à 32 lettres, chiffres, points, tirets ou tirets bas.','请输入 3 至 32 个文字、数字、点、短横线或下划线。');
    case 'length': return lengthHint();
    case 'mismatch': return t('Passwords don’t match.','Les mots de passe ne correspondent pas.','两次密码不一致。');
    case 'unsupported': return t('Open Skaterway on localhost or HTTPS in a current browser.','Ouvrez Skaterway sur localhost ou HTTPS dans un navigateur récent.','请使用新版浏览器通过 localhost 或 HTTPS 打开。');
    case 'stale': return t('Account changed in another tab. Reload to sign in again.','Compte modifié ailleurs. Actualisez et reconnectez-vous.','账户已在其他标签页更改，请刷新后重新登录。');
    default: return t('Couldn’t access this account. Check browser storage.','Compte inaccessible. Vérifiez le stockage du navigateur.','无法访问账户，请检查浏览器存储。');
  }
}
function password(id, title, fresh=false) {
  return `<div class="account-password"><label for="${id}">${title}</label>
    <div><input id="${id}" type="password" autocomplete="${fresh?'new':'current'}-password" required maxlength="128">
    <button type="button" class="icon-btn" aria-label="${t('Show password','Afficher le mot de passe','显示密码')}" aria-pressed="false" data-reveal>${icon('eye',18)}</button></div></div>`;
}
function newPassword() {
  return password('new-pass',t('New password','Nouveau mot de passe','新密码'),true) +
    `<small class="account-hint">${lengthHint()}</small>` +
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
      if(next!==$('#confirm-pass',form)?.value)throw Error('mismatch');
      await action($('#current-pass',form)?.value,next);
    } catch(error) {
      feedback.textContent=problem(error.message);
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
    <button class="text-link" data-switch>${signup?t('Already registered? Sign in','Déjà un compte ? Se connecter','已有账户？登录'):create()}</button>
    <small class="account-note">${icon('shield-check',18)}<span>${note()}</span></small>
  </section></div>`;
  const input=$('#username',root);
  $('[data-switch]',root).onclick=()=>{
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
    ${deleting?'':newPassword()}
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
    ${prefs.personal.id&&prefs.personal.id!==person?.id&&prefs.communityKey?`<p>${t('Switching or unlinking removes your followers and their reactions.','Changer ou retirer le profil supprime vos abonnés et leurs réactions.','更换或解除关联会移除粉丝及其互动。')}</p>`:''}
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
    if(prefs.personal.id&&prefs.personal.id!==person?.id&&prefs.communityKey){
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
export function accountView(root, {params}, signal) {
  const requested=params.get('skater'), candidate=byId.get(requested);
  if(!account)return signedOut(root,signal,candidate,params.get('signup')==='1');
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
      <div class="account-note">${icon('shield-check',19)}<small>${note()} ${t('Guest data stays separate.','Les données invité restent séparées.','访客数据单独保留。')}</small></div>
      <div class="account-actions"><button class="text-link" data-change>${change()}</button><button class="text-link" data-delete>${remove()}</button></div>
    </section>
  </div>`;
  $('[data-signout]',root).onclick=async ()=>{await account.flush();leave();};
  $('[data-change]',root).onclick=()=>credentials(false);
  $('[data-delete]',root).onclick=()=>credentials(true);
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

