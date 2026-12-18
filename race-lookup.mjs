import {displayName, formatTime, normalise, personalBests} from './athlete-model.mjs?v=graph7';

const BASE=globalThis.location?.protocol === 'https:' ? '' : 'http://127.0.0.1:8774';
const escape=value=>String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const e=escape;
function safeLink(value,hosts){
  try{const u=new URL(value);return u.protocol==='https:' && !u.username && !u.password && hosts.includes(u.hostname) ? u.href : '';}
  catch{return '';}
}
export function dateLabel(value){
  if(!value)return '';
  const dateOnly=/^\d{4}-\d{2}-\d{2}$/.test(String(value));
  const date=new Date(dateOnly?`${value}T00:00:00Z`:value);
  return Number.isNaN(date.getTime())?'':date.toLocaleDateString('en-CA',{year:'numeric',month:'short',day:'numeric',...(dateOnly?{timeZone:'UTC'}:{})});
}
function checkedLabel(value){const date=new Date(value);return Number.isNaN(date.getTime())?'just now':date.toLocaleString('en-CA',{dateStyle:'medium',timeStyle:'short'});}
function shortName(value){return displayName(value || '');}
export function matchesTrack(value,track){
  if(track===null || track===undefined)return true;
  const found=/^\s*(\d+(?:\.\d+)?)\s*m?\s*$/i.exec(String(value || ''));
  if(!found)return false;
  const length=Number(found[1])===111?111.12:Number(found[1]);
  return Number.isFinite(length) && Math.abs(length-Number(track))<=.15;
}
function rowMarkup(athlete,query,index,generation,track){
  const same=normalise(shortName(athlete.name))===normalise(shortName(query));
  const best=athlete.best;
  const speed=Number.isFinite(best?.speed_kmh)?`${best.speed_kmh.toFixed(2)} km/h`:'—';
  const when=best?.date ? dateLabel(best.date) : '';
  const savedTrack=track==null && best?.track && best.track!=='unknown' ? ` · ${best.track} track` : '';
  const candidate=athlete.candidates?.find(item=>item.id===athlete.selected_id) ||
    (athlete.candidates?.length===1 ? athlete.candidates[0] : null);
  const sameGeneration=generation===window.SKATERWAY_ATHLETES?.generation;
  const profile=sameGeneration && candidate && /^[a-z0-9-]+$/.test(candidate.id) ? `#/athlete/${encodeURIComponent(candidate.id)}` : '';
  const name=profile?`<a href="${e(profile)}">${e(shortName(athlete.name))}</a>`:e(shortName(athlete.name));
  const note=athlete.match==='ambiguous'?'Several matching profiles':athlete.match==='missing'?'No saved profile':
    athlete.match==='profile-unavailable'?'Profile unavailable':athlete.match==='chosen'?'Profile selected · verify identity':'Name match · verify identity';
  const selectedId=athlete.pending_id || athlete.selected_id || '';
  const options=(athlete.candidates || []).filter(item=>/^[a-z0-9-]+$/.test(item.id || '')).map(item=>
    `<option value="${e(item.id)}" ${item.id===selectedId?'selected':''}>${e([shortName(item.name),item.club,item.scope_meet].filter(Boolean).join(' · '))}</option>`).join('');
  const message=athlete.pending_id?'Loading profile…':athlete.profile_error || '';
  const picker=athlete.candidates?.length>1 ? `<label class="lookup-profile-label">Choose matching profile<select class="lookup-profile-select" data-athlete="${index}"><option value="">Select a profile</option>${options}</select><span class="lookup-profile-error" role="status">${e(message)}</span></label>`:'';
  return `<tr class="${same?'lookup-you':''}"><th scope="row"><strong>${name}${same?' <span class="lookup-you-label">Your name</span>':''}</strong><small>${e(athlete.club || 'Club not listed')} · Lane ${e(athlete.lane)} · Bib ${e(athlete.bib)}</small><small>${e(note)}</small>${picker}</th><td data-label="Fastest saved time"><strong>${e(best?formatTime(best.time_ms):'—')}</strong><small>${e(best?`${when ? `Saved ${when}`:'Saved result'}${savedTrack}`:'No comparable time')}</small></td><td data-label="Average speed"><strong>${e(speed)}</strong><small>Average</small></td></tr>`;
}
function resultMarkup(result){
  const event=safeLink(result.event_url,['webapp.sportity.com']);
  const checked=checkedLabel(result.checked_at),updated=dateLabel(result.saved_results_updated);
  const documents=Array.isArray(result.unchecked_documents)?result.unchecked_documents:[];
  const incompleteDocument=Boolean(result.documents_failed || result.unclear_races);
  const warning=result.scope==='document'?
    `Showing one start list. Check the competition’s Sportity page for newer versions and other races.${incompleteDocument?' Some information in this document could not be read.':''}`:
    result.incomplete?'Some documents may contain start lists that could not be checked. Check Sportity for the complete and latest grouping.':'';
  const list=documents.map(doc=>{const url=safeLink(doc.url,['app-cdn.sportity.com']);return `<li>${url?`<a href="${e(url)}" target="_blank" rel="noopener noreferrer">${e(doc.label || 'Sportity document')} ↗</a>`:e(doc.label || 'Sportity document')} <span>· ${e(doc.reason || 'Needs review')}</span></li>`;}).join('');
  const notice=warning?`<div class="lookup-notice"><p role="status">${e(warning)}</p>${result.documents_skipped?`<p>${e(result.documents_skipped)} documents were not checked because the event exceeds the search limit.</p>`:''}${list?`<details class="lookup-documents"><summary>Documents needing review (${documents.length})</summary><ul>${list}</ul></details>`:''}</div>`:'';
  if(!result.races?.length){
    const body=result.message || (result.incomplete?'No matching races were found in the readable lists.':'No race start list contained this full name.');
    return `<div class="lookup-results-head"><p class="athlete-kicker">YOUR RACES</p><h2>Race lookup</h2></div>${notice}<div class="lookup-empty"><strong>${e(body)}</strong><p>Check the spelling or open Sportity to see the organizer’s latest documents.</p>${event?`<a href="${e(event)}" target="_blank" rel="noopener noreferrer">Open Sportity ↗</a>`:''}</div>`;
  }
  const options=result.races.map((race,index)=>`<option value="${index}">${e(`${race.label} · ${race.distance} m · ${race.stage}${race.group?` · ${race.group}`:''}`)}</option>`).join('');
  return `<div class="lookup-results-head"><div><p class="athlete-kicker">YOUR RACES</p><h2>${e(shortName(result.skater))}</h2><p>${e(result.event_name || 'Sportity competition')} · ${result.races.length} ${result.races.length===1?'race':'races'} found · Checked ${e(checked || 'just now')}</p></div>${event?`<a href="${e(event)}" target="_blank" rel="noopener noreferrer">Open Sportity ↗</a>`:''}</div>${notice}<label class="lookup-choice">Choose a race<select id="lookup-race-choice">${options}</select></label><div id="lookup-race-detail"></div><p class="lookup-footnote">Times are the fastest valid saved short-track results for the same distance and, when specified, track length${updated?` · archive updated ${e(updated)}`:''}. When the race track is not specified, saved track lengths may differ. Average speed is calculated from that time. A name match may be a different person; check the profile and club.</p>`;
}
function eventChoiceMarkup(result){
  const events=Array.isArray(result.events)?result.events:[];
  return `<div class="lookup-results-head"><div><p class="athlete-kicker">SPORTITY CHANNEL</p><h2>Choose a competition.</h2><p>This link contains several competitions. Select the one you’re racing in.</p></div></div>${result.incomplete?'<p class="lookup-notice">Only the first 100 competitions are shown. Open Sportity if yours is missing.</p>':''}<div class="lookup-event-list">${events.map((event,index)=>`<button class="lookup-event" type="button" data-event-index="${index}"><span>${e(event.name || 'Competition')}</span><span aria-hidden="true">↗</span></button>`).join('')}</div>`;
}
function showRace(result,index,target){
  const race=result.races[index];if(!race)return;
  const links=(race.sources || []).map(value=>safeLink(value,['app-cdn.sportity.com'])).filter(Boolean);
  const official=links[0];
  if(race.status==='conflicting'){
    target.innerHTML=`<div class="lookup-empty"><strong>This race has conflicting start lists.</strong><p>The roster may have changed. Open the organizer’s documents to confirm the latest version.</p>${links.map((link,index)=>`<p><a href="${e(link)}" target="_blank" rel="noopener noreferrer">View source ${index+1} ↗</a></p>`).join('')}</div>`;return;
  }
  target.innerHTML=`<div class="lookup-race-header"><div><p class="athlete-kicker">PUBLISHED START LIST</p><h3>${e(race.label)} <span>${e(race.distance)} m · ${e(race.stage)}</span></h3><p>${e(race.group || 'Group not listed')} · ${race.track_m!=null?`${e(race.track_m)} m track`:'Track length not listed'}</p></div>${official?`<a href="${e(official)}" target="_blank" rel="noopener noreferrer">View start list ↗</a>`:''}</div><div class="lookup-table-wrap"><table class="lookup-table"><thead><tr><th scope="col">Skater</th><th scope="col">Fastest saved time</th><th scope="col">Average speed</th></tr></thead><tbody>${race.athletes.map((person,index)=>rowMarkup(person,result.skater,index,result.saved_results_generation,race.track_m)).join('')}</tbody></table></div>`;
}

const profileRequests=new WeakMap();
function updateProfileRow(result,index,choice,target,athleteIndex){
  if(!choice.isConnected || Number(choice.value)!==index)return;
  const race=result.races[index],athlete=race?.athletes?.[athleteIndex];
  const oldSelect=target.querySelector(`.lookup-profile-select[data-athlete="${athleteIndex}"]`);
  const oldRow=oldSelect?.closest('tr');
  if(!athlete || !oldRow)return;
  const keepFocus=document.activeElement===oldSelect;
  const holder=document.createElement('tbody');
  holder.innerHTML=rowMarkup(athlete,result.skater,athleteIndex,result.saved_results_generation,race.track_m);
  const newRow=holder.firstElementChild;
  oldRow.replaceWith(newRow);
  if(keepFocus)newRow.querySelector('.lookup-profile-select')?.focus({preventScroll:true});
}
async function chooseProfile(result,index,choice,target,select){
  const athleteIndex=Number(select.dataset.athlete);
  const race=result.races[index],athlete=race?.athletes?.[athleteIndex],id=select.value;
  if(!athlete || !Number.isInteger(athleteIndex))return;
  const sequence=(profileRequests.get(athlete) || 0)+1;
  profileRequests.set(athlete,sequence);
  // Clear the previous identity and its time before doing any new request.
  const generation=result.saved_results_generation;
  const valid=id && athlete.candidates?.some(item=>item.id===id) &&
    /^[a-z0-9-]+$/.test(String(generation || '')) && /^[a-z0-9-]+$/.test(id);
  athlete.selected_id='';athlete.match='ambiguous';athlete.best=null;
  athlete.pending_id=valid?id:'';athlete.profile_error='';
  updateProfileRow(result,index,choice,target,athleteIndex);
  if(!valid)return;
  try{
    const response=await fetch(`athlete-data/${encodeURIComponent(generation)}/${encodeURIComponent(id)}.json`);
    if(!response.ok)throw new Error('Could not open that saved profile.');
    const profile=await response.json();
    if(profile.id!==id || !Array.isArray(profile.results))throw new Error('Could not open that saved profile.');
    if(profileRequests.get(athlete)!==sequence)return;
    const best=personalBests(profile.results.filter(row=>matchesTrack(row.track,race.track_m))).find(row=>row.discipline==='ST' && Number(row.distance)===race.distance);
    athlete.selected_id=id;athlete.pending_id='';athlete.profile_error='';athlete.match='chosen';
    athlete.best=best ? {time_ms:best.time_ms,speed_kmh:race.distance*3600/best.time_ms,date:best.date || best.event_date || '',track:best.track || ''} : null;
    updateProfileRow(result,index,choice,target,athleteIndex);
  }catch(error){
    if(profileRequests.get(athlete)!==sequence)return;
    athlete.pending_id='';athlete.profile_error='Could not open that saved profile.';
    updateProfileRow(result,index,choice,target,athleteIndex);
  }
}

export function mountRaceLookup(root,{name=''}={}){
  let disposed=false,timer=0,controller=null,eventChoices=null;
  root.innerHTML=`<div class="shell lookup-shell"><a class="back-link" href="#/">← Home</a><div class="lookup-intro"><p class="athlete-kicker">DURING RACE</p><h1 tabindex="-1">Find your race.</h1><p>Paste the competition’s Sportity link and enter your name. We’ll find the published start lists and compare saved times for your race.</p></div><form id="lookup-form" class="lookup-form"><label>Sportity event or start-list link<input id="lookup-url" type="url" required autocomplete="url" placeholder="https://webapp.sportity.com/event/…"></label><label>Skater’s full name<input id="lookup-name" type="text" required maxlength="120" autocomplete="name" value="${e(name)}" placeholder="First and last name"></label><button type="submit">Find my races <span aria-hidden="true">↗</span></button></form><p class="lookup-status" id="lookup-status" role="status" aria-live="polite"></p><section id="lookup-results" aria-label="Race comparison"></section></div>`;
  root.querySelector('h1').focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'});
  const form=root.querySelector('#lookup-form'),button=form.querySelector('button'),status=root.querySelector('#lookup-status'),target=root.querySelector('#lookup-results');
  async function request(path,options={}){
    controller=new AbortController();
    const timeout=setTimeout(()=>controller?.abort(),10000);
    try{
      const response=await fetch(BASE+path,{cache:'no-store',...options,signal:controller.signal});
      let data={};try{data=await response.json();}catch{}
      if(!response.ok)throw new Error(data.error || 'The lookup could not finish.');
      return data;
    }catch(error){
      if(error.name==='AbortError')throw new Error('The lookup did not respond. Try again.');
      if(error instanceof TypeError)throw new Error('The local lookup is not running. Open E:\\_Skaterway and double-click Open Skaterway, then try again.');
      throw error;
    }finally{clearTimeout(timeout);controller=null;}
  }
  async function poll(job){
    try{
      const data=await request('/api/race-lookup?job='+encodeURIComponent(job));
      if(disposed)return;
      if(data.state==='running'){
        status.textContent=data.total?`${data.phase} · ${data.done} / ${data.total}`:data.phase;
        timer=setTimeout(()=>poll(job),1200);return;
      }
      button.disabled=false;
      if(data.state!=='complete')throw new Error(data.message || 'The lookup could not finish.');
      status.textContent='';
      eventChoices=data.result?.kind==='choose-event' ? data.result : null;
      target.innerHTML=eventChoices?eventChoiceMarkup(eventChoices):resultMarkup(data.result);
      target.tabIndex=-1;target.focus({preventScroll:true});
      const choice=target.querySelector('#lookup-race-choice');
      if(choice){const detail=target.querySelector('#lookup-race-detail');showRace(data.result,0,detail);choice.addEventListener('change',()=>showRace(data.result,Number(choice.value),detail));detail.addEventListener('change',event=>{const select=event.target.closest('.lookup-profile-select');if(select)chooseProfile(data.result,Number(choice.value),choice,detail,select);});}
      target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
    }catch(error){if(!disposed){button.disabled=false;status.textContent=error.message || 'Could not find races. Try again.';}}
  }
  async function beginLookup(url,name){
    if(button.disabled)return;
    button.disabled=true;target.innerHTML='';status.textContent='Opening the Sportity event…';
    try{
      const data=await request('/api/race-lookup',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({url,name})});
      if(!disposed)poll(data.job_id);
    }catch(error){if(!disposed){button.disabled=false;status.textContent=error.message || 'Could not find races. Try again.';}}
  }
  form.addEventListener('submit',event=>{
    event.preventDefault();
    beginLookup(root.querySelector('#lookup-url').value.trim(),root.querySelector('#lookup-name').value.trim());
  });
  target.addEventListener('click',event=>{
    const selected=event.target.closest('[data-event-index]');
    if(!selected || !eventChoices)return;
    const item=eventChoices.events?.[Number(selected.dataset.eventIndex)];
    const url=safeLink(item?.url,['webapp.sportity.com']);
    if(!url)return;
    root.querySelector('#lookup-url').value=url;
    beginLookup(url,eventChoices.skater);
  });
  return ()=>{disposed=true;clearTimeout(timer);controller?.abort();};
}
