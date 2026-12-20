import { avatar,$,t,esc,icon,text,url,option,disc,byId,people,prefs,humanName,profileLink,raceLink,formatTime,shortDate,roundName,navigate,empty,refresh,updateState,catalogue,stamp } from './ui.mjs';
import { searchIndex } from './universal.mjs?v=activity1';
import { searchPeople } from './athlete-model.mjs?v=activity1';
import { performances,standings,nearest,sharedRaces } from './explore-model.mjs';

const compare=()=>t('Compare','Comparer','对比');
const ranking=()=>t('Rankings','Classements','排名');
const name=p=>esc(humanName(p));
const unique=(rows,key)=>[...new Set(rows.map(key).filter(Boolean))].sort();
const link=(path,params)=>esc(url('#/'+path,params));
const profile=p=>`<a class="text-link" href="${esc(profileLink(p.id))}">${name(p)}</a>`;
const race=r=>`<a class="text-link" href="${esc(raceLink(r,r.id))}">${formatTime(r.time)}<span class="sr-only"> · ${name(r.person)} · ${esc(text(r.meet.name,shortDate(r.date),roundName(r.round)))}</span></a>`;
const noData=()=>t('No valid times for these filters','Aucun temps valide pour ces filtres','当前筛选条件下没有有效成绩');
let cached,cachedIndex;
export async function exploreView(root,{section,params},signal){
  const comparing=section==='compare';
  const title=comparing?compare():ranking();
  try{
    const index=await searchIndex();
    if(index!==cachedIndex){cached=performances(index.races);cachedIndex=index}
  }catch{
    if(signal.aborted)return;
    root.innerHTML=`<div class="wrap page"><h1 tabindex="-1">${title}</h1>${empty(t('Results unavailable','Résultats indisponibles','成绩暂不可用'),'',`<button class="btn secondary">${t('Retry','Réessayer','重试')}</button>`)}</div>`;
    $('button',root).onclick=refresh;
    return;
  }
  if(signal.aborted)return;
  const get=k=>params.get(k);
  const a=comparing?byId.get(get('a')??prefs.personal?.id):null;
  const b=a&&get('b')!==a.id?byId.get(get('b')):null;
  const mine=a?cached.filter(r=>r.id===a.id):[];
  const common=b?new Set(cached.filter(r=>r.id===b.id).map(r=>r.course+'/'+r.distance)):null;
  const preferred=mine.find(r=>common?.has(r.course+'/'+r.distance))||mine[0];
  const courses=unique(cached,r=>r.course).reverse();
  const course=courses.includes(get('course'))?get('course'):preferred?.course||courses.find(c=>c==='ST 111.12m')||courses[0]||'';
  const pool=cached.filter(r=>r.course===course);
  const distances=unique(pool,r=>r.distance).sort((x,y)=>x-y);
  const distance=[+get('distance'),preferred?.distance,500].find(d=>distances.includes(d))||distances[0];
  const starts=pool.filter(r=>r.distance===distance);
  const seasons=unique(starts,r=>r.meet.season).reverse();
  const season=comparing?'':get('season')==='all'||seasons.includes(get('season'))?get('season'):seasons[0]||'';
  const scoped=starts.filter(r=>!season||season==='all'||r.meet.season===season);
  const provinces=unique(scoped,r=>r.province),hosts=unique(scoped,r=>r.meet.province);
  const regions=['',...provinces,...hosts.map(p=>'host-'+p)];
  const ages=unique(scoped,r=>r.age);
  const region=!comparing&&regions.includes(get('region'))?get('region'):'';
  const age=comparing?'':get('age')||'';
  const missingAge=age&&!ages.includes(age);
  const gain=!comparing&&get('sort')==='gain';
  const filtered=scoped.filter(r=>(!age||r.age===age)&&
    (!region||(region.startsWith('host-')?r.meet.province===region.slice(5):r.province===region)));
  const board=standings(filtered,gain);
  const values={course,distance,...(comparing?{a:a?.id,b:b?.id}:{season,region,age,sort:gain?'gain':''})};
  function select(key,label,list,format=x=>x){
    return `<label>${label}<select name="${key}" ${list.length<2?'disabled':''}>${list.map(v=>option(v,format(v),values[key])).join('')}</select></label>`;
  }
  const courseName=c=>text(c.startsWith('LT')?t('Long track','Longue piste','大道'):t('Short track','Courte piste','短道'),c.split(' ')[1]);
  const trackSelect=select('course',t('Track','Piste','赛道'),courses,courseName);
  const distLabel=t('Distance','Distance','距离');
  const allAge=t('All ages','Tous âges','全年龄');
  const seasonName=s=>s==='all'?t('All seasons','Toutes les saisons','所有赛季'):s;
  const regionName=p=>!p?t('Canada','Canada','加拿大'):p.startsWith('host-')?t('Meet · ','Lieu · ','举办地 · ')+p.slice(5):p;
  const ageName=s=>s.replace(/^youth /,'');
  // Explicitly label any change of season or track in the picker.
  const otherGroups=new Map();
  if(!comparing)for(const row of cached){
    if(!row.age||row.distance!==distance||row.course===course&&(season==='all'||row.meet.season===season))continue;
    const key=[row.age,row.course,row.meet.season].join('|');
    otherGroups.set(key,{age:row.age,course:row.course,season:row.meet.season});
  }
  const noAgeOptions=!age&&!ages.length&&!otherGroups.size;
  function filter(key,glyph,label,value,options){
    return `<label class="rank-filter"><span class="caption">${icon(glyph,17)}${label}</span>
      <span class="selection" aria-hidden="true">${esc(value)}${icon('chevron-down',16)}</span>
      <select name="${key}" aria-label="${label}" ${key==='age'&&noAgeOptions?'disabled':''}>${options}</select></label>`;
  }
  const unavailable=t('Unavailable','Indisponible','不可用');
  const ageOptions=option('',allAge,age)+ages.map(s=>option(s,ageName(s),age)).join('')+
    (missingAge?option(age,unavailable,age):'')+
    [...otherGroups].map(([key,g])=>option(key,text(ageName(g.age),g.season,courseName(g.course)),age)).join('');
  const context=text(courseName(course),seasonName(season),gain?t('Improvement','Progression','进步幅度'):'');
  const controls=comparing?`<div class="ex-controls ex-two">${trackSelect}${select('distance',distLabel,distances,d=>d+' m')}</div>`:
    `<div class="rank-filters">
      ${filter('age','users',t('Age','Âge','年龄'),missingAge?'—':ageName(age)||allAge,ageOptions)}
      ${filter('region','map-pin',t('Region','Région','地区'),regionName(region),regions.map(p=>option(p,p&&!p.startsWith('host-')?t('Skater · ','Patineur · ','选手 · ')+p:regionName(p),region)).join(''))}
      ${filter('distance','flag',distLabel,distance?distance+' m':'—',distances.map(d=>option(d,d+' m',distance)).join(''))}
    </div>
    ${(age&&!missingAge)||noAgeOptions?`<small class="age-note">${age?t('Published age group at the meet only.','Catégorie d’âge publiée pour la compétition uniquement.','仅使用赛事公布的参赛年龄组。'):t('No age groups published for this selection.','Aucune catégorie d’âge publiée pour cette sélection.','当前筛选范围内没有公布年龄组。')}</small>`:''}`;
  const settings=`<details class="rank-settings"><summary>${esc(context)} ${icon('chevron-down',16)}</summary><div class="ex-controls">${trackSelect}
    ${select('season',t('Season','Saison','赛季'),['all',...seasons],seasonName)}
    ${select('sort',t('Rank by','Classer par','排名方式'),['','gain'],v=>v?t('Improvement','Progression','进步幅度'):t('Best time','Meilleur temps','最佳成绩'))}</div></details>`;
  function picker(key,p){
    const label=key==='a'?t('First skater','Premier patineur','第一位选手'):t('Second skater','Deuxième patineur','第二位选手');
    return `<div class="ex-pick"><label for="pick-${key}">${label}</label>
      ${p?`<div class="ex-line">${profile(p)}<button class="text-link" data-change="${key}">${t('Change','Changer','更换')}</button></div>`:''}
      <input type="search" autocomplete="off" id="pick-${key}" data-key="${key}" placeholder="${t('Name or club','Nom ou club','姓名或俱乐部')}" ${p?'hidden':''}>
      <div role="status"></div></div>`;
  }
  const choose=`<div class="ex-pickers">${picker('a',a)}${a?picker('b',b):''}</div>`;
  root.innerHTML=`<div class="wrap page ex-page${comparing?'':' ranking-study'}"><div class="${comparing?'heading-line':'lead'}"><h1 tabindex="-1">${title}</h1>${comparing?`<small class="muted">${esc(stamp(catalogue.updated,false))}</small>`:settings}</div>
    ${comparing?choose:''}${!comparing||a?controls:''}<div id="ex-output"></div></div>`;
  root.onchange=e=>{
    if(!e.target.matches('select'))return;
    const key=e.target.name;
    const next={...values,[key]:e.target.value};
    if(key==='age'&&otherGroups.has(next.age))Object.assign(next,otherGroups.get(next.age));
    if(key==='course')delete next.distance;
    if(['distance','course','season'].includes(key)){
      const available=cached.filter(r=>r.course===next.course&&(!next.distance||r.distance===next.distance)&&(next.season==='all'||r.meet.season===next.season));
      // Preserve an age constraint even when this combination has no entries.
      if(!available.some(r=>r.province===next.region||'host-'+r.meet.province===next.region))delete next.region;
    }
    navigate(url('#/'+section,next));
  };
  const out=$('#ex-output',root);
  if(comparing){
    for(const input of root.querySelectorAll('[data-key]')){
      const key=input.dataset.key,box=input.parentElement;
      const change=$('[data-change]',box);
      if(change)change.onclick=()=>{input.hidden=!input.hidden;if(!input.hidden)input.focus();else $('[role=status]',box).replaceChildren()};
      input.oninput=()=>{
        const q=input.value.trim();
        const hits=searchPeople(people,q,catalogue.activity).filter(p=>p.id!==(key==='a'?b:a)?.id).slice(0,8);
        $('[role=status]',box).innerHTML=!q?'':hits.map(p=>`<a class="list-link" href="${link('compare',{...(params.has('course')?{course,distance}:{}),a:a?.id,b:b?.id,[key]:p.id})}"><span><strong>${name(p)}</strong><small>${esc(text(p.club,p.scope_meet))}</small></span></a>`).join('')||t('No matches','Aucun résultat','无匹配结果');
      };
    }
    if(!a)return;
    const first=board.find(r=>r.id===a.id),second=board.find(r=>r.id===b?.id);
    if(!b){
      const near=nearest(board,a.id);
      out.innerHTML=`<h2>${t('Similar times','Temps proches','相近成绩')}${first?' · '+formatTime(first.time):''}</h2>`+
        (near.map(r=>`<a class="ex-line" href="${link('compare',{...values,b:r.id})}"><div><strong>${name(r.person)}</strong><small>${esc(text(r.person.club,r.person.scope_meet))}</small></div><span>${formatTime(r.time)} ${icon('chevron-right',16)}</span></a>`).join('')||empty(noData()));
      return;
    }
    const pair=starts.filter(r=>r.id===a.id||r.id===b.id);
    const shared=sharedRaces(pair,a.id,b.id);
    const line=(title,x,y)=>`<div class="ex-trio"><span>${title}${x&&y?`<small class="ex-gap">${x.time===y.time?t('Tie','Égalité','平局'):t('Gap','Écart','差距')+' · '+(Math.abs(x.time-y.time)/1000).toFixed(3)+' s'}</small>`:''}</span><strong>${x?race(x):'—'}</strong><strong>${y?race(y):'—'}</strong></div>`;
    const history=unique(pair,r=>r.meet.season).reverse().map(s=>{
      const best=standings(pair.filter(r=>r.meet.season===s));
      return line(esc(s),best.find(r=>r.id===a.id),best.find(r=>r.id===b.id));
    }).join('');
    out.innerHTML=`<div class="ex-trio ex-title"><span>${distance||''} m</span><strong>${name(a)}</strong><strong>${name(b)}</strong></div>
      ${line(t('Best time','Record','最佳成绩'),first,second)}
      <h2>${course.startsWith('LT')?t('Shared result sheets','Feuilles communes','同组成绩单'):t('Head to head','Face-à-face','同场对决')} · ${shared.length}</h2>
      ${shared.map(({left,right})=>line(esc(text(left.meet.name,roundName(left.round),shortDate(left.date))),left,right)).join('')||`<p class="muted">${t('No shared race with two valid times.','Aucune course commune avec deux temps valides.','没有双方均有有效成绩的同场比赛。')}</p>`}
      <h2>${t('Season bests','Records par saison','赛季最佳')}</h2>${history||empty(noData())}`;
    return;
  }
  const note=gain?t('First day’s best to a faster time on a later day.','Du meilleur temps du premier jour à un temps plus rapide un autre jour.','从首日最佳到之后更快的成绩。'):t('Fastest valid time per skater.','Meilleur temps valide de chaque patineur.','每位选手最快有效成绩。');
  const tracks=`<svg aria-hidden="true" class="lanes" viewBox="0 0 1000 250" preserveAspectRatio="none" fill="none">${Array.from({length:10},(_,i)=>`<path d="M-10 ${30+i*22} Q245 ${-45+i*13} 460 ${46+i*20} T1020 ${4+i*19}" stroke="#a3dcff" stroke-width="${i===3?4:1.1}" opacity="${i===3?.2:.14}"/>`).join('')}</svg>`;
  const compareLink=r=>link('compare',{a:r.id,course,distance});
  const top=board.slice(0,3);
  if(top.length>=2)[top[0],top[1]]=[top[1],top[0]];
  const gap=r=>r.score-board[0].score;
  const gapText=r=>gain?'+'+(gap(r)/100).toFixed(2):'+'+(gap(r)/1000).toFixed(3);
  const clock=r=>gain?(-r.score/100).toFixed(2)+'%':formatTime(r.time);
  const podium=top.map(r=>`<div class="player pos${r.rank}">
    <a class="rank-person" href="${esc(profileLink(r.id))}"><div class="helmet">${avatar(r.person)}<b>${r.rank}</b></div>
      <div class="athlete">${name(r.person)}</div></a>
    <a class="clock" href="${esc(raceLink(r,r.id))}" aria-label="${name(r.person)} · ${clock(r)}">${clock(r)}</a>
    <div class="delta">${gap(r)?gapText(r)+(gain?' pp':' s'):gain?t('Most improved','Meilleur gain','进步最大'):t('Fastest','En tête','最快')}</div>
    ${gain?`<small>${race(r.first)} → ${race(r)}</small>`:''}
    <a class="rank-action" href="${compareLink(r)}" aria-label="${compare()} · ${name(r.person)}">${compare()}</a>
  </div>`).join('');
  const best=board[0];
  const unofficial=t('Unofficial archive','Archives non officielles','非官方存档');
  const hero=best?`<div class="podium" style="--places:${top.length}">${tracks}${podium}</div>
    <a class="source" href="${esc(raceLink(best,best.id))}"><span class="unofficial">${unofficial} ·</span>
      ${esc(best.meet.name)} <span class="meetdate">${shortDate(best.date)}</span>${icon('chevron-right',15)}</a>`:'';
  const header=`<div class="stripe key"><div>#</div><div>${t('Skater','Patineur','选手')}</div><div>${gain?t('Gain','Gain','进步'):t('Time','Temps','成绩')}</div><div>${t('Gap','Écart','差距')} (${gain?'pp':'s'})</div></div>`;
  out.innerHTML=`${hero}<div id="ex-list" class="${board.length>3?'ledger':''}">${board.length>3?header:''}</div>
    <button class="btn secondary" data-more>${t('Show more','Voir plus','显示更多')}</button>
    <div class="fine"><small>${esc(stamp(catalogue.updated,false))}</small><details><summary>${t('Coverage','Couverture','数据说明')}</summary>
      <p>${note} ${t('All Canada includes visitors at indexed meets. Skater province uses published codes, province names and known club affiliations. Meet province uses the venue. Only explicit numeric age classes at the event are included. Unknown tracks are excluded.','Le classement canadien inclut les visiteurs. La province vient du code, du nom de province, du club répertorié ou du lieu indiqué. Seules les tranches d’âge chiffrées de la compétition et les pistes connues sont utilisées.','全国包括收录赛事中的外地选手。选手省份取自报名省份或已知俱乐部归属，举办地按场馆筛选。仅使用赛事明确列出的数字年龄组，排除未知赛道。')}</p></details></div>`;
  const list=$('#ex-list',out),more=$('[data-more]',out);
  let count=3;
  const maxGap=board.length?Math.max(1,gap(board.at(-1))):1;
  function show(limit){
    const scale=Math.min(maxGap,Math.max(1,board.length>3?gap(board[Math.min(9,board.length-1)]):1));
    list.insertAdjacentHTML('beforeend',board.slice(count,limit).map(r=>`<div class="stripe">
      <div class="num">${r.rank}</div>
      <a class="who" href="${esc(profileLink(r.id))}">${avatar(r.person)}<div><strong>${name(r.person)}</strong><small>${esc(text(r.meet.name,shortDate(r.date)))}</small></div></a>
      <div class="speed">${gain?`${clock(r)}<small>${race(r.first)} → ${race(r)}</small>`:race(r)}</div>
      <div class="gap"><span><i style="width:${Math.min(100,100*gap(r)/scale)}%"></i></span>${gapText(r)}</div>
      <a class="vs" href="${compareLink(r)}" aria-label="${compare()} · ${name(r.person)}">${icon('arrow-right',16)}<span>${compare()}</span></a>
    </div>`).join(''));
    count=limit;
    more.hidden=count>=board.length;
  }
  show(history.state?.rankLimit||25);
  more.onclick=()=>{const previous=count;show(count+25);updateState({rankLimit:count});list.querySelectorAll('.who')[previous-3]?.focus()};
  if(!board.length)list.innerHTML=empty(missingAge?t('Age class unavailable for these results','Catégorie d’âge indisponible','当前成绩无此年龄组'):gain?t('No recorded improvements','Aucune progression enregistrée','暂无进步记录'):noData(),'',`<a class="btn secondary" href="#/rankings">${t('Reset filters','Réinitialiser','重置筛选')}</a>`);
}
