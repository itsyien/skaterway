import {future,meetLink,prefs,loadEvent,external,byId,esc,formatTime,humanName,icon,raceLink,range,roundName,shortDate,t,text,url} from './ui.mjs';
import {searchIndex} from './universal.mjs?v=activity1';
import {dayKey} from './race-model.mjs';
import {reminders} from './community-model.mjs';
import {dateTile} from './meet-rows.mjs';
import {followedIds} from './community.mjs';
import {mixStories,personalStories} from './feed-model.mjs';
import {frames} from './feed-thumbs.mjs';

// Only the chaptered broadcasts have time offsets. All thumbnails are local.
export function proRaces(preferred=500){
  const worldTour=t('ISU Short Track World Tour','Circuit mondial courte piste ISU','国际滑联短道速滑世界巡回赛');
  const cup=t('ISU Speed Skating World Cup','Coupe du monde de patinage de vitesse ISU','国际滑联速度滑冰世界杯');
  const shanghai=preferred===1000?[5231,t('Shanghai · Women’s 1000 m final','Shanghai · Finale féminine du 1 000 m','上海 · 女子1000米决赛')]:
    preferred===1500?[11615,t('Shanghai · Men’s 1500 m final','Shanghai · Finale masculine du 1 500 m','上海 · 男子1500米决赛')]:
    [3376,t('Shanghai · Men’s 500 m final','Shanghai · Finale masculine du 500 m','上海 · 男子500米决赛')];
  return [
    ['wE10CzxmFZ0',shanghai[0],'ST',preferred,shanghai[1],worldTour,2026],
    ['s4T5M2rZfPc',4341,'LT',1500,t('Stavanger · Women’s 1500 m','Stavanger · 1 500 m féminin','斯塔万格 · 女子1500米'),cup,2026],
    ['R-OgxDOQ0f0',0,'ST',0,t('Beijing · Day 3','Pékin · Jour 3','北京 · 第三比赛日'),worldTour,2026],
    ['2vVoEmmhK3o',0,'ST',1500,t('Courtney Sarault wins the 1500 m in Montréal','Courtney Sarault remporte le 1 500 m à Montréal','Courtney Sarault 在蒙特利尔赢得1500米冠军'),worldTour,2025],
    ['1o2QM_DCktQ',0,'ST',1500,t('William Dandjinou takes the 1500 m in Dordrecht','William Dandjinou gagne le 1 500 m à Dordrecht','William Dandjinou 在多德雷赫特赢得1500米冠军'),worldTour,2025],
    ['GibkrMrhZS0',0,'LT',1000,t('Calgary · Men’s 1000 m','Calgary · 1 000 m masculin','卡尔加里 · 男子1000米'),cup,2020]
  ].map(([id,start,discipline,distance,title,series,year])=>({
    kind:'pro',id,title:title.replace(/(\d) m\b/g,'$1 m'),discipline,distance,year,detail:text(series,year),
    href:'https://www.youtube.com/watch?v='+id+(start?'&t='+start+'s':'')
  }));
}

const reason=(glyph,label)=>`<div class="fy-reason">${icon(glyph,16)}${esc(label)}</div>`;
const proLabel=()=>t('Pro racing','Circuit pro','职业比赛');
const seconds=ms=>(ms/1000).toFixed(3)+t(' s',' s',' 秒');
const distance=n=>n+t(' m',' m','米');

function why(s){
  if(s.kind==='pro')return reason('trophy',proLabel());
  if(s.kind==='shared')return reason('users',t(`You’ve raced together ${s.count} times`,`${s.count} courses en commun`,`与你同场比赛 ${s.count} 次`));
  if(s.kind==='close'){
    const d=distance(s.race.distance), diff=seconds(s.gap);
    return reason('timer',s.gap?t(`${d} PBs just ${diff} apart`,`${d} · ${diff} entre vos records`,`${d}个人最佳与你仅差 ${diff}`):
      t(`Same ${d} PB as you`,`Même record au ${d}`,`${d}个人最佳与你相同`));
  }
  return reason('user-round',t('You follow this skater','Vous suivez ce profil','你关注的选手'));
}

function headline(s,lead){
  if(s.kind==='pro')return s.title;
  const name=humanName(byId.get(s.id)), d=distance(s.race.distance), time=formatTime(s.time);
  if(lead)return t(`${name} skated ${d} in ${time}`,`${name} a patiné le ${d} en ${time}`,`${name} 以 ${time} 完成${d}比赛`);
  return text(name,time);
}

function media(s,lead){
  const clip=s.clip, pro=s.kind==='pro';
  const key=clip&&`${clip.youtube_id}-${clip.start}-${clip.end}`;
  const frame=key&&Object.hasOwn(frames,key);
  const file=pro?s.id:frame?key:clip?.youtube_id;
  const line=pro?(s.title.includes(' · ')?s.title.split(' · ')[0]:proLabel()):
    text(distance(s.race.distance),s.meet.discipline==='ST'?t('Short track','Courte piste','短道'):t('Long track','Longue piste','大道'));
  const image=file?`<img class="${frame?'fy-frame':''}" alt="" src="assets/replays/${file}.jpg" decoding="async" ${lead?'':'loading="lazy"'}>`:'';
  return `<div class="fy-media" aria-hidden="true">
    <div class="fy-art"><span>${esc(line)}</span><b>${esc(pro?s.year:formatTime(s.time))}</b></div>
    ${image}${file?`<span class="fy-play">${icon('play',20)}</span>`:''}</div>`;
}

// Published race sheets verified when the rink's original server was unavailable.
const alternateSheets=new Map([
  ['lt-ssr-32248/oval-7001','https://speedskatingresults.com/index.php?p=3&e=32248&r=20005']
]);

function bestCard(s,lead,today){
  const row={event_id:s.meet.id,race_id:s.race.id};
  const date=s.day===today?t('Today','Aujourd’hui','今天'):s.day?shortDate(s.day):range(s.meet.date,s.meet.end_date);
  const track=s.meet.discipline==='ST'?t('Short track','Courte piste','短道'):t('Long track','Longue piste','大道');
  const gain=seconds(s.gain);
  const index=s.meet.index_source?.startsWith('https://speedskatingresults.com/')&&s.meet.index_source;
  const sheet=alternateSheets.get(s.key)||(!index||s.sheet?.startsWith('https:')?s.sheet:null);
  const source=external(sheet||index||s.meet.source,sheet?t('Source sheet','Feuille source','原始成绩单'):
    index?t('Meet results','Résultats du concours','赛事成绩'):t('Organizer','Organisateur','主办方'),'fy-source');
  const result=raceLink(row,s.id);
  return `<article class="fy-best" data-story="best">
    <h2><a href="${esc(result)}" data-focus="story-${esc(s.key)}">${esc(humanName(byId.get(s.id)))}</a>
      <span>${icon('medal',18)}${t('New PB','Nouveau record personnel','刷新个人最佳')}</span></h2>
    <div class="fy-record">
      ${s.clip?`<a class="fy-replay" href="${esc(raceLink(row,s.id,{watch:1}))}" data-focus="video-${esc(s.key)}" aria-label="${t('Watch race','Voir la course','观看比赛')}">${media(s,lead)}</a>`:
        `<div class="fy-media"><div class="fy-art"><b>${distance(s.race.distance)}</b></div></div>`}
      <div class="fy-info">
        <strong>${esc(s.meet.name)}</strong>
        <p>${esc(text(s.clip&&distance(s.race.distance),track,date))}</p>
        <div class="fy-mark">${formatTime(s.time)}<span class="fy-gain">${t(gain+' faster','Gain de '+gain,'提高了 '+gain)}</span></div>
      </div>
      <div class="fy-links">
        <a href="${esc(result)}" data-focus="result-${esc(s.key)}">${t('View result','Voir le résultat','查看成绩')}${icon('arrow-right',16)}</a>
        ${source}
        ${s.clip&&s.clip.verification!=='screen'?`<span class="fy-status">${t('Unverified video','Vidéo non vérifiée','未核实视频')}</span>`:''}
      </div>
    </div>
  </article>`;
}

function card(s,lead,me,today){
  if(s.kind==='best')return bestCard(s,lead,today);
  const pro=s.kind==='pro';
  const href=pro?s.href:raceLink({event_id:s.meet.id,race_id:s.race.id},s.id,s.clip?{watch:1}:{});
  const date=!pro&&(s.day===today?t('Today','Aujourd’hui','今天'):s.day?shortDate(s.day):range(s.meet.date,s.meet.end_date));
  const round=!pro?text(!lead&&distance(s.race.distance),roundName(s.race.round)):'';
  const detail=pro?esc(s.detail):esc(text(round,s.meet.name))+(date?`&nbsp;· <span class="fy-date">${esc(date)}</span>`:'');
  const unverified=s.clip&&s.clip.verification!=='screen';
  const action=pro?t('Watch on YouTube','Voir sur YouTube','在 YouTube 观看'):
    s.clip?t('Watch race','Voir la course','观看比赛'):t('View result','Voir le résultat','查看成绩');
  const compare=me&&s.canCompare?url('#/compare',{a:me,b:s.id,course:s.meet.discipline+' '+s.race.track,distance:s.race.distance}):'';
  const key=pro?s.id:s.key;
  return `<article class="fy-story${lead?' fy-lead':''}" data-story="${s.kind}">
    ${media(s,lead)}
    <div class="fy-copy">
      ${why(s)}
      <h2><a data-focus="story-${esc(key)}" href="${esc(href)}" ${pro?'target="_blank" rel="noopener noreferrer"':''}>${esc(headline(s,lead))}<span class="sr-only"> · ${action}</span></a></h2>
      <p>${detail}</p>
      <div class="fy-actions">
        ${lead||pro||!s.clip?`<span class="fy-open" aria-hidden="true">${action}${icon(pro?'arrow-up-right':'arrow-right',16)}</span>`:''}
        ${unverified?`<span class="fy-status">${t('Unverified video','Vidéo non vérifiée','未核实视频')}</span>`:''}
        ${compare?`<a href="${esc(compare)}" data-focus="compare-${esc(key)}">${t('Compare times','Comparer les temps','对比成绩')}<span class="sr-only"> · ${esc(humanName(byId.get(s.id)))}</span>${icon('arrow-right',15)}</a>`:''}
      </div>
    </div>
  </article>`;
}

function savedReminders(){
  const now=new Date();
  const meets=reminders(future(),prefs.meets,now,null);
  if(!meets.length)return '';
  const row=m=>{
    const today=dayKey(now,m.timezone);
    const days=(Date.parse(m.date)-Date.parse(today))/86400000;
    const when=days<=0?t('Today','Aujourd’hui','今天'):
      days===1?t('Tomorrow','Demain','明天'):t(`In ${days} days`,`Dans ${days} jours`,`${days} 天后`);
    return `<a class="fy-reminder" data-focus="meet:${esc(m.id)}" href="${esc(meetLink(m.id))}">
      ${dateTile(m.date,m.end)}
      <span class="grow"><strong>${esc(m.name)}</strong><small>${esc(text(when,m.place,m.province))}</small></span>
      ${icon('chevron-right',18)}</a>`;
  };
  return `<section class="fy-saved"><h2 class="fy-reason">${icon('bookmark-check',16)}${t('Saved competitions','Compétitions enregistrées','收藏的赛事')}</h2>
    ${meets.slice(0,2).map(row).join('')}
    ${meets.length>2?`<details${meets.slice(2).some(m=>history.state?.focus==='meet:'+m.id)?' open':''}><summary>${t('More competitions','Autres compétitions','更多赛事')} (+${meets.length-2})</summary>${meets.slice(2).map(row).join('')}</details>`:''}
    </section>`;
}

export async function recommendations(me,profile,signal){
  const today=dayKey(), ids=await followedIds();
  if(signal.aborted)return '';
  let stories=[],notice='';
  if(me||ids.size){
    try{
      const index=await searchIndex();
      if(signal.aborted)return '';
      stories=personalStories(index.races,me,ids,today).filter(s=>byId.has(s.id));
    }catch{
      notice=`<small role="status">${t('Personal results are unavailable. Showing pro races.','Résultats indisponibles. Voici les courses pro.','个人成绩暂不可用，正在展示职业比赛。')}</small>`;
    }
  }
  const recent=profile.filter(r=>r.format==='individual').slice(0,12);
  const affinity=s=>recent.filter(r=>r.discipline===s.discipline).reduce((n,r)=>n+(r.distance===s.distance?2:1),0);
  const preferred=recent.find(r=>r.discipline==='ST'&&[500,1000,1500].includes(r.distance))?.distance;
  const pro=proRaces(preferred).filter(s=>s.year>=2025).sort((a,b)=>b.year-a.year||affinity(b)-affinity(a));
  const items=mixStories(stories,pro);
  await Promise.all(items.filter(s=>s.kind==='best'&&!alternateSheets.has(s.key)).map(async s=>{
    const event=await loadEvent(s.meet.id).catch(()=>null);
    s.sheet=event?.races.find(r=>r.id===s.race.id)?.source;
  }));
  return savedReminders()+notice+`<div class="fy-list">${items.map((s,i)=>card(s,i===0,me,today)).join('')}</div>`;
}
