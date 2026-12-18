// The indexer is a separate local service; playback never depends on it.
const BASE=globalThis.location?.protocol === 'https:' ? '' : 'http://127.0.0.1:8774';
const bar=document.querySelector('#video-update');
const message=document.querySelector('#video-update-text');
const reload=document.querySelector('#video-refresh');
const resume=document.querySelector('#video-resume');
const dismiss=document.querySelector('#video-dismiss');
const storageKey='skaterway-dismissed-video-job';
const rememberedKey='skaterway-video-job-status';
const unavailableMessage='Video indexing stopped responding. Open E:\\_Skaterway and double-click Open Skaterway, then check or restart the scan. Saved progress can be reused.';
let timer=0, current=readRemembered(), inFlight=null;

function readRemembered(){
  try{
    const raw=localStorage.getItem(rememberedKey);
    if(!raw || raw.length>2048)return null;
    const value=JSON.parse(raw);
    return value && ['running','interrupted'].includes(value.state) &&
      typeof value.job_id==='string' && /^[a-f0-9]{32}$/.test(value.job_id) ? value : null;
  }catch{return null;}
}
function remember(status){
  try{
    if(['running','interrupted'].includes(status?.state) && /^[a-f0-9]{32}$/.test(status.job_id || '')){
      localStorage.setItem(rememberedKey,JSON.stringify({state:status.state,job_id:status.job_id,
        event_name:String(status.event_name || '').slice(0,200),message:String(status.message || '').slice(0,500)}));
    }else localStorage.removeItem(rememberedKey);
  }catch{/* Storage is optional. */}
}

async function request(path,options={}){
  let response;
  try { response=await fetch(BASE+path,{cache:'no-store',...options,signal:AbortSignal.timeout(5000)}); }
  catch { throw new Error('Video indexing is not running. Open E:\\_Skaterway and double-click Open Skaterway, then try again.'); }
  let data={};try{data=await response.json();}catch{/* Show a concise service error below. */}
  if(!response.ok)throw new Error(data.error || 'Video indexing is unavailable. Try again.');
  return data;
}
async function savedStatus(){
  try{
    const response=await fetch(new URL('./video-status.json',document.baseURI),
      {cache:'no-store',signal:AbortSignal.timeout(3000)});
    if(!response.ok)return null;
    const value=await response.json();
    return ['running','interrupted'].includes(value?.state) &&
      /^[a-f0-9]{32}$/.test(value.job_id || '') ?
      {state:'interrupted',job_id:value.job_id,event_name:String(value.event_name || '').slice(0,200)} : null;
  }catch{return null;}
}
export async function recordingOptions(event){return (await request('/api/event?event='+encodeURIComponent(event))).event;}
export function latestVideoStatus(){return current;}
export async function startRecording(event,video,date,race){
  const result=await request('/api/jobs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({event,video,date,race})});
  try{sessionStorage.removeItem(storageKey);}catch{/* Storage is optional. */}
  render(result);
  const status=await refreshVideoStatus();
  if(!status || status.state!=='running'){clearTimeout(timer);timer=setTimeout(refreshVideoStatus,500);}
  return result;
}
function dismissed(id){try{return sessionStorage.getItem(storageKey)===id;}catch{return false;}}
function hide(){bar.hidden=true;reload.hidden=true;resume.hidden=true;dismiss.hidden=true;}
function render(status,online=true){
  current=status;
  remember(status);
  const state=status?.state, id=status?.job_id || state || '';
  if(!state || state==='idle' || (state!=='running' && dismissed(id))){hide();return;}
  if(state==='running'){
    const progress=status.total>0?` ${Math.min(status.done,status.total)} / ${status.total}`:'';
    message.textContent=`${status.phase || 'Finding race videos'}${progress} \u00b7 ${status.event_name || 'Competition'}`;
    bar.hidden=false;reload.hidden=true;resume.hidden=true;dismiss.hidden=true;return;
  }
  const changed=Boolean(status.generation && status.generation!==window.SKATERWAY_ATHLETES?.generation);
  message.textContent=status.message || 'Video indexing has stopped.';
  const canResume=state==='interrupted' && online && /^[a-z0-9][a-z0-9-]*$/.test(status.event_id || '') &&
    /^[A-Za-z0-9_-]{11}$/.test(status.video_id || '') && /^\d{4}-\d{2}-\d{2}$/.test(status.date || '') &&
    (!status.race_id || /^[a-z0-9][a-z0-9-]*$/.test(status.race_id));
  bar.hidden=false;reload.hidden=!changed;resume.hidden=!canResume;dismiss.hidden=false;
}
export async function refreshVideoStatus(){
  if(inFlight)return inFlight;
  clearTimeout(timer);
  inFlight=(async()=>{
    try{
      const status=await request('/api/status');render(status);
      window.dispatchEvent(new CustomEvent('skaterway-video-status',{detail:status}));
      if(status.state==='running')timer=setTimeout(refreshVideoStatus,2500);
      return status;
    }catch{
      if(!current)current=await savedStatus();
      if(current?.state==='running'){
        const stopped={...current,state:'interrupted',message:unavailableMessage};
        render(stopped,false);window.dispatchEvent(new CustomEvent('skaterway-video-status',{detail:stopped}));
      }else if(current?.state==='interrupted')render({...current,message:unavailableMessage},false);
      else if(!current)hide();
      return null;
    }
    finally{inFlight=null;}
  })();
  return inFlight;
}
reload.addEventListener('click',()=>{
  try{sessionStorage.setItem(storageKey,current?.job_id || current?.state || '');}catch{}
  const target=new URL(location.href);target.searchParams.set('data-version',String(Date.now()));location.assign(target.href);
});
resume.addEventListener('click',async()=>{
  if(!current || resume.disabled)return;
  const job=current;resume.disabled=true;
  try{await startRecording(job.event_id,job.video_id,job.date,job.race_id || null);}
  catch(error){message.textContent=error.message || 'Could not resume this scan. Try again.';}
  finally{resume.disabled=false;}
});
dismiss.addEventListener('click',()=>{try{sessionStorage.setItem(storageKey,current?.job_id || current?.state || '');localStorage.removeItem(rememberedKey);}catch{}hide();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshVideoStatus();});
refreshVideoStatus();
