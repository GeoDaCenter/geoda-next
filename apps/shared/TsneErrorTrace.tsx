import {usePlotText} from './locale.tsx';
import React from 'react';

type TsneErrorTraceFrames = {
  iteration: number;
};


// Trace entries are pre-update KL estimates. Mark only sampled coordinates as
// seekable. Larger data sets intentionally keep fewer replay frames.
export function TsneErrorTrace({trace,frames,index,limit,seek,final}: {
  trace: {iteration:number;error:number}[];
  frames: TsneErrorTraceFrames[];
  index: number;
  limit: number;
  seek: (i: number) => void;
  final: number;
}){
  const t=usePlotText();
  const byIteration=new Map(frames.map((frame,i)=>[frame.iteration,i]));
  const active=trace.findIndex(v=>v.iteration===frames[index].iteration);
  const cost=trace[active]?.error;
  const low=Math.min(...trace.map(v=>v.error));
  const high=Math.max(...trace.map(v=>v.error));
  const log=low>0&&high>10*low;
  const scale=(v: number)=>log?Math.log(v):v;
  const x=(t: number)=>48+t/frames.at(-1)!.iteration*423;
  const y=(v: number)=>88-72*(scale(v)-scale(low))/(scale(high)-scale(low)||1);
  const fmt=(v: number)=>v.toPrecision(4);
  const progress=active>0?cost-trace[active-1].error:null;
  return <section aria-label={t('Iteration diagnostics')} style={{borderTop:'1px solid #cbdce6',marginTop:6}}>
    <p> {t('Iteration error')} <b data-active-error={cost}>{cost==null?t('No sample'):cost.toFixed(6)}</b> ·
      {progress!==null&&<> {t('Change')} <b>{progress>0?'+':''}{progress.toFixed(6)}</b> · </>}
       {t('Final cost')} <b data-final-cost={final}>{final.toFixed(6)}</b></p>
    <svg fill="currentColor" aria-label={t('Iteration errors over time')} viewBox="0 0 490 112" style={{width:'100%',maxHeight:145}}>
      <path d="M48 12V90H471" stroke="#a0b4c4" fill="none"/>
      <text textAnchor="end" x={44} y={19} fontSize={10}>{fmt(high)}</text>
      <text textAnchor="end" x={44} y={89} fontSize={10}>{fmt(low)}</text>
      <text x={48} y={105} fontSize={11}>0</text>
      <text textAnchor="middle" x={260} y={105} fontSize={11} fill="currentColor">{t('Iteration')}{log?' · '+t('logarithmic error scale'):''}</text>
      <text textAnchor="end" x={471} y={105} fontSize={11}>{frames.at(-1)!.iteration}</text>
      <polyline points={trace.map(t=>x(t.iteration)+','+y(t.error)).join(' ')} stroke="#027f80" strokeWidth={1.6} fill="none"/>
      <line x1={x(frames[index].iteration)} x2={x(frames[index].iteration)} y1={10} y2={89} stroke="#c45013" pointerEvents="none"/>
      {trace.map(({iteration,error}: { iteration: number; error: number },i)=>{
        const at=byIteration.get(iteration);
        const enabled=at!=null&&at<=limit;
        return <circle key={iteration} cx={x(iteration)} cy={y(error)} r={i===active?4:2}
          fill={i===active?'#dc5b1b':enabled?'#027f80':'#b4c4d2'} style={{cursor:enabled?'pointer':'default'}}
          onClick={enabled?()=>seek(at):undefined} data-error-pick={enabled?iteration:undefined}>
          <title>{t('Iteration')} {iteration} · {error.toFixed(6)}</title>
        </circle>;
      })}
    </svg>
    <small> {t('Errors are sampled before each update. The plot shows coordinates after the update. Final cost is evaluated on the completed fit.')} </small>
  </section>;
}
