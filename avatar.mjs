import {avatar,setAvatars} from './ui.mjs';
import {skaterFacts} from './universal.mjs?v=activity1';
export const profileAvatar=person=>avatar(person,'large');
export function loadAvatars(){
  skaterFacts().then(facts=>setAvatars(undefined,facts)).catch(()=>{});
}
export function editAvatar(){}
