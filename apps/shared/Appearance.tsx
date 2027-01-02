import React,{useSyncExternalStore} from 'react';
import {useLanguage,usePlotText} from './locale.tsx';
import {isDark,preference,observeAppearance,chooseAppearance,appearances} from './displayPreference.ts';

export type AppearanceStyle = {
  order?: number[];
  hide_status?: boolean;
  background?: string;
  outlines?: boolean;
  boundary?: boolean;
  categoryOutlines?: string[];
  outline?: string;
  map_background?: string;
};


export function useDark(){
  return useSyncExternalStore(observeAppearance,isDark,()=>false);
}
export const paper=(night: boolean)=>night?'#141d27':'#ffffff';
// Resolve defaults only at paint time. Never save a display preference in a map edit.
export function displayMap<T extends AppearanceStyle>(style: T,night: boolean){
  return {...style,background:style.background??(night?'#18222f':'#ffffff'),
    map_background:style.map_background??paper(night)};
}
export function darkPaper(color: string){
  const [r,g,b]=color.slice(1).match(/../g)!.map((c)=>parseInt(c,16));
  return r*30+g*59+b*11<14000;
}

export function useAppearance(){
  return useSyncExternalStore(observeAppearance,preference,()=> 'system');
}

export function Appearance({value,change=chooseAppearance}: {
  value?: string | null;
  change?: (v: string) => void;
}){
  const choice=useAppearance();
  const t=usePlotText();
  const labels=useLanguage()==='en'?['System','Light','Dark']:[t('System appearance'),t('Light appearance'),t('Dark')];
  return <label className="appearance-choice">
    {t('Appearance')}
    <select data-appearance-choice="" value={value??choice} onChange={e=>change(e.target.value)}>
      {appearances.map((name,i)=><option key={name} value={name}>{labels[i]}</option>)}
    </select>
  </label>;
}
