import type {LegacyRecord} from './types.ts';
import React,{useState} from 'react';

import {usePlotText} from './locale.tsx';
const initial={span:.2,iterations:5,delta:.02};
export function Smoother112({menu,value,change}: { menu: boolean; value: Record<string, number | string>; change: (value: LegacyRecord | null) => void }){
  const t=usePlotText();
  const [form,set]=useState<Record<string, number | string>>(value||initial);
  const controls: [string,string,number,number,number][]=[['span','Bandwidth',.01,1,.01],['iterations','Iterations',0,10,1],['delta','Delta',.01,1,.01]];
  const ready=controls.every(([key,,min,max])=>form[key]!==''&&Number.isFinite(+form[key])&&+form[key]>=min&&+form[key]<=max)&&
    Number.isInteger(+form.iterations);
  return <>
    <label><input type="checkbox" data-lowess112={menu?'menu':'toolbar'} checked={!!value}
      onChange={e=>{set(initial);change(e.target.checked?initial:null)}}/>{t('LOWESS Smoother')}</label>
    {menu&&value&&<fieldset style={{display:'grid',gap:6,border:'1px solid #c4d4df',borderRadius:6}}>
      <legend>{t('LOWESS Parameters')}</legend>
      {controls.map(([key,label,min,max,step])=><label key={key}>{t(label)}
        <input data-lowess-param={key} type="number" {...{min,max,step}} value={form[key]}
          style={{width:68}} onChange={e=>set({...form,[key]:e.target.value})}/></label>)}
      <div>
        <button type="button" id="lowess112-apply" disabled={!ready}
          onClick={()=>change({span:+form.span,iterations:+form.iterations,delta:+form.delta})}>{t('Apply')}</button>
        <button type="button" id="lowess112-reset" onClick={()=>{set(initial);change(initial)}}>{t('Reset')}</button>
      </div>
      <small>{t('Each cell uses all its complete pairs. Brushing keeps the fits fixed.')}</small>
    </fieldset>}
  </>;
}
