import type {LegacyRecord, StudyData, SelectSlots, RunModel} from './types.ts';
import {usePlotText} from './locale.tsx';
import React from 'react';
import {PamTrace48} from './ClusterDiagnostics.tsx';
import { SaveHierarchy } from './HierarchicalClustering.tsx';

export const pamDefaults=(sdoh: boolean)=>({
  method:'pam',centroid:sdoh?3435:0, initialization:'lab', seed:123456789
});
export const pamInput=(base: LegacyRecord,params: Partial<MedoidClusteringOptions>)=>({
  ...base,...(params.method==='classic'?{explain:true,seedRows:params.seedRows||[],fastSwap:'off'}:{}),
  ...(params.method==='clarans'?{}:{initialization:params.initialization}),
  ...(params.method==='clara'||params.method==='clarans'?{method:params.method,samples:+params.samples!,sampling:+params.sampling!,seed:params.seed}:{}),
  ...(params.method==='clara'?{keepMedoids:params.keepMedoids}:{}),
  ...(params.centroid?{centroid:params.centroid}:{}),
  ...(params.initialization==='lab'?{seed:params.seed}:{})
});
import {samplingDefaults} from './analysisViews.ts';


export type MedoidClusteringOptions = {
  seedRows: number[];
  method: string;
  centroid: number;
  samples: number;
  sampling: number;
  keepMedoids: boolean;
  initialization: string;
  seed: number;
};

type MedianDistances = {
  groupSS?: number[];
  groups: number[];
  betweenRatio?: number;
  ratio: number;
  within: number;
  total: number;
};

export type MedoidClusteringResult = {
  sampling: {scores: number[]; method: string; samples: number};
  metrics: {sizes: number[]};
  pamSteps: React.ComponentProps<typeof PamTrace48>['trace'];
  values: number[];
  distances: MedianDistances;
  medoids: number[];
  coordinatesOfMedoids: number[][];
};

export {samplingDefaults};
export function PamSettings({options:o,change,n,k,keys,fixed=true,onFixed}: {
  options: MedoidClusteringOptions;
  change: (value: MedoidClusteringOptions) => void;
  n: number;
  k: number;
  keys: string[];
  fixed?: boolean;
  onFixed: (enabled: boolean) => void;
}){
  const t=usePlotText();
  const clara=o.method==='clara',clarans=o.method==='clarans';
  const set=(patch: LegacyRecord)=>change({...o,...patch});
  return <section aria-label="K-Medoids settings">
    <label>{t('Input Variables')}
      <select aria-label="Input Variables" value={o.centroid} onChange={e=>set({centroid:+e.target.value})}>
        <option value={0}>{t('Table variables')}</option>
        <option value={3435}>{t('Centroids · Illinois East (ftUS)')}</option>
        <option value={32616}>{t('Centroids · UTM 16N (m)')}</option>
        <option value={3857}>{t('Centroids · Web Mercator (m)')}</option>
      </select>
    </label>
    {!!o.centroid && <p>X-Centroids · Y-Centroids<br/>EPSG {o.centroid}</p>}
    <label>{t('Method')}
      <select data-sample-method="" value={o.method} onChange={e=>set(e.target.value==='classic'?
          {method:'classic',initialization:'build',seedRows:[]}:samplingDefaults(e.target.value,n,k))}>
        {keys&&n<=32&&<option value="classic">{t('Classic PAM · Show steps')}</option>}
        <option value="pam">FastPAM</option><option value="clara">FastCLARA</option>
        <option value="clarans">FastCLARANS</option>
      </select>
    </label>
    {(clara||clarans)&&<>
      <label>{t(clara?'Number of Samples':'Number of Iterations')}
        <input data-samples="" type="number" min={1} max={100} required value={o.samples}
          onChange={e=>set({samples:e.target.value})}/>
      </label>
      <label>{t(clara?'Sample Size':'Sample Rate')}
        <input data-sampling="" type="number" min={clara?3*k:.000001} max={clara?n:1} step={clara?1:'any'}
          required value={o.sampling} onChange={e=>set({sampling:e.target.value})}/>
      </label>
      {clarans&&<p>{Math.ceil(+o.sampling*(n-k))} {t('neighbor retries per local search')}</p>}
    </>}
    {o.method==='classic'&&<>
      <p>Use textbook Manhattan or Euclidean distances and one swap per pass. Set at most 100 iterations. Leave IDs blank to use greedy BUILD.</p>
      <strong>Starting medoids · {o.seedRows.length} of {k}</strong>
      <div className="abar">{keys.map((key,i)=><button type="button" data-pam-id={key} key={key}
        aria-pressed={o.seedRows.includes(i)} style={o.seedRows.includes(i)?{background:'#006d71',color:'white'}:{}}
        disabled={!o.seedRows.includes(i)&&o.seedRows.length>=k}
        onClick={()=>set({seedRows:o.seedRows.includes(i)?o.seedRows.filter((v: number)=>v!==i):[...o.seedRows,i]})}>{key}</button>)}</div>
    </>}
    {o.method!=='classic'&&<label>
      <input data-keep-medoids="" type="checkbox" style={{width:'auto'}} disabled={!clara} checked={o.keepMedoids!==false}
        onChange={e=>set({keepMedoids:e.target.checked})}/> {t('Include Previous Medoids')}</label>}
    {o.method!=='classic'&&<label>{t('Initialization Method')}
      <select disabled={clarans} aria-label="Initialization Method" value={o.initialization} onChange={e=>set({initialization:e.target.value})}>
        <option value="lab">{t('LAB · linear approximation')}</option>
        <option value="build">{t('BUILD · greedy')}</option>
      </select>
    </label>}
    {(clara||clarans||o.initialization==='lab') && <label>
      <input type="checkbox" data-fixed-seed="" style={{width:16}} checked={fixed}
        onChange={e=>onFixed(e.target.checked)}/> {t('Use Specified Seed')}
      <input disabled={!fixed} data-medoid-seed="" type="number" min="0" max="4294967295" required value={o.seed} onChange={e=>set({seed:+e.target.value})}/>
    </label>}
  </section>;
}

export function DistanceSummary({d,sizes,labels,selected,onSelect,medoids,keys,points}: {
  d: MedianDistances;
  sizes: number[];
  labels: number[];
  selected: Set<number>;
  onSelect: SelectSlots;
  medoids?: number[];
  keys?: string[];
  points?: number[][];
}){
  const t=usePlotText();
  const f=(v: number)=>v.toFixed(6);
  return <section data-distances="">
    {d.betweenRatio!=null && <p>{t('Between / Total SS')} · <strong>{f(d.betweenRatio)}</strong></p>}
    <p>{t('Within / Total distance')} · <strong>{f(d.ratio)}</strong>　{f(d.within)} / {f(d.total)}</p>
    {medoids && <p>{t('Black marks identify medoids. Select a key to locate its representative or a cluster to highlight all members.')}</p>}
    <div style={{overflowX:'auto'}}>
      <table><thead><tr><th>{t('Cluster')}</th><th>{t('Count')}</th>{medoids && <th>{t('Medoid')}</th>}
        {points && <><th>X</th><th>Y</th></>}<th>{t('Distance')}</th><th>{t('Mean')}</th>
      </tr></thead><tbody>
        {sizes.map((n: number,i: number)=>{
          const slots=labels.flatMap((label: string | number,id: number)=>label===i+1?[id]:[]);
          return <tr key={i}>
            <td><button type="button" data-distance-group={i+1}
              onClick={()=>onSelect(slots,'replace')}>C{i+1}</button></td>
            <td>{selected.size?slots.filter((id: number)=>selected.has(id)).length+' / ':''}{n}</td>
            {medoids && <td><button type="button" data-medoid-slot={medoids[i]}
              onClick={()=>onSelect([medoids[i]],'replace')}>{keys![medoids[i]]}</button> <small data-medoid-row={medoids[i]+1}>#{medoids[i]+1}</small></td>}
            {points && points[i].map((v: number,j: number)=><td key={j}>{v.toFixed(2)}</td>)}
            <td>{f(d.groups[i])}</td><td>{f(d.groups[i]/n)}</td>
          </tr>
        })}
      </tbody></table>
    </div>
  </section>;
}
export function PamSummary({data,result:r,run,selected,onSelect,compute,output}: {
  data: StudyData;
  result: MedoidClusteringResult;
  run: RunModel;
  selected: Set<number>;
  onSelect: SelectSlots;
  compute: (event: React.MouseEvent<HTMLButtonElement>, slots: number[][]) => void;
  output: [string, (value: string) => void];
}){
  const t=usePlotText();
  return <>
    {r.pamSteps&&<PamTrace48 trace={r.pamSteps} keys={data.keys} {...{onSelect,compute}}/>}
    {r.sampling&&<details data-search-method={r.sampling.method}>
      <summary>{r.sampling.method==='clara'?'FastCLARA':'FastCLARANS'} · {r.sampling.samples} {t('searches')}</summary>
      {r.sampling.method==='clarans'&&<p>GeoDa’s search score excludes the proposed medoid’s own gain. Final cost and distances use all observations.</p>}
      <p>{t('Search scores')} · {r.sampling.scores.map((v: number)=>v.toFixed(6)).join(' · ')}</p>
    </details>}
    <SaveHierarchy {...{data,run,output}} result={{labels:r.values,model:'pam'}}/>
    <DistanceSummary d={r.distances} sizes={r.metrics.sizes} labels={r.values}
      medoids={r.medoids} points={r.coordinatesOfMedoids} keys={data.keys} {...{selected,onSelect}}/>
  </>;
}
