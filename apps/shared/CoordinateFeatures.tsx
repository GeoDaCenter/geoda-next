import type {RegionData, RegionFit} from './SpatialClustering.tsx';
import type {SelectSlots} from './types.ts';
import React from 'react';
import {Regions} from './Advanced.tsx';

type FeatureWeights = RegionFit & {coordinateShare: number; byField: number[]; attributeRatio: number};
type CoordinateFeaturesFits = Record<string, FeatureWeights>;


const fmt=(v: number)=>v.toFixed(6);
const labels={attributes:'Attributes',x:'+ X',y:'+ Y',xy:'+ X and Y'};
const mode=(e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>)=>e.shiftKey?'add':e.metaKey||e.ctrlKey?'toggle':'replace';

export function CoordinateFeatures({fits,axis,change,data,selected,onSelect,onPreview,onCancel}: {
  fits: CoordinateFeaturesFits;
  axis: string;
  change: (value: string) => void;
  data: RegionData;
  selected: number[];
  onSelect?: SelectSlots;
  onPreview?: SelectSlots;
  onCancel?: () => void;
}){
  const compare=fits[axis],baseline=fits.attributes,p=baseline.statistics.fields.length;
  const split=(f: FeatureWeights)=>f.metrics.components.flatMap((v: number,i: number)=>v>1?f.groups[i].slots:[]);
  const active=new Set(selected);
  const chart=(f: FeatureWeights,label: string)=><div>
    <strong>{label}</strong> · {fmt(f.attributeRatio)}
    <Regions {...{data,values:f.values,selected:active,onSelect,onPreview,onCancel,mode}}/>
  </div>;
  return <section data-profiles127="">
    <h3>Coordinates as features</h3>
    <p>Adding coordinates changes total SS. Compare the same {p} attributes in the fourth column.
      Select a row to update the map and the result saved below.</p>
    <div style={{overflowX:'auto'}}>
      <table><thead><tr><th>Inputs</th><th>XY share of TSS</th><th>Input fit</th>
        <th>Attribute fit</th><th>Components</th></tr></thead>
        <tbody>{Object.keys(labels).map(key=>{
          const f=fits[key],count=f.metrics.components.reduce((a: number,b: number)=>a+b,0);
          return <tr key={key} data-profile127={key}
            style={axis===key?{background:'#e2f3f3'}:undefined}>
            <td><button type="button" aria-pressed={axis===key} onClick={()=>change(key)}>{labels[key as keyof typeof labels]}</button></td>
            <td>{(100*f.coordinateShare).toFixed(2)}%</td>
            <td>{fmt(f.metrics.betweenRatio)}</td>
            <td>{fmt(f.attributeRatio)}</td><td>{count}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    <p>Each standardized variable contributes the same total SS. Fit is the fraction explained by the partition.
      More components than clusters indicates a fragmented solution.</p>
    <button type="button" data-parts127={split(compare as FeatureWeights).length} disabled={!split(compare as FeatureWeights).length}
      onClick={()=>onSelect?.(split(compare as FeatureWeights),'replace')}>Select members of split clusters · {split(compare as FeatureWeights).length}</button>
    <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(195px,1fr))',gap:6,overflowX:'auto'}}>
      {chart(baseline,'Attributes only')}{chart(compare as FeatureWeights,labels[axis as keyof typeof labels])}
    </div>
    <details data-fragments127="">
      <summary>Fragmentation by cluster · components / members</summary>
      <table><thead><tr><th>Cluster</th><th>Components</th><th>Members</th><th>Ratio</th></tr></thead>
        <tbody>{compare.groups.map(({slots}: { slots: number[] },i: number)=>{
          const n=compare.metrics.components[i];
          return <tr key={i}><td><button type="button" data-group127={i+1}
            onClick={()=>onSelect?.(slots,'replace')}>C{i+1}</button></td>
            <td>{n}</td><td>{slots.length}</td><td>{(n/slots.length).toFixed(3)}</td></tr>;
        })}</tbody>
      </table>
    </details>
    <details>
      <summary>Fit on each variable</summary>
      <table><thead><tr><th>Variable</th><th>Attributes only</th><th>Current solution</th></tr></thead>
        <tbody>{fits.xy.statistics.fields.map((field: string,i: number)=><tr key={i}>
          <td>{field}</td><td>{fmt(baseline.byField[i])}</td><td>{fmt(compare.byField[i])}</td>
        </tr>)}</tbody>
      </table>
    </details>
  </section>;
}
