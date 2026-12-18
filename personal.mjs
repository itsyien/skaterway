import {$,avatar,t,esc,icon,byId,prefs,account,humanName,text,disc,shortDate,loadProfile,raceLink,
  formatTime,profileLink,url,navigate,resultLabel,raceDateText} from './ui.mjs';
import {personalBests, sortedRaces} from './athlete-model.mjs?v=activity1';
import {improvements} from './personal-model.mjs';
import {profileView} from './profiles.mjs?v=activity1';

const accountLabel=()=>t('Account','Compte','账户');
function resultsList(rows,id,render){
  return rows.map(item=>{
    const {row,label,value,detail}=render(item);
    return `<a class="sw-row" href="${esc(raceLink(row,id))}"><span class="grow">${esc(label)}<small>${esc(detail)}</small></span>
      <strong class="numeric">${esc(value)}</strong>${icon('chevron-right',16)}</a>`;
  }).join('');
}
function milestones(rows,id){
  const items=improvements(rows);
  const render=({row,gain})=>({row,label:text(row.distance+' m',disc(row.discipline),formatTime(row.time_ms)),
    detail:text(row.event_name,raceDateText(row)),value:'−'+(gain/1000).toFixed(3)+' s'});
  return `<section class="panel inset milestones"><h2>${t('Personal best milestones','Progression des records','个人纪录里程碑')}</h2>
    <p class="muted">${t('Time gained over your previous best on an earlier date.','Temps gagné par rapport au meilleur temps des jours précédents.','与此前日期的最佳成绩相比，缩短的时间。')}</p>
    ${resultsList(items.slice(0,3),id,render)||t('No improvements recorded yet.','Aucune progression enregistrée.','暂无刷新纪录的成绩。')}
    ${items.length>3?`<details><summary>${t('Earlier milestones','Progrès précédents','更早的里程碑')} (+${items.length-3})</summary>${resultsList(items.slice(3),id,render)}</details>`:''}
  </section>`;
}
export async function personalView(root,info,signal){
  const performance=info.section==='performance',state=prefs.personal||{},person=byId.get(state.id);
  const title=performance?t('Performance','Performance','表现'):t('My season','Ma saison','我的赛季');
  let profile;
  if(person){
    try{profile=await loadProfile(person.id)}catch{}
    if(signal.aborted)return;
  }
  const heading=`<div class="personal-line">${person?avatar(person):''}<div class="grow"><h1 tabindex="-1">${profile?esc(humanName(person)):title}</h1>
    ${person?`<a class="text-link" href="${esc(profileLink(person.id))}">${esc(text(person.club,t("Public profile","Profil public","公开档案")))}${icon('chevron-right',14)}</a>`:''}</div>
    ${performance?`<a class="btn secondary" href="#/videos">${icon('circle-play',17)}${t('My videos','Mes vidéos','我的视频')}</a>`:`<a class="btn secondary" href="#/tools">${icon('timer',17)}${t('Pace calculator','Calculateur d’allure','配速计算')}</a>`}</div>`;
  if(profile&&performance){
    return profileView(root,{path:['athlete',person.id],params:info.params},signal,{heading,milestones:milestones(profile.results,person.id)});
  }
  let content;
  if(!profile){
    const missing=!!state.id;
    content=`<section class="panel inset stack">
      <h2>${missing?t('Profile unavailable','Profil indisponible','档案不可用'):t('Link your skater profile','Associez votre profil','关联你的选手档案')}</h2>
      <p>${missing?t('Check your linked profile or try again later.','Vérifiez le profil lié ou réessayez plus tard.','请检查关联档案或稍后重试。'):t('See your season results, personal bests and race videos here.','Retrouvez vos résultats, records et vidéos de course.','在这里查看赛季成绩、个人最佳和比赛视频。')}</p>
      <div><a class="btn navy" href="#/account">${account?accountLabel():t('Sign in or create account','Connexion ou inscription','登录或注册')}${icon('arrow-right',17)}</a></div></section>`;
  }else{
    const rows=sortedRaces(profile.results);
    const seasons=[...new Set(rows.map(r=>r.season).filter(Boolean))].sort().reverse();
    const season=seasons.includes(info.params.get('season'))?info.params.get('season'):seasons[0];
    const selected=rows.filter(r=>!season||r.season===season);
    const bests=personalBests(selected),records=personalBests(rows);
    const meets=new Set(selected.map(r=>r.event_id)).size;
    const recordRows=resultsList(bests,person.id,row=>({
      row,label:text(row.distance+' m',disc(row.discipline)),
      detail:text(shortDate(row.date||row.event_date),records.some(r=>r.discipline===row.discipline&&r.distance===row.distance&&r.time_ms===row.time_ms)&&t('Personal best','Record personnel','个人最佳')),
      value:formatTime(row.time_ms)}));
    content=`<section class="panel inset season">
      <div class="personal-line"><div class="grow"><h2>${t('Season bests','Meilleurs temps de la saison','赛季最佳')}</h2>
      <small>${t(meets+(meets===1?' meet · ':' meets · ')+selected.length+(selected.length===1?' result':' results'),meets+(meets===1?' compétition · ':' compétitions · ')+selected.length+(selected.length===1?' résultat':' résultats'),meets+' 场赛事 · '+selected.length+' 项成绩')}</small></div>
      ${season?`<select aria-label="${t('Season','Saison','赛季')}" id="season">${seasons.map(s=>`<option ${s===season?'selected':''}>${esc(s)}</option>`).join('')}</select>`:''}</div>
      ${recordRows||t('No valid times yet.','Aucun temps valide.','暂无有效成绩。')}
      <a class="text-link" href="#/performance">${t('View progress and personal bests','Progression et records','查看进步和个人最佳')}${icon('arrow-right',16)}</a>
      </section>
      <section class="panel inset"><h2>${t('Recent results','Derniers résultats','近期成绩')}</h2>
      ${resultsList(selected.slice(0,3),person.id,row=>({row,label:text(row.distance+' m',row.event_name),detail:raceDateText(row),value:resultLabel(row).main}))}</section>`;
  }
  root.innerHTML=`<div class="wrap page personal stack-lg">${heading}${content}
    <div class="personal-line"><a class="text-link" href="#/saved">${icon('bookmark',17)}${t('Saved','Favoris','收藏')}</a>
      <a class="text-link" href="#/account">${esc(text(account&&prefs.name,accountLabel()))}${icon('sliders-horizontal',17)}</a></div></div>`;
  const select=$('#season',root);
  if(select)select.onchange=()=>navigate(url('#/me',{season:select.value}));
}
