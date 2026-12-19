import React,{useState} from 'react';

const initial={span:.2,iterations:5,delta:.02};
export function Smoother112({menu,value,change}){
  const [form,set]=useState(value||initial);
  const controls=[['span','Bandwidth',.01,1,.01],['iterations','Iterations',0,10,1],['delta','Delta',.01,1,.01]];
  const ready=controls.every(([key,,min,max])=>form[key]!==''&&Number.isFinite(+form[key])&&+form[key]>=min&&+form[key]<=max)&&
    Number.isInteger(+form.iterations);
  return <>
    <label><input type="checkbox" data-lowess112={menu?'menu':'toolbar'} checked={!!value}
      onChange={e=>{set(initial);change(e.target.checked?initial:null)}}/>LOWESS Smoother</label>
    {menu&&value&&<fieldset style={{display:'grid',gap:6,border:'1px solid #c4d4df',borderRadius:6}}>
      <legend>LOWESS Parameters</legend>
      {controls.map(([key,label,min,max,step])=><label key={key}>{label}
        <input data-lowess-param={key} type="number" {...{min,max,step}} value={form[key]}
          style={{width:68}} onChange={e=>set({...form,[key]:e.target.value})}/></label>)}
      <div>
        <button type="button" id="lowess112-apply" disabled={!ready}
          onClick={()=>change({span:+form.span,iterations:+form.iterations,delta:+form.delta})}>Apply</button>
        <button type="button" id="lowess112-reset" onClick={()=>{set(initial);change(initial)}}>Reset</button>
      </div>
      <small>Each cell uses all its complete pairs. Brushing keeps the fits fixed.</small>
    </fieldset>}
  </>;
}
