import {normalise,displayName,compareActivity,nameScore} from './athlete-model.mjs?v=activity1';

import {provinceOf} from './explore-model.mjs';
const provinces = {
  AB:'Alberta', BC:'British Columbia Colombie Britannique', MB:'Manitoba', NB:'New Brunswick Nouveau Brunswick',
  NL:'Newfoundland Labrador Terre Neuve', NS:'Nova Scotia Nouvelle Écosse', NT:'Northwest Territories',
  NU:'Nunavut', ON:'Ontario', PE:'Prince Edward Island Île du Prince Édouard', QC:'Québec',
  SK:'Saskatchewan', YT:'Yukon'
};
const rounds = {finale:'final',决赛:'final',预赛:'heat',serie:'heat',半决赛:'semifinal'};
export function queryKey(q) {
  return normalise(q).replace(/(\d+)\s*(?:米|metres?\b|meters?\b|m\b)/g,'$1m ')
    .replace(/\b(?:race|course)\s*(?=\d)/g,'').replace(/第\s*(\d+[a-z]?)\s*场/g,'$1')
    .replace(/demi finale/g,'semifinal').trim().split(/\s+/).map(s=>Object.hasOwn(rounds,s)?rounds[s]:s).join(' ');
}
export function recentWith(list,query) {
  const key=queryKey(query);
  return key ? [query.trim(),...list.filter(x=>queryKey(x)!==key)].slice(0,10) : list;
}
const fields=(...parts)=>normalise(parts.filter(Boolean).join(' '));
const region=p=>{
  const province=provinceOf(p);
  return fields(p,province,provinces[province]);
};
function competition(meet, archived) {
  const title=normalise(meet.name);
  const youth=meet.discipline==='ST'&&/\b(?:canadian youth short track|cystc?)\b/.test(title);
  const aliases=youth?'cyst cystc canadian youth short track championships championnat canadien jeunesse '+(/\b(?:west|ouest)\b/.test(title)?'west ouest':/\b(?:east|est)\b/.test(title)?'east est':''):'';
  return {meet,archived,title,terms:fields(title,aliases,meet.location,meet.place,region(meet.province),meet.date,
    ...Object.values(meet.translations||{}).map(x=>fields(x?.name,x?.place)))};
}
export function buildIndex(people,calendar,archive,rows=[],activity) {
  const skaters=people.map(person=>{
    const title=normalise(displayName(person.name));
    const clubs=[person.club,...(person.clubs||[])].map(region);
    return {person,title,terms:fields(title,...clubs)};
  });
  const past=archive.map(m=>competition(m,true));
  const events=new Map(past.map(m=>[m.meet.id,m]));
  const clubs=new Map();
  const races=rows.map(race=>{
    const event=events.get(race.event_id);
    const label=normalise(race.label);
    const suffix=label.match(/\d([a-z])$/)?.[1];
    const terms=fields(event.terms,race.label,race.round,race.distance && race.distance+'m',race.date);
    const entries=race.entries.map(([index,club,rank,time_ms,time_raw,status,suspect])=>{
      const skater=typeof index==='object'?{person:index,title:normalise(displayName(index.name))}:skaters[index];
      if(!clubs.has(club)) clubs.set(club,region(club));
      return {skater,club:clubs.get(club),rank,time_ms,time_raw,status,suspect};
    });
    return {race,meet:event.meet,label,suffix,terms,entries};
  });
  const places=new Set(past.flatMap(({meet})=>fields(meet.location,region(meet.province)).split(' ')));
  return {activity,skaters,competitions:[...calendar.map(m=>competition(m,false)),...past],races,places};
}
function contains(words,token) {
  if (/^\d|^.$|^(?:est|east|west|ouest)$/.test(token) || Object.hasOwn(provinces,token.toUpperCase()))
    return (' '+words+' ').includes(' '+token+' ');
  return words.includes(token);
}
function ranked(items,q,tokens,activity) {
  const matches=[];
  for(const item of items) {
    if(!tokens.every(s=>contains(item.terms,s))) continue;
    const score=item.person ? -nameScore(item.title,q,tokens) : item.title===q ? 4 : item.title.startsWith(q) ? 3 :
      tokens.every(s=>contains(item.title,s)) ? 2 : 1;
    matches.push({item,score});
  }
  return matches.sort((a,b)=>b.score-a.score || (a.item.person?compareActivity(a.item.person,b.item.person,activity):0)).map(x=>x.item);
}
export function matches(index,query) {
  const q=queryKey(query);
  if(!q) return {skaters:[],competitions:[],races:[],results:[]};
  const tokens=q.split(' '), races=[], results=[], relatedRaces=[], relatedResults=[];
  const final=q.match(/\bfinal ([a-z])\b/)?.[1];
  const number=normalise(query).match(/\b(?:race|course)\s*(\d+[a-z]?)\b/)?.[1];
  const distance=tokens.some(s=>/^\d+m$/.test(s));
  for(const item of index.races) {
    if(final && (item.race.round!=='Final'||item.suffix!==final)) continue;
    const rest=tokens.filter(s=>{
      if(s===final || s===item.label || s===item.label.replace(/[a-z]$/,'')) return false;
      if(/^\d+m$/.test(s)) return s!==item.race.distance+'m';
      if(s===number || (tokens.length===1 && /^\d+[a-z]?$/.test(s) && !distance)) return true;
      return !contains(item.terms,s);
    });
    if(rest.some(s=>/^\d/.test(s))) continue;
    let found=!rest.length;
    for(const entry of item.entries) {
      if(rest.length && !rest.every(s=>contains(entry.skater.title,s)||
        (!(distance && index.places.has(s)) && contains(entry.club,s)))) continue;
      found=true;
      (rest.length?relatedResults:results).push({item,entry});
    }
    if(found)(rest.length?relatedRaces:races).push(item);
  }
  return {skaters:ranked(index.skaters,q,tokens,index.activity),competitions:ranked(index.competitions,q,tokens),races:races.concat(relatedRaces),results:results.concat(relatedResults)};
}
