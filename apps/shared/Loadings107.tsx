import type {PcaResult} from './modelResults.ts';
import type {SelectSlots} from './types.ts';
import React,{useState} from 'react';

const pc=(j: number)=>'PC'+(j+1);
import {usePlotText} from "./locale.tsx";


export function Loadings107({result:r,fields,count,setCount,signs,setSigns,locked,onSelect,standard}: {
  result: PcaResult;
  fields: string[];
  count: number;
  setCount: (value: number) => void;
  signs: number[];
  setSigns: (slots: number[]) => void;
  locked: boolean;
  onSelect: SelectSlots;
  standard: boolean;
}){
  const t=usePlotText();
  const fit=r.pca;
  const [threshold,edit]=useState('0.30');
  const [picked,focus]=useState(0);
  const j=Math.min(count-1,picked);
  const ids=Array.from({length:count},(_,i)=>i);
  const sign=(i: number)=>signs.includes(i+1)?-1:1;
  const flip=(i: number)=>setSigns(sign(i)<0?signs.filter(v=>v!==i+1):[...signs,i+1].sort((a,b)=>a-b));
  const score=j<2?r.coordinates.map((p: number[])=>p[j]):fit.remaining[j-2];
  const sd=Math.sqrt(fit.eigenvalues[j]);
  const high: number[]=[],low: number[]=[];
  score.forEach((value: number,i: number)=>{if(sign(j)*value>sd)high.push(i);else if(sign(j)*value< -sd)low.push(i)});
  const valid=threshold.trim()!==''&&+threshold>=0&&+threshold<=1;
  const strong=(v: number)=>valid&&Math.abs(v)>Number(threshold);
  const positive=fields.filter((_,i)=>strong(fit.loadings[j][i])&&sign(j)*fit.loadings[j][i]>0);
  const negative=fields.filter((_,i)=>strong(fit.loadings[j][i])&&sign(j)*fit.loadings[j][i]<0);
  return <section data-loading-grid={count} data-variance={fit.cumulative[count-1]}>
    <div className="abar">
      {standard&&fit.kaiser>0&&<button data-use-kaiser="" type="button" disabled={locked}
        onClick={()=>setCount(fit.kaiser)}>{t('Use Kaiser count')} · {fit.kaiser}</button>}
      <label>{t('Highlight')} |{t('Loading')}| &gt; <input type="number" min="0" max="1" step="0.01" data-loading-limit=""
        style={{width:80}} value={threshold} onChange={e=>edit(e.target.value)}/></label>
      {!valid&&<span role="alert">{t('Enter a cutoff from 0 to 1.')}</span>}
    </div>
    <p>{count} {t('components explain')} {(100*fit.cumulative[count-1]).toFixed(1)}% {t('of the variance. Select a column to inspect it. Reverse a column to change the direction of its scores and loadings.')}</p>
    <div style={{maxHeight:380,overflow:'auto'}}>
      <table aria-label={t('Compare signed PCA loadings')}><thead style={{position:'sticky',top:0,background:'light-dark(#f3f8fa,#202f40)',color:'light-dark(#173f5a,#e2edf8)'}}>
        <tr><th>{t('Variable')}</th>{ids.map(k=><th key={k}>
          <button type="button" data-loading-pc={k} aria-pressed={k===j} style={{borderBottom:k===j?'3px solid #137878':''}}
            onClick={()=>focus(k)}>{pc(k)}</button></th>)}</tr>
        <tr><th>{t('Reverse')}</th>{ids.map(k=><th key={k}><input type="checkbox" data-loading-flip={k}
          aria-label={t('Reverse')+' '+pc(k)} checked={sign(k)<0} disabled={locked} style={{width:16,minHeight:16}}
          onChange={()=>{flip(k);focus(k)}}/></th>)}</tr>
      </thead><tbody>{fields.map((name,i)=><tr key={name}><th>{name}</th>{ids.map(k=>{
        const v=sign(k)*fit.loadings[k][i];
        return <td key={k} data-loading={v} data-loading-cell={i+'-'+k} data-highlight={strong(v)}
          style={{fontVariantNumeric:'tabular-nums',fontWeight:strong(v)?700:400,
            background:strong(v)?v>0?'#21b68840':'#ff884440':'transparent'}}>{v.toFixed(4)}</td>;
      })}</tr>)}</tbody></table>
    </div>
    <div data-loading-focus={j}>
      <p><strong>{pc(j)} · {t('Positive')}</strong> {positive.join(', ')||'—'}<br/>
        <strong>{t('Negative')}</strong> {negative.join(', ')||'—'}</p>
      <div className="abar">
        <button type="button" data-tail="high" data-size={high.length} onClick={()=>onSelect(high,'replace')}>{t('Above +1 SD')} · {high.length}</button>
        <button type="button" data-tail="low" data-size={low.length} onClick={()=>onSelect(low,'replace')}>{t('Below −1 SD')} · {low.length}</button>
      </div>
    </div>
    <small>{t('Sign changes apply to this worksheet. Choose the worksheet signs when saving scores to the table. The variance and squared correlations stay the same.')}</small>
  </section>;
}
