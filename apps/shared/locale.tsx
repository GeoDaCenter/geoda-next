import {useSyncExternalStore} from 'react';

import zh from './maps.zh.json';
import {plotZh} from './translations.cjs';

const identity=(label:string)=>label;
export function usePlotText(): typeof identity {
  return useLanguage()==='zh'?plotZh:identity;
}

export function useMapText(){
  const lang=useLanguage();
  return (label:string)=>lang==='zh'&&Object.hasOwn(zh,label)?zh[label as keyof typeof zh]:label;
}

export const languages={en:'English',zh:'简体中文'};
const key='geoda-next.language';
let local: string;
function language(){
  let saved=local;
  try{saved=localStorage.getItem(key)??saved}catch{}
  const code=saved||navigator.language.split('-')[0].toLowerCase();
  return Object.hasOwn(languages,code)?code:'en';
}
function subscribe(change: () => void){
  window.addEventListener('storage',change);
  window.addEventListener(key,change);
  return ()=>{window.removeEventListener('storage',change);window.removeEventListener(key,change)};
}
export function setLanguage(code: string){
  if(!Object.hasOwn(languages,code))return;
  local=code;
  try{localStorage.setItem(key,code)}catch{}
  window.dispatchEvent(new Event(key));
}
export function useLanguage(){
  return useSyncExternalStore(subscribe,language,()=> 'en');
}
