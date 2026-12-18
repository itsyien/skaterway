import {$,account,avatar,byId,dialog,disc,empty,esc,formatTime,humanName,icon,option,prefs,profileLink,
  refresh,t,text,updateState,url} from './ui.mjs';
import {skaterPicker} from './account.mjs';
import {searchIndex,skaterFacts} from './universal.mjs?v=activity1';
import {ageGroups,directoryBests,opponents} from './opponents-model.mjs';

let bests,temporary;
export function ageLabel([season,age]){
  const n=age.replace('youth ','');
  return text(t('Age '+n,n+' ans',n+' 岁'),season.replace('-','–'));
}
export const opponentTitle=()=>t('My Opponents','Mes adversaires','我的对手');
export async function skaterBests(){
  const index=await searchIndex();
  return bests??=directoryBests(index.races);
}
const browse=()=>`<a class="text-link" href="#/skaters?view=all">${t('All skaters','Tous les patineurs','全部选手')}${icon('arrow-right',16)}</a>`;
function accountHint(person){
  if(account&&byId.has(prefs.personal?.id))return '';
  const href=url('#/account',{signup:account?null:1,skater:person?.id});
  return `<p class="op-note"><a class="text-link" href="${esc(href)}">${account?t('Link a skater','Lier un profil','关联选手'):t('Sign up','Créer un compte','注册账户')}</a> ${t('to remember your skater for next time.','pour retrouver votre profil à la prochaine visite.','，下次自动使用已关联的选手。')}</p>`;
}
function marks(pb,preferred,closest){
  if(!pb.length)return `<small>${t('No recorded PB','Aucun record','暂无个人最佳')}</small>`;
  const track=closest?.discipline||(pb.some(r=>r.discipline===preferred)?preferred:pb.some(r=>r.discipline==='ST')?'ST':'LT');
  const rows=pb.filter(r=>r.discipline===track);
  const major=[500,1000,1500];
  const top=[...rows.filter(r=>major.includes(r.distance)),...rows.filter(r=>!major.includes(r.distance))].slice(0,3);
  if(closest&&!top.includes(closest))top[2]=closest;
  return `<span class="op-times">${top.map(r=>`<span><small><abbr title="${disc(track)}">${track}</abbr> ${r.distance} m</small><b>${formatTime(r.time_ms)}</b></span>`).join('')}</span>`;
}
export function pbRow(person,pb,q='',preferred='',shared=0,closest){
  const club=person.club||person.clubs?.join(' / ');
  const races=shared?t(shared===1?'1 race together':shared+' races together',shared===1?'1 course ensemble':shared+' courses ensemble','同场 '+shared+' 次'):closest&&t('PB within 3%','Écart de 3 % ou moins','最佳成绩相差不超过 3%');
  return `<a class="op-row" href="${esc(profileLink(person.id,q))}" data-focus="skater-${esc(person.id)}">
    ${avatar(person)}<span class="grow"><strong>${esc(humanName(person))}</strong><small>${esc(text(club,person.scope_meet))}${races?`<span class="op-reason">${esc(races)}</span>`:''}</small></span>
    ${marks(pb,preferred,closest)}${icon('chevron-right',17)}</a>`;
}
function picker(slot,signal,person,modal){
  skaterPicker(slot,signal,selected=>{
    temporary={session:account,person:selected,linked:prefs.personal?.id};
    modal?.close();
    updateState({limit:12,group:null});
    refresh();
  },person?.id);
  const input=$('input',slot);
  input.placeholder=t('Enter your name','Entrez votre nom','输入你的姓名');
  input.setAttribute('aria-label',input.placeholder);
  if(modal)input.focus();
}
export async function opponentView(root,signal){
  const linked=account&&byId.get(prefs.personal?.id);
  if(temporary?.session!==account||temporary?.linked!==prefs.personal?.id)temporary=null;
  const person=temporary?.person||linked;
  root.innerHTML=`<div class="wrap page opponents">
    <div class="heading-line"><h1 tabindex="-1">${opponentTitle()}</h1>${browse()}</div>
    <div class="op-body"></div></div>`;
  const body=$('.op-body',root);
  if(!person){
    body.innerHTML=`<section class="panel inset stack op-choose"><h2>${t('Which skater are you?','Quel est votre profil ?','你是哪位选手？')}</h2>
      <p>${t('Choose your name for this visit to see skaters in your age group and their personal bests.',
        'Choisissez votre nom pour cette visite et comparez les records de votre groupe d’âge.','本次访问中选择你的名字，查看同年龄组选手及其个人最佳成绩。')}</p>
      <div data-picker></div>${accountHint()}</section>`;
    picker($('[data-picker]',body),signal);
    return;
  }
  const change=t('Change skater','Changer de profil','切换选手');
  body.innerHTML=`<div class="op-who">${avatar(person)}<div class="grow"><strong>${esc(humanName(person))}</strong>
    <small>${person===linked?t('Linked skater','Profil lié','已关联选手'):t('This visit only','Pour cette visite','仅本次访问')}</small></div>
    <button class="text-link" aria-label="${change}">${t('Change','Changer','切换')}</button></div>
    ${accountHint(person)}<div class="op-results" aria-busy="true">${t('Finding skaters…','Recherche en cours…','正在查找选手…')}</div>`;
  $('.op-who button',body).onclick=()=>{
    const d=dialog(change,`<div data-picker></div>${linked&&linked!==person?`<button class="text-link" data-linked>${esc(humanName(linked))} · ${t('Linked skater','Profil lié','已关联选手')}</button>`:''}`,'sw-picker');
    picker($('[data-picker]',d),signal,person,d);
    const reset=$('[data-linked]',d);
    if(reset)reset.onclick=()=>{temporary=null;updateState({limit:12,group:null});d.close();refresh()};
  };
  const slot=$('.op-results',body);
  let data,groups;
  try{
    const [index,facts,pbs]=await Promise.all([searchIndex(),skaterFacts(),skaterBests()]);
    if(signal.aborted)return;
    groups=ageGroups(facts);
    data=opponents(index,facts,pbs,person.id,groups.get(history.state?.group));
  }catch{
    if(signal.aborted)return;
    slot.removeAttribute('aria-busy');
    slot.innerHTML=empty(t('Results unavailable','Résultats indisponibles','成绩暂不可用'),'',`<button class="btn secondary">${t('Retry','Réessayer','重试')}</button>`);
    $('button',slot).onclick=refresh;
    return;
  }
  slot.removeAttribute('aria-busy');
  const {list,age,reason}=data;
  if(!list.length&&!groups.size){
    slot.innerHTML=empty(t('No matches on record','Aucun profil comparable','暂无匹配选手'),'',browse());
    return;
  }
  const manual=groups.has(history.state?.group);
  const heading=manual?t('Age group','Groupe d’âge','年龄组'):age?t('Same age group','Même groupe d’âge','同年龄组'):
    !list.length?t('No matches','Aucun résultat','暂无匹配'):reason==='meet'?t('From your meets','Mêmes compétitions','参加过相同赛事'):
    t('Raced together or similar PBs','Courses communes ou temps proches','同场选手或成绩接近');
  const detail=age&&!manual?esc(ageLabel(age)):`<select id="op-group" aria-label="${t('Age group by season','Groupe d’âge par saison','赛季年龄组')}">
    ${option('',t('Choose age group','Choisir un groupe d’âge','选择年龄组'))}
    ${[...groups].map(([key,pair])=>option(key,ageLabel(pair),history.state?.group)).join('')}</select>`;
  const preferred=bests.get(person.id)?.some(r=>r.discipline==='ST')?'ST':'LT';
  slot.innerHTML=`<div class="op-heading"><h2>${heading}</h2><span>${detail}</span></div>
    <div class="panel op-list"><div class="op-label">${t('Personal bests on record','Records personnels enregistrés','收录的个人最佳成绩')}</div></div>`;
  const select=$('#op-group',slot);
  if(select)select.onchange=()=>{updateState({group:select.value,limit:12});refresh()};
  if(!list.length){
    $('.op-list',slot).innerHTML=empty(t('No matches on record','Aucun profil comparable','暂无匹配选手'));
    return;
  }
  const rows=$('.op-list',slot),more=document.createElement('button');
  more.className='btn secondary show-more';
  more.textContent=t('More skaters','Plus de patineurs','更多选手');
  rows.after(more);
  let seen=0;
  function append(limit){
    const next=list.slice(seen,limit);
    rows.insertAdjacentHTML('beforeend',next.map(x=>pbRow(x.person,x.pb,'',preferred,x.shared,reason==='races'&&!x.shared?x.closest:null)).join(''));
    seen+=next.length;
    more.hidden=seen>=list.length;
  }
  append(history.state?.limit||12);
  more.onclick=()=>{
    const first=seen;
    append(seen+12);
    updateState({limit:seen});
    rows.children[first+1].focus({preventScroll:true});
  };
}
