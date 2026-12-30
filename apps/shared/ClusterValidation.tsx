import type {ClusterId} from './partition-matching.ts';
import type {HierarchicalClusteringData} from './HierarchicalClustering.tsx';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, StudyData, SelectSlots, RunModel, RecordView} from './types.ts';
import {AnalysisFrame} from './WindowFrame.tsx';
import React,{useState,useRef,useEffect} from 'react';
import {matchPartitions,partitionPair} from './partition-matching.ts';
import {ClusterMutualInformation} from './ClusterMutualInformation.tsx';
import {PooledRates} from './PooledRateComparison.tsx';
import {ClusterConnectivity} from './ClusterConnectivity.tsx';
import {PairAgreementCounts,PartitionComparisonMatrix,SavePartitionMatch} from './PartitionComparison.tsx';
import {Regions} from './Advanced.tsx';
import {clusterSwatch as swatch} from './clusterViews.ts';
import {MapHost} from './MapWindow.tsx';
import {validationReportFile} from './indicatorViews.ts';
import {ValidationSummary,validationText} from './ValidationSummary.tsx';
import {regionInputs,RegionFields,regionStyle,RegionWeights,cearaFields,cearaExample} from './SpatialClustering.tsx';

import {usePlotText} from './locale.tsx';
import {clusterPages} from './ClusterPages.tsx';
import {SaveHierarchy} from './HierarchicalClustering.tsx';
import {autoRestore} from './view-state.ts';
import {expandedColumns,periodLabel} from './periods.ts';
import {indicatorIds,indicatorSpec,indicatorKeys,column,indicators} from './indicatorViews.ts';

export type ClusterValidationResult = {
  origin: ClusterValidationPart;
  target: ClusterValidationPart;
  matrix?: {columns: ClusterValidationResult['comparison'][][]; additional: ClusterValidationPart[]};
  comparison: ClusterValidationColItem & {
    counts: number[][];
    mi: number;
    entropy: number[];
    expected: number;
    pairs: Record<string, number>;
  };
};

type ClusterValidationPart = {
  fit: {totalSS: number; withinSS: number; betweenRatio: number};
  balance: {
    mean: number;
    entropy: number;
    stdEntropy: number;
    simpson: number;
    stdSimpson: number;
    n: number;
    min: number;
    max: number;
  };
  detail: ClusterValidationDetailItem[];
  ids: ClusterId[];
  sizes: number[];
  values: number[];
  connected: boolean;
  ratio: number;
  joins: number;
  neighbors: number;
};

type ClusterValidationDetailItem = {
  path: number[];
  components: number[][];
  area: number;
  perimeter: number;
  ipq: number;
  fragmentation: {
    n: number;
    entropy: number;
    stdEntropy: number;
    simpson: number;
    stdSimpson: number;
    min: number;
    max: number;
    mean: number;
  };
  neighbors: number;
  joins: number;
  ratio: number;
  diameter: number;
  stepsPerObservation: number;
};

type ClusterValidationData = HierarchicalClusteringData &
  StudyData & {
    fields: string[];
  };

type ClusterValidationSettings = {
  origin: string;
  inspectConnectivity: boolean;
  target: string;
};

type ValidationOptions = {
  additional: string[];
  originIndicator: string;
  targetIndicator: string;
  mapIndex: number;
  epsg: number;
  shape?: string;
  background?: string;
  inspectConnectivity: boolean;
  k: number;
  weights: string;
};
type ClusterValidationView = {
  fields: string[];
  options: ValidationOptions;
  outlets: {validationReport: boolean};
  kind: string;
};

type ClusterValidationColItem = {
  ari: number;
  nid: number;
};

type ClusterValidationHost = {
  publish: (kind: string, model: unknown, reopen: boolean) => void;
};

const solutions=indicators;
const indicatorTitle=(v: string,labelFor=(f: string)=>f)=>solutions[v as keyof typeof solutions]??labelFor(column(v));
const colors=['#076d73','#264b73'];
const mode=(e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>)=>e.shiftKey?'add':e.metaKey||e.ctrlKey?'toggle':'replace';
const fmt=(v: number)=>v==null?'—':v.toFixed(4);
const dot=(i: number)=><span aria-hidden style={{display:'inline-block',width:9,height:9,background:swatch(i),borderRadius:2,marginRight:4}}/>;
const style=regionStyle+`
.region21 .measure22{display:flex;gap:16px;flex-wrap:wrap;margin:10px 0;color:#395776}
.region21 .measure22 strong{font-size:19px;font-variant-numeric:tabular-nums;color:#084d59;display:block}
.region21 .maps22{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.region21 .valid-map{display:grid;grid-template-columns:minmax(95px,21%) 1fr;align-items:start;gap:8px}
.region21 .valid-map aside{display:grid;gap:3px;max-height:355px;overflow:auto}
.region21 .valid-map button{text-align:left;overflow-wrap:anywhere}
.region21 .maps22 h3{font-size:14px;margin:0}.region21 .maps22 section{min-width:0}
.region21 .matrix22 td,.region21 .matrix22 th{padding:3px}
.region21 .matrix22 button{padding:4px 6px;border:0}
.region21 .matrix22 th:first-child{position:sticky;left:0;text-align:left}
.region21 button[aria-pressed=true]{background:#ddeff0;box-shadow:inset 0 0 0 1px #257880}
.region21 .legend22{display:flex;gap:4px;flex-wrap:wrap;margin:5px 0 10px}
.region21 .legend22 button{font-size:12px;padding:3px 6px}`;

export function clusterOverlap(result: ClusterValidationResult,i: number | null,j: number | null){
  return result.origin.values.flatMap((v: number,id: number)=>(i==null||v===i+1)&&(j==null||result.target.values[id]===j+1)?[id]:[]);
}
function ValidityTable({name,part:p,select}: { name: string; part: ClusterValidationPart; select: (index: number, event: React.MouseEvent<HTMLButtonElement, MouseEvent>) => void }){
  const b=p.balance,t=usePlotText();
  return <details open><summary>{name} · {t(p.connected?'Connected regions':'Fragmentation')}</summary>
    <div className="measure22">
      {p.fit&&<><span>TSS<strong>{fmt(p.fit.totalSS)}</strong></span><span>BSS<strong>{fmt(p.fit.totalSS-p.fit.withinSS)}</strong></span><span>WSS<strong>{fmt(p.fit.withinSS)}</strong></span><span>BSS / TSS<strong>{fmt(p.fit.betweenRatio)}</strong></span></>}
      <span>{t('Entropy · standardized')}<strong>{fmt(b.entropy)} · {fmt(b.stdEntropy)}</strong></span>
      <span>{t('Simpson · standardized')}<strong>{fmt(b.simpson)} · {fmt(b.stdSimpson)}</strong></span>
      <span>{t('Join count ratio')}<strong>{fmt(p.ratio)}</strong></span>
    </div>
    <p>{b.n } {t('clusters')} · {t('Min')} {b.min} · {t('Mean')} {b.mean.toFixed(2)} · {t('Max')} {b.max} · {p.joins} {t('joins')} / {p.neighbors} {t('neighbors')}</p>
    <div style={{overflowX:'auto'}}>
      <table><thead><tr>{['Cluster','N','Fraction','Neighbors','Joins','Ratio',...(p.connected?
        ['Area','Perimeter','IPQ','Diameter','Steps / N']:['#Sub','Entropy','Std. E','Simpson','Std. S','Min','Max','Mean'])].map(v=><th key={v}>{t(v)}</th>)}</tr></thead>
        <tbody>{p.detail.map((d: ClusterValidationDetailItem,i: number)=>{
          const f=d.fragmentation;
          return <tr key={i} data-validity-row={i} data-detail={JSON.stringify(d)}>
            <td><button onClick={e=>select(i,e)}>{dot(i)}{p.ids[i]}</button></td>
            <td>{p.sizes[i]}</td><td>{fmt(p.sizes[i]/p.values.length)}</td>
            <td>{d.neighbors}</td><td>{d.joins}</td><td>{fmt(d.ratio)}</td>
            {p.connected?<><td>{d.area.toPrecision(5)}</td><td>{d.perimeter.toPrecision(5)}</td><td>{d.ipq.toFixed(6)}</td><td>{d.diameter}</td><td>{fmt(d.stepsPerObservation)}</td></>:
              <><td>{f?.n??0}</td><td>{fmt(f?.entropy)}</td><td>{fmt(f?.stdEntropy)}</td>
              <td>{fmt(f?.simpson)}</td><td>{fmt(f?.stdSimpson)}</td><td>{f?.min??'—'}</td><td>{f?.max??'—'}</td><td>{fmt(f?.mean)}</td></>}
          </tr>;
        })}</tbody>
      </table>
    </div>
    {p.connected?<small>{t('IPQ follows GeoDa. Polygon perimeters include shared borders. Point clusters use the convex hull.')}</small>:
       <small>{t('Connected clusters have no subcluster fragmentation measures.')}</small>}
  </details>;
}

export function ValidityResults({title=indicatorTitle,data,result:r,settings:o,selected,onSelect,onPreview,onCancel,run,mapIndex,showMap,mapStyle,hideMap,pooled}: {
  title?: (value: string) => string;
  data: ClusterValidationData;
  result: ClusterValidationResult;
  settings: ClusterValidationSettings;
  selected: number[];
  onSelect: SelectSlots;
  onPreview?: SelectSlots;
  onCancel?: () => void;
  run: RunModel;
  mapIndex: number;
  showMap: (i: number) => void;
  mapStyle: LegacyRecord;
  hideMap: boolean;
  pooled: (enabled: boolean) => void;
}){
  const t=usePlotText(),{origin:a,target:b,comparison:c}=r;
  const [checked,check]=useState([o.origin==='skater'?1:0]),[mask,setMask]=useState(false);
  const focus=checked[0];
  const setFocus=(i: number)=>check([i]);
  const {masked,sizes,unmatched,values}=matchPartitions(r,checked);
  const active=new Set(selected);
  const select=(i: number | null,j: number | null,e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>)=>{if(i!=null)setFocus(i);onSelect?.(clusterOverlap(r,i,j),mode(e));};
  const matchedSlots=(j: number)=>masked.flatMap((v: number,i: number)=>v===j+1?[i]:[]);
  const heat=Math.max(...c.counts.flat());
  return <>
    <div className="measure22">
      <span>{t('Adjusted Rand Index')}<strong data-ari={c.ari}>{fmt(c.ari)}</strong></span>
      <span>{t('Normalized Information Distance')}<strong data-nid={c.nid}>{fmt(c.nid)}</strong></span>
      <span>{t('Mutual information')}<strong>{fmt(c.mi)}</strong></span>
    </div>
    {!o.inspectConnectivity&&a.connected&&b.connected&&<PooledRates onDisplay={pooled} origin={a} target={b} titles={[title(o.origin),title(o.target)]}
      {...{data,run,selected,onSelect,onPreview,onCancel}}/>}
    <PairAgreementCounts {...{r,data,focus,onSelect}}/>
    <ClusterMutualInformation {...{r,select}}/>
    <div hidden={hideMap}>
      <div className="top21">
        {[o.origin,o.target].map((v,i)=><button key={v} type="button" data-valid-map={i}
          aria-pressed={mapIndex===i} onClick={()=>showMap(i)}>{title(v)}</button>)}
      </div>
      {[a,b].map((p,k)=><section key={k} hidden={k!==mapIndex}>
        <h3 style={{color:colors[k]}}>{t(k?'Target':'Origin')} · {title(k?o.target:o.origin)}</h3>
        <Regions mapStyle={{...mapStyle,categoryLabels:[null,...p.ids.map(String)]}} {...{data,mode,onSelect,onPreview,onCancel}} selected={active}
          values={k&&mask?masked:p.values} pointColors={(k&&mask?masked:p.values).map((v: number)=>v?swatch(v-1):'#ffffff')}/>
        <div className="legend22">
          {p.ids.map((id: ClusterId,i: number)=>{
            const count=k&&mask?sizes[i]:p.sizes[i];
            return <button key={id} data-cluster={k+'-'+i} disabled={!count}
                onClick={e=>k?mask?onSelect?.(matchedSlots(i),mode(e)):select(null,i,e):select(i,null,e)}>
              {dot(i)}{id} ({count})</button>;
          })}
          {k===1&&mask&&<button onClick={e=>onSelect?.(matchedSlots(-1),mode(e))}>{t('Unmatched')} ({unmatched})</button>}
        </div>
      </section>)}
    </div>
    <h3>{t('Cluster Match Map')}</h3>
    <div className="top21">
      <label>{t('Origin cluster')}
        <select value={focus} data-match-origin="" onChange={e=>setFocus(+e.target.value)}>
          {a.ids.map((id: ClusterId,i: number)=><option value={i} key={id}>{id} ({a.sizes[i]})</option>)}
        </select>
      </label>
      <button data-mask="" aria-pressed={mask} onClick={()=>{setMask(!mask);showMap(1)}}>{t(mask?'Show all targets':'Map matching categories')}</button>
      <span data-unmatched={unmatched}>{a.values.length-unmatched} {t('matched')} · {unmatched} {t('unmatched')}</span>
    </div>
    <details>
      <summary>{t('Select clusters to compare')}</summary>
      <div className="legend22">{a.ids.map((id: ClusterId,i: number)=><label key={id}>
        <input type="checkbox" data-origin-check={i} checked={checked.includes(i)}
          disabled={checked.length===1&&i===focus} onChange={e=>{
            check(e.target.checked?[...checked,i]:checked.filter(k=>k!==i));
            setMask(true);showMap(1);
          }}/> {id} ({a.sizes[i]})</label>)}</div>
      {<SavePartitionMatch {...{data,run,values}}/>}
    </details>
    <p>{t('Select a cell to highlight its intersection. Rows represent origin clusters and columns represent target clusters.')}</p>
    <div style={{overflowX:'auto'}}>
      <table className="matrix22">
        <thead><tr><th>{t('Origin ↓')}</th>
          {b.ids.map((v: ClusterId,j: number)=><th key={v}><button onClick={e=>select(null,j,e)}>{dot(j)}{v}</button></th>)}<th>N</th></tr>
        </thead>
        <tbody>{c.counts.map((row: number[],i: number)=><tr key={i}>
          <th><button aria-pressed={checked.includes(i)} onClick={e=>select(i,null,e)}>{dot(i)}{a.ids[i]}</button></th>
          {row.map((n: number,j)=><td key={j} style={{background:'rgba(0,123,133,'+Math.sqrt(n/heat)*.35+')'}}>
            {n?<button data-overlap={i+'-'+j} style={{background:'transparent'}} title={a.ids[i]+' × '+b.ids[j]}
              onClick={e=>select(i,j,e)}>{n}</button>:'·'}
          </td>)}<td>{a.sizes[i]}</td></tr>)}
        </tbody>
      </table>
    </div>
    <h3>{t('Internal Validation')}</h3>
    <ValidityTable name={title(o.origin)} part={a} select={(i,e)=>select(i,null,e)}/>
    <ValidityTable name={title(o.target)} part={b as ClusterValidationPart} select={(j,e)=>select(null,j,e)}/>
  </>;
}

function ValidationReport({title,r,o,data,run,update,labels,mapStyle,...link}: {
  title: (value:string)=>string;
  r: ClusterValidationResult;
  o: ValidationOptions;
  data: ClusterValidationData;
  run: RunModel;
  update: (value: LegacyRecord) => void;
  labels: string[];
  mapStyle: LegacyRecord;
  onSelect: SelectSlots; selected: number[]; onPreview?: SelectSlots; onCancel?: () => void;
}){
  const t=usePlotText();
  const [pair,pick]=useState(()=>o.mapIndex?[0,o.mapIndex]:[0,1]);
  const [rates,setRates]=useState(false);
  const {selected,onSelect,onPreview,onCancel}=link;
  const showMap=(mapIndex: number)=>{
    update({mapIndex});
    if(!pair.includes(mapIndex))pick(mapIndex?[0,mapIndex]:[0,1]);
  };
  const p=r.origin;
  const select=(i: number)=>onSelect(p.values.flatMap((v: number,j: number)=>v===i+1?[j]:[]),'replace');
  return <>
    {o.inspectConnectivity&&<ClusterConnectivity index={o.mapIndex} key={o.mapIndex} result={r} {...{labels,data,mode,mapStyle,showMap,...link}}/>}
    {r.matrix&&<PartitionComparisonMatrix result={r} labels={labels} current={pair} choose={v=>{pick(v);setRates(false);update({mapIndex:v[0]})}}/>}
    {r.target?<ValidityResults title={title} key={pair.join('-')} result={partitionPair(r,pair[0],pair[1])}
      settings={{inspectConnectivity:o.inspectConnectivity,origin:indicatorKeys(o)[pair[0]],target:indicatorKeys(o)[pair[1]]}}
      pooled={setRates} mapIndex={pair.indexOf(o.mapIndex)} showMap={(i: number)=>showMap(pair[i])}
      hideMap={o.inspectConnectivity||rates} {...{mapStyle,data,run,...link}}/>:<>
        <h3>{t('Spatial Validation')} · {labels[0]}</h3>
        <div className="valid-map" hidden={o.inspectConnectivity}>
          <aside>{p.ids.map((id: ClusterId,i: number)=><button key={id} data-cluster={'0-'+i} onClick={()=>select(i)}>
            {dot(i)}{id} ({p.sizes[i]})</button>)}</aside>
          <Regions mapStyle={{...mapStyle,categoryLabels:[null,...p.ids.map(String)]}} {...{data,mode,onSelect,onPreview,onCancel}}
            selected={new Set(selected)} values={p.values} pointColors={p.values.map((v: number)=>swatch(v-1))}/>
        </div>
        <ValidityTable name={labels[0]} part={p} select={select}/>
    </>}
  </>;
}

export function ClusterValidation({time,kind,data,reportLog=[],run,onClose,epoch,view,record,initialFit,...link}: {
  time: LegacyRecord;
  kind: string;
  data: ClusterValidationData;
  reportLog?: string[];
  run: RunModel;
  onClose: () => void;
  epoch: number|string;
  view: ClusterValidationView;
  record: RecordView;
  initialFit?: LegacyRecord;
  onSelect: SelectSlots; selected: number[]; onPreview?: SelectSlots; onCancel?: () => void;
}){
  const t=usePlotText(),report=useRef<HTMLElement>(null),cols=expandedColumns(Object.keys(data.columns),time),demo=cearaExample(data);
  const labelFor=(f: string)=>periodLabel(time,f),title=(v: string)=>indicatorTitle(v,labelFor);
  const saved=view?.kind===kind?view:null;
  const [o,set]=useState<ValidationOptions>(()=>saved?.options??{originIndicator:demo?'ward':'',targetIndicator:demo?'kmeans':'',
    k:demo?12:Math.min(3,data.keys.length),weights:data.hasWeights?'active':'queen',
    epsg:demo?32724:3857,additional:[],inspectConnectivity:false,mapIndex:0});
  const [fields,choose]=useState(()=>saved?.fields??(demo?cearaFields:[]));
  const [busy,wait]=useState(false),[error,fail]=useState(''),[r,show]=useState<ClusterValidationResult | null>(null);
  const {originIndicator:origin,targetIndicator:target}=o;
  const keys=indicatorKeys(o).filter(Boolean),labels=keys.map(title);
  const stored=keys.every(column);
  const [assess,assessFit]=useState(!!saved?.fields.length);
  const inputs=stored&&!target&&!assess?[]:fields;
  const update=(part: Partial<ValidationOptions>)=>set((prev)=>({...prev,...part}));
  function patch(part: Partial<ValidationOptions>){
    if(r)record(null,null);
    show(null);fail('');
    const next={...o,...part,mapIndex:0};
    if(part.originIndicator!==undefined&&!fields.length&&!column(part.originIndicator))choose(demo?cearaFields:cols.slice(0,3));
    if(next.originIndicator===next.targetIndicator)next.targetIndicator='';
    next.additional=next.targetIndicator?next.additional.filter((k: string)=>k!==next.originIndicator&&k!==next.targetIndicator):[];
    set(next);
  }
  async function submit(e?: React.FormEvent){
    e?.preventDefault();if(busy)return;
    wait(true);fail('');
    try{show(await run(indicatorSpec({kind,fields:inputs,options:o})) as ClusterValidationResult);}
    catch(err){fail(errorMessage(err))}finally{wait(false)}
  }
  useEffect(()=>{
    if(!saved)return;
    if(initialFit)show(initialFit as ClusterValidationResult);
    else if(autoRestore(saved,data))submit();
    else fail(t('Review settings and run again.'));
  },[]);
  const parts=r?[r.origin,r.target,...(r.matrix?.additional??[])].filter(Boolean):[];
  const active=parts[o.mapIndex];
  const current=active?validationText(active,labels[o.mapIndex],o.epsg,t):null;
  const reports=React.useMemo(()=>current?[current,...reportLog.filter((s,i)=>i||s!==current)].slice(0,10):[],
    [current,reportLog]);
  useEffect(()=>{
    if(current)reportLog.splice(0,reportLog.length,...reports);
  },[reports]);
  useEffect(()=>{
    if(!r)return;
    const {ids,values,sizes,detail,connected,balance,joins,neighbors,ratio,fit}=active;
    record(inputs,o,{...(time?{indicatorLabels:labels,inputLabels:inputs.map(labelFor)}:{}),
      ids,counts:sizes,connected,balance,joins,neighbors,ratio,fit,detail,
      reportCount:reports.length,outputs:{reports},
      ...(r.comparison?{ari:r.comparison.ari,nid:r.comparison.nid,overlap:r.comparison.counts,
        comparisons:r.matrix?.columns.map((col: ClusterValidationColItem[])=>col.map(({ari,nid}: ClusterValidationColItem)=>({ari,nid})))}:{}),
      ...(data.keys.length<=1000?{members:{keys:data.keys,labels:values}}:{})});
  },[r,o,current,time]);
  const host=React.useContext(MapHost) as ClusterValidationHost;
  const openReport=useRef(!!view?.outlets?.validationReport);
  const text=validationReportFile(reports),reportTitle=t('Spatial Validation Summary');
  function publishReport(reopen: boolean){
    openReport.current=true;
    host?.publish?.('validationReport',{renderer:'validationReport',title:reportTitle,text,keys:data.keys},reopen);
  }
  useEffect(()=>{
    if(text&&openReport.current)publishReport(false);
  },[text,reportTitle]);
  const candidates=React.useMemo(()=>expandedColumns(data.fields??cols,time)
    .filter(c=>!Object.hasOwn(data.columns,c)||indicatorIds(data.columns[c])),[data.fields,data.columns,time]);
  const choices={...Object.fromEntries(candidates.map((c: string)=>['field:'+c,t('Table')+' · '+labelFor(c)])),...solutions};
  const settings={...o,origin,target};
  const {select,numeric}=regionInputs(settings,(part: Partial<ValidationOptions> & {origin?:string;target?:string})=>{
    if('origin' in part)patch({originIndicator:part.origin});
    else if('target' in part)patch({targetIndicator:part.target});
    else patch(part);
  },t);
  const mapStyle={shape:o.shape,background:o.background};
  const pages=active?clusterPages({t,report,style:mapStyle,update,epoch,fail,title:labels[o.mapIndex],fit:active,
    legend:active.ids.map((label: ClusterId,i: number)=>({label:String(label),count:active.sizes[i],color:swatch(i)}))}):{};
  return <AnalysisFrame heading={t('Validation')} keepSettings pageLabel={t} pages={pages} result={r} selected={link.selected} rows={data.keys.length}
    shortcuts={active&&<button data-open-validation-report="" onClick={()=>publishReport(true)}>{reportTitle}</button>}
    actions={active&&<button onClick={()=>report.current!.querySelector<HTMLElement>('#hierarchy-field')?.focus()}>{t('Save Categories')}…</button>}
    {...{busy,error,onClose}} onSelect={link.onSelect} className="region21"><style>{style}</style>
    <form onSubmit={submit}><h2>{t('Validation Settings')}</h2>
      <fieldset disabled={busy}>
        {select('origin','Select Cluster Indicator',{'':'Choose an indicator',...choices},false,6)}
        <RegionWeights {...{select,data,run,fail}}/>
        {select('target','Compare indicators',{'':'None',...Object.fromEntries(Object.entries<string>(choices).filter(([v])=>v!==origin))},!origin)}
        {target&&<button type="button" onClick={()=>patch({originIndicator:target,targetIndicator:origin})}>{t('Swap indicators')}</button>}
        {!stored&&numeric('k','Number of Clusters',2,Math.min(64,data.keys.length))}
        {select('epsg','Compactness projection',{3857:'Web Mercator',4326:'WGS 84 · legacy degrees',...Object.fromEntries(
          [32600,32700].flatMap(code=>Array.from({length:60},(_,i)=>[code+i+1,'UTM '+(i+1)+(code===32600?'N':'S')])) )})}
        {o.epsg===4326&&<p role="note">{t('Planar degrees and square degrees')}</p>}
        {stored&&origin&&!target&&<label><input type="checkbox" checked={assess}
          onChange={e=>{assessFit(e.target.checked);patch({})}}/>{t('Include measures of fit')}</label>}
        {(!stored||target||assess)&&<RegionFields labelFor={labelFor} max={30} min={stored?0:1} fields={fields} columns={cols} change={v=>{choose(v);patch({})}}/>}
        {target&&<details>
          <summary>{t('Compare more indicators')} ({o.additional.length})</summary>
          <p>{t('Select up to six more indicators to build an ARI and NID matrix.')}</p>
          <select aria-label="Additional indicators" multiple size={8} value={o.additional}
            onChange={e=>patch({additional:Array.from(e.target.selectedOptions,s=>s.value)})}>
            {Object.entries<string>(choices).filter(([v])=>v!==origin&&v!==target).map(([v,name])=>
              <option key={v} value={v} disabled={o.additional.length>=6&&!o.additional.includes(v)}>{name}</option>)}
          </select>
        </details>}
        <label><input data-inspect-paths="" type="checkbox" checked={o.inspectConnectivity}
          onChange={e=>patch({inspectConnectivity:e.target.checked})}/>{t('Inspect connectivity')}</label>
        <p className="top21"><button type="submit" disabled={!origin||!fields.length&&!stored}>{t(busy?'Computing…':'OK')}</button>
          <button type="button" onClick={onClose}>{t('Close')}</button></p>
      </fieldset>
      {error&&<p role="alert">{error}</p>}
    </form>
    <article ref={report}><div className="top21"><strong>{data.keys.length} {t('observations')} · {link.selected.length} {t('selected')}</strong>
      <button onClick={()=>link.onSelect([],'replace')}>{t('Clear selection')}</button></div>
      {r?<><ValidationSummary count={reports.length} text={text} epoch={epoch}/><ValidationReport {...{title,r,o,data,run,update,labels,mapStyle,...link}}/>
        <SaveHierarchy data={data} run={run} result={{labels:active.values,model:'validity22'}}/>
      </>:<p>{t('Choose a cluster indicator and spatial weights. A second indicator is optional.')}</p>}
    </article>
  </AnalysisFrame>;
}
