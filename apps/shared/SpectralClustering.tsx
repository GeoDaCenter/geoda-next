import type {LegacyRecord, StudyData, SelectSlots, RunModel} from './types.ts';
import React, {useState} from 'react';
import {SpectralMethods} from './SpectralMethods.tsx';
import {SaveHierarchy} from './HierarchicalClustering.tsx';

import {usePlotText} from './locale.tsx';
import {affinityChoices} from './spectralOptions.ts';
export {affinityChoices};
export const isSpirals=(data: StudyData)=>data.keys.length===300 && ['x','y','cl'].every(k=>Object.hasOwn(data.columns,k));
export const spiralDefaults=(base: LegacyRecord)=>({...base,k:2,neighbors:3,sigma:.707107,iterations:300});
export function SpectralChoices({spirals,params,fields,rows,change}: {
  spirals: boolean;
  params: Record<string,string|number>;
  fields: string[];
  rows: number;
  change: (value: Record<string,string|number>) => void;
}){
  const t=usePlotText();
  const key=params.affinity==='gaussian'?'sigma':'neighbors';
  const values=affinityChoices(rows,fields.length)[key];
  return <section>
    <p>{t(key==='sigma'?'Suggested Gaussian σ':'Suggested neighbor counts')}</p>
    <div style={{display:'flex',flexWrap:'wrap',gap:4,marginBottom:10}}>
      {[...values,...(spirals && key==='sigma'?[.08,.07]:[])].map(v=>
        <button type="button" key={v} data-affinity-value={v} aria-pressed={+params[key]===v}
          onClick={()=>change({[key]:v})}>{v}</button>)}
    </div>
    {spirals && <p>{t('Spirals · Compare K-NN and Mutual K-NN with 3 neighbors. Then compare Gaussian σ = 0.707107 and 0.08.')}</p>}
  </section>
}

export function crossTab(truth: number[],labels: number[],k: number){
  const groups=new Map();
  const counts=new Array(k).fill(0);
  labels.forEach((g,i)=>{
    const v=truth[i];
    if(!groups.has(v))groups.set(v,Array.from({length:k},()=>[]));
    groups.get(v)[g-1].push(i);
    counts[g-1]++;
  });
  const pairs=(n: number)=>n*(n-1)/2;
  const rows=[...groups.entries()];
  let cells=0,expectedRows=0;
  for(const [,row] of rows){
    expectedRows+=pairs(row.reduce((s: number,c: number[])=>s+c.length,0));
    for(const slots of row)cells+=pairs(slots.length);
  }
  const expectedCols=counts.reduce((s,n)=>s+pairs(n),0);
  const expected=expectedRows*expectedCols/pairs(labels.length);
  const max=(expectedRows+expectedCols)/2;
  return {rows,ari:max===expected?1:(cells-expected)/(max-expected)};
}
function Comparison({data,result:r,onSelect,selected}: {
  data: StudyData;
  result: SpectralClusteringResult;
  onSelect: SelectSlots;
  selected: Set<number>;
}){
  const t=usePlotText();
  const [field,choose]=useState(()=>isSpirals(data)?'cl':'');
  const k=r.groups.length;
  const truth=data.columns[field];
  let error='';
  if (truth) {
    const distinct=new Set();
    for(const v of truth){
      if(!Number.isFinite(v)){error='Choose a complete classification.'; break;}
      distinct.add(v);
      if(distinct.size>32){error='Choose a field with at most 32 classes.';break;}
    }
  }
  const table=truth&&!error?crossTab(truth,r.values,k):null;
  return <div style={{overflowX:'auto'}}>
    <label>{t('Compare with')}
      <select value={field} onChange={e=>choose(e.target.value)}>
        <option value="">{t('No reference')}</option>
        {Object.keys(data.columns).map(c=><option key={c}>{c}</option>)}
      </select>
    </label>
    {error && <p role="alert">{error}</p>}
    {table && <>
      <p>{t('Adjusted Rand index')} · <strong data-spectral-ari="">{table.ari.toFixed(6)}</strong></p>
      <table>
        <thead><tr><th>{field}</th>{r.groups.map((_: unknown,i: number)=><th key={i}>C{i+1}</th>)}</tr></thead>
        <tbody>{table.rows.map(([name,cells])=><tr key={name}>
          <th>{name}</th>
          {cells.map((slots: number[],i: number)=><td key={i}><button type="button" disabled={!slots.length}
            data-spectral-cell={name+'-'+(i+1)} onClick={()=>onSelect(slots,'replace')}>
            {selected.size?slots.filter((id)=>selected.has(id)).length+' / ':''}{slots.length}
          </button></td>)}
        </tr>)}</tbody>
      </table>
    </>}
  </div>;
}

import {SpectralGraph48} from './ClusterDiagnostics.tsx';
import {SpectralModes} from './SpectralModes.tsx';


export type SpectralClusteringResult = React.ComponentProps<typeof SpectralModes>['result'] &
  React.ComponentProps<typeof SpectralGraph48>['result'] & {
    groups: {slots: number[]}[];
    statistics: {
      edges: number;
      fields: string[];
      centers: number[][];
      groups: number[];
      components: number;
      ratio: number;
      within: number;
      between: number;
      total: number;
    };
    values: number[];
  };

export function SpectralSummary({data,result:r,run,onSelect,selected,params,output}: {
  data: StudyData;
  result: SpectralClusteringResult;
  run: RunModel;
  onSelect: SelectSlots;
  selected: Set<number>;
  params: Record<string,string|number>;
  output: [string, (value: string) => void];
}){
  const t=usePlotText();
  const s=r.statistics;
  const fmt=(v: number)=>v.toFixed(6);
  return <section>
    <SpectralMethods {...{data,result:r,params,run,onSelect,selected}}
      agreement={isSpirals(data)?labels=>crossTab(data.columns.cl,labels,2).ari:undefined}/>
    {r.modes&&<SpectralModes {...{data,result:r,run,onSelect,selected}}/>}
    {r.graphRow&&<SpectralGraph48 result={r} keys={data.keys} onSelect={onSelect}/>}
    <SaveHierarchy {...{data,run,output}} result={{labels:r.values,model:'spectral'}}/>
    <p>{s.edges.toLocaleString()} {t('affinity edges')} · {s.components} {t('connected components excluding isolates')}</p>
    {s.components>r.groups.length && <p role="status" data-spectral-degenerate="">
      {t('More components than clusters. The zero eigenvalue has multiplicity {n}, so assignments can vary across eigensolvers. Try increasing Neighbors.').replace('{n}',String(s.components))}
    </p>}
    <p>{t('Between / Total SS')} · <strong data-spectral-ratio="">{fmt(s.ratio)}</strong></p>
    <details open>
      <summary>{t('Cluster centers · transformed variables')}</summary>
      <p>{t('Within SS')} {fmt(s.within)}　{t('Between SS')} {fmt(s.between)}　{t('Total SS')} {fmt(s.total)}</p>
      <div style={{overflowX:'auto'}}>
        <table><thead><tr><th>{t('Cluster')}</th><th>{t('Within SS')}</th>{s.fields.map((name: string)=><th key={name}>{name}</th>)}</tr></thead>
          <tbody>{s.centers.map((row: number[],i: number)=><tr key={i}>
            <td><button type="button" onClick={()=>onSelect(r.groups[i].slots,'replace')}>C{i+1}</button></td>
            <td>{fmt(s.groups[i])}</td>{row.map((v: number,j)=><td key={j}>{fmt(v)}</td>)}
          </tr>)}</tbody>
        </table>
      </div>
    </details>
    <Comparison {...{data,result:r,onSelect,selected}}/>
  </section>;
}
