import type {RegionData, RegionFit} from './SpatialClustering.tsx';
import type {SelectSlots} from './types.ts';
import React,{useState} from 'react';
import {Regions,swatch} from './Advanced.tsx';

type CoordinateWeightsResult = RegionFit & {
  scaled: RegionFit & {scales: number[]; rawRatio: number};
};

type CoordinateWeightsGroupItem = {
  slots: number[];
};


const fmt=(x: number)=>x.toFixed(6);
const mode=(e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>)=>e.shiftKey?'add':e.metaKey||e.ctrlKey?'toggle':'replace';

export function CoordinateWeights({data,result,selected,onSelect,onPreview,onCancel,unit,show,view}: {
  data: RegionData;
  result: CoordinateWeightsResult;
  selected: number[];
  onSelect?: SelectSlots;
  onPreview?: SelectSlots;
  onCancel?: () => void;
  unit: string;
  show: (value: number) => void;
  view: number;
}){
  const active=new Set(selected),z=result.scaled;
  const [origin,set]=useState(0);
  const slots=result.groups[origin].slots;
  const related=z.groups.map((g: CoordinateWeightsGroupItem)=>g.slots.filter((i: number)=>result.values[i]===origin+1));
  const match=related.reduce((best: number,g: number[],i: number)=>g.length>related[best].length?i:best,0);
  return <section data-scales="" data-sd={z.scales.join(',')}>
    <h3>Centroids · Raw and Standardize (Z)</h3>
    <p>Standard deviation · X {z.scales[0].toFixed(1)} {unit} · Y {z.scales[1].toFixed(1)} {unit}.
      Standardizing each axis gives them equal variance and changes the distance between places.</p>
    <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:10}}>
      {[result,z].map((r,j)=><div key={j} data-scale-map={j} data-ratio={r.metrics.betweenRatio} data-max={Math.max(...r.metrics.sizes)}>
        <strong>{j?'Standardize (Z)':'Raw'} · BSS / TSS {fmt(r.metrics.betweenRatio)}</strong>
        <Regions values={r.values} selected={active} {...{data,onSelect,onPreview,onCancel,mode}}/>
        <div className="top21">
          {r.groups.map((g: CoordinateWeightsGroupItem,k: number)=><button key={k} type="button" data-scale-group={k} style={{borderLeft:'4px solid '+swatch(k)}}
            onClick={()=>{if(!j)set(k);onSelect?.(g.slots,'replace')}}>{k+1} ({g.slots.length})</button>)}
        </div>
      </div>)}
    </div>
    <p data-raw-ratio={z.rawRatio}>On the same raw coordinates, the standardized partition explains {fmt(z.rawRatio)} of the variation.
      Cluster IDs are local to each solution.</p>
    <div className="top21">
      <label>Raw cluster <select data-origin99="" value={origin} onChange={e=>set(+e.target.value)}>
        {result.groups.map((g: CoordinateWeightsGroupItem,i: number)=><option key={i} value={i}>{i+1} ({g.slots.length})</option>)}
      </select></label>
      <strong>Shared members with Z clusters</strong>
      {related.map((part: number[],i: number)=>part.length>0&&<button type="button" data-shared={i} data-members={part.length}
        aria-pressed={match===i} key={i} onClick={()=>onSelect?.(part,'replace')}>Z {i+1} · {part.length}/{slots.length}</button>)}
    </div>
    <h3>Inspect and save a solution</h3>
    <div className="top21">{['Raw','Standardize (Z)'].map((label,k)=><button type="button" data-scale-view={k}
        key={k} aria-pressed={k===view} onClick={()=>show(k)}>{label}</button>)}</div>
  </section>;
}
