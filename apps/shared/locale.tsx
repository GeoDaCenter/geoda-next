import {useSyncExternalStore} from 'react';
import {isLanguage,languageKey,resolveLanguage,type Language} from './languages.ts';
import {mapText,plotText} from './translations.ts';
export {languages} from './languages.ts';

export function usePlotText(){
  return plotText(useLanguage());
}

export function useMapText(){
  return mapText(useLanguage());
}

// Use the in-memory choice only when storage is unavailable or read-only.
let local: Language|undefined;
function language(){
  let saved:string|null=local??null;
  if(!local)try{saved=localStorage.getItem(languageKey)}catch{}
  return resolveLanguage(saved,navigator.language);
}
// One listener pair per renderer, even when many plots subscribe.
const listeners=new Set<()=>void>();
function refresh(){
  document.documentElement.lang=language();
  for(const notify of listeners)notify();
}
if(typeof window!=='undefined'&&typeof document!=='undefined'){
  refresh();
  window.addEventListener('storage',event=>{
    if(event.key===languageKey||event.key===null){local=undefined;refresh()}
  });
  window.addEventListener(languageKey,refresh);
}
function subscribe(change: () => void){
  listeners.add(change);
  return ()=>{listeners.delete(change)};
}
export function setLanguage(code: string){
  if(!isLanguage(code))return;
  try{localStorage.setItem(languageKey,code);local=undefined}catch{local=code}
  window.dispatchEvent(new Event(languageKey));
}
export function useLanguage(){
  return useSyncExternalStore(subscribe,language,():Language=>'en');
}
