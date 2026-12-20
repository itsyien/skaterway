// Pure athlete-search and result helpers shared by the UI and checks.
export const normalise = value => String(value ?? '').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function displayName(name='') { const parts=String(name).split(','); return parts.length===2 ? `${parts[1].trim()} ${parts[0].trim()}` : String(name); }
export function compareActivity(a,b,activity) {
  const [countA,lastA]=activity?.[a.id]??[0,''];
  const [countB,lastB]=activity?.[b.id]??[0,''];
  return countB-countA || lastB.localeCompare(lastA);
}
export function nameScore(name,query,tokens) {
  if(name===query)return 0;
  const words=name.split(' ');
  if(tokens.every(token=>words.some(word=>word.startsWith(token))))return 1;
  return tokens.every(token=>name.includes(token))?2:3;
}
export function searchPeople(people, query, activity) {
  const tokens=normalise(query).split(' ').filter(Boolean);
  if (!tokens.length) return [];
  const queryText=normalise(query);
  return people.map((person,index)=>{
    const name=normalise(displayName(person.name)), original=normalise(person.name);
    const combined=normalise(`${person.name} ${displayName(person.name)} ${person.club || ''} ${(Array.isArray(person.clubs)?person.clubs:[]).join(' ')}`);
    if(!tokens.every(token=>combined.includes(token)))return null;
    const score=original===queryText?0:nameScore(name,queryText,tokens);
    return {person,index,score};
  }).filter(Boolean).sort((a,b)=>a.score-b.score || compareActivity(a.person,b.person,activity) || a.index-b.index).map(item=>item.person);
}
export function hasValidTime(row) {
  const status=String(row.status || '').trim().toUpperCase();
  return Number.isFinite(row.time_ms) && row.time_ms>0 && !row.suspect && (!status || ['OK','FIN','FINISHED','VALID'].includes(status));
}
export function formatTime(ms) {
  if (!Number.isFinite(ms) || ms<=0) return '';
  const value=Math.round(ms), seconds=Math.floor(value/1000), minutes=Math.floor(seconds/60);
  return `${minutes ? `${minutes}:${String(seconds%60).padStart(2,'0')}` : seconds}.${String(value%1000).padStart(3,'0')}`;
}
export function outcome(row) {
  if (hasValidTime(row)) return {main:formatTime(row.time_ms), detail:row.rank ? `Place ${row.rank}` : 'Time'};
  const code=String(row.status || '').trim().toUpperCase();
  if (row.suspect || code==='UNVERIFIED') return {main:'Under review',detail:code || 'Unverified time'};
  if (!code) return {main:'Not available',detail:'No recorded time'};
  const names={DNS:'Did not start',PEN:'Penalty',DNF:'Did not finish',DQ:'Disqualified',DSQ:'Disqualified',NT:'No time','FIN-NT':'Finished without a time',WD:'Withdrawn',WDR:'Withdrawn',YC:'Yellow card',RC:'Red card',RED:'Red card',ADV:'Advanced'};
  const name=names[code] || names[code.split('-')[0]] || 'Result';
  return {main:name,detail:code};
}
export function personalBests(rows) {
  const groups=new Map();
  for(const row of rows){
    const distance=Number(row.distance), format=String(row.format || '').toLowerCase();
    if(!hasValidTime(row)||!Number.isFinite(distance)||distance<=0||!['ST','LT'].includes(row.discipline)||!['','individual','unknown'].includes(format))continue;
    // Guard PBs even if a legacy feed omitted its placeholder flag.
    const fastest=distance*(row.discipline==='LT'?46:distance>=777?80:65);
    if(row.time_ms<fastest||(distance===500&&row.time_ms>350000)||[999999,3355555].includes(row.time_ms))continue;
    const key=`${row.discipline}:${distance}`, prior=groups.get(key);
    if(!prior || row.time_ms<prior.time_ms)groups.set(key,row);
  }
  return [...groups.values()].sort((a,b)=>a.discipline.localeCompare(b.discipline) || Number(a.distance)-Number(b.distance));
}
export function raceDate(row) { return row.date_precision==='event' ? row.event_date || row.date || '' : row.date || row.event_date || ''; }
export function sortedRaces(rows) { return [...rows].sort((a,b)=>raceDate(b).localeCompare(raceDate(a)) || String(a.event_name || '').localeCompare(String(b.event_name || '')) || String(a.label || '').localeCompare(String(b.label || ''),undefined,{numeric:true})); }

// A graph is one discipline and distance. Missing-date races stay in the history list.
export function graphTypes(rows) {
  const types=new Map();
  for(const row of rows){
    const distance=Number(row.distance);
    if(!['ST','LT'].includes(row.discipline)||!Number.isFinite(distance)||distance<=0)continue;
    const key=`${row.discipline}:${distance}`;
    if(!types.has(key))types.set(key,{key,discipline:row.discipline,distance,count:0});
    types.get(key).count++;
  }
  return [...types.values()].sort((a,b)=>((a.discipline==='ST'?0:1)-(b.discipline==='ST'?0:1)) || a.distance-b.distance);
}
function median(values) {
  const sorted=[...values].sort((a,b)=>a-b), middle=Math.floor(sorted.length/2);
  return sorted.length%2 ? sorted[middle] : (sorted[middle-1]+sorted[middle])/2;
}
function validCalendarDate(value) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(value || '')))return false;
  const [y,m,d]=value.split('-').map(Number), date=new Date(Date.UTC(y,m-1,d));
  return date.getUTCFullYear()===y && date.getUTCMonth()===m-1 && date.getUTCDate()===d;
}
export function performanceData(rows,key) {
  const match=/^(ST|LT):(\d+(?:\.\d+)?)$/.exec(String(key || ''));
  if(!match)return {rows:[],missingDates:0,low:null,high:null,outliers:new Set()};
  const selected=rows.filter(row=>row.discipline===match[1] && Number(row.distance)===Number(match[2]));
  const dated=selected.filter(row=>validCalendarDate(raceDate(row))).sort((a,b)=>raceDate(a).localeCompare(raceDate(b)) || String(a.event_name||'').localeCompare(String(b.event_name||'')) || String(a.label||'').localeCompare(String(b.label||''),undefined,{numeric:true}));
  const times=dated.filter(hasValidTime).map(row=>row.time_ms);
  let core=times;
  if(times.length>=3){
    const mid=median(times), mad=median(times.map(value=>Math.abs(value-mid)));
    const threshold=Math.max(mid*0.15,6*mad);
    const candidate=times.filter(value=>value>=mid-threshold && value<=mid+threshold);
    const minimum=times.length===3 ? 2 : Math.ceil(times.length*0.75);
    if(candidate.length>=minimum)core=candidate;
  }
  const low=core.length?Math.min(...core):null, high=core.length?Math.max(...core):null;
  const outliers=new Set(dated.filter(row=>hasValidTime(row) && (row.time_ms<low || row.time_ms>high)));
  return {rows:dated,missingDates:selected.length-dated.length,low,high,outliers};
}

// Preserve chronological gaps while spacing same-day races enough to select them.
export function timelinePositions(rows,availableWidth,left=22,rightPad=34,pointGap=42) {
  const groups=[];
  for(let index=0;index<rows.length;index++){
    const date=raceDate(rows[index]);
    if(!groups.length || groups[groups.length-1].date!==date)groups.push({date,indices:[]});
    groups[groups.length-1].indices.push(index);
  }
  const within=groups.reduce((sum,group)=>sum+Math.max(0,group.indices.length-1)*pointGap,0);
  const between=Math.max(0,groups.length-1), fixed=left+rightPad+within+between*pointGap;
  const reserve=between?Math.min(500,between*80):0;
  const width=Math.max(250,Math.floor(availableWidth),fixed+reserve);
  const positions=new Array(rows.length), totalDays=between ? (Date.parse(groups.at(-1).date+'T00:00:00Z')-Date.parse(groups[0].date+'T00:00:00Z'))/86400000 : 0;
  let cursor=between ? left : left+(width-left-rightPad-within)/2;
  groups.forEach((group,index)=>{
    if(index){const gap=(Date.parse(group.date+'T00:00:00Z')-Date.parse(groups[index-1].date+'T00:00:00Z'))/86400000;cursor+=pointGap+(width-fixed)*(totalDays?gap/totalDays:1/between);}
    group.indices.forEach((position,offset)=>{if(offset)cursor+=pointGap;positions[position]=cursor;});
    group.x=(positions[group.indices[0]]+positions[group.indices.at(-1)])/2;
  });
  return {width,positions,groups};
}
