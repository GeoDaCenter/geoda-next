import {errorMessage} from './errorMessage.ts';
import type {SelectSlots} from './types.ts';
import {usePlotText} from './locale.tsx';
import React,{useMemo,useState} from 'react';

type HistogramComparisonMatrix = HistogramComparisonResult['matrix'];

type HistogramComparisonResult = import('./WeightsManager.tsx').WeightsManagerResult;

type HistogramComparisonCompare = {
  base: HistogramComparisonResult;
  other?: HistogramComparisonResult;
  busy?: boolean;
  error?: string;
};

type HistogramComparisonOther = HistogramComparisonResult;


const label=(k: string)=>k.slice(0,1).toUpperCase()+k.slice(1);
const fmt=(n: number)=>n.toLocaleString('en-US',{maximumFractionDigits:2});

function summary(matrix: HistogramComparisonMatrix){
  const frequency=new Map(),sparse: number[]=[];
  matrix.neighbors.forEach((row: number[],i: number)=>{
    const k=row.length;
    frequency.set(k,(frequency.get(k)||0)+1);
    if(k<=1)sparse.push(i);
  });
  let peak=0;
  for(const n of frequency.values())peak=Math.max(peak,n);
  const modes=Array.from(frequency.keys()).filter(k=>frequency.get(k)===peak).sort((a,b)=>a-b);
  return {sparse,modes};
}

function Stats({result,onSelect,compact}: { result: HistogramComparisonResult; onSelect: SelectSlots; compact: boolean }){
  const t=usePlotText();
  const {matrix,entry}=result;
  const s=entry.summary;
  const {sparse,modes}=useMemo(()=>summary(matrix),[matrix]);
  return <div className={compact?'wm-row':undefined} data-stats108={JSON.stringify([s.n,s.min,s.max,s.mean,s.median,s.density,modes])}
    style={{fontSize:12,fontVariantNumeric:'tabular-nums',lineHeight:1.6}}>
    {!compact&&<div>{fmt(s.n)} {t('observations')} · {t('Min')} {s.min} · {t('Max')} {s.max} · {t('Mean')} <b>{fmt(s.mean)}</b></div>}
    <div>{!compact&&<>{t('Median')} {fmt(s.median)} · </>}{t('Mode')} {modes.slice(0,8).join(', ')}{modes.length>8?'…':''} · {fmt(s.density)}% {t('non-zero')}</div>
    <button type="button" data-sparse108={sparse.length} disabled={!sparse.length}
      onClick={()=>onSelect(sparse,'replace')}>{t('0 or 1 neighbor')} · {fmt(sparse.length)}</button>
  </div>;
}

function Difference({pair,selected,onSelect}: { pair: HistogramComparisonResult[]; selected: number[]; onSelect: SelectSlots }){
  const t=usePlotText();
  const [rook,queen]=pair.map(p=>p.matrix.neighbors);
  const changed=useMemo(()=>rook.flatMap((row: number[],i: number)=>row.length===queen[i].length?[]:[i]),[rook,queen]);
  const cells=new Map();
  for(const i of selected){
    const key=rook[i].length+' / '+queen[i].length;
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push(i);
  }
  const counts=[...cells].sort((a,b)=>b[1].length-a[1].length);
  return <section style={{display:'grid',gap:5}}>
    <div className="wm-row">
      <button type="button" id="diff108" disabled={!changed.length} onClick={()=>onSelect(changed,'replace')}>
        {t('Different neighbor counts')} · {fmt(changed.length)}
      </button>
      <small>{t('Queen includes shared corners. Rook requires a shared edge.')}</small>
    </div>
    {counts.length>0&&<div className="wm-row" style={{maxHeight:104,overflowY:'auto'}}>
      <b>{t('Selected')} · Rook / Queen</b>
      {counts.map(([label,slots])=><button type="button" key={label} data-pair108={label} data-count={slots.length}
        onClick={()=>onSelect(slots,'replace')}>{label} · {fmt(slots.length)}</button>)}
    </div>}
  </section>;
}

// Compute the second histogram on demand, sharing only the selection.
// Previewing a second rule must not change the project's active weights.
export function HistogramComparison({Chart,query,canPreview,standalone,result,selected,onSelect,onPreview,onCancel,stats,show,axes,barColor,intervals,context,paper}: {
  Chart:React.ComponentType<import('./ConnectivityHistogram.tsx').HistogramProps>;
  canPreview:boolean;standalone:boolean;show:(enabled:boolean)=>void;
} & import('./ConnectivityHistogram.tsx').HistogramProps){
  const t=usePlotText();
  const [compare,set]=useState<HistogramComparisonCompare | null>(null);
  const {entry}=result;
  const paired=compare?.base===result;
  const other=paired?compare.other:null;
  const graphs=other?(entry.kind==='rook'?[result,other]:[other,result]):[result];
  const canCompare=canPreview&&['rook','queen'].includes(entry.kind)&&entry.params.order===1;
  async function toggle(){
    if(other){set(null);return;}
    set({base:result,busy:true});
    try{
      const kind=entry.kind==='rook'?'queen':'rook';
      const other=await query({action:'preview',name:label(kind)+' preview',id:entry.id,params:entry.params,kind}) as HistogramComparisonOther;
      if(other.ids.length!==result.ids.length||other.ids.some((v: string,i: number)=>v!==result.ids[i]))throw Error('Record order changed.');
      set({base:result,other});
    }catch(e){set({base:result,error:errorMessage(e)});}
  }
  return <>
    <div className="wm-row">
      <label><input type="checkbox" id="stats108" checked={stats}
        onChange={e=>show(e.target.checked)}/> {t("Display Statistics")}</label>
      {canCompare&&<button type="button" id="compare108" aria-pressed={!!other} disabled={paired&&!!compare?.busy}
        onClick={toggle}>{t(paired&&compare.busy?'Comparing…':'Compare Rook and Queen')}</button>}
    </div>
    {paired&&compare.error&&<div role="alert">{compare.error}</div>}
    <div style={{flex:1,display:'grid',gap:10,minHeight:'fit-content',
      ...(standalone&&!other&&{display:'flex',minHeight:0}),
      gridTemplateColumns:'repeat(auto-fit,minmax(min(248px,100%),1fr))'}}>
      {graphs.map(graph=><div key={graph.entry.kind} data-chart108={graph.entry.kind}
        style={{display:'flex',flexDirection:'column',minWidth:0,marginBottom:3,gap:4,...(standalone&&{flex:1,minHeight:0})}}>
        {other&&<b>{label(graph.entry.kind)} · {t(graph===result?'current':'comparison')}</b>}
        <Chart {...{query,stats,selected,onSelect,onPreview,onCancel,axes,barColor,intervals,context}}
          paper={graph===result?paper:null} result={graph}/>
        {stats&&<Stats result={graph} onSelect={onSelect} compact={standalone&&graph===result}/>}
      </div>)}
    </div>
    {other&&<Difference pair={graphs} {...{selected,onSelect}}/>}
  </>;
}
