import type {NeighborMatchConfig} from './NeighborMatch.tsx';
import type {SelectSlots, RunModel} from './types.ts';
import {LinkedLisa} from './MapWindow.tsx';
import React,{useState,useMemo} from 'react';
import {screen} from './local-inference.ts';
import {MatchKnnSettings} from './NeighborMatch.tsx';

type WeightsComparisonResult = {
  breaks: CrossPoint[];
  noColocation: boolean;
  fields: string[];
};

type CrossPoint = {
  at: number;
  k: number;
};

type WeightsComparisonKnn = NeighborMatchConfig & {
  k: number;
};

type WeightsComparisonReference = import('./local-inference.ts').LocalFit & {
  inference: {tested: number};
  labels: string[];
};


const weightTitle=(name: string,k?: unknown)=>name==='@knn'?k+' nearest neighbors':name==='@rook'?'Rook':name||'Queen';
const category=(result: WeightsComparisonResult)=>{
  const low=(x: CrossPoint)=>x.at<=x.k/2;
  const [x,y]=result.breaks;
  if(!result.noColocation)return low(x)?2:1;
  return low(x)?low(y)?2:3:low(y)?4:1;
};
const weightOptions=(names: string[])=>[...new Set(['','@rook','@knn',...names])];

export function WeightsComparison({Panel,run,name,weightNames,knn,execute,disabled,...props}: {
  Panel: typeof import('./LisaMaps.tsx').Panel;
  run: RunModel;
  name: string;
  weightNames: string[];
  knn: WeightsComparisonKnn;
  execute: (callback: () => void) => void;
  disabled: boolean;
  geo: React.ComponentProps<typeof Panel>['geo']; keys: string[]; selected: number[]; onSelect: SelectSlots; result: React.ComponentProps<typeof Panel>['result']; view:{cores:number[];cutoff:number;legends:React.ComponentProps<typeof Panel>['view']['legends']}; [attribute: string]: unknown;
}){
  const {result,view,onSelect}=props;
  const multi=result.fields.length>1&&!result.noColocation;
  const fields=multi?result.fields:[result.fields[0]];
  const label=multi?'Multivariate Local Geary':'Local Moran';
  const [weights,pick]=useState(name);
  const [geo,configure]=useState(knn);
  const [alpha,set]=useState(.01),[adjust,correct]=useState(multi);
  const [reference,accept]=useState<WeightsComparisonReference | null>(null),[code,select]=useState(multi?0:category(result));
  const standard=useMemo(()=>reference&&screen(reference,adjust?alpha/reference.inference.tested:alpha),[reference,alpha,adjust]);
  const groups=useMemo(()=>{
    if(!standard)return null;
    const q=view.cores,other=standard.cores.filter(i=>!code||standard.cluster[i]===code);
    const qa=new Set(q),ob=new Set(other);
    return {q,other,both:q.filter((i: number)=>ob.has(i)),only:q.filter((i: number)=>!ob.has(i)),rest:other.filter(i=>!qa.has(i))};
  },[view,standard,code]);
  function compare(){
    execute(async()=>{
      const {permutations,seed,ranges}=result;
      const params: Record<string,unknown>={kind:multi?'gearyMulti':'lisa26',fields,alpha,permutations,seed,ranges};
      if(weights==='@knn')params.knn=geo;
      const next=await run({model:'weights22',options:{name:weights==='@knn'?'':weights,action:'lisa',params}});
      accept(next as WeightsComparisonReference);
    });
  }
  return <section className="compare92">
    <style>{style}</style>
    <fieldset className="xp-row" disabled={disabled}>
      <strong>{label} · {fields.join(', ')}</strong>
      <label>Comparison weights
        <select id="weights92" value={weights} onChange={e=>{pick(e.target.value);accept(null)}}>
          {weightOptions(weightNames).map(k=><option key={k} value={k}>{k==='@knn'?'K-Nearest Neighbors…':weightTitle(k)}</option>)}
        </select>
      </label>
      {weights==='@knn'&&<MatchKnnSettings config={geo} prefix="comparison92" change={v=>{accept(null);configure(v as WeightsComparisonKnn)}}/>}
      <button id="compare92" className="lisa-main" onClick={compare}>Compare</button>
      {reference&&<>
        <label>Comparison α<select id="alpha92" value={alpha} onChange={e=>set(+e.target.value)}>
          {[.05,.01,.001,.0001,.00001].map(v=><option key={v}>{v}</option>)}
        </select></label>
        <label><input type="checkbox" id="adjust92" checked={adjust} onChange={e=>correct(e.target.checked)}/>Bonferroni</label>
        <label>Cluster type<select id="code92" value={code} onChange={e=>select(+e.target.value)}>
          {reference.labels.map((s: string,i: number)=><option key={i} value={i}>{i?s:'All significant'}</option>)}
        </select></label>
      </>}
    </fieldset>
    {reference&&<fieldset className="xp-row" disabled={disabled}>
      {Object.entries({q:'Quantile',other:code?reference.labels[code]:label,both:'Both',only:'Quantile only',rest:'Comparison only'}).map(([k,title])=>
        <button key={k} disabled={!groups![k as keyof NonNullable<typeof groups>].length} data-select92={k} data-n={groups![k as keyof NonNullable<typeof groups>].length}
          onClick={()=>onSelect(groups![k as keyof NonNullable<typeof groups>],'replace')}>{title} · {groups![k as keyof NonNullable<typeof groups>].length}</button>)}
      {standard!.floor>standard!.cutoff&&<span>Increase permutations to resolve this threshold.</span>}
    </fieldset>}
    <div className="lisa-work">
      <Panel {...props} type="significance" caption={'Quantile LISA · '+weightTitle(name,knn.k)+' · p ≤ '+view.cutoff}/>
      {standard&&<LinkedLisa role="continuous" {...props} result={reference} view={standard} type="cluster"
          caption={label+' · '+weightTitle(weights,geo.k)+' · p ≤ '+Number(standard.cutoff.toPrecision(5))}/>}
    </div>
  </section>
}
const style=`
.lisa-root .compare92{flex:1;display:flex;flex-direction:column;min-height:365px}
.lisa-root .compare92 fieldset{margin:3px 10px}
.lisa-root .compare92 .xp-row button{max-width:none}
.lisa-root .compare92 .xp-row button[data-select92=both]{color:#006561;background:#e1f3f4}
`;
