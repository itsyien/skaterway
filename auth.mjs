import {createClient} from './auth-sdk.mjs';
import {supabaseUrl,publishableKey} from './auth-config.mjs';

const fragment=new URLSearchParams(location.hash.slice(1));
export const callback=fragment.has('access_token')||fragment.has('error_description');
export const recovering=callback && fragment.get('type')==='recovery';
export const client=supabaseUrl&&publishableKey?createClient(supabaseUrl,publishableKey,{
  auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:callback,flowType:'implicit'}
}):null;
export async function accessToken(){
  return (await client?.auth.getSession())?.data.session?.access_token||'';
}
export async function checked(operation){
  const {error,data}=await operation;
  if(error)throw Error(error.status===429?'limited':error.code||'offline');
  return data;
}
export async function signOut(){
  await checked(client.auth.signOut({scope:'local'}));
}
export async function cloudSession(user,language){
  const table=()=>client.from('skaterway_preferences');
  const userId=user.id;
  let row=await checked(table().select('state,revision').eq('user_id',userId).abortSignal(AbortSignal.timeout(10000)).maybeSingle());
  let revision=row?.revision||0;
  let pending=Promise.resolve();
  const state={language,personal:{},recent:[],remember:true,...row?.state,name:user.email};
  return {
    id:'cloud:'+userId,userId,state,
    flush:()=>pending,
    save(snapshot){
      const copy=structuredClone(snapshot);
      delete copy.name;
      delete copy.communityKey;
      const save=pending.then(async()=>{
        const query=revision
          ?table().update({state:copy,revision:revision+1}).eq('user_id',userId).eq('revision',revision)
          :table().insert({user_id:userId,state:copy});
        const result=await checked(query.select('revision').abortSignal(AbortSignal.timeout(12000)).maybeSingle());
        if(!result)throw Error('stale');
        revision=result.revision;
      });
      pending=save.catch(()=>{});
      return save;
    },
    async changePassword(current,password){
      await checked(client.auth.signInWithPassword({email:user.email,password:current}));
      await checked(client.auth.updateUser({password,current_password:current}));
    }
  };
}
