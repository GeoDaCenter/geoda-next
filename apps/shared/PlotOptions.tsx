import {errorMessage} from './errorMessage.ts';
import type {SelectSlots} from './types.ts';
import React,{useMemo,useState} from 'react';
import {usePlotText} from './locale.tsx';
import {customBreaks,plotOutliers} from './plot-options.ts';

type PlotOptionsCuts = {
  breaks: number[];
};


export function ClassBreakControls({label,cuts,change}: { label: string; cuts: PlotOptionsCuts; change: (value: PlotOptionsCuts) => void }){
  const [text,set]=useState(cuts.breaks.join(', '));
  const [error,warn]=useState('');
  function apply(){
    try{change(customBreaks(text));warn('');}
    catch(e){warn(errorMessage(e));}
  }
  return <>
    <label>Breaks<input type="text" value={text} aria-label={label+' custom breaks'}
      style={{width:130,padding:'5px 8px',border:'1px solid #bdccd6',borderRadius:5}}
      onChange={e=>{set(e.target.value);warn('');}}
      onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();apply();}}}/></label>
    <button type="button" aria-label={'Apply '+label} onClick={apply}>Apply</button>
    {error&&<span className="m20-error" role="alert">{error}</span>}
  </>;
}

export function OutlierControls({labels,names,columns,onSelect,axes}: {
  labels: string[];
  names: string[];
  columns: Record<string, number[]>;
  onSelect: SelectSlots;
  axes: import('./plot-options.ts').Axis[];
}){
  const t=usePlotText();
  const outliers=useMemo(()=>plotOutliers(names.map(name=>columns[name]),axes),[names,columns,axes]);
  return <div className="m20-legend" aria-label={t('Values outside two standard deviations')}>
    {names.map((field,i)=><React.Fragment key={field}>
      {(['low','high'] as const).map((side,j)=>{
        const slots=outliers[i][side];
        return <button key={side} data-pcp-outliers={field+'-'+side} data-count={slots.length} disabled={!slots.length}
          onClick={e=>onSelect(slots,e.shiftKey?'add':e.altKey?'subtract':e.ctrlKey||e.metaKey?'toggle':'replace')}>
          {labels?.[i]??field} {j?'> +2':'< −2'}σ · {slots.length}
        </button>;
      })}
    </React.Fragment>)}
  </div>;
}
