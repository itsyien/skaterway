import {graphTypes, performanceData, hasValidTime, outcome, raceDate, formatTime, timelinePositions} from './athlete-model.mjs?v=graph7';

const escapeHtml=value=>String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const e=escapeHtml;
const discipline=code=>code==='ST'?'Short track':'Long track';
function axisDate(value){
  const [year,month,day]=value.split('-').map(Number);
  return new Date(Date.UTC(year,month-1,day)).toLocaleDateString('en-CA',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
}
function compactStatus(row){
  if(row.suspect)return 'REV';
  const status=String(row.status || '').toUpperCase().trim();
  if(!status)return 'N/A';
  if(status==='UNVERIFIED')return 'REV';
  return status.length>6 ? status.slice(0,5)+'\u2026' : status;
}
function axisBounds(data){
  if(data.low===null)return {min:0,max:1};
  const pad=Math.max((data.high-data.low)*.12,data.low*.01,500);
  return {min:Math.max(1,data.low-pad),max:data.high+pad};
}
function graphMarkup(data,availableWidth,typeLabel,dateText,hasVideo){
  const rows=data.rows,n=rows.length, left=22, rightPad=34, top=77, bottom=215, statusY=35, height=279;
  const timeline=timelinePositions(rows,availableWidth,left,rightPad);
  const width=timeline.width,right=width-rightPad;
  const x=index=>timeline.positions[index];
  const hasTimes=data.low!==null;
  const {min,max}=axisBounds(data);
  const y=value=>top+(value-min)/(max-min)*(bottom-top);
  const grid=hasTimes?[0,.5,1].map(t=>{const gy=top+t*(bottom-top);return `<line x1="${left}" y1="${gy}" x2="${right}" y2="${gy}" class="graph-grid"/>`;}).join(''):`<text x="${left}" y="${top+20}" class="graph-axis">No valid times for this event.</text>`;
  let segments=[],current=[];
  const finish=()=>{if(current.length>1)segments.push(`<polyline class="graph-line" points="${current.join(' ')}"/>`);current=[];};
  const points=rows.map((row,index)=>{
    const cx=x(index), valid=hasValidTime(row), out=data.outliers.has(row), result=outcome(row);
    const videoLabel=hasVideo(row)?(row.replay?.verification==='screen'?'Race video available':'Saved video match not verified'):'Video not indexed';
    const label=[dateText(row),row.event_name || 'Competition not recorded',row.label,result.main,result.detail,out?'outside scale':'',videoLabel].filter(Boolean).join(' \u00b7 ');
    let drawing='', markerY=statusY;
    if(valid && !out){const cy=y(row.time_ms);markerY=cy;current.push(`${cx},${cy}`);drawing=`<circle class="graph-point" cx="${cx}" cy="${cy}" r="5"/><circle class="graph-hit" cx="${cx}" cy="${cy}" r="19"/>`;}
    else if(valid && out){finish();const slow=row.time_ms>data.high,cy=slow?bottom+20:top-20;markerY=cy;const path=slow?`M ${cx-7} ${cy-6} L ${cx+7} ${cy-6} L ${cx} ${cy+6} Z`:`M ${cx-7} ${cy+6} L ${cx+7} ${cy+6} L ${cx} ${cy-6} Z`;drawing=`<path class="graph-outlier" d="${path}"/><circle class="graph-hit" cx="${cx}" cy="${cy}" r="19"/>`;}
    else {finish();const code=compactStatus(row),w=Math.max(30,code.length*7+12);drawing=`<rect class="graph-status" x="${cx-w/2}" y="${statusY-11}" width="${w}" height="22" rx="5"/><text class="graph-status-label" x="${cx}" y="${statusY+4}" text-anchor="middle">${e(code)}</text><circle class="graph-hit" cx="${cx}" cy="${statusY}" r="19"/>`;}
    const video=hasVideo(row)?`<g class="graph-video-indicator" transform="translate(${cx+9} ${markerY-15})" aria-hidden="true"><rect x="0" y="0" width="10" height="7" rx="1.5"/><path d="M10 2 L14 0.5 V6.5 L10 5 Z"/></g>`:'';
    return `<g class="graph-mark" data-point="${index}" role="button" tabindex="${index===n-1?'0':'-1'}" aria-label="${e(label)}">${drawing}${video}</g>`;
  });finish();
  const chosen=[];
  for(const group of timeline.groups){
    if(!chosen.length || group.x-chosen.at(-1).x>=105)chosen.push(group);
    else if(group===timeline.groups.at(-1) && chosen.length>1 && group.x-chosen.at(-2).x>=105)chosen[chosen.length-1]=group;
  }
  const ticks=chosen.map(group=>`<text class="graph-axis graph-date" x="${group.x}" y="${height-8}" text-anchor="middle">${e(axisDate(group.date))}</text>`).join('');
  return `<svg class="performance-svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="group" aria-label="${e(typeLabel)} results in chronological order"><text class="graph-axis graph-status-title" x="${left}" y="14">OUTCOMES</text>${grid}${segments.join('')}${points.join('')}${ticks}</svg>`;
}
function detailMarkup(row,isOutlier,dateText,hasVideo){
  const result=outcome(row), extras=[dateText(row),row.label,row.round].filter(Boolean).join(' \u00b7 ');
  const archived=hasVideo(row) && row.replay?.verification!=='screen';
  const video=hasVideo(row)?`<button class="history-video graph-video-action" type="button" aria-haspopup="dialog" data-video-event="${e(row.event_id)}" data-video-race="${e(row.race_id)}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3z"/></svg> ${archived?'View saved video':'Watch race'}</button>${archived?'<span class="race-match-note">Video match not verified</span>':''}`:'';
  return `<div><strong>${e(row.event_name || 'Competition not recorded')}</strong><span>${e(extras)}</span>${video}</div><div class="graph-detail-result"><strong>${e(result.main)}</strong><span>${e(isOutlier?'Outside scale':result.detail)}</span></div>`;
}
export function mountPerformance(container, rows, {dateText,hasVideo=()=>false}){
  const types=graphTypes(rows);
  if(!types.length){container.innerHTML=`<div class="athlete-section-head"><div><p class="athlete-kicker">PROGRESS</p><h2 id="performance-title">Performance</h2></div></div><div class="athlete-empty">No race results are available for a performance graph.</div>`;return ()=>{};}
  const preferred=['ST:500','LT:500'].map(key=>types.find(type=>type.key===key && performanceData(rows,key).rows.length)).find(Boolean) || types.find(type=>performanceData(rows,type.key).rows.length) || types[0];
  let key=preferred.key,data=null,resize=null,lastWidth=-1, disposed=false;
  container.innerHTML=`<div class="athlete-section-head performance-heading"><div><p class="athlete-kicker">PROGRESS</p><h2 id="performance-title">Performance</h2><p class="athlete-section-note">Results over time, one event at a time.</p></div><label class="performance-select">Event<select id="performance-event">${types.map(type=>`<option value="${e(type.key)}">${e(discipline(type.discipline))} \u00b7 ${e(type.distance)} m</option>`).join('')}</select></label></div><div class="performance-panel"><div class="graph-legend"><span><i class="legend-time"></i> Time</span><span><i class="legend-status">PEN</i> Outcome</span><span><i class="legend-outlier"></i> Outside scale</span></div><div class="graph-frame"><div class="graph-scale" aria-hidden="true"></div><div class="graph-scroll" tabindex="0" role="region" aria-label="Scrollable performance graph"></div></div><div class="graph-detail" id="graph-detail" role="status" aria-live="polite"><span>Select a point to see the result.</span></div><p class="graph-note">Positions follow dates. Races on the same date are spaced for readability. Select a point or use arrow keys to explore.</p><p class="graph-note graph-extra" hidden></p></div>`;
  const selector=container.querySelector('#performance-event'),scroll=container.querySelector('.graph-scroll'),scale=container.querySelector('.graph-scale'),detail=container.querySelector('#graph-detail'),extra=container.querySelector('.graph-extra'),note=container.querySelector('.graph-note:not(.graph-extra)');selector.value=key;
  function show(index){const row=data?.rows[index];if(row){detail.dataset.pointIndex=String(index);detail.innerHTML=detailMarkup(row,data.outliers.has(row),dateText,hasVideo);}}
  function draw(){
    if(disposed)return;
    data=performanceData(rows,key);
    const type=types.find(item=>item.key===key),label=`${discipline(type.discipline)} ${type.distance} m`;
    detail.innerHTML='<span>Select a point to see the result.</span>';
    const notes=[];
    if(data.outliers.size)notes.push('Unusually different times appear outside the scale; select the marker for the actual time.');
    if(data.rows.some(row=>!row.date || row.date_precision==='event'))notes.push('The event start is used where the race date is unknown.');
    if(data.missingDates)notes.push(`${data.missingDates} ${data.missingDates===1?'result has':'results have'} no date and can be found in race history.`);
    extra.hidden=!notes.length;extra.textContent=notes.join(' ');
    if(!data.rows.length){scale.innerHTML='';scroll.innerHTML='<div class="graph-empty">No dated results for this event.</div>';note.textContent=types.length>1?'Select another event or see race history for results without dates.':'See race history for results without dates.';return;}
    const bounds=axisBounds(data);
    scale.innerHTML=data.low===null?'':[0,.5,1].map(t=>`<span style="top:${77+t*138}px">${e(formatTime(bounds.min+t*(bounds.max-bounds.min)))}</span>`).join('');
    scroll.innerHTML=graphMarkup(data,scroll.clientWidth,label,dateText,hasVideo);
    const sideways=scroll.scrollWidth>scroll.clientWidth+2;
    note.textContent='Positions follow dates. Races on the same date are spaced for readability. '+(sideways?'Swipe or scroll sideways to see all races. ':'')+'Select a point or use arrow keys to explore.';
    scroll.scrollLeft=scroll.scrollWidth;
  }
  selector.addEventListener('change',event=>{key=event.target.value;draw();});
  scroll.addEventListener('click',event=>{const mark=event.target.closest('[data-point]');if(!mark)return;scroll.querySelectorAll('[data-point]').forEach(point=>point.tabIndex=-1);mark.tabIndex=0;mark.focus({preventScroll:true});show(Number(mark.dataset.point));});
  scroll.addEventListener('focusin',event=>{const mark=event.target.closest('[data-point]');if(mark)show(Number(mark.dataset.point));});
  scroll.addEventListener('pointerover',event=>{const mark=event.target.closest('[data-point]');if(mark && event.pointerType!=='touch')show(Number(mark.dataset.point));});
  scroll.addEventListener('keydown',event=>{
    const mark=event.target.closest('[data-point]');if(!mark)return;
    if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){
      event.preventDefault();const index=Number(mark.dataset.point),last=data.rows.length-1;
      const next=event.key==='Home'?0:event.key==='End'?last:Math.max(0,Math.min(last,index+(event.key==='ArrowRight'?1:-1)));
      const target=scroll.querySelector(`[data-point="${next}"]`);if(target){mark.tabIndex=-1;target.tabIndex=0;target.focus();}
    } else if(event.key==='Enter'||event.key===' '){event.preventDefault();show(Number(mark.dataset.point));}
  });
  draw();
  if(typeof ResizeObserver!=='undefined'){
    resize=new ResizeObserver(entries=>{const width=Math.round(entries[0].contentRect.width);if(lastWidth!==-1 && width!==lastWidth)draw();lastWidth=width;});
    resize.observe(scroll);
  }
  return ()=>{disposed=true;resize?.disconnect();};
}
