import {$, $$, account, avatar, dialog, esc, humanName, icon, locale, portrait, profileLink, setAvatars, t, toast} from './ui.mjs';
import {defaultStyle, helmets} from './skater-art.mjs';
import {skaterFacts} from './universal.mjs?v=activity1';
import {avatarState} from './community.mjs';

const title=()=>t('Edit avatar','Modifier l’avatar','编辑头像');
export function profileAvatar(person){
  const img=avatar(person,'large');
  return account?.userId ? `<button type="button" data-edit-avatar aria-label="${title()}" title="${title()}">${img}<span>${icon('pencil',14)}</span></button>` : img;
}

// An older directory request must not roll back a newer profile or save.
let latest=0;
async function sync(change){
  const request=++latest;
  const data=await avatarState(change);
  if(request===latest)setAvatars(data.avatars);
  return data;
}
export function loadAvatars(){
  skaterFacts().then(facts=>setAvatars(undefined,facts)).catch(()=>{});
  sync().catch(()=>{}); // Keep local artwork available offline.
}

function group(key,legend,names,selected){
  return `<fieldset><legend>${legend}</legend><div class="looks">${names.map((name,i)=>
    `<label title="${name}"><input type="radio" name="${key}" value="${i}" aria-label="${name}" ${selected==i?'checked':''}>
      ${key==='helmet'?`<span style="background:${helmets[i]}">${icon('check',17)}</span>`:`<img alt=""><span>${name}</span>`}
    </label>`).join('')}</div></fieldset>`;
}
function nextEdit(seconds){
  const time=new Date(Date.now()+seconds*1000).toLocaleString(locale(),{dateStyle:'medium',timeStyle:'short'});
  return t(`One avatar change per account every 48 hours. Next edit available ${time}`,
    `Un changement par compte toutes les 48 h. Prochaine modification le ${time}.`,`每个账户每 48 小时可修改一次头像。下次可修改时间为 ${time}。`);
}
export async function editAvatar(person){
  if(!account?.userId)return;
  const modal=dialog(title(),`<div class="portrait-head">${avatar(person,'large')}<strong>${esc(humanName(person))}</strong></div>
    <div class="portrait-options" role="status">${t('Loading…','Chargement…','加载中…')}</div>`,'portrait-editor');
  const slot=$('.portrait-options',modal);
  const active=()=>slot.isConnected&&modal.open&&account;
  const offline=t('Can’t reach the avatar service. Reconnect and try again.','Service indisponible. Reconnectez-vous et réessayez.','无法连接头像服务，请重新连接后重试。');
  let data;
  try{data=await sync()}catch{slot.textContent=offline;return}
  if(!active())return;
  if(data.retryAfter){slot.textContent=nextEdit(data.retryAfter);return}
  const previous=data.avatars[person.id]||'', initial=previous||defaultStyle(person.id);
  slot.removeAttribute('role');
  slot.innerHTML=`<form>
    ${group('helmet',t('Helmet colour','Couleur du casque','头盔颜色'),
      [t('Red','Rouge','红色'),t('Blue','Bleu','蓝色'),t('Mint','Menthe','薄荷绿'),t('Purple','Violet','紫色'),t('Gold','Or','金色'),t('White','Blanc','白色')],initial[0])}
    ${group('lens',t('Glasses','Lunettes','护目镜'),
      [t('Ice','Glace','冰蓝'),t('Prism','Prisme','棱镜'),t('Retro','Rétro','复古'),t('Flash','Éclair','闪电')],initial[1])}
    ${group('trim',t('Accessory','Accessoire','装饰'),
      [t('None','Aucun','无'),t('Cat ears','Chat','猫耳'),t('Wings','Ailes','翅膀'),t('Santa','Noël','圣诞帽')],initial[2])}
    <p>${t('Public avatar. One change per account every 48 hours across all skaters.',
      'Avatar public. Un changement par compte toutes les 48 h, tous profils confondus.','头像公开可见。每个账户每 48 小时只能修改一次，无论选择哪位选手。')}</p>
    <p role="alert" hidden></p>
    <button class="btn primary" type="submit">${t('Save avatar','Enregistrer l’avatar','保存头像')}</button>
  </form>`;
  const form=$('form',slot),submit=$('button',form),error=$('[role=alert]',form);
  const preview=$('.portrait-head img',modal);
  const picture=style=>portrait(person.id,style);
  preview.removeAttribute('data-portrait');
  const selection=()=>form.elements.helmet.value+form.elements.lens.value+form.elements.trim.value;
  form.onchange=()=>{
    const style=selection();
    preview.src=picture(style);
    for(const img of $$('label img',form)){
      const input=img.previousElementSibling;
      const [h,g,a]=style;
      img.src=picture(input.name==='lens'?h+input.value+a:h+g+input.value);
    }
    submit.disabled=style===initial;
  };
  form.onchange();
  // The editor can open before the directory has finished loading.
  skaterFacts().then(()=>{if(active()&&form.isConnected&&!form.elements[0].disabled)form.onchange()}).catch(()=>{});
  form.onsubmit=async e=>{
    e.preventDefault();
    if(!active()||submit.disabled)return;
    const style=selection();
    const saveLabel=submit.textContent;
    submit.textContent=t('Saving…','Enregistrement…','正在保存…');
    for(const field of form.elements)field.disabled=true;
    error.hidden=true;
    try{
      const result=await sync({athlete:person.id,previous,style});
      if(!active())return;
      if(result.limited||result.conflict){
        preview.src=picture(result.avatars[person.id]||defaultStyle(person.id));
        slot.setAttribute('role','status');
        slot.textContent=result.limited?nextEdit(result.retryAfter):t('Someone else changed this avatar. Reopen the editor to try again.','Cet avatar a changé. Rouvrez l’éditeur pour réessayer.','头像已被其他用户修改，请重新打开编辑器。');
        return;
      }
      modal.close();
      toast(t('Avatar updated','Avatar mis à jour','头像已更新'));
    }catch{
      for(const field of form.elements)field.disabled=false;
      submit.textContent=saveLabel;
      error.textContent=offline;
      error.hidden=false;
    }
  };
}
