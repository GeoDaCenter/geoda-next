import type {ClusterRelocationResult} from './ClusterRelocation.tsx';
import type {ClusterRestartsResult} from './ClusterRestarts.tsx';
import type {ElbowPoint} from './ElbowPlot.tsx';
import type {PartitionResult} from './modelResults.ts';
import type {LegacyRecord, StudyData, SelectSlots} from './types.ts';
import {usePlotText} from './locale.tsx';
import React from 'react';
import {ElbowPlot} from './ElbowPlot.tsx';
import {ClusterRestarts} from './ClusterRestarts.tsx';
import {RelocationSettings,ClusterRelocation} from './ClusterRelocation.tsx';
import {DistanceSummary} from './MedoidClustering.tsx';
import {describe,transforms,distances} from './HierarchicalClustering.tsx';

// Actual GeoDa sample names for the 16 SDOH indicators in Vol. 2 §6.3.
export const sdohFields='EP_MINRTY Ovr6514P EP_AGE17 EP_DISABL EP_NOHSDP EP_LIMENG EP_SNGPNT Pov14 EP_PCI Unemp14 EP_UNINSUR EP_CROWD EP_NOVEH ChldPvt14 HealthLit FORCLRISK'.split(' ');
import {partitionDefaults,populationFloor} from './clusterViews.ts';

export type PartitionSettingsData = ReturnType<typeof partitionDefaults> & {
  seedRows?: number[];
  explain?: boolean;
  randomArithmetic?: string;
  inspectStarts?: boolean;
};
export type PartitionClusteringResult = PartitionResult & {
  options: PartitionSettingsData;
  seed: number;
  bestSeed: number;
  accepted: number;
  starts: number;
  iterations: number;
  max_iterations: number;
  proportion?: number[];
  relocation?: ClusterRelocationResult['relocation'];
  initializations?: ClusterRestartsResult['initializations'];
  converged: boolean;
  elbow?: ElbowPoint[];
  clusterOrder?: number[];
};

type CenterReport = Pick<
  PartitionResult,
  | 'x'
  | 'centers'
  | 'sizes'
  | 'groups'
  | 'boundSums'
  | 'within'
  | 'between'
  | 'total'
  | 'ratio'
  | 'distances'
> & {
  medoids?: number[];
};
type ReportOptions = {boundField?: string; distance?: string; method?: string};
export type PartitionConfig = {
  options?: Partial<PartitionSettingsData> & {linkage?: string; legacy_ward?: boolean};
  x: string[];
  model: string;
  seed?: number;
};
type FitMetrics = {sizes: number[]; totalSS: number; withinSS: number; betweenRatio: number};
type FitSummary = {
  metrics: FitMetrics;
  statistics: {fields: string[]; rawCenters: number[][]; within: number[]};
};
export type ZoningResult = FitSummary & {
  groups: {slots: number[]}[];
  metrics: FitMetrics & {lowerSums?: number[]; upperSums?: number[]; initialSS: number};
  searchOptions: {
    weights: string;
    search: string;
    seed: number;
    starts: number;
    cooling: number;
    iterations: number;
    tabu: number;
    minSize: number;
    maxSize: number;
    transform: string;
    initialField: string;
    initialSchc: boolean;
    boundField: string;
    bound: number;
    upperField: string;
    upperBound: number;
  };
};
type RegionalResult = FitSummary & {requested: number; k: number; boundSums?: number[]};
type DensityResult = {
  metrics: Pick<FitMetrics, 'totalSS' | 'withinSS' | 'sizes'> & {fit: number};
  noise: number[];
  values: number[];
  groups: number[][];
  within: number[];
  originalCenters: number[][];
  radius: number;
  tiedEdges: number;
  tieOrder: string;
};
export type MedoidSpectralResult = {
  metrics: {sizes: number[]};
  medoids: number[];
  distances: NonNullable<PartitionResult['distances']> & FitMetrics & {groupSS: number[]};
  coordinatesOfMedoids?: number[][];
  statistics: CenterReport & {fields: string[]; originalCenters: number[][]};
};

type RegionalReportOptions = {
  bound: number;
  boundField: string;
  method: string;
  minSize: number;
  distance: string;
  transform: string;
};

export type RepairReportOptions = {
  transform: string;
  indicator: string;
  linkage?: string;
  method: string;
  distance: string;
  seed: number;
  neighbors: number;
  init: string;
  starts: number;
  iterations: number;
};

type RepairStep = FitSummary & {
  metrics: FitMetrics & {components: number[]};
  statistics: {sourceIds?: number[]};
};
type PartitionClusteringFit = RepairStep & {
  spatial: {
    before: RepairStep;
    bound?: {field: string; minimum: number; initial: number[]; final: number[]};
  };
};

export type DensityReportOptions = {
  minPts: number;
  method: string;
  minSize: number;
  selection: string;
  alpha: number;
  source: string;
  epsg: number | null;
  transform: string;
  distance: string;
};

export type MedoidSpectralReportOptions = {
  seedRows: number[];
  initialization: string;
  method: string;
  transform: string;
  distance: string;
  affinity: string;
  sigma: number;
  neighbors: number;
  init: string;
  starts: number;
  iterations: number;
  seed: number;
  samples: number;
  sampling: number;
  centroid: number;
};

export {partitionDefaults,populationFloor};
export function PartitionSettings({labelFor=v=>v,median,settings,change,names,data,fields,k}: {
  labelFor?: (field: string) => string;
  median: boolean;
  settings: PartitionSettingsData|null;
  change: (value: PartitionSettingsData) => void;
  names: string[];
  data: StudyData;
  fields: string[];
  k: number;
}){
  const t=usePlotText();
  const opts: PartitionSettingsData=settings||partitionDefaults(false,median);
  const [choosing,choose]=React.useState(false);
  const enabled=!!opts.boundField||choosing;
  const total=opts.boundField?populationFloor(data.columns[opts.boundField],100):0;
  const share=total>0?+(opts.bound/total*100).toFixed(6):0;
  const update=(patch: Partial<PartitionSettingsData>)=>change({...opts,...patch,...(patch.explain?{inspectStarts:false}:{})});
  const select=(field: "transform"|"init"|"distance",title: string,values: Record<string,string>)=><div>
    <span>{t(title)}</span>
    <select aria-label={title} disabled={field==='distance'||field==='init'&&(median||!!opts.explain)} data-kmeans-setting={field} value={opts[field]}
      onChange={e=>update({[field]:e.target.value})}>
      {Object.entries<string>(values).map(([k,v])=><option key={k} value={k}>{t(v)}</option>)}
    </select>
  </div>;
  function numeric(field: "bound"|"components"|"starts"|"iterations",title: string,min: number,max: number | undefined,step: number | 'any'=1){
    return <div><span>{t(title)}</span>
      <input aria-label={title} data-kmeans-setting={field} type="number" min={min} max={max}
        step={step} required disabled={field==='starts'&&!!opts.explain} value={opts[field]} onChange={e=>update({[field]:+e.target.value})}/>
    </div>
  }
  const checkStyle={display:'inline',width:16,marginRight:6,verticalAlign:'middle'};
  function bound(name: string){
    choose(false);
    update({boundField:name,bound:name?populationFloor(data.columns[name]):0,elbow:false});
  }
  return <section aria-label="Partition settings">
    {numeric('components','First principal components (0 = original variables)',0,Math.min(fields.length,data.keys.length-1))}
    {opts.components>0 && <p>{t('PCA uses all selected variables standardized as Z scores. Transformation applies to the resulting scores.')}</p>}
    {select('transform','Transformation',transforms)}
    {select('init','Initialization Method',{'kmeans++':'KMeans++',random:'Random'})}
    {numeric('starts','Initialization Re-runs',1,1000)}
    {numeric('iterations','Maximum Iterations',1,opts.explain?100:10000)}
    {select('distance','Distance Function',distances)}
    <div>
      <input type="checkbox" aria-label="Minimum Bound" disabled={!!opts.explain} style={checkStyle} checked={enabled}
        onChange={e=>{
          if(!e.target.checked)bound('');
          else if(names.includes('Pop2014')&&sdohFields.every(f=>names.includes(f)))bound('Pop2014');
          else {choose(true);update({elbow:false})}
        }}/>{t('Minimum Bound')}
    </div>
    {enabled&&<select required aria-label="Bound Variable" value={opts.boundField||''} onChange={e=>bound(e.target.value)}>
      <option value="" disabled>{t('Choose a bound variable')}</option>
      {names.map(v=><option key={v} value={v}>{labelFor(v)}</option>)}
    </select>}
    {opts.boundField && <>
      {numeric('bound','Minimum Sum',Number.EPSILON,undefined,'any')}
      <label>{t('Share of total')}
        <input type="range" data-bound-slider="" min="0" max="100" step="1" value={share}
          disabled={!(total>0)} onChange={e=>update({bound:total*+e.target.value/100})}/>
        <input type="number" data-bound-share="" min="0" max="100" step="any" value={share}
          disabled={!(total>0)} onChange={e=>update({bound:total*+e.target.value/100})}/> %
      </label>
    </>}
    <details className="partition-extra" open={!!(opts.explain||opts.elbow||opts.inspectStarts)}>
      <summary>{t(median?'Diagnostics':'Elbow plot and diagnostics')}</summary>
    {!median && <div><input type="checkbox" aria-label="Elbow plot" checked={opts.elbow} style={checkStyle}
      disabled={!!opts.explain || enabled || data.keys.length>5000} onChange={e=>update({elbow:e.target.checked,inspectStarts:false})}/>{t('Elbow plot')} · k = 1–{Math.min(20,data.keys.length)}</div>}
    {!median&&data.keys.length<=32&&<RelocationSettings {...{opts,update,k}} keys={data.keys}/>}
    {!opts.explain&&<>
      {opts.init==='random'&&<details>
        <summary>{t('Random initialization · compatibility')}</summary>
        <label>{t('Sampling arithmetic')}
          <select data-random-arithmetic="" value={opts.randomArithmetic||'fused'}
            onChange={e=>update({randomArithmetic:e.target.value})}>
            <option value="fused">GeoDa · Apple Silicon</option>
            <option value="split">{t('Separate multiply and add')}</option>
          </select>
        </label>
        <p>{t('Older results may use separate rounding when sampling group sizes. This can change the random allocation.')}</p>
      </details>}
      <div><input type="checkbox" aria-label="Inspect initialization re-runs" style={checkStyle}
        disabled={!!opts.elbow} checked={!!opts.inspectStarts&&!opts.elbow}
        onChange={e=>update({inspectStarts:e.target.checked})}/>{t('Inspect initialization re-runs')}</div>
      {opts.inspectStarts&&<p>{(data.keys.length*opts.starts).toLocaleString()} {t('of 200,000 row assignments. Each re-run can be compared with the fitted map.')}</p>}
    </>}
    {settings&&!opts.explain && <p>{t('Seed is the first restart index. To reproduce GeoDa’s seeded dialog, start at 1.')}</p>}
    {!settings && <p>{t('Using the original fast KMeans++ profile. Edit any setting above to use the configurable GeoDa search.')}</p>}
    </details>
  </section>
}

type OrderedPartition = PartitionResult & {clusterOrder?: number[]};

function isPartition(result: LegacyRecord): result is OrderedPartition {
  return typeof result.model==='string' && ['kmeans','kmedians','ward'].includes(result.model)
    && Array.isArray(result.labels) && Array.isArray(result.sizes);
}

export function moveCluster<R extends OrderedPartition>(r: R,from: number,to: number){
  if(from===to || from<0 || to<0 || from>=r.k || to>=r.k)return r;
  const order=r.sizes.map((_,i)=>i);
  order.splice(to,0,order.splice(from,1)[0]);
  return orderClusters(r,order);
}

// The model dialog also passes through regression fits, which have no order.
export function orderClusters<R extends OrderedPartition>(r: R,order?: number[]): R;
export function orderClusters(r: LegacyRecord,order?: number[]): LegacyRecord;
export function orderClusters(r: LegacyRecord,order?: number[]){
  if(!order || !isPartition(r))return r;
  const reorder = <T,>(values: T[]) => order.map(i=>values[i]);
  const updated: OrderedPartition = {
    ...r,
    clusterOrder:order.map(i=>r.clusterOrder?.[i]??i),
    labels:r.labels.map(i=>order.indexOf(i-1)+1),
    sizes:reorder(r.sizes),
    centers:reorder(r.centers),
    groups:reorder(r.groups),
  };
  if(r.boundSums)updated.boundSums=reorder(r.boundSums);
  if(r.distances)updated.distances={...r.distances,groups:reorder(r.distances.groups)};
  return updated;
}

function ElbowPanel({rows,k,onRefit}: { rows: ElbowPoint[]; k: number; onRefit?: (value: ElbowPoint) => void }){
  const [n,pick]=React.useState(Math.min(rows.length,k));
  const point=rows[n-1],before=rows[n-2];
  return <details open>
    <summary>Elbow plots</summary>
    <p>Inspect a point to see the gain from adding one cluster. The current map uses k = {k}.</p>
    <label>Inspect k
      <select aria-label="Inspect k" value={n} onChange={e=>pick(+e.target.value)}>
        {rows.map(({k}: ElbowPoint)=><option key={k}>{k}</option>)}
      </select>
    </label>
    {onRefit&&<button type="button" data-apply135="" disabled={n===k||n<2}
      onClick={()=>onRefit(point)}>Fit and show k = {n}</button>}
    <ElbowPlot rows={rows} current={n} pick={pick}/>
    <p data-elbow-k={n} data-elbow-wss={point.within} data-elbow-ratio={point.ratio}>
      Within SS {point.within.toFixed(3)} · Between / Total {(100*point.ratio).toFixed(2)}%
      {before&&<span data-elbow-gain={point.ratio-before.ratio}> · Change from k = {n-1} {((point.ratio-before.ratio)*100).toFixed(2)} percentage points</span>}
    </p>
    <Elbow rows={rows} current={n} pick={pick} metric="within" title="Within sum of squares"/>
    <Elbow rows={rows} current={n} pick={pick} metric="ratio" title="Between / Total"/>
  </details>
}

function Elbow({rows,metric,title,current,pick}: {
  rows: ElbowPoint[];
  metric: 'within'|'ratio';
  title: string;
  current: number;
  pick: (index: number) => void;
}){
  const values=rows.map(r=>r[metric]);
  const min=Math.min(...values),range=Math.max(...values)-min||1;
  const points=values.map((v,i)=>[26+448*i/(values.length-1),109-92*(v-min)/range]);
  return <div>
    <strong>{title}</strong>
    <svg viewBox="0 0 500 130" style={{display:'block',width:'100%'}} data-elbow={metric}>
      <path d="M26 9V109H480" stroke="#8ba8ba" fill="none"/>
      <polyline fill="none" stroke="#137878" strokeWidth={1.8} points={points.map(p=>p.join(',')).join(' ')}/>
      {points.map(([x,y]: number[],i)=><g key={i}>
        <circle cx={x} cy={y} data-inspect-k={i+1} style={{cursor:'pointer'}}
          onClick={()=>pick(i+1)} r={current===i+1?5:3.2} fill={current===i+1?'#e9651b':'#137878'}>
          <title>{'k = '+(i+1)+' · '+values[i].toFixed(6)}</title>
        </circle>
        <text x={x} y={125} textAnchor="middle" fontSize={9}>{i+1}</text>
      </g>)}
    </svg>
  </div>;
}
// Keep the order already applied to the map. Centers use the original
// units, while sums and distances come from the transformed Rust fit.
export function partitionText(name: string,c: PartitionConfig,r: PartitionClusteringResult,labelFor: (field: string) => string,t: (text: string) => string){
  const o: NonNullable<PartitionConfig["options"]>=c.options??partitionDefaults(),median=c.model==='kmedians';
  const {field,num}=reportCells(t);
  if(c.model==='ward'){
    const [method,transform,distance]=describe(o as Parameters<typeof describe>[0]);
    const lines=[field('Method',t(method)),field('Data set',name),field('Observations',r.n),
      field('Number of Clusters',r.k),field('Transformation',t(transform)),field('Distance Function',t(distance))];
    if(o.legacy_ward)lines.push(t('Original GeoDa Ward tie order'));
    return centerReport(lines,r,labelFor,t,'',o);
  }
  const lines=[field('Method',t(median?'KMedians':'KMeans')),field('Data set',name),
    field('Observations',r.n),field('Variables',c.x.map(labelFor).join(', ')),field('Number of Clusters',r.k),
    field('Initialization Method',o.seedRows?.length?t('Initial rows')+' '+o.seedRows.map((v: number)=>v+1).join(', '):
      o.init==='random'?t('Random'):'KMeans++'),
    field('Initialization Re-runs',r.starts),field('Maximum Iterations',r.max_iterations),field('Seed',c.seed!),
    field('Transformation',t(transforms[o.transform as keyof typeof transforms])),field('Distance Function',t(distances[o.distance as keyof typeof distances]))];
  if(r.boundSums)lines.push(field('Minimum Bound',labelFor(o.boundField!)+' ≥ '+o.bound));
  if(r.proportion?.length)lines.push(field('PCA variance explained',r.proportion.map(num).join(', ')));
  return centerReport(lines,r,labelFor,t,median?t('Median'):'',o);
}

function reportCells(t: (label: string) => string){
  const cell=(value: number | string)=>String(value).replace(/[\r\n\t]/g,' ');
  const row=(values: (string|number)[])=>values.map(cell).join('\t');
  const num=(x: number)=>Number.isFinite(x)?String(+x.toPrecision(6)):'—';
  const field=(key: string,v: number | string)=>row([t(key),v]);
  return {field,row,num};
}

// Original units for centers, transformed inputs for sums of squares.
// All arrays use the label order returned by the core.
function centerReport(lines: string[],r: CenterReport,labelFor: (field: string) => string,t: (label: string) => string,subtitle: string,o: ReportOptions){
  const {field,row,num}=reportCells(t);
  lines.push('',t('Cluster centers · original units')+(subtitle?' ('+subtitle+')':''),
    row([t('Cluster'),t('Count'),...r.x.map(labelFor)]),
    ...r.centers.map((v: number[],i: number)=>row(['C'+(i+1),r.sizes[i],...v.map(num)])),
    '',field('Total SS',num(r.total)),row([t('Cluster'),t('Within SS'),...(r.boundSums?[labelFor(o.boundField!)]:[])]),
    ...r.groups.map((v: number,i: number)=>row(['C'+(i+1),num(v),...(r.boundSums?[num(r.boundSums![i])]:[])])),
    field('Within SS',num(r.within)),field('Between SS',num(r.between)),field('Between / Total SS',num(r.ratio)));
  const d=r.distances;
  const medoids=!!r.medoids;
  if(d)lines.push('',medoids?t('Distances to medoids')+' · '+t(o.distance==='euclidean'&&o.method!=='classic'?'Squared Euclidean':distances[o.distance as keyof typeof distances])
    :t('Manhattan distances to medians'),field(medoids?'Total distance':'Total Manhattan distance',num(d.total)),
    row([t('Cluster'),t('Distance'),t('Average')]),
    ...d.groups.map((v: number,i: number)=>row(['C'+(i+1),num(v),num(v/r.sizes[i])])),
    field(medoids?'Within distance':'Within Manhattan distance',num(d.within)),field('Within / Total distance',num(d.ratio)));
  return lines.join('\n')+'\n';
}

export function zoningText(data: StudyData,kind: string,r: ZoningResult,labelFor: (field: string) => string,t: (label: string) => string){
  const {field,num,row}=reportCells(t),m=r.metrics,s=r.statistics,o=r.searchOptions;
  const local={sa:'Simulated Annealing',tabu:'Tabu Search',azp:kind==='maxp'?'Greedy':'AZP'};
  const lines=[field('Method',kind==='maxp'?'max-p':'AZP'),field('Data set',data.name),
    field('Observations',data.keys.length),field('Actual regions',r.groups.length),
    field('Weights',t(({queen:'Queen',rook:'Rook',active:'Active spatial weights'} as Record<string, string>)[o.weights]??o.weights)),
    field('Local search',t(local[o.search as keyof typeof local])),field('Seed',o.seed),field('Construction Re-runs',o.starts)];
  if(o.search==='sa')lines.push(field('Cooling Rate',o.cooling),field('Maximum Iterations',o.iterations));
  if(o.search==='tabu')lines.push(field('Tabu Length',o.tabu),field('ConvTabu',o.iterations));
  if(o.initialField||o.initialSchc)lines.push(field('Initial Regions',o.initialSchc?'SCHC':labelFor(o.initialField)));
  if(o.minSize)lines.push(field('Min Region Size',o.minSize));
  if(o.maxSize)lines.push(field('Max Region Size',o.maxSize));
  const limits: [string, number[]][]=[];
  if(o.boundField&&m.lowerSums){
    lines.push(field('Minimum Bound',labelFor(o.boundField!)+' ≥ '+num(o.bound)));
    limits.push([o.boundField,m.lowerSums]);
  }
  if(o.upperField&&m.upperSums){
    lines.push(field('Maximum Bound',labelFor(o.upperField)+' ≤ '+num(o.upperBound)));
    limits.push([o.upperField,m.upperSums]);
  }
  lines.push(field('Initial objective value',num(m.initialSS)),field('Final objective value',num(m.withinSS)),
    field('Distance Function',t('Euclidean')),field('Transformation',t(transforms[o.transform as keyof typeof transforms])));
  if(limits.length)lines.push('',t('Constraint totals'),row([t('Cluster'),...limits.map(([name])=>labelFor(name))]),
    ...m.sizes.map((_: unknown,i: number)=>row(['C'+(i+1),...limits.map(([,sums])=>num(sums[i]))])));
  return centerReport(lines,{x:s.fields,centers:s.rawCenters,sizes:m.sizes,groups:s.within,total:m.totalSS,
    within:m.withinSS,between:m.totalSS-m.withinSS,ratio:m.betweenRatio},labelFor,t,'',o);
}

export function regionalText(data: StudyData,o: RegionalReportOptions,method: string,linkage: string | null,weights: string,r: RegionalResult,labelFor: (field: string) => string,t: (text: string) => string){
  const {field,num}=reportCells(t),m=r.metrics,s=r.statistics;
  const lines=[field('Method',method),field('Data set',data.name),field('Observations',data.keys.length),
    field('Weights',t(weights)),field('Requested regions',r.requested),field('Actual regions',r.k)];
  if(linkage)lines.push(field('Linkage',t(linkage)));
  if(o.bound>0)lines.push(field('Minimum Bound',labelFor(o.boundField!)+' ≥ '+num(o.bound)));
  else if(o.method!=='schc')lines.push(field('Min Region Size',o.minSize??1));
  lines.push(field('Distance Function',t(distances[o.distance as keyof typeof distances])),field('Transformation',t(transforms[o.transform as keyof typeof transforms])));
  return centerReport(lines,{x:s.fields,centers:s.rawCenters,sizes:m.sizes,groups:s.within,
    total:m.totalSS,within:m.withinSS,between:m.totalSS-m.withinSS,ratio:m.betweenRatio,
    boundSums:r.boundSums},labelFor,t,'',o);
}

export function repairText(data: StudyData,o: RepairReportOptions,method: string,weights: string,fit: PartitionClusteringFit,source: boolean,labelFor: (field: string) => string,t: (label: string) => string,outputName: string){
  const {field,num,row}=reportCells(t);
  const r=source?fit.spatial.before:fit;
  const m=r.metrics,s=r.statistics;
  const lines=[t(source?'Before repair':'After repair'),field('Method',t(method)),
    field('Data set',data.name),field('Observations',data.keys.length),field('Number of Clusters',m.sizes.length),
    field('Weights',t(weights)),field('Transformation',t(transforms[o.transform as keyof typeof transforms]))];
  if(o.indicator){
    lines.push(field('Input indicator',labelFor(o.indicator)));
    if(!source&&outputName?.trim())lines.push(field('Proposed output field',outputName.trim()));
  }
  else{
    const city=['kmedians','pam'].includes(o.method);
    lines.push(field('Distance Function',t(distances[(o.distance??(city?'manhattan':'euclidean')) as keyof typeof distances])));
    if(o.method==='ward')lines.push(field('Linkage',t(describe(o as Parameters<typeof describe>[0])[0])));
    else{
      lines.push(field('Seed',o.seed));
      if(o.method==='pam')lines.push(field('Initialization Method','LAB'));
      else{
        if(o.method==='spectral')lines.push(field('Neighbors',o.neighbors));
        lines.push(field('Initialization Method',o.method==='kmedians'||o.init==='random'?t('Random'):'KMeans++'),
          field('Initialization Re-runs',o.starts),field('Maximum Iterations',o.iterations));
      }
    }
  }
  const bound=fit.spatial.bound;
  if(bound)lines.push(field('Minimum Bound',labelFor(bound.field)+' ≥ '+num(bound.minimum)));
  lines.push('',row([t('Cluster'),t('Connected parts'),...(s.sourceIds?[t('Original')]:[])]),
    ...m.components.map((v: number,i: number)=>row(['C'+(i+1),v,...(s.sourceIds?[s.sourceIds![i]]:[])])));
  return centerReport(lines,{x:s.fields,centers:s.rawCenters,sizes:m.sizes,groups:s.within,
    total:m.totalSS,within:m.withinSS,between:m.totalSS-m.withinSS,ratio:m.betweenRatio,
    boundSums:bound?.[source?'initial':'final']},labelFor,t,'',o);
}

export function densityText(name: string,method: string,o: DensityReportOptions,labels: string[],r: DensityResult,t: (text: string) => string){
  const {field,num}=reportCells(t);
  const lines=[field('Method',method),field('Data set',name),field('Observations',r.values.length),
    field('Not Clustered',r.noise.length),field('Min Points',o.minPts)];
  if(o.method!=='dbscan')lines.push(field('Min Cluster Size',o.minSize));
  if(o.method==='hdbscan'){
    lines.push(field('Cluster Selection Method',t(o.selection==='leaf'?'Leaf':'Excess of Mass')),
      field('Alpha',o.alpha),field('tied edges',r.tiedEdges),field('Equal-distance edges',t(r.tieOrder==='classic'?'Classic GeoDa (macOS)':'Current GeoDa')));
  }else lines.push(field('Distance Threshold (epsilon)',num(r.radius)));
  if(o.source==='points')lines.push('EPSG '+o.epsg);
  lines.push(field('Transformation',t(transforms[o.transform as keyof typeof transforms])),field('Distance Function',t(distances[o.distance as keyof typeof distances])),
    field('Number of Clusters',r.groups.length),t('Noise excluded'));
  if(!r.groups.length)return lines.concat(t('No clusters found. Adjust the parameters and run again.'),'').join('\n');
  const {withinSS,totalSS,fit,sizes}=r.metrics;
  return centerReport(lines,{x:labels,centers:r.originalCenters,sizes,groups:r.within,
    total:totalSS,within:withinSS,between:totalSS-withinSS,ratio:fit},(v: string)=>v,t,'',o);
}

export function medoidSpectralText(data: StudyData,fields: string[],o: MedoidSpectralReportOptions,result: MedoidSpectralResult,labelFor: (field:string)=>string,t: (label: string) => string){
  const {field,row}=reportCells(t);
  const {medoids,distances:d,statistics:s,metrics:{sizes}}=result;
  const lines=[field('Method',medoids?t('K-Medoids')+' ('+({pam:'FastPAM',clara:'FastCLARA',clarans:'FastCLARANS',classic:'PAM'} as Record<string, string>)[o.method]+')':t('Spectral Clustering')),
    field('Data set',data.name),field('Observations',data.keys.length),field('Number of Clusters',sizes.length),
    field('Transformation',t(transforms[o.transform as keyof typeof transforms])),field('Distance Function',t(distances[o.distance as keyof typeof distances]))];
  if(!medoids){
    const affinity=({knn:'K-NN',mutual:'Mutual K-NN',gaussian:'Gaussian'} as Record<string, string>)[o.affinity];
    lines.push(field('Affinity',t(affinity)+(o.affinity==='gaussian'?' σ='+o.sigma:' K='+o.neighbors)),
      field('Initialization Method',o.init==='random'?t('Random'):'KMeans++'),
      field('Initialization Re-runs',o.starts),field('Maximum Iterations',o.iterations),field('Seed',o.seed));
    return centerReport(lines,{...s,x:s.fields,sizes,centers:s.originalCenters},labelFor,t,'',o);
  }
  if(o.method==='clara'||o.method==='clarans')lines.push(field('Samples',o.samples),field('Sampling',o.sampling));
  if(o.method!=='clarans')lines.push(field('Initialization Method',o.method==='classic'&&o.seedRows?.length?
    t('Initial rows')+' '+o.seedRows.map((v: number)=>v+1).join(', '):o.method==='classic'?'BUILD':o.initialization.toUpperCase()));
  if(o.method==='clara'||o.method==='clarans'||o.method==='pam'&&o.initialization==='lab')lines.push(field('Seed',o.seed));
  if(o.centroid)lines.push('EPSG '+o.centroid);
  lines.push('',row([t('Cluster'),t('Medoid row'),t('Key')]),...medoids.map((slot: number,i: number)=>row(['C'+(i+1),slot+1,data.keys[slot]])));
  const x=o.centroid?[t('X-Centroids'),t('Y-Centroids')]:fields;
  const centers=result.coordinatesOfMedoids??medoids.map((slot: number)=>fields.map((f)=>data.columns[f][slot]));
  return centerReport(lines,{medoids,x,centers,sizes,groups:d.groupSS,total:d.totalSS,within:d.withinSS,
    between:d.totalSS-d.withinSS,ratio:d.betweenRatio,distances:d},o.centroid?(v: string)=>v:labelFor,t,t('Medoid'),o);
}

export function PartitionSummary({labelFor=v=>v,result:r,onSelect,selected,dot,keys,onRefit}: {
  labelFor?: (field: string) => string;
  result: PartitionClusteringResult;
  onSelect: SelectSlots;
  selected: Set<number>;
  dot: (group: number) => string;
  keys: string[];
  onRefit?: (point: ElbowPoint) => void;
}){
  const t=usePlotText();
  const x=r.x;
  const scale=x.map((_: unknown,i: number)=>{
    const v=r.centers.map((c: number[])=>c[i]);
    return [Math.min(...v),Math.max(...v)-Math.min(...v)||1];
  });
  const pos=(i: number)=>55+390*i/Math.max(1,x.length-1);
  const caption=(name: string,i: number)=>{
    const label=labelFor(name);
    const limit=Math.max(5,Math.floor(66/(x.length-1)));
    return <text x={pos(i)} y={165} fill="currentColor" textAnchor="middle" fontSize={10}>
      <title>{label}</title>{label.length>Math.min(18,limit)?'…'+label.slice(1-Math.min(18,limit)):label}
    </text>;
  };
  return <>
    {r.relocation&&<ClusterRelocation key={JSON.stringify([r.options,r.x,r.seed,r.k])} {...{r:{...r,relocation:r.relocation},keys,onSelect,selected,dot}}/>}
    {!r.relocation&&<p data-partition-transform={r.options?.transform} data-partition-within={r.within} data-partition-ratio={r.ratio}>{r.accepted} / {r.starts} {t('re-runs accepted')} · {t('Best restart')} {r.bestSeed} · {r.iterations} {t('iterations')}</p>}
    {r.initializations&&<ClusterRestarts key={JSON.stringify([r.options,r.x,r.seed,r.k])} {...{r:{...r,initializations:r.initializations},onSelect,selected}}/>}
    {!r.converged && <p className="md-notice">{t('Iteration limit reached. Increase the maximum to check convergence.')}</p>}
    {r.distances && <DistanceSummary d={r.distances} sizes={r.sizes} labels={r.labels} {...{onSelect,selected}}/>}
    {r.proportion && r.proportion.length>0 && <p data-sdoh-variance="">{t('PCA variance explained')} · {r.proportion.map((v: number)=>(100*v).toFixed(1)+'%').join(' + ')} = {(100*r.proportion.reduce((s: number,v: number)=>s+v,0)).toFixed(1)}%</p>}
    {r.boundSums && <p data-bound-sums="">{labelFor(r.options.boundField)} · {r.boundSums.map((v: number,i: number)=>'C'+(i+1)+' '+v.toLocaleString()).join(' · ')}</p>}
    {x.length>=2 && x.length<=12 && <details open>
      <summary>{t('Parallel Coordinate Plot · cluster centers')}</summary>
      <svg viewBox="0 0 500 176" data-center-plot="" style={{width:'100%'}}>
        {x.map((name: string,i: number)=><g key={name}>
          <line x1={pos(i)} x2={pos(i)} y1={16} y2={146} stroke="#c8d9df"/>
          {caption(name,i)}
        </g>)}
        {r.centers.map((c: number[],g: number)=>{
          const slots=r.labels.flatMap((id: string | number,i: number)=>id===g+1?[i]:[]);
          return <polyline key={g} data-center-id={g+1} fill="none" stroke={dot(g+1)}
            opacity={selected.size&&!slots.some((i: number)=>selected.has(i)) ? .22 : 1}
            strokeWidth={2.6} style={{cursor:'pointer'}} onClick={()=>onSelect(slots,'replace')}
            points={c.map((v: number,j)=>pos(j)+','+(146-130*(v-scale[j][0])/scale[j][1])).join(' ')}>
            <title>{t('Cluster')+' '+(g+1)+' · '+c.map((v: number)=>v.toFixed(3)).join(' / ')}</title>
          </polyline>
        })}
      </svg>
      <p>{t('Select a line to highlight its members. Drag a legend entry to change the cluster numbering.')}</p>
    </details>}
    {r.elbow && <ElbowPanel key={r.k} rows={r.elbow} k={r.k} onRefit={onRefit}/>}
  </>
}
