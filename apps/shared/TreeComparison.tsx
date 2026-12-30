import type {StudyGeometry} from './types.ts';
import type {AdvancedMapStyle} from './Advanced.tsx';
import {errorMessage} from './errorMessage.ts';
import type {StudyData, SelectSlots, RunModel} from './types.ts';
import {usePlotText} from './locale.tsx';
import React,{useState} from 'react';
import {Regions} from './Advanced.tsx';
import {counterpartTree,compareTreeCuts,treeEdgeId} from './tree-comparison.ts';

type TreeComparisonResult = TreeComparisonFit & {
  statistics: {fields: string[]};
  n: number;
  k: number;
};

type TreeComparisonOptions = AdvancedMapStyle & {
  method: string;
  bound: number;
  minSize: number;
  k: number;
  linkage: string;
};

type TreeComparisonData = StudyData & {
  geometry: StudyGeometry[];
};

type TreeComparisonPair = {
  cuts: ReturnType<typeof compareTreeCuts>;
  common: Set<string>;
  other: TreeComparisonFit;
};

type TreeComparisonFit = {
  k: number;
  metrics: {sizes: number[]; betweenRatio: number};
  edges: number[][];
  values: number[];
};


const mode=(e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>)=>e.shiftKey?'add':e.metaKey||e.ctrlKey?'toggle':'replace';

export function TreeComparison({result:r,options:o,onCompare,Overlay,data,run,selected,onSelect,onPreview,onCancel}: {
  result: TreeComparisonResult;
  options: TreeComparisonOptions;
  onCompare: (enabled: boolean) => void;
  Overlay: typeof import('./RegionalClustering.tsx').TreeOverlay;
  data: TreeComparisonData;
  run?: RunModel;
  selected: number[];
  onSelect?: SelectSlots;
  onPreview?: SelectSlots;
  onCancel?: () => void;
}){
  const t=usePlotText(),[alternate,switchMap]=useState(false);
  const [pair,view]=useState<TreeComparisonPair | null>(null),[busy,wait]=useState(false),[error,fail]=useState('');
  if(!o||o.method!=='redcap'||o.bound>0||o.minSize>1||o.k>20||r.n>512||r.k!==o.k)return null;
  const name=o.linkage==='first'?'SKATER':'SCHC';
  async function compare(){
    if(pair){view(null);onCompare(false);switchMap(false);return}
    wait(true);fail('');
    try{
      const other=await run!(counterpartTree(o,r.statistics.fields)) as TreeComparisonFit;
      const cuts=compareTreeCuts(r,other);
      const common=new Set(cuts.common.map(([i,j])=>treeEdgeId(i,j)));
      view({other,cuts,common});onCompare(true);
    }catch(e){fail(errorMessage(e))}finally{wait(false)}
  }
  function panel(title: string,fit: TreeComparisonFit){
    return <section key={title} hidden={alternate!==(fit!==r)} data-counts={fit.metrics.sizes.join(',')} data-tree123={title} data-fit={fit.metrics.betweenRatio}>
      <strong>{title}</strong> · {fit.metrics.betweenRatio.toFixed(6)}
      <Regions mapStyle={o} {...{data,values:fit.values,selected:new Set(selected),onSelect,onPreview,onCancel,mode}}>
        <Overlay result={fit} geometry={data.geometry} complete={true} cuts={pair!.common}/>
      </Regions>
    </section>;
  }
  return <section>
    <button type="button" data-compare123="" aria-expanded={!!pair} disabled={busy} onClick={compare}>
      {busy?t('Computing…'):pair?t('Hide tree comparison'):t('Compare cuts with')+' '+name}
    </button>
    {error&&<p role="alert">{error}</p>}
    {pair&&<section data-common123={pair.cuts.common.length}>
      <div className="top21">{['REDCAP',name].map((method,i)=>
        <button key={method} type="button" data-cut-method={method} aria-pressed={alternate===!!i} onClick={()=>switchMap(!!i)}>{method}</button>)}
        <small>{r.n-1} {t('shared tree edges')} · {r.k-1} {t('cuts per partition')}</small>
      </div>
      <p>{t(name==='SCHC'?'SCHC reverses the last merges. REDCAP splits the tree by reduction in within SS.':
          'First-order single linkage uses the same minimum spanning tree and pruning rule as SKATER.')}</p>
      <p>{t('Green marks shared cuts. Red marks cuts unique to the displayed method.')}</p>
      {panel('REDCAP',r)}{panel(name,pair.other)}
      <div className="top21">
        <button type="button" data-match123="" disabled={!pair.cuts.matching.length}
          onClick={()=>onSelect?.(pair.cuts.matching,'replace')}>{t('Select shared cut endpoints')} · {pair.cuts.matching.length}</button>
        <button type="button" data-differ123="" disabled={!pair.cuts.different.length}
          onClick={()=>onSelect?.(pair.cuts.different,'replace')}>{t('Select other endpoints')} · {pair.cuts.different.length}</button>
      </div>
      <details>
        <summary>{t('Cut edges by observation ID')}</summary>
        {([[pair.cuts.common,'Both'],[pair.cuts.red,'REDCAP only'],[pair.cuts.alternative,name+' only']] as const).map(([ids,label])=>
          <div key={label}><p>{t(label)} · {ids.length}</p>
            {ids.map(([i,j]: number[])=><button type="button" key={i+'-'+j}
              onClick={()=>onSelect?.([i,j],'replace')}>{data.keys[i]} ↔ {data.keys[j]}</button>)}
          </div>)}
      </details>
    </section>}
  </section>;
}
