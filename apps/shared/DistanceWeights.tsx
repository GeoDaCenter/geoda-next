import type {LegacyRecord, RunModel} from './types.ts';
import React,{useEffect,useRef,useState} from 'react';

import {usePlotText} from './locale.tsx';
import {kernelOptions,kernelNames,bandwidthNames} from './kernel-weights.ts';
import {expandedColumns,groupOf,periodColumns,periodLabel} from './periods.ts';
import {VariablePicker} from './VariablePicker.tsx';
import {blockParams} from './weightsCommand.ts';
import {TieSettings} from './WeightsOperations.tsx';

export type DistanceWeightsParams = LegacyRecord &
  Partial<{
    fields: string[];
    block: string;
    blockFields: string[];
    family: string;
    method: string;
    transform: string;
    metric: string;
    source: string;
    epsg: number;
    center: string;
    xyUnits: string;
    kernel: string;
    diagonal: boolean;
    bandwidth: string;
    threshold: number;
    k: number;
    precision: number | string;
    order: number;
    includeLower: boolean;
    ties: string;
    tieSeed: number;
    power: number;
    left: string;
    right: string;
  }>;

export type DistanceWeightsTime = {
  groups: number[];
  labels: string[];
  index: number;
};

type DistanceWeightsData = {
  columns: Record<string, number[]>;
  keys: string[];
  fields: string[];
  epsg: number;
};

type DistanceWeightsStat = {
  threshold: number;
  sample: string;
  maxDistance: number;
  units: string;
  exact: number;
  duplicates: number;
};

type DistanceWeightsEntryItem = {
  name: string;
};

const operations={
  band:'Distance Band',knn:'K-Nearest Neighbors',kernel:'Kernel',queen:'Thiessen · Queen',rook:'Thiessen · Rook',
  block:'Block Weights',intersection:'Intersection',union:'Union',
  inclusive:'Make Symmetric · Union',mutual:'Make Symmetric · Intersection',average:'Average with transpose'
};
const transformations={raw:'Raw',demean:'Demean',standardize:'Standardize (Z)',mad:'Standardize (MAD)',range:'Range adjust',rangesd:'Range standardize'};
const metrics={euclidean:'Euclidean Distance',manhattan:'Manhattan Distance',km:'Arc Distance (km)',mi:'Arc Distance (mi)'};
const round=(x: number)=>Number(x.toPrecision(9)).toLocaleString('en-US',{maximumSignificantDigits:9});
export function BlockFields({columns,params,onChange,time}: {
  columns: string[];
  params: DistanceWeightsParams;
  onChange: (value: LegacyRecord) => void;
  time?: DistanceWeightsTime;
}){
  const t=usePlotText();
  const fields=params.block?[params.block,...(params.blockFields||[])]:[];
  return <>
    <VariablePicker id="weights22-block-fields" title="Block variables" columns={expandedColumns(columns,time)} labelFor={(f: string)=>periodLabel(time,f)} fields={fields}
      onChange={next=>onChange(next.length?blockParams(next):{method:'block'})}/>
    <small>{t('Members must match on every selected field. A one-member block is an isolate.')}</small>
  </>;
}
// An empty picker must not fall back to centroid weights.
export function distanceProblem({source,fields=[]}: { source?: string; fields?: string[] }){
  if(source==='variables'&&!fields.length)return 'Select a distance variable.';
  if(source==='xy'&&fields.length!==2)return 'Select another numeric coordinate.';
  if(new Set(fields).size!==fields.length)return 'Select distinct distance variables';
  return '';
}

export function DistanceWeights({data,time,entries=[],params={},onChange,run,advanced=false,embedding}: {
  data: Partial<DistanceWeightsData> & {keys: string[]};
  time?: DistanceWeightsTime;
  entries?: DistanceWeightsEntryItem[];
  params?: DistanceWeightsParams;
  onChange: (value: LegacyRecord) => void;
  run?: RunModel;
  advanced?: boolean;
  embedding?: LegacyRecord;
}){
  const t=usePlotText();
  const options=(map: Record<string, string>)=>Object.entries<string>(map).map(([key,label])=><option key={key} value={key}>{t(label)}</option>);
  const kernel=params.family==='kernel';
  const cols=Array.isArray(data.columns)?data.columns:Object.keys(data.columns||{});
  const method=params.method||'band', fields=params.fields||[];
  const transform=params.transform||'raw',metric=params.metric||'euclidean';
  const distance=['band','knn'].includes(method);
  const geo=!['variables','xy'].includes(params.source??'')&&fields.length===0;
  const problem=distanceProblem(params);
  const planar=['euclidean','manhattan'].includes(metric);
  const [stat,update]=useState<DistanceWeightsStat | null>(null),[message,note]=useState('');
  const queue=useRef(Promise.resolve()),api=useRef(run);
  api.current=run;
  const sample=JSON.stringify({metric,fields,transform,epsg:params.epsg,center:params.center,embedding});
  useEffect(()=>{
    if(!distance||problem)return;
    let stale=false;
    note('');
    const t=setTimeout(()=>{
      queue.current=queue.current.then(async()=>{
        if(stale)return;
        const v=await api.current!({model:'weights22',options:{action:'distance',params:JSON.parse(sample)}});
        if(!stale)update({sample,...v} as DistanceWeightsStat);
      }).catch(e=>{if(!stale)note(e.message);});
    },150);
    return ()=>{stale=true;clearTimeout(t);};
  },[sample,distance,problem]);
  const info=stat?.sample===sample?stat:null;
  const edit=(patch: LegacyRecord)=>onChange({...params,...patch});
  const variables=(patch: LegacyRecord)=>edit({threshold:undefined,xyUnits:undefined,...patch});
  function coordinate(axis: string,i: number){
    const field=fields[i],group=groupOf(time,field);
    const period=group?group.fields.indexOf(field):time?.index??0;
    const choose=(value: string)=>{
      const next=[...fields];next[i]=value;variables({fields:next});
    };
    return <label key={axis}>{axis}
      <select aria-label={'Distance '+axis} value={field||''} onChange={e=>choose(e.target.value)}>
        <option disabled value="">{t('Choose…')}</option>
        {periodColumns(cols,time,period).map(([name])=>
          <option key={name} value={name}>{groupOf(time,name)?.name??name}</option>)}
      </select>
      {!!time?.groups.length&&<select data-coordinate-period={axis} aria-label={t('Distance '+axis+' period')}
        disabled={!group} value={period} onChange={e=>group&&choose(group.fields[+e.target.value])}>
        {time.labels.map((label: string,j: number)=><option key={j} value={j} disabled={!group?.fields[j]}>{label}</option>)}
      </select>}
    </label>;
  }
  const matrixNames=entries.map((e: DistanceWeightsEntryItem)=><option key={e.name}>{e.name}</option>);
  const pick=(k: string,label: string,list: React.ReactNode,value?: string)=><label>{label}
    <select aria-label={label} value={value||''} onChange={e=>edit({[k]:e.target.value})}>
      <option disabled value="">{t('Choose…')}</option>{list}
    </select></label>;
  const pair=(k: string,label: string)=>pick(k,label,matrixNames,params[k as "left"|"right"]);
  function changeSource(next: string){
    if(next==='geometry')variables({source:next,fields:[],transform:'raw'});
    else if(next==='variables')variables({source:next,fields:cols.slice(0,2),transform:'standardize',metric:'euclidean'});
    else variables({source:'xy',fields:cols.includes('COORD_X')&&cols.includes('COORD_Y')?
        ['COORD_X','COORD_Y']:cols.slice(0,2),transform:'raw',metric:'euclidean'});
  }
  function chooseMethod(next: string){
    if(next===(kernel?'kernel':method))return;
    const carry=distance&&['band','knn','kernel'].includes(next);
    const base={...(advanced||carry?params:{})};
    if(!advanced)for(const key of ['family','kernel','bandwidth','diagonal'])delete base[key];
    if(next==='kernel'){
      delete base.threshold;
      delete base.ties;
      delete base.tieSeed;
      onChange({...base,...kernelOptions(data.keys.length)});
    }else{
      if(kernel){delete base.k;delete base.threshold}
      onChange({...base,method:next,...(next==='knn'?{ties:base.ties||'random'}:{})});
    }
  }
  const variablesMode=params.source==='variables'||fields.length>2;
  return <section className="distance22" aria-label="Distance Weight">
    <style>{`
      .distance22{display:flex;flex-direction:column;gap:8px;color:#214460;font-size:12px;min-width:0}
      .distance22 label{display:flex;align-items:center;gap:7px;min-width:0}
      .distance22 select,.distance22 input[type=number]{flex:1;min-width:48px;max-width:100%}
      .distance22 [data-coordinate-period]{flex:0 1 105px}
      .distance22 .vp-list{max-height:135px}
      .distance22 .d22-line{display:flex;gap:8px}.distance22 .d22-line label{flex:1}
      .distance22 .d22-info{border-radius:6px;background:#edf7f6;padding:8px;line-height:1.5;color:#245757}
      .distance22 .d22-notice{color:#8b4313}.distance22 input[type=range]{width:100%;accent-color:#00766e}
      .distance22 .d22-outline{display:grid;gap:7px;border:1px solid #d1dde7;padding:8px;border-radius:7px}
      .distance22 select[multiple]{min-height:95px}
    `}</style>
    {!embedding&&!(advanced&&kernel)&&<details open={advanced||!distance}>
      <summary>{t(advanced?'Method':'More methods')}</summary>
      <select id="distance22-method" aria-label="Distance method" value={kernel?'kernel':method}
        onChange={e=>chooseMethod(e.target.value)}>
        {options(advanced?{band:operations.band,knn:operations.knn}:operations)}
      </select>
    </details>}
    {method==='block'?<BlockFields columns={data.fields||cols} {...{params,onChange,time}}/>:['intersection','union','inclusive','mutual','average'].includes(method)?<>
      {pair('left','First weights')}
      {['intersection','union'].includes(method)&&pair('right','Second weights')}
      <small>{method==='average'?'(W + Wᵀ) / 2 · A reciprocal link receives 1 and a one-way link receives ½ in each direction.':
        'Combine binary links in source row order.'} The result excludes self-links.</small>
    </>:<>
      {!embedding&&<div className="d22-outline">
        <label>{t('Variables')}<select id="distance22-source" aria-label="Source of distance" value={geo?'geometry':variablesMode?'variables':'xy'}
          onChange={e=>changeSource(e.target.value)}>
          <option value="geometry">{t('Geometric centroids')}</option><option value="xy">{t('X and Y coordinates')}</option>
          {distance&&<option value="variables">{t('Variables')}</option>}
        </select></label>
        {geo?<>{distance&&<label>{t('Center')}<select aria-label="Center" value={params.center||'centroid'}
          onChange={e=>variables({center:e.target.value})}><option value="centroid">{t('Centroid')}</option><option value="mean">{t('Mean Center')}</option></select></label>}
          {planar&&distance&&<label>{t('Projection')}<input aria-label="Distance EPSG" type="number" step={1} min={1} placeholder={'EPSG '+(data.epsg||4326)}
            value={params.epsg??''} onChange={e=>variables({epsg:e.target.value?+e.target.value:undefined})}/></label>}
          {planar&&distance&&(params.epsg||data.epsg)===4326&&<small className="d22-notice">{t('Unprojected coordinates use degrees. Choose Arc Distance for km or miles.')}</small>}
        </>:variablesMode?<>
          <VariablePicker id="distance22-variables" title="Attribute variables"
            columns={expandedColumns(cols,time)} fields={fields} labelFor={(f: string)=>periodLabel(time,f)}
            onChange={next=>variables({fields:next})}/>
          <label>{t('Transformation')}<select aria-label="Distance transformation" value={transform}
            onChange={e=>variables({transform:e.target.value})}>{options(transformations)}</select></label>
        </>:<div className={time?.groups.length?'d22-coordinates':'d22-line'}>{['X','Y'].map(coordinate)}</div>}
        {!advanced&&distance&&planar&&!geo&&!variablesMode&&<label>{t('Coordinate units')}
          <select aria-label="Coordinate units" value={params.xyUnits||''}
            title="Label only. Use the units of the selected coordinates."
            onChange={e=>edit({xyUnits:e.target.value||undefined})}>
            <option value="">{t('Field units')}</option><option value="m">{t('Meters')}</option>
            <option value="km">{t('Kilometers')}</option><option value="mi">{t('Miles')}</option><option value="ft">{t('Feet')}</option>
          </select></label>}
        {distance&&<label>{t('Distance metric')}<select aria-label="Distance metric" value={metric}
          onChange={e=>variables({metric:e.target.value})}>
          {options(variablesMode?{euclidean:metrics.euclidean,manhattan:metrics.manhattan}:metrics)}
        </select></label>}
      </div>}
      {!embedding&&!advanced&&distance&&<div className="wm-tabs" aria-label={t('Method')}>
        {['band','knn','kernel'].map(mode=><button type="button" key={mode}
          id={'distance22-'+mode} aria-pressed={mode===(kernel?'kernel':method)}
          onClick={()=>chooseMethod(mode)}>{t(operations[mode as keyof typeof operations])}</button>)}
      </div>}
      {kernel&&!advanced&&<>
        <label>{t('Kernel function')}
          <select id="kernel229-function" value={params.kernel} onChange={e=>edit({kernel:e.target.value})}>
            {options(kernelNames)}
          </select>
        </label>
        <div className="d22-outline" role="radiogroup" aria-label={t('Diagonal')}>
          {['Diagonal weights = 1','Apply kernel to diagonal weights'].map((label,i)=>
            <label key={label}><input type="radio" id={'kernel229-diagonal-'+i} checked={params.diagonal===!!i}
              onChange={()=>edit({diagonal:!!i})}/>{t(label)}</label>)}
        </div>
        <div className="d22-outline" role="radiogroup" aria-label={t('Bandwidth')}>
          {Object.entries<string>(bandwidthNames).map(([mode,label])=>
            <label key={mode}><input type="radio" id={'kernel229-'+mode} checked={params.bandwidth===mode}
              onChange={()=>edit(kernelOptions(data.keys.length,{...params,bandwidth:mode}))}/>{t(label)}</label>)}
        </div>
        <small>{t('Zero weights at the boundary are retained.')}</small>
      </>}
      {distance&&<>
        {method==='band'?<>
          <label>{t(kernel?'Bandwidth':'Threshold distance')}
            <input type="number" min={0} step="any" id="distance22-threshold" aria-label="Threshold distance"
              value={params.threshold??''} placeholder={info?String(+info.threshold.toPrecision(10)):'Automatic'}
              onChange={e=>edit({threshold:e.target.value===''?undefined:+e.target.value})}/>
            <button type="button" title="Use the maximum nearest-neighbor distance" onClick={()=>edit({threshold:undefined})}>{t('Auto')}</button>
          </label>
          {info&&info.maxDistance>0&&<input aria-label="Adjust threshold" type="range" min={0}
            step="any" max={info.maxDistance} value={params.threshold??info.threshold}
            onChange={e=>edit({threshold:+e.target.value})}/>}
        </>:<label>{t('Neighbors')}<input type="number" min={1} max={data.keys.length-1} step={1} aria-label="Number of neighbors"
          value={params.k??4} onChange={e=>edit({k:e.target.value===''?0:+e.target.value})}/></label>}
        {method==='knn'&&!kernel&&<TieSettings {...{params,edit}}/>}
        {problem?<small className="d22-notice">{t(problem)}</small>:message?<small className="d22-notice">{message}</small>:info?<div className="d22-info" data-threshold={info.threshold}>
          {t('Max–min distance')} <b>{round(info.threshold)}</b> {params.xyUnits||t(info.units)}
          <br/>{t(info.exact?'Maximum':'Upper bound')} {round(info.maxDistance)}
          {info.duplicates>0&&<div>{info.duplicates} {t('rows have coincident positions.')}</div>}
          {method==='band'&&params.threshold!=null&&params.threshold<info.threshold&&<div className="d22-notice">{t('Below max–min. This band leaves isolates.')}</div>}
        </div>:<small>{t('Computing distances…')}</small>}
      </>}
    </>}
  </section>;
}
