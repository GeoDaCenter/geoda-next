import type {MoranScatterPlotFit} from './MoranScatterPlot.tsx';
import type {LegacyRecord, SelectSlots, RunModel} from './types.ts';
import React,{useEffect,useMemo,useState} from 'react';

type EmpiricalBayesRatesSettings = React.ComponentProps<typeof import('./MoranScatterPlot.tsx').Panel>['settings'];

type EmpiricalBayesRatesResult = {
  save: [string, number[]];
  full: MoranScatterPlotFit;
};

type EmpiricalBayesRatesRandom = {
  z: number;
  p: number;
  mean: number;
  sd: number;
};

type EmpiricalBayesRatesPair = {
  panels: {full: MoranScatterPlotFit; random: EmpiricalBayesRatesRandom; extent: number[]; high: number[]}[];
  changed: number[];
  moments: {beta: number; alpha: number; n: number};
};

type EmpiricalBayesRatesRaw = {
  full: MoranScatterPlotFit;
  rateMoments: EmpiricalBayesRatesPair['moments'];
  random: EmpiricalBayesRatesRandom;
};

type EmpiricalBayesRatesAdjusted = {
  full: MoranScatterPlotFit;
  random: EmpiricalBayesRatesRandom;
};


function extent(v: number[]){
  let lo=Infinity,hi=-Infinity;
  for(const x of v)if(Number.isFinite(x)){lo=Math.min(x,lo);hi=Math.max(x,hi)}
  return [lo,hi];
}

const fmt=(v: number)=>Number.isFinite(v)?String(+v.toPrecision(6)):'—';
const move=(e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>)=>e.shiftKey?'add':e.altKey?'subtract':e.metaKey||e.ctrlKey?'toggle':'replace';

export function EmpiricalBayesRates({data,fields,name,run,settings,Panel,result,random,seed,permutations,
  selected,onSelect,onPreview,onCancel,probe}: {
  data: React.ComponentProps<typeof Panel>['data'];
  fields: string[];
  name: string;
  run: RunModel;
  settings: EmpiricalBayesRatesSettings;
  Panel: typeof import('./MoranScatterPlot.tsx').Panel;
  result: EmpiricalBayesRatesResult;
  random: EmpiricalBayesRatesRandom | null;
  seed: number;
  permutations: number;
  selected: number[];
  onSelect: SelectSlots;
  onPreview: SelectSlots;
  onCancel: () => void;
  probe: boolean;
}){
  const [pair,show]=useState<EmpiricalBayesRatesPair | null>(null),[error,warn]=useState('');
  const axes=useMemo(()=>{
    const raw=fields.join(' / ');
    return [raw,'EB · '+raw].map(x=>[x,'Lagged '+x]);
  },[fields]);
  const {lowess,span,iterations,delta}=settings;
  useEffect(()=>{
    let stale=false;
    async function compare(){
      const fit=(kind: string)=>run({model:'weights22',options:{action:'moran',name,
        params:{kind,fields,permutations,seed,lowess,span,iterations,delta}}});
      const raw=await fit('moranRaw') as EmpiricalBayesRatesRaw;
      if(stale)return;
      const adjusted=random?{full:result.full,random}:await fit('moranEB') as EmpiricalBayesRatesAdjusted;
      if(stale)return;
      const panels=[raw,adjusted].map(({full,random})=>({
        full,random,extent:extent(full.z),high:full.slots.filter((i: number)=>full.quadrant[i]===1)
      }));
      const changed=raw.full.slots.filter((i: number)=>raw.full.quadrant[i]!==adjusted.full.quadrant[i]);
      show({panels,changed,moments:raw.rateMoments});
    }
    compare().catch(e=>{if(!stale)warn(e.message)});
    return ()=>{stale=true};
  },[name,fields,run,permutations,seed,random,result.full,lowess,span,iterations,delta]);
  if(error)return <p role="alert">{error}</p>;
  if(!pair)return <p role="status">Comparing both rates with the same permutations…</p>;
  const {panels,changed,moments}=pair;
  const i=selected[0],sample=Number.isInteger(i)&&panels[0].full.quadrant[i]>0;
  const diagnostics={...moments,seed,permutations};
  return <div className="rates132" data-moments132={JSON.stringify(diagnostics)}>
    <style>{style}</style>
    <div className="xp-row">
      <b>{fields.join(' / ')}</b><span>{name==='@rook'?'Rook':name||'Queen'} · {permutations} permutations · seed {seed}</span>
      <button id="changed132" disabled={!changed.length} onClick={e=>onSelect(changed,move(e))}>
        Changed quadrant · {changed.length}
      </button>
      <small>{selected.length} selected</small>
    </div>
    <div className="rate-panels">
      {panels.map(({full,random,extent,high}: { full: LegacyRecord; random: EmpiricalBayesRatesRandom | null; extent:number[]; high: number[] },index: number)=>{
        const {p,z,mean,sd}=random!;
        return <section key={index} data-rate132={index?'eb':'raw'}
            data-summary132={JSON.stringify({p,z,mean,sd,extent,high:high.length})}>
          <header><b>{index?'EB standardized rate':'Crude rate'}</b>
          <button disabled={!high.length} onClick={e=>onSelect(high,move(e))}>High–High · {high.length}</button></header>
          <Panel panel="full" fit={full as MoranScatterPlotFit} axis={axes[index]} {...{settings,data,selected,onSelect,onPreview,onCancel,probe}}/>
          <div className="mor-summary"><span>Pseudo p = <b>{p}</b></span>
            <span>z = <b>{z?.toFixed(3)??'—'}</b></span>
            <span>X range {extent.map(x=>x.toFixed(2)).join(' to ')}</span>
          </div>
        </section>
      })}
    </div>
    <div className="rp-info">
      <span>Mean rate β = {fmt(moments.beta)}</span>
      <span>Estimated variance α = {fmt(moments.alpha)}</span>
      <span>n = {moments.n}</span>
      {moments.alpha<0&&<strong data-truncated132="">GeoDa sets negative α to zero before computing each standard error.</strong>}
    </div>
    <small>The EB value is (rate − β) / √(max(α, 0) + β / population). Both plots then standardize X.
      Save Results stores the EB value before the final standardization in MORAN_EB.</small>
    {sample&&<div className="rp-info" data-sample132={data.keys[i]}>
      <b>First selected · {String(data.keys[i])}</b>
      <span>Rate {fmt(data.columns[fields[0]][i]/data.columns[fields[1]][i])}</span>
      <span>EB {fmt(result.save[1][i])}</span><span>Standardized {fmt(result.full.z[i])}</span>
      <span>Spatial lag {fmt(result.full.lag[i])}</span>
    </div>}
  </div>
}

const style=`
.mor-root .mor-popup[aria-label="Compare Rates"]{width:min(944px,96%);box-sizing:border-box}
.rates132 .rate-panels{display:grid;grid-template-columns:repeat(2,minmax(245px,1fr));gap:12px;overflow:auto}
.rates132 .rate-panels section>header,.rates132 .rp-info{display:flex;gap:10px;flex-wrap:wrap;align-items:center;padding:6px}
.rates132 .rate-panels section>header{justify-content:space-between;background:#eef5f8;border-radius:6px}
.rates132 .mor-panel{height:clamp(207px,39vh,355px)}
.rates132 .rp-info{color:#25455e;font-size:12px}
.rates132 .rp-info strong{color:#87420d}
.rates132 small{font-size:12px;color:#476578}
`;
