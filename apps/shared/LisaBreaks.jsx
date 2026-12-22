import React,{useState} from 'react';
import {usePlotText} from './locale.jsx';
import {lisaMethods,lisaBins,lisaBinsByMethod} from './view-state.cjs';

const title={h:'Horizontal Bins Breaks',v:'Vertical Bins Breaks'};
export function BreakOptions({menu,setMenu,recipe,apply}){
  const t=usePlotText();
  const {axis,method}=menu;
  const sub=(axis,method)=>setMenu({...menu,page:'bins',axis,method});
  if(!axis)return <>
    {['v','h'].map(key=><button key={key} data-submenu={key} disabled={key==='v'?!recipe.verticalField:!recipe.horizontalField}
      onClick={()=>sub(key)}>{t(title[key])}</button>)}
    <button data-submenu="view" onClick={()=>setMenu({...menu,page:'view'})}>{t('View')}</button>
  </>;
  const choose=(m,k)=>apply({...recipe,[axis+'m']:m,[axis+'k']:k});
  const check=m=>recipe[axis+'m']===m;
  return <>
    <button data-back="" data-submenu="bins" onClick={()=>method?sub(axis):setMenu({...menu,axis:null,page:'main'})}>
      ‹　{t(method?lisaMethods[method]:title[axis])}</button>
    {method?lisaBins.map(n=><button key={n} data-bin-count={n} aria-pressed={check(method)&&recipe[axis+'k']===n}
      onClick={()=>choose(method,n)}>{n}</button>):Object.entries(lisaMethods).map(([m,label])=>
        <button key={m} data-break-method={m} data-submenu={lisaBinsByMethod(m)?m:undefined}
          aria-pressed={check(m)} onClick={()=>lisaBinsByMethod(m)?sub(axis,m):choose(m,m==='unique'||m==='none'?2:6)}>{t(label)}</button>)}
  </>;
}

export function Precision({recipe,apply,close}){
  const t=usePlotText();
  const [digits,set]=useState(String(recipe.axisDigits??3));
  return <form role="dialog" className="lisa-popup" aria-label={t('Set Display Precision')}
    onKeyDown={e=>{if(e.key==='Escape')close()}}
    onSubmit={e=>{e.preventDefault();apply({...recipe,axisDigits:Number(digits)})}}>
    <div className="xp-row"><label>{t('Set Display Precision')} <input type="number" data-lisa-digits=""
      min={0} max={9} required value={digits} onChange={e=>set(e.target.value)}/></label>
      <button className="lisa-main" type="submit">{t('OK')}</button>
      <button type="button" onClick={close}>{t('Close')}</button>
    </div>
  </form>;
}
