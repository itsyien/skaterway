import {client} from './auth.mjs';

async function query(p) {
  const {data,error}=await client.rpc('skaterway_sync',{p}).abortSignal(AbortSignal.timeout(16000));
  if(error||!data)throw Error('Offline');
  if(data.error)throw Object.assign(Error(data.error),{status:data.status||422});
  return data;
}
export async function request(path,body){
  const url=new URL(path,location.origin);
  const action=url.pathname.slice(5);
  if(action==='status')return query({action});
  if(url.searchParams.has('job'))return query({action:'poll',id:url.searchParams.get('job')});
  if(!['event','jobs','meet','race-lookup'].includes(action))throw Error('Unsupported request');
  let job=await query({action,payload:body||Object.fromEntries(url.searchParams)});
  if(action==='meet'||action==='race-lookup')return job;
  const end=Date.now()+30000;
  const id=job.job_id;
  while(job.state==='running'&&job.job_id===id&&Date.now()<end){
    await new Promise(resolve=>setTimeout(resolve,1250));
    job=await query({action:'poll',id});
  }
  if(job.job_id===id||job.state==='failed')throw Error('Service unavailable');
  return job;
}
