import type {SpatialRepairResult} from './SpatialRepair.tsx';
import type {StudyGeometry} from './types.ts';
import type {ConnectivityAssessmentResult} from './ConnectivityAssessment.tsx';
import type {AdvancedMapStyle} from './Advanced.tsx';
import type {RepairReportOptions} from './PartitionClustering.tsx';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, StudyData, SelectSlots, RunModel, RecordView} from './types.ts';
import {indicatorIds} from './indicatorViews.ts';
import {ClassicIcon} from './ClassicIcon.tsx';
import {expandedColumns,periodLabel} from './periods.ts';
import {VariablePicker} from './VariablePicker.tsx';
import {AnalysisFrame} from './WindowFrame.tsx';
import React,{useState,useEffect,useRef} from 'react';
import {usePlotText} from './locale.tsx';
import {readWeightStop} from './DataPreferences.tsx';
import {randomSeed128} from './randomization.ts';
import {ReportTextArea} from './TextReport.tsx';
import {populationFloor,repairText} from './PartitionClustering.tsx';
import {clusterSummary} from './clusterViews.ts';
import {clusterPages} from './ClusterPages.tsx';
import {autoRestore} from './view-state.ts';
import {spatialDefaults as defaults,regionSpec,regionKinds} from './regionalViews.ts';
import {SpatialRepair} from './SpatialRepair.tsx';
import {CoordinateFeatures} from './CoordinateFeatures.tsx';
import {CoordinateWeights} from './CoordinateWeights.tsx';
import {ConnectivityAssessment} from './ConnectivityAssessment.tsx';
import {Regions} from './Advanced.tsx';
import {clusterSwatch as swatch} from './clusterViews.ts';
import {SaveHierarchy} from './HierarchicalClustering.tsx';

export type RegionData = StudyData & {geometry: StudyGeometry[]};
export type RegionFit = {
  metrics: {
    sizes: number[];
    components: number[];
    betweenRatio: number;
    withinSS: number;
    totalSS: number;
  };
  statistics: {
    centers: number[][];
    fields: string[];
    rawCenters: number[][];
    sourceIds?: number[];
    within: number[];
  };
  values: number[];
  groups: {slots: number[]}[];
};
export type SpatialClusteringResult = RegionFit & {
  spatial: {
    trace: SpatialClusteringTraceItem[];
    moves: SpatialRepairResult['spatial']['moves'];
    before: SpatialClusteringResult;
    weight: number;
    mode: string;
    autoWeightStop: number;
    applied: number;
    bound: {minimum: number; field: string; initial: number[]; final: number[]};
  };
  axesComparison: Record<
    string,
    SpatialClusteringResult & {coordinateShare: number; byField: number[]; attributeRatio: number}
  >;
  scaled: SpatialClusteringResult & {scales: number[]; rawRatio: number};
  assessment: ConnectivityAssessmentResult['assessment'] & {entries: Record<string, SpatialClusteringResult>};
};

type BoundOptions = {
  boundField: string;
  bound: number;
};

type SpatialClusteringTraceItem = {
  weight: number;
  applied: number;
  components: number;
  connected: boolean;
};

type SpatialClusteringSettings = Omit<ReturnType<typeof spatialDefaults>, 'weight'> & {
  weight: number | '';
  sourceClusters?: boolean;
  traceRepair?: boolean;
  assess?: boolean;
  autoWeightStop?: number;
  shape?: string;
  background?: string;
  linkage?: string;
  distance?: string;
  cearaMercator?: boolean;
  compareScale?: boolean;
  inspectAxes?: boolean;
};
type SpatialClusteringInitialFacet = {centroidSetup: {options: SpatialClusteringSettings; fields: string[]}};
type SpatialClusteringView = {fields: string[]; options: SpatialClusteringSettings; kind: string};
type SpatialClusteringChanges = Partial<SpatialClusteringSettings>;


export const cearaFields='mobility environ housing sanitation infra gdpcap'.split(' ');
export const cearaExample=(data: StudyData)=>cearaFields.every(c=>Object.hasOwn(data.columns,c));
export const spatialDefaults=(data: StudyData,kind: string,method='kmeans')=>({
  ...defaults(data.keys.length,cearaExample(data),method),
  mode:kind==='scmeans'||kind==='makespatial'?'repair':'attributes'
});
const methods={kmeans:'K-Means',kmedians:'K-Medians',pam:'K-Medoids',ward:'Hierarchical',spectral:'Spectral'};
const modes={attributes:'Attributes only',only:'X-Centroids and Y-Centroids only',
  include:'Append X-Centroids and Y-Centroids',auto:'Auto Weighting',manual:'Weighting',repair:'Make Spatial'};
export const weightsChoices=(data: LegacyRecord)=>({queen:'Queen',rook:'Rook',...(data.hasWeights?{active:'Active spatial weights'}:{})});
export const regionStyle=`.region21{display:grid;grid-template-columns:minmax(230px,27%) 1fr;height:100%;min-height:340px;color:#203850;background:#f6f9fb;font:13px/1.35 system-ui,sans-serif}
.region21 [data-region-tab][aria-pressed=true]{background:#006d71;color:white}
.region21 [hidden]{display:none!important}
.region21 .md-tree{width:100%;max-height:clamp(210px,calc(100vh - 210px),820px)}
.region21 form,.region21 article{padding:16px;overflow:auto;min-width:0}.region21 form{background:#fff;border-right:1px solid #d7e1e9}
.region21 fieldset{margin:0;padding:0;border:0;min-width:0}.region21 h2{font-size:17px;margin:0 0 12px}
.region21 label{display:block;margin:7px 0}.region21 select,.region21 input:not([type=checkbox]){box-sizing:border-box;width:100%;border-radius:5px;border:1px solid #b8ccd9;padding:5px;background:white;color:inherit;font:inherit}
.region21 button{background:white;padding:5px 10px;border:1px solid #b4c9d7;color:inherit;font:inherit;border-radius:6px;cursor:pointer}.region21 button:disabled{opacity:.6;cursor:auto}
.region21 button[type=submit]{background:#006c70;color:white;border-color:#006c70}.region21 button:hover:not(:disabled){box-shadow:inset 0 0 0 1px #18838a}
.region21 .top21{display:flex;gap:7px;align-items:center;flex-wrap:wrap}.region21 .top21 strong{margin-right:auto}
.region21 .aplot svg{display:block;max-height:365px;width:100%;background:#fff;margin:10px auto;border-radius:7px}.region21 .aplot [data-slot]{cursor:pointer}
.region21 table{font:12px/1.25 system-ui,sans-serif;font-variant-numeric:tabular-nums;background:white;border-collapse:collapse;width:100%;white-space:nowrap}
.region21 td,.region21 th{padding:5px 7px;border-bottom:1px solid #e1e9ed;text-align:right}.region21 th{background:#eaf1f6}
.region21 details{margin-top:10px}.region21 summary{color:#076d73;cursor:pointer;font-weight:600}.region21 [role=alert]{color:#8f2d12}
.region21 .note21{background:#fff3dc;padding:8px 10px;border-left:3px solid #d58c26}.region21 small{color:#587387}.region21 .changed21{color:#a24a19}`;
export function RegionTable({labelFor=f=>f,result:r,selected,onSelect}: {
  labelFor?: (v: string) => string;
  result: RegionFit;
  selected: Set<number>;
  onSelect: SelectSlots;
}){
  const t=usePlotText(),s=r.statistics,m=r.metrics;
  return <div style={{overflowX:'auto'}}>
    <table>
      <thead><tr><th>{t('Cluster')}</th><th>{t('Size')}</th><th>{t('Connected parts')}</th><th>{t('Within SS')}</th>
        {s.sourceIds&&<th>{t('Original')}</th>}
        {s.fields.map((c: string)=><th key={c}>{labelFor(c)}</th>)}</tr></thead>
      <tbody>{r.groups.map(({slots}: { slots: number[] },i: number)=><tr key={i}>
        <td><button type="button" data-regional-group={i+1} style={{borderLeft:'6px solid '+swatch(i)}}
          onClick={()=>onSelect(slots,'replace')}>C{i+1}</button></td>
        <td>{selected.size?slots.filter(v=>selected.has(v)).length+' / ':''}{slots.length}</td>
        <td className={m.components[i]>1?'changed21':''}>{m.components[i]}</td>
        <td>{s.within[i].toFixed(4)}</td>
        {s.sourceIds&&<td>{s.sourceIds[i]}</td>}
        {(s.rawCenters??s.centers)[i].map((v: number,j: number)=><td key={j}>{v.toFixed(s.rawCenters?6:4)}</td>)}
      </tr>)}</tbody>
    </table>
  </div>
}
export function regionalSummary(keys: string[],r: RegionFit & Partial<Pick<SpatialClusteringResult,'spatial'>>){
  const {values,metrics:m,statistics,spatial:s}=r;
  return {...clusterSummary(keys,values,m.sizes),components:m.components,ratio:m.betweenRatio,
    within:m.withinSS,total:m.totalSS,centers:statistics.centers,fields:statistics.fields,
    ...(statistics.rawCenters?{sourceIds:statistics.sourceIds,rawCenters:statistics.rawCenters,clusterWithin:statistics.within}:{}),
    ...(s?.mode==='auto'?{autoWeightStop:s.autoWeightStop,trials:s.trace.length}:{}),
    ...(s?{weight:s.weight,applied:s.applied,bound:s.bound,moves:s.moves.length,
      before:s.before?.metrics,changed:s.before?.values.filter((v: number,i: number)=>v!==values[i]).length}: {})};
}
export function regionalPages({r,article,style,update,epoch,fail,title,t}: { r: RegionFit | false | null | undefined; article: React.RefObject<HTMLElement | null>; style: LegacyRecord; update: (patch: LegacyRecord) => void; epoch: number|string; fail: (message: string) => void; title: string; t: (label: string) => string }){
  return r?clusterPages({t,report:article,style,update,epoch,fail,title,fit:{sizes:r.metrics.sizes},colors:i=>swatch(i-1)}):{};
}
export function RegionWeights({select,data,run,fail}: {
  select: (name: string, name2: string, value: Record<string,string>) => React.ReactNode;
  data: LegacyRecord;
  run: RunModel;
  fail: (name: string) => void;
}){
  const t=usePlotText();
  return <div className="top21">
    {select('weights','Select Spatial Weights',weightsChoices(data))}
    <button type="button" title={t('Weights Manager')} aria-label={t('Weights Manager')} data-region-weights=""
      onClick={()=>run({model:'open_weights'}).catch(e=>fail(e.message))}><ClassicIcon id="weights22" size={20}/></button>
  </div>;
}
export function RegionalBound({o,patch,data,time,children}: {
  o: BoundOptions;
  patch: (value: LegacyRecord) => void;
  data: RegionData;
  time: LegacyRecord;
  children?: React.ReactNode;
}){
  const t=usePlotText();
  const [pending,choose]=useState(false);
  const names=React.useMemo(()=>expandedColumns(Object.keys(data.columns),time)
    .filter(c=>data.columns[c].every((v: number)=>Number.isFinite(v)&&v>=0)),[data.columns,time]);
  const field=o.boundField;
  const enabled=!!field||pending;
  const total=field?populationFloor(data.columns[field],100):0;
  function change(name: string){
    choose(false);
    patch({...(children&&name?{minSize:1}:{}),boundField:name,bound:name?populationFloor(data.columns[name]):0});
  }
  return <>
    <label><input type="checkbox" aria-label="Minimum Bound" disabled={!names.length} checked={enabled}
      onChange={e=>e.target.checked?choose(true):change('')}/> {t('Minimum Bound')}</label>
    <select aria-label="Bound Variable" data-regional-setting="boundField" required={enabled}
      disabled={!enabled} value={field} onChange={e=>change(e.target.value)}>
      <option value="" disabled>{t('Choose a bound variable')}</option>
      {names.map((c: string)=><option key={c} value={c}>{periodLabel(time,c)}</option>)}
    </select>
    {children&&<fieldset disabled={enabled}>{children}</fieldset>}
    {field&&<>
      <label>{t('Minimum Sum')}<input type="number" data-regional-setting="bound" value={o.bound}
        min="0" step="any" required onChange={e=>patch({bound:+e.target.value})}/></label>
      <label>{t('Percent of total')} · {total?(100*o.bound/total).toFixed(2):0}%
        <input type="range" data-bound-slider="" min="0" max="100" step=".1" disabled={!total}
          value={total?100*o.bound/total:0} onChange={e=>patch({bound:total*+e.target.value/100})}/></label>
    </>}
  </>;
}
const fmtSum=(v: number)=>Number(v.toPrecision(7)).toLocaleString();
export function RegionResults({labelFor=(f: string)=>f,hideMap=false,onSaveError,page,style,output,original,onSource,result:r,data,selected,onSelect,onPreview,onCancel,run,field='spatial',overlay,children}: {
  labelFor?: (v: string) => string;
  hideMap?: boolean;
  onSaveError?: () => void;
  page?: string|null;
  style?: React.ComponentProps<typeof Regions>['mapStyle'];
  output?: [string, (value: string) => void];
  original?: boolean;
  onSource?: (source: boolean) => void;
  result: RegionFit & Partial<SpatialClusteringResult>;
  data: RegionData;
  selected: number[];
  onSelect: SelectSlots;
  onPreview?: SelectSlots;
  onCancel?: () => void;
  run: RunModel;
  field?: string;
  overlay?: React.ReactNode;
  children?: React.ReactNode;
}){
  const s=r.spatial;
  const t=usePlotText();
  const [localSource,chooseLocal]=useState(false);
  const source=original??localSource,choose=onSource??chooseLocal;
  const [trial,review]=useState<string | null>(null);
  const view=trial||r.assessment?.chosen;
  const display=r.assessment?.entries[view!]||(source&&s?.before?s.before:r);
  const active=new Set<number>(selected);
  const mode=(e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>)=>e.shiftKey?'add':e.metaKey||e.ctrlKey?'toggle':'replace';
  const changed=s?.before?.values.flatMap((v: number,i: number)=>v===r.values[i]?[]:[i])||[];
  return <>
    {s?.bound&&<div data-sc-bound="">
      <strong>{t('Minimum Bound')} · {labelFor(s.bound.field)} ≥ {s.bound.minimum}</strong>
      <p>{t('Before repair')} · {s.bound.initial.map(fmtSum).join(' / ')}</p>
      <p>{t('After repair')} · {s.bound.final.map(fmtSum).join(' / ')}</p>
      {s.bound.final.some((v: number)=>v<s.bound.minimum)&&<p className="note21">{t('Some clusters fell below the minimum after connectivity repair.')}</p>}
    </div>}
    <p>{t('Between / Total SS')} · <strong data-region-ratio="">{display.metrics.betweenRatio.toFixed(6)}</strong>
      {'　'}{t('Within SS')} · {display.metrics.withinSS.toFixed(4)}{'　'}{t('Total')} · {display.metrics.totalSS.toFixed(4)}</p>
    {s?.weight!=null && <>
      <p>{t('Run weighting')} · <strong data-auto-weight="">{s.weight.toFixed(6)}</strong>　{t('Applied')} · {s.applied.toFixed(2)}<br/>
        {t('Each coordinate')} · {(s.applied/2).toFixed(5)}　{t('Each attribute')} · {((1-s.applied)/r.statistics.fields.length).toFixed(5)}
      </p>
      {s.mode==='auto'&&<p>{t('Stop criterion for auto-weighting')} · <output data-stop-criterion="">{s.autoWeightStop}</output></p>}
      {s.applied>.5&&<p className="note21">{t('Coordinates carry more weight than the attributes. The reported fit uses the attributes alone.')}</p>}
      {r.assessment?<ConnectivityAssessment result={r as ConnectivityAssessmentResult} change={review} view={view!} onSelect={onSelect}/>:<details>
        <summary>{t('Search history')} · {s.trace.length} {t('trials')}</summary>
        <table><thead><tr><th>{t('Weight')}</th><th>{t('Applied')}</th><th>{t('Connected parts')}</th><th>{t('Connected')}</th></tr></thead>
          <tbody>{s.trace.map((v: SpatialClusteringTraceItem,i: number)=><tr key={i}><td>{v.weight.toFixed(6)}</td><td>{v.applied.toFixed(2)}</td>
            <td>{v.components}</td><td>{t(v.connected?'Yes':'No')}</td></tr>)}</tbody>
        </table>
      </details>}
    </>}
    {s?.before && <div className="top21">
      <button data-toggle-source="" onClick={()=>choose(!source)}>{t(source?'Show contiguous result':'Show original clusters')}</button>
      <button disabled={!changed.length} onClick={()=>onSelect?.(changed,'replace')}>{t('Select changed')} · {changed.length}</button>
      {!!s.moves.length&&<span>{s.moves.length} {t('component moves')}</span>}
    </div>}
    <p>{display.metrics.components.every((v: number)=>v===1)?t('All clusters contiguous'):display.metrics.components.filter((v: number)=>v>1).length+' '+t('fragmented clusters')}</p>
    {children}
    <div hidden={hideMap||page==='summary'}><Regions pointColors={display.values.map((v: number)=>swatch(v-1))} mapStyle={style as AdvancedMapStyle} {...{data,selected:active,onPreview,onCancel,onSelect,mode,values:display.values}}>{overlay}</Regions></div>
    {!source&&(!hideMap||page) && <SaveHierarchy {...{data,run,output,onSaveError}} result={{labels:display.values,model:field}}/>}
    <div hidden={page==='map'}><h3>{t('Cluster characteristics')}</h3>
    <RegionTable {...{labelFor,result:display,selected:active,onSelect}}/></div>
  </>
}

export function RegionFields({labelFor,columns,fields,change,min=1,max=32}: {
  labelFor: (v: string) => string;
  columns: string[];
  fields: string[];
  change: (names: string[]) => void;
  min?: number;
  max?: number;
}){
  return <VariablePicker {...{labelFor,columns,fields,min,max}} onChange={change}/>;
}
export function regionInputs(settings: LegacyRecord,set: (value: LegacyRecord) => void,t=(s: string)=>s){
  const select=(key: string,title: string,choices: Record<string,string>,disabled=false,size?: number)=><label>{t(title)}
    <select size={size} disabled={disabled} data-regional-setting={key} value={settings[key] as number|string} onChange={e=>set({[key]:key==='epsg'?+e.target.value:e.target.value})}>
      {Object.entries(choices).map(([v,label])=><option key={v} value={v}>{t(label)}</option>)}
    </select>
  </label>;
  const numeric=(key: string,title: string,min: number,max: number,step: number | 'any'=1)=><label>{t(title)}
    <input data-regional-setting={key} type="number" value={settings[key] as number|string} min={min} max={max} step={step} required
       onChange={e=>set({[key]:+e.target.value})}/>
  </label>;
  return {select,numeric};
}
export function SpatialClustering({kind,time,initialFacet,data,run,selected,onClose,epoch,record,view:saved,initialFit,...link}: {
  kind: string;
  time: LegacyRecord;
  initialFacet: SpatialClusteringInitialFacet;
  data: RegionData;
  run: RunModel;
  selected: number[];
  onClose: () => void;
  epoch: number|string;
  record: RecordView;
  view: SpatialClusteringView;
  initialFit?: LegacyRecord;
  onSelect: SelectSlots; [attribute: string]: unknown;
}){
  const t=usePlotText(),article=useRef<HTMLElement>(null);
  const connected=regionKinds.includes(kind);
  const restore=connected&&saved?.kind===kind?saved:null;
  const defaultField=kind==='makespatial'?'SC':'CL';
  const [preview,previewStep]=useState(2);
  const output=useState(defaultField),[fixed,fix]=useState(true);
  const draft=kind==='scmeans'?initialFacet?.centroidSetup:null;
  const cols=expandedColumns(Object.keys(data.columns),time);
  const labelFor=(f: string)=>periodLabel(time,f);
  const named=kind==='makespatial';
  const reset=()=>draft?.options??({...spatialDefaults(data,kind),...(named&&data.hasWeights?{weights:'active'}:{})});
  const [o,set]=useState<SpatialClusteringSettings>(()=>restore?.options??reset());
  const initFields=()=>draft?.fields??(cearaExample(data)?cearaFields:cols.slice(0,3));
  const [fields,choose]=useState(()=>restore?.fields.length?restore.fields:initFields());
  const [pickerKey,resetPicker]=useState(0);
  const [r,show]=useState<SpatialClusteringResult | null>(null),[busy,wait]=useState(false),[error,fail]=useState('');
  const [view,review]=useState(0);
  const [axis,setAxis]=useState('xy');
  const clear=()=>{if(connected&&r)record?.(null,null);show(null);fail('');previewStep(2);review(0);setAxis('xy')};
  function patch(changes: SpatialClusteringChanges){
    clear();
    if(changes.mode && changes.mode!=='repair')Object.assign(changes,{indicator:'',traceRepair:false});
    if(changes.mode && changes.mode!=='only')changes.compareScale=false;
    if(changes.mode && !['include','only'].includes(changes.mode))changes.cearaMercator=false;
    if((changes.mode&&changes.mode!=='include')||(changes.transform&&changes.transform!=='zscore'))changes.inspectAxes=false;
    if(changes.method)changes.seed=changes.method==='pam'?123456789:1;
    const next={...o,...changes,sourceClusters:false};
    if(next.mode!=='auto')delete next.autoWeightStop;
    if(next.method!=='kmeans'||next.mode!=='repair'||next.indicator)Object.assign(next,{bound:0,boundField:'',init:'kmeans++'});
    if(next.method==='ward'){
      next.linkage??='ward';
      if(next.linkage==='ward')next.distance='euclidean';
      next.distance??='euclidean';
    }else{
      delete next.linkage;
      delete next.distance;
    }
    set(next);
  }
  const {select,numeric}=regionInputs(o as SpatialClusteringSettings,patch,t);
  const random=()=>1+randomSeed128()%2147480000;
  const spec=(settings: SpatialClusteringSettings)=>regionSpec({kind,fields:settings.mode==='only'?[]:fields,options:settings});
  async function compute(e?: React.FormEvent,settings=o){
    e?.preventDefault();if(busy)return;
    clear();wait(true);
    const next: SpatialClusteringSettings={...settings,weight:+settings.weight,...(!fixed?{seed:random()}:{})};
    // User runs pick up the profile. Restoring a project replays its exact options.
    if(e && next.mode==='auto')next.autoWeightStop=readWeightStop();
    try{const fit=await run(spec(next));set(next);show(fit as SpatialClusteringResult);}
    catch(err){fail(errorMessage(err));}
    finally{wait(false)}
  }
  useEffect(()=>{
    if(!restore)return;
    if(initialFit)show(initialFit as SpatialClusteringResult);
    else if(autoRestore(restore,data))compute();
    else fail(t('Review settings and run again.'));
  },[]);
  const alreadyConnected=named&&r?.spatial?.before?.metrics.components.every((n: number)=>n===1);
  const original=!!(o.sourceClusters&&r?.spatial?.before);
  const shown=original?r.spatial.before:view?r?.scaled:r?.axesComparison?.[axis]??r;
  const text=React.useMemo(()=>connected&&r?.spatial?.before&&shown?.statistics?.rawCenters?
    repairText(data,o as RepairReportOptions,o.indicator?'Make Spatial':o.method==='kmeans'?'SC K Means':methods[o.method as keyof typeof methods],
      (weightsChoices(data) as Record<string,string>)[o.weights]??o.weights,r,original,labelFor,t,output[0]):null,[connected,r,shown,data,o,time,t,original,output[0]]);
  useEffect(()=>{
    if(!connected||!shown)return;
    record?.(spec(o as SpatialClusteringSettings).x,o,{...regionalSummary(data.keys,shown),...(text?{outputs:{partitionReport:text}}:{}),...(time?{inputLabels:spec(o as SpatialClusteringSettings).x.map(labelFor),...(o.boundField?{boundLabel:labelFor(o.boundField)}:{})}:{}),...(o.indicator?{indicatorLabel:labelFor(o.indicator)}:{}),...(named?{alreadyConnected}:{})});
  },[shown,o,time,text]);
  const style={shape:o.shape,background:o.background};
  const update=(p: LegacyRecord)=>set(prev=>({...prev,...p}));
  const modesXY=['auto','manual','include','only'];
  const indicatorOpts=React.useMemo(()=>o.mode==='repair'?Object.fromEntries(
    cols.filter((c: string)=>indicatorIds(data.columns[c])).map((c: string)=>[c,labelFor(c)])):{},[data.columns,time,o.mode]);
  const checked=['auto','manual'].includes(o.mode);
  const title=named?'Make Spatial':kind==='scmeans'&&o.method==='kmeans'?'SC K Means':'Spatial Clustering';
  const pages=regionalPages({r:connected&&shown,article,style,update,epoch,fail,title,t});
  return <AnalysisFrame heading={t(title)} keepSettings={connected} pageLabel={t} pages={pages}
    actions={shown&&!original&&<button onClick={()=>article.current!.querySelector<HTMLElement>('#hierarchy-field')?.focus()}>{t('Save Categories')}…</button>}
    shortcuts={shown&&<button onClick={()=>[...article.current!.querySelectorAll('[data-cluster-map]')].find(m=>!m.closest('[hidden]'))?.scrollIntoView({block:'center'})}>{t('Cluster Map')}</button>}
    result={r} rows={data.keys.length}
    {...{busy,error,onClose,selected}} onSelect={link.onSelect} className="region21" data-chapter="2.09">
    <style>{regionStyle}</style>
    <form onSubmit={compute}>
      <h2>{t(title+' Settings')}</h2>
      <fieldset disabled={busy}>
        {!named && select('mode','Analysis',modes)}
        {o.mode==='repair'&&select('indicator','Select Cluster Indicator',{'':named?'Select a saved indicator':'Compute initial clusters',...indicatorOpts})}
        {named&&!Object.keys(indicatorOpts).length&&<p role="status">{t('No saved cluster indicator with 2–64 integer categories.')}</p>}
        {o.mode==='repair'&&data.keys.length<=512&&<label><input type="checkbox" data-trace-repair="" checked={!!o.traceRepair}
          onChange={e=>patch({traceRepair:e.target.checked})}/>{t('Show component moves')}</label>}
        {!o.indicator&&!named&&select('method','Method',methods)}
        {!o.indicator&&o.method==='ward'&&<>
          {select('linkage','Linkage',{ward:'Ward’s linkage',single:'Single linkage',complete:'Complete linkage',average:'Average linkage'})}
          {select('distance','Distance Function',{euclidean:'Euclidean',manhattan:'Manhattan'},o.linkage==='ward')}
        </>}
        {checked&&['kmeans','kmedians'].includes(o.method)&&<p data-weighting-method={o.method}>
          {t(o.method==='kmeans'?'Spatial weighting uses K-Means++ and Euclidean distance without PCA or a minimum bound.':
            'Spatial weighting uses random starts and Manhattan distance without PCA or a minimum bound.')}
        </p>}
        {checked&&['pam','spectral'].includes(o.method)&&<p data-weighting-method={o.method}>
          {t(o.method==='pam'?'Spatial weighting uses FastPAM, LAB and Manhattan distance.':'Spatial weighting uses K-NN, Euclidean distance and K-Means++.')}
        </p>}
        {o.mode!=='only' && <RegionFields labelFor={labelFor} max={30} key={pickerKey} {...{fields,columns:cols}} change={v=>{clear();choose(v)}}/>}
        {!named&&<label><input type="checkbox" data-centroids="" checked={checked} onChange={e=>patch({mode:e.target.checked?'auto':'attributes'})}/>{t('Use geometric centroids')}</label>}
        {['include','only'].includes(o.mode)&&<>
          <label><input type="checkbox" data-ceara-projection="" checked={!!o.cearaMercator}
            onChange={e=>patch({cearaMercator:e.target.checked})}/> Ceará sample projection · Mercator (GRS 80)</label>
          {o.cearaMercator&&<small>Standard parallel 2° S · Central meridian 43° W · False easting 5,000 km · False northing 10,000 km</small>}
          {o.mode==='only'?<label><input type="checkbox" data-compare-scale="" checked={!!o.compareScale}
            onChange={e=>patch({compareScale:e.target.checked})}/> Compare Raw and Standardize (Z)</label>:
            data.keys.length<=512&&<label><input type="checkbox" data-axes127="" checked={!!o.inspectAxes}
              disabled={o.transform!=='zscore'} onChange={e=>patch({inspectAxes:e.target.checked})}/>
              Compare X and Y separately · Standardize (Z)</label>}
        </>}
        {modesXY.includes(o.mode)&&!o.cearaMercator&&select('epsg','Projected coordinates',{32724:'UTM 24S · Ceará',32616:'UTM 16N',3435:'Illinois East (ftUS)',3857:'Web Mercator'})}
        {checked && <div>
          <label><input type="checkbox" data-assess="" checked={!!o.assess}
            onChange={e=>patch({assess:e.target.checked})}/>{t('Compare weights and regional methods')}</label>
          <button type="button" data-optimize="" disabled={!fields.length} aria-pressed={o.mode==='auto'} onClick={e=>{
            const next={...o,mode:'auto'};
            set(next);compute(e,next);
          }}>{t('Auto Weighting')}</button>
          <input type="range" aria-label={t('Weighting slider')} step=".01" min="0" max="1"
            value={o.mode==='auto'?r?.spatial.applied??1:o.weight} onChange={e=>patch({mode:'manual',weight:+e.target.value})}/>
          <label>{t('Weighting')}
            <input type="number" min="0" max="1" step="any" data-regional-setting="weight" required
              value={o.mode==='auto'?r?.spatial.weight?.toFixed(6)??1:o.weight}
              onChange={e=>patch({mode:'manual',weight:e.target.value===''?'':+e.target.value})}/>
          </label>
        </div>}
        <RegionWeights {...{select,data,run,fail}}/>
        {o.mode==='only'?<p>{t('Raw projected X-Centroids and Y-Centroids')}</p>:select('transform','Transformation',{zscore:'Standardize (Z)',raw:'Raw',mad:'Standardize (MAD)',range:'Range Standardize',adjust:'Range Adjust',demean:'Demean'})}
        {!o.indicator&&!named&&<>
          {numeric('k','Number of Clusters',2,Math.min(20,data.keys.length))}
          {o.mode==='repair'&&o.method==='kmeans'&&<>
            <RegionalBound key={pickerKey} {...{o,patch,data,time}}/>
            {select('init','Initialization Method',{'kmeans++':'KMeans++',random:'Random'})}
            <label>{t('Distance Function')}<select disabled value="euclidean"><option value="euclidean">{t('Euclidean')}</option></select></label>
          </>}
          {o.method==='spectral'&&numeric('neighbors','Neighbors',1,data.keys.length-1)}
          {!['ward','pam'].includes(o.method)&&<>
            {numeric('starts','Initialization Re-runs',1,1000)}
            {numeric('iterations','Maximum Iterations',1,10000)}
          </>}
          {o.method!=='ward'&&<>
            <label><input type="checkbox" checked={fixed} onChange={e=>{fix(e.target.checked);clear()}}/>{t('Use Specified Seed')}</label>
            {fixed&&<>{numeric('seed','Seed',1,2147480000)}
              <button type="button" onClick={()=>patch({seed:random()})}>{t('Change Seed')}</button></>}
          </>}
        </>}
        {connected&&<button type="button" data-region-publish="" disabled={!r||original||preview!==2||!output[0].trim()}
          onClick={()=>article.current!.querySelector<HTMLElement>('#hierarchy-save')?.click()}>{t('Save / Show Map')}</button>}
        {connected&&<label>{t('Save Cluster in Field')}<input data-region-output="" maxLength={64} value={output[0]} onChange={e=>output[1](e.target.value)}/></label>}
        <div className="top21">
          <button type="submit" disabled={(o.mode!=='only'&&!fields.length)||(named&&!o.indicator)}>{t(busy?'Computing…':o.mode==='auto'?'Run Auto Weighting':'Run')}</button>
          <button type="button" onClick={()=>{clear();set(reset());fix(true);output[1](defaultField);choose(initFields());resetPicker(n=>n+1)}}>{t('Reset')}</button>
        </div>
      </fieldset>
    </form>
    <article ref={article}>
      <div className="top21"><strong>{data.name} · {data.keys.length} {t('observations')}</strong>
        <output>{selected.length} {t('selected')}</output><button onClick={onClose}>{t('Close')}</button></div>
      {error&&<p role="alert">{error}</p>}
      {alreadyConnected&&<p role="status" data-already-connected="">{t('All original clusters are connected. No moves are needed.')}</p>}
      {!alreadyConnected&&o.traceRepair&&r?.spatial?.before&&<SpatialRepair {...{preview,previewStep,style}} result={r} {...{data,...link}} selected={new Set<number>(selected)}/>}
      {r?.scaled&&<CoordinateWeights result={r} unit={o.epsg===3435&&!o.cearaMercator?'ftUS':'m'}
        show={review} {...{view,data,selected,...link}}/>}
      {r?.axesComparison&&<CoordinateFeatures fits={r.axesComparison} change={setAxis} {...{axis,data,selected,...link}}/>}
      {text&&<details data-repair-text="">
        <summary>{t('Cluster summary')} · {t(original?'Before repair':'After repair')}</summary>
        <ReportTextArea key={String(original)} title={t('Cluster summary')} name={kind+(original?'-before':'-after')} text={text} epoch={epoch} height={310}/>
      </details>}
      {r?<RegionResults labelFor={labelFor} hideMap={preview!==2} key={r.axesComparison?axis:view} style={connected?style:undefined} output={connected?output:undefined} original={original} onSource={sourceClusters=>{previewStep(2);update({sourceClusters})}} result={view?r.scaled:r.axesComparison?.[axis]??r} {...{data,selected,run,...link}} field={connected?kind:view?'scaled':o.mode==='repair'?'SCkm':'spatial'}/>:
        <p>{t(named?'Choose a saved cluster field and the variables used to assess fit.':'Compare attributes, projected centroids and spatial weighting. Run Make Spatial to connect separate components.')}</p>}
    </article>
  </AnalysisFrame>;
}
