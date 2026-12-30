import type {AnalysisToolOptions, AnalysisToolAnalysisResult} from './AnalysisTool.tsx';
import {errorMessage} from './errorMessage.ts';
import type {SelectionMode, LegacyRecord, StudyData, SelectSlots, RunModel} from './types.ts';
import React,{useRef,useState} from 'react';
import {rateFields,rateTools,rateRows,saveRates} from './rateCalculations.ts';
import {rateDefaults,analysisOptions,analysisSpec} from './analysisViews.ts';
import {CoDialog} from './CoFields.tsx';
import {MapCategoryDialog} from './CategoryEditor.tsx';
import {types} from './classicMaps.ts';
import {RateWeightsPicker} from './SpatialLag.tsx';
import {usePlotText} from './locale.tsx';
import {VariableColumn} from './VariableColumn.tsx';
import {groupOf} from './periods.ts';
import {palette} from './map-palette.ts';
import methods from './category-labels.json';
import {RateExtrema} from './WeightsPreview.tsx';
import {BayesianRateSteps} from './BayesianRateSteps.tsx';
import {RateReference,rateReferenceStyle} from './RateReference.tsx';
import {RateComparison,RateComparisonControls} from './RateComparison.tsx';
import {rateComparisonSpec} from './rate-comparison.ts';

export type RateMapsResult = React.ComponentProps<typeof RateComparison>['result'] & {
  values: number[];
  rate: React.ComponentProps<typeof BayesianRateSteps>['result']['rate'] & {
    comparison: React.ComponentProps<typeof RateExtrema>['comparison'];
    scale: number;
    weights: number[];
    events: number;
    population: number;
    reference: number;
  };
  weightsName: string;
  metrics: {断点: number[]};
};

type RateMapsTime = import('./VariableColumn.tsx').VariableColumnTime;

type RateMapsDefinition = {
  colors: string[];
  title: string;
};

type RateMapsCaseItem = {
  x: string[];
  label: string;
};

type RateMapsData = StudyData & {
  geometry: RateMapsGeometryItem[];
};

type RateMapsRowItem = {
  i: number;
};


type RateMapsShownItem = {
  i: number;
};

type RateMapsSource = {
  facet?: {method: string};
  id: string;
  title: string;
};

type RateMapsRatePeriods = {
  conflicts?: string[];
  missingPeriods: {slot: number; period: number}[];
};

type RateMapsNetwork = {
  summary?: {error?: string} | null;
  page: React.ReactNode;
};


type RateMapsRawOptions = {
  definition?: {title: string};
  naturalBreaks?: string;
  classification: string;
};

type RateMapsGeometryItem = {
  type: string;
};

type RateMapsItem = {
  id: string;
  label: string;
};

type RateMapsSpec = {
  options: {field: string};
  model: string;
};

type RateMapsProfileItem = RateMapsDefinition & {
  title: string;
};

type RateMapsAnswer = RateMapsResult & {
  values: number[];
};


const cases=[
  {x:['DIS20','PTOT20'],initialTheme:'geoquantile',classification:'box15',label:'Disability · 2020'},
  {x:['gdp','pop'],classes:6,classification:'box15',label:'GDP per capita'},
  {x:['acu_zik_3q','pop_zikv'],classes:6,classification:'geoquantile',label:'Zika incidence'},
];
export function rateCases(columns: string[],kind: string){
  const available=cases.filter(c=>c.x.every(f=>columns.includes(f)));
  if(kind==='eb'||kind==='spatialeb') available.reverse();
  return available;
}
export function rateAppearance<T extends {map?: {legend: LegacyRecord[]}}>(result: T | null, naturalBreaks?: string): T | null{
  if(naturalBreaks!=='classic'||!result?.map||result.map.legend.length<2)return result;
  const ramp=palette('sequential',result.map.legend.length);
  return {...result,map:{...result.map,legend:result.map.legend.map((entry: LegacyRecord,i: number)=>({...entry,color:ramp[i]}))}};
}

const classicThemes=['geoquantile','percentile','box15','box30','stddev','geojenks','geoequal','unique'];
export function RateFields({columns,fields,choose,time,scope='rate'}: {
  columns: string[];
  fields: string[];
  choose: (next: string[]) => void;
  time: RateMapsTime;
  scope?: string;
}){
  const t=usePlotText();
  if(time?.groups.length){
    const plain=columns.filter((c: string)=>!groupOf(time,c));
    return <div className="rate-variables">{['Event Variable','Base Variable'].map((label,index)=>
      <VariableColumn key={label} roleIndex={index} columns={plain} {...{label,index,time,fields}} onChange={choose}
        variableId={scope+'-field-'+index} periodId={scope+'-time-'+index}/>)}</div>;
  }
  return <div className="rate-variables">{fields.map((field,i)=>
    <label key={i}>{t(i?'Base Variable':'Event Variable')}
      <select data-variable={i} size={Math.min(10,Math.max(3,columns.length))}
        value={field} onChange={e=>choose(fields.map((v,j)=>j===i?e.target.value:v))}>
        {columns.map((c: string)=><option key={c} title={c}>{c}</option>)}
      </select>
    </label>)}</div>;
}

export const rateHeading=(kind: string)=>kind==='risk'?'Excess Risk Map Variable Settings':
  rateTools[kind]+' Smoothed Variable Settings';

// Retain the committed map and its queryable class codes until the new
// calculation succeeds. Escape and validation errors leave it untouched.
export function RateRevision({time,kind,fields:current,columns,scale,weightsName,weightNames,run,apply,cancel}: {
  time: RateMapsTime;
  kind: string;
  fields: string[];
  columns: string[];
  scale: number;
  weightsName: string;
  weightNames: string[];
  run: RunModel;
  apply: (next: string[], options: AnalysisToolOptions, fit: AnalysisToolAnalysisResult) => void;
  cancel: () => void;
}){
  const t=usePlotText(),ref=useRef<HTMLDialogElement>(null);
  const [fields,choose]=useState(current);
  const [draft,edit]=useState({...rateDefaults[kind],scale,weightsName,naturalBreaks:'classic'});
  const [busy,wait]=useState(false),[error,fail]=useState('');
  const local=Object.hasOwn(rateDefaults[kind],'weightsName');
  const {classification,classes,naturalBreaks}=draft;
  const variable=kind!=='risk'&&['geoquantile','geojenks','geoequal','quantile'].includes(classification);
  const same=fields[0]===fields[1];
  const change=(patch: LegacyRecord)=>{fail('');edit(old=>({...old,...patch}))};
  React.useLayoutEffect(()=>{
    const el=ref.current!;el.showModal();
    return ()=>el.close();
  },[]);
  async function submit(e: React.SubmitEvent<HTMLFormElement>){
    e.preventDefault();
    if(busy||same)return;
    const options=analysisOptions(kind,fields,{...draft,classes:variable?+classes:6,scale:+draft.scale});
    if(!options){fail(t('Check the rate settings.'));return}
    wait(true);fail('');
    try{
      const result=await run(analysisSpec({kind,fields,options}));
      apply(fields,options as AnalysisToolOptions,(options.weightsName?{...result,weightsName:options.weightsName}:result) as AnalysisToolAnalysisResult);
    }catch(err){fail(t(errorMessage(err)));wait(false)}
  }
  return <dialog ref={ref} data-rate-revise="" aria-labelledby="rate-revise-title"
    onCancel={e=>{e.preventDefault();if(!busy)cancel()}} onKeyDown={e=>e.stopPropagation()}>
    <form onSubmit={submit}>
      <h2 id="rate-revise-title">{t(rateHeading(kind))}</h2>
      <fieldset disabled={busy}>
        <RateFields scope="revise" {...{time,columns,fields}} choose={v=>{fail('');choose(v)}}/>
        {local&&<RateWeightsPicker names={weightNames} value={draft.weightsName} onChange={v=>change({weightsName:v})}/>}
        <RateSettings cases={[]} {...{kind,classification}}
          change={v=>change({classification:v})}
          naturalBreaks={classification==='geojenks'?naturalBreaks:undefined} setSolver={v=>change({naturalBreaks:v})}/>
        {kind!=='risk'&&<div className="rate-variables">
          <label>{t('Rate multiplier')}<input data-setting="scale" required type="number" min="0.00000001" max="1000000000000" step="any"
            value={draft.scale} onChange={e=>change({scale:e.target.value})}/></label>
          {variable&&<label>{t('Categories')}<input data-setting="classes" required type="number" min="2" max={classification==='quantile'?9:10}
            value={classes} onChange={e=>change({classes:e.target.value})}/></label>}
        </div>}
        {(same||error)&&<p role="alert">{same?t('Choose different event and base variables.'):error}</p>}
        <div className="abar" style={{justifyContent:'flex-end'}}>
          <button type="button" data-rate-cancel="" onClick={cancel}>{t('Cancel')}</button>
          <button type="submit" disabled={same}>{t(busy?'Running…':'OK')}</button>
        </div>
      </fieldset>
    </form>
  </dialog>;
}

export function RateSettings({cases,kind,classification,definition,change,preset,naturalBreaks,setSolver}: {
  cases: RateMapsCaseItem[];
  kind: string;
  classification: string;
  definition?: RateMapsDefinition;
  change: (name: string) => void;
  preset?: (c: LegacyRecord) => void;
  naturalBreaks?: string;
  setSolver: (name: string) => void;
}){
  const t=usePlotText();
  return <>
    {cases.length>0 && <div className="abar">
      {cases.map((c: RateMapsCaseItem)=><button type="button" key={c.label} data-rate-case={c.x[0]}
        onClick={()=>preset!(c)}>{t(c.label)}</button>)}
    </div>}
    {kind==='risk'?<p>{t('Six bands compare observed and expected values. A ratio of 1 matches the overall rate.')}</p>:
      <label>{t('Map Themes')}
        <select data-rate-theme="" value={classification} onChange={e=>change(e.target.value)}>
          {classicThemes.map(id=><option key={id} value={id}>{t(id==='geojenks'?'Natural Breaks':id==='geoequal'?'Equal Intervals':methods[id as keyof typeof methods])}</option>)}
          {definition&&<option value={'custom:'+definition.title}>{definition.title}</option>}
          <option value="quantile">{t('Quantile (legacy)')}</option>
        </select>
      </label>}
    {naturalBreaks&&<label>{t('Natural breaks algorithm')}
      <select data-rate-solver="" value={naturalBreaks} onChange={e=>setSolver(e.target.value)}>
        <option value="classic">{t('Classic GeoDa')}</option>
        <option value="exact">{t('Exact Jenks')}</option>
      </select></label>}
  </>;
}

const fmt=(v: number)=>Number.isFinite(v)?String(+v.toPrecision(6)):'—';
export const rateLabel=(label: string)=>label.replace(/-?\d+\.\d{5,}(?:e[+-]?\d+)?/gi,(x: string)=>fmt(Number(x)));

function CompareRates({data,kind,fields,result,onSelect,selected,mode}: {
  data: RateMapsData;
  kind: string;
  fields: string[];
  result: RateMapsResult;
  onSelect: SelectSlots;
  selected: Set<number>;
  mode: SelectionMode;
}){
  const t=usePlotText();
  const [sort,setSort]=useState(kind==='risk'?'high':'small');
  const [only,filter]=useState(false);
  const [page,seek]=useState(0);
  const [per,setPer]=useState(kind==='eb'?100000:1);
  const [x,y]=fields.map((f: string)=>data.columns[f]);
  const {scale,weights}=result.rate;
  const risk=kind==='risk';
  const rows=data.keys.map((key: string,i: number)=>{
    return {i,key,base:y[i],raw:x[i]/y[i]*per,value:result.values[i]/scale*(risk?1:per)};
  });
  const value=sort==='high'?'value':'base', order=sort==='small'?1:-1;
  const sorted=rows.filter((r: RateMapsRowItem)=>!only||selected.has(r.i)).sort((a,b)=>order*(a[value]-b[value])||a.i-b.i);
  const start=Math.min(page,Math.max(0,Math.floor((sorted.length-1)/10)))*10;
  const shown=sorted.slice(start,start+10);
  return <details data-rate-comparison="" style={{margin:'8px 0'}}>
    <summary style={{cursor:'pointer'}}>{t(risk?'Compare raw rates and excess risk':'Compare raw and mapped rates')}</summary>
    <div className="abar">
      <select style={{width:'auto'}} value={sort} data-rate-sort="" aria-label={t('Order rates')} onChange={e=>{setSort(e.target.value);seek(0)}}>
        <option value="small">{t('Base ↑')}</option>
        <option value="large">{t('Base ↓')}</option>
        <option value="high">{t('Mapped ↓')}</option>
      </select>
      <select style={{width:'auto'}} value={per} data-rate-per="" aria-label={t('Display rates per')} onChange={e=>setPer(+e.target.value)}>
        {[1,1000,100000].map(n=><option key={n} value={n}>{t(risk?'Raw per {n}':'Raw and mapped per {n}').replace('{n}',n.toLocaleString('en-US'))}</option>)}
      </select>
    </div>
    <div className="abar">
      <label style={{margin:0}}><input style={{width:'auto',minHeight:0}} type="checkbox" checked={only}
        onChange={e=>{filter(e.target.checked);seek(0)}}/> {t('Selected only')}</label>
      <button type="button" disabled={!start} onClick={()=>seek(start/10-1)}>{t('Previous')}</button>
      <span>{sorted.length?start+1:0}–{start+shown.length} / {sorted.length}</span>
      <button type="button" disabled={start+10>=sorted.length} onClick={()=>seek(start/10+1)}>{t('Next')}</button>
      <button type="button" disabled={!shown.length} onClick={e=>onSelect?.(shown.map((r: RateMapsShownItem)=>r.i).sort((a: number,b: number)=>a-b),mode(e))}>{t('Select page')}</button>
    </div>
    <RateExtrema comparison={result.rate.comparison} {...{rows,onSelect,mode,risk}}/>
    <table style={{width:'100%',textAlign:'right',fontVariantNumeric:'tabular-nums'}}>
      <thead><tr><th>{t('Key')}</th><th>{fields[1]}</th><th>{t('Raw')}</th>
        {weights.length>0 && <th title={t('Weight on the raw rate')}>{t('Weight')}</th>}
        <th>{t(risk?'Ratio':'Mapped')}</th></tr></thead>
      <tbody>{shown.map(({i,key,base,raw,value}: { i: number; key: string; base: number; raw: number; value: number })=><tr key={key} data-rate-slot={i}
        className={selected.has(i)?'rate-selected-row':undefined}>
        <td><button type="button" onClick={e=>onSelect?.([i],mode(e))}>{key}</button></td>
        <td>{base}</td><td>{fmt(raw)}</td>{weights.length>0 && <td>{fmt(weights[i])}</td>}<td>{fmt(value)}</td>
      </tr>)}</tbody>
    </table>
  </details>;
}
function SingleVariableMap({initial,columns,source,run,cancel}: {
  initial: string;
  columns: string[];
  source: RateMapsSource;
  run: RunModel;
  cancel: () => void;
}){
  const t=usePlotText(),ref=useRef<HTMLDialogElement>(null);
  const [field,choose]=useState(initial),[busy,wait]=useState(false),[error,fail]=useState('');
  React.useLayoutEffect(()=>{
    const el=ref.current!;el.showModal();
    return ()=>el.close();
  },[]);
  async function submit(e: React.SubmitEvent<HTMLFormElement>){
    e.preventDefault();
    if(busy)return;
    wait(true);fail('');
    try{
      if(source.facet?.method==='unique')await run({model:'statmap',method:'mapView',x:[field],options:{style:'unique'}});
      await run({model:'open_rate_variable_map',field,id:source.id});
      cancel();
    }catch(err){fail(t(errorMessage(err)));wait(false)}
  }
  return <dialog ref={ref} data-rate-variable-map="" aria-labelledby="rate-variable-title"
    onCancel={e=>{e.preventDefault();if(!busy)cancel()}} onKeyDown={e=>e.stopPropagation()}>
    <form onSubmit={submit}>
      <h2 id="rate-variable-title">{t('Variable Settings')} · {t(source.title)}</h2>
      <p>{t('A single-variable map does not use the rate or smoothing. Open it separately, or choose Rates to edit the current map.')}</p>
      <fieldset disabled={busy}>
        <label>{t('First Variable (X)')}
          <select value={field} size={Math.min(10,columns.length)} onChange={e=>{choose(e.target.value);fail('')}}>
            {columns.map((c: string)=><option key={c}>{c}</option>)}
          </select>
        </label>
        {error&&<p role="alert">{error}</p>}
        <div className="abar" style={{justifyContent:'flex-end'}}>
          <button type="button" onClick={cancel}>{t('Cancel')}</button>
          <button type="submit">{t('Open Separate Map')}</button>
        </div>
      </fieldset>
    </form>
  </dialog>;
}

export function RateResult({time,rateSync,setRateSync,ratePeriods,failedPeriod,inputLabels,network,legend,rateState,apply,referenceRate,setReferenceRate,data,kind,fields,result,run,children,switchRate,rawOptions,weightNames,...selection}: {
  time: RateMapsTime;
  rateSync: boolean[];
  setRateSync: React.Dispatch<React.SetStateAction<boolean[]>>;
  ratePeriods: RateMapsRatePeriods | null;
  failedPeriod: number | undefined;
  inputLabels: string[];
  network: RateMapsNetwork;
  legend: React.ReactNode;
  rateState:React.ComponentProps<typeof MapCategoryDialog>['state'];
  apply: (next: string[], options: AnalysisToolOptions, fit: AnalysisToolAnalysisResult) => void;
  referenceRate: string;
  setReferenceRate: (name: string) => void;
  data: RateMapsData;
  kind: string;
  fields: string[];
  result: RateMapsResult;
  run: RunModel;
  children: React.ComponentProps<typeof RateReference>['children'];
  switchRate: (id: string) => void;
  rawOptions: RateMapsRawOptions;
  weightNames: string[];
  selected: Set<number>; mode: SelectionMode; onSelect: SelectSlots; [attribute: string]: unknown;
}){
  const t=usePlotText();
  const [name,setName]=useState(rateFields[kind as keyof typeof rateFields]);
  const [categories,setCategories]=useState(false);
  const [className,setClassName]=useState(rateFields[kind as keyof typeof rateFields]+'_CAT');
  const [otherClass,setOtherClass]=useState('REF_CAT');
  const local=kind==='spatialrate'||kind==='spatialeb';
  const start=referenceRate||(kind==='spatialeb'?'eb':'rate');
  const [source,setSource]=useState(start);
  const [rawName,setRawName]=useState(rateFields[start as keyof typeof rateFields]);
  function choose(next: string){
    setReferenceRate('');setRaw(null);setBoth(false);setMessage('');setSource(next);
    setRawName(rateFields[next as keyof typeof rateFields]|| (kind==='spatialrate'?'R_SPAT_RT2':'R_SP_EBS2'));
  }
  const [raw,setRaw]=useState<RateMapsResult | null>(null);
  const [saveBoth,setBoth]=useState(false);
  const pairable=['risk','eb'].includes(kind)&&data.geometry.some((g: RateMapsGeometryItem)=>g?.type==='Point'||g?.type==='MultiPolygon');
  React.useEffect(()=>{
    if(referenceRate)togglePair();
  },[]);
  async function togglePair(){
    if(busy)return;
    setMessage('');
    if(raw){setReferenceRate('');setRaw(null);setBoth(false);return;}
    setBusy(true);
    try {
      const answer=await run(rateComparisonSpec(source,kind,fields,rawOptions)) as RateMapsAnswer;
      if(answer.values.length!==data.keys.length)throw Error('Row count changed');
      setRaw(rateAppearance(answer,rawOptions.naturalBreaks));setReferenceRate(source);
    }catch(e){setReferenceRate('');setMessage(t(errorMessage(e)))}
    finally{setBusy(false)}
  }
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const [at,setAt]=useState<{left: number; top: number} | null>(null);
  const [coDialog,setCoDialog]=useState(false);
  const [variableMap,selectMap]=useState<RateMapsSource | null>(null);
  const [editing,edit]=useState(false);
  const profiles=rateState?.theme?.profiles??[];
  const nameForRate=t(rateTools[kind])+' ('+fields.join(' / ')+')';
  const rateField=Object.hasOwn(data.columns,nameForRate)?nameForRate+' *':nameForRate;
  async function custom(definition: RateMapsDefinition){
    setAt(null);setMessage('');setBusy(true);
    try{
      const options=analysisOptions(kind,fields,{
        ...rawOptions,classification:'custom:'+definition.title,definition,
        classes:definition.colors.length,weightsName:result.weightsName??''
      });
      if(!options)throw Error(t('Check the rate settings.'));
      const next=await run(analysisSpec({kind,fields,options}));
      apply(fields,options as AnalysisToolOptions,(options.weightsName?{...next,weightsName:options.weightsName}:next) as AnalysisToolAnalysisResult);
    }catch(e){setMessage(t(errorMessage(e)))}
    finally{setBusy(false);edit(false)}
  }
  function choice(item: RateMapsItem,title: string){
    return <button key={item.id} type="button" role="menuitem" data-rate-change={item.id}
      onClick={()=>{setAt(null);selectMap({...item,title})}}>{t(item.label)}</button>;
  }
  const input=useRef<HTMLInputElement>(null),dialog=useRef<HTMLDialogElement>(null);
  const {events,population,reference}=result.rate;
  async function save(){
    if (busy) return;
    setBusy(true); setMessage('');
    try{
      const values=(r: RateMapsResult)=>categories?rateRows(data.keys,r).categories:r.values;
      const spec=saveRates(categories?className:name,data.keys,values(result));
      if(raw&&saveBoth)spec.fields.unshift(...saveRates(categories?otherClass:rawName,data.keys,values(raw as RateMapsResult)).fields);
      const names=spec.fields.map(f=>f.field.toLowerCase());
      if(new Set(names).size!==names.length)throw Error('Choose different field names for the two maps.');
      if(Object.keys(data.columns).some(col=>names.includes(col.toLowerCase())))
        throw Error('A field with this name already exists. Choose a new field name.');
      await run(spec);
      dialog.current?.close();
    }catch(e){ setMessage(t(errorMessage(e))); }
    finally{ setBusy(false); }
  }
  function saveMode(enabled: boolean){
    setAt(null);setMessage('');setCategories(enabled);
    if(!dialog.current!.open)dialog.current?.showModal();
    requestAnimationFrame(()=>input.current?.select());
  }
  function context(e: React.MouseEvent<HTMLElement | SVGElement>){
    e.preventDefault();e.stopPropagation();
    setAt({left:Math.max(4,Math.min(e.clientX,window.innerWidth-228)),top:Math.max(4,Math.min(e.clientY,window.innerHeight-455))});
  }
  return <>
    <style>{rateReferenceStyle}
      {'.atool .rate-selected-row{background:#ffe3cf}.atool [data-rate-popup]{background:white}.atool [data-rate-popup] input[type=checkbox]{width:auto;min-height:0}.atool [data-rate-time] input[type=checkbox]{width:15px;height:15px;flex:none;margin:0;padding:0}.atool [data-rate-network] input[type=color]{width:30px;min-height:22px}.atool [data-rate-network] select{width:auto;min-height:24px}'}
      {'.atool [data-rate-variable-map]{width:min(415px,92vw);max-height:92vh;padding:0;border:1px solid #b6c8d6;border-radius:10px}.atool [data-rate-variable-map]::backdrop{background:#142f4933}.atool [data-rate-types] summary{cursor:pointer;padding:6px}.atool [data-rate-types] button{width:100%}.atool [data-rate-types] details div{display:grid;grid-template-columns:repeat(3,1fr);gap:3px}'}
    </style>
    {coDialog&&<CoDialog run={run} close={()=>setCoDialog(false)}
      open={(fields: string[],options: LegacyRecord)=>run({model:'open_rate_variable_map',id:'colocation',fields,options})}/>}
    {editing&&<MapCategoryDialog field={rateField} method={rawOptions.classification}
      state={{...rateState,theme:{...rateState.theme,columns:[rateField,...Object.keys(data.columns)],time:undefined}}}
      data={{legend:result.map.legend,breaks:result.metrics['断点']}}
      query={(spec: RateMapsSpec)=>spec.model==='category_preview'&&spec.options.field===rateField?
        run({...spec,options:{...spec.options,derivedValues:result.values}}):run(spec)}
      send={({slots,mode}: { slots: number[]; mode: string })=>selection.onSelect(slots,mode)} target="Map"
      close={()=>edit(false)} onStore={custom}/>}
    {variableMap&&<SingleVariableMap initial={fields[0]} columns={Object.keys(data.columns)} source={variableMap} run={run} cancel={()=>selectMap(null)}/>}
    <div className="abar">
    <strong style={{marginRight:'auto'}} data-rate-title="">{rawOptions.definition&&<span data-rate-profile="">{rawOptions.definition.title} · </span>}{t(rateTools[kind])} {inputLabels[0]} {t('over')} {inputLabels[1]}{result.weightsName && ' · '+result.weightsName}</strong>
      {local&&<RateComparisonControls {...{weightNames,kind,source,choose,busy}} current={result.weightsName}
        reset={togglePair} compare={!!raw}/>}
      {pairable&&<button type="button" data-compare64="" disabled={busy} aria-pressed={!!raw} onClick={togglePair}>
        {t(raw?'End Comparison':'Compare with Raw Rate')}
      </button>}
      <button type="button" disabled={busy} onClick={()=>saveMode(false)}>{t('Save to Table…')}</button>
      <dialog ref={dialog} aria-labelledby="rate-dialog-title" className="rate-save"
        onCancel={e=>{if(busy)e.preventDefault()}} onKeyDown={e=>{
          e.stopPropagation();
          if(e.key==='Enter'&&(e.target as HTMLInputElement).tagName==='INPUT'&&(e.target as HTMLInputElement).type!=='checkbox'){e.preventDefault();save();}
        }} onClose={()=>setMessage('')}>
        <strong id="rate-dialog-title">{t(categories?'Save Categories':'Save Rates')} · {inputLabels[0]} {t('over')} {inputLabels[1]}</strong>
        <label>{t('Variable Name')}</label>
        <div className="abar">
      <select style={{width:'auto',margin:0}} aria-label={t('Save map values')} disabled={busy} value={categories?'classes':'rates'}
        onChange={e=>saveMode(e.target.value==='classes')}>
        <option value="rates">{t('Rate')}</option><option value="classes">{t('Category')} (1–{result.groups.length})</option>
      </select>
      <input ref={input} style={{width:120,marginTop:0}} data-rate-field="" aria-label={t(categories?'New category field':'New rate field')}
        value={categories?className:name} onChange={e=>{(categories?setClassName:setName)(e.target.value);setMessage('')}} disabled={busy}/>
      {raw&&<label style={{margin:0}}><input type="checkbox" data-both64="" disabled={busy}
        style={{minHeight:0,width:'auto',verticalAlign:'middle',margin:0}} checked={saveBoth}
        onChange={e=>{setBoth(e.target.checked);setMessage('')}}/> {t(categories?'Also save comparison categories':local?'Also save comparison':'Also save raw rate')}</label>}
      {raw&&saveBoth&&<input style={{width:120,marginTop:0}} data-raw64="" aria-label={t(categories?'New comparison category field':local?'New comparison field':'New raw rate field')}
        value={categories?otherClass:rawName} disabled={busy} onChange={e=>{(categories?setOtherClass:setRawName)(e.target.value);setMessage('')}}/>}
        </div>
        {message && <small role="alert">{message}</small>}
        <div className="abar" style={{justifyContent:'flex-end'}}>
      <button data-save-rates="" type="button" disabled={!(categories?className:name).trim()||busy||(saveBoth&&!(categories?otherClass:rawName).trim())} onClick={save}>
        {t(busy?'Saving…':categories?'Save Categories':'Save Rates')}</button>
          <button type="button" disabled={busy} onClick={()=>dialog.current?.close()}>{t('Close')}</button>
        </div>
      </dialog>
      {network.summary?.error&&<small role="alert">{t(network.summary.error)}</small>}
      {message&&!dialog.current?.open&&<small role="alert">{message}</small>}
    </div>
    {ratePeriods&&<div role="status" data-rate-period-status="">
      {failedPeriod!==undefined&&<span>{t('Could not calculate this period. Keeping the previous rate.')} · {time.labels[failedPeriod]}</span>}
      {!!ratePeriods.conflicts?.length&&<span>{t('The same variable would be used twice. Keeping the previous rate.')}</span>}
      {!!ratePeriods.missingPeriods.length&&<span>{t('No variable for this period')} · {ratePeriods.missingPeriods.map(({slot,period}: { slot: number; period: number })=>
        groupOf(time,fields[slot])?.name+' ('+time.labels[period]+')').join(', ')}</span>}
    </div>}
    <div onContextMenu={context}>
      <div className="rate-host">
      {raw&&local?<RateComparison {...{raw,kind,result,source,...selection}} classification={rawOptions.classification}
        label={rateLabel}>{children}</RateComparison>:raw?<RateReference {...{raw,kind,result,...selection}} classification={rawOptions.classification}
        label={rateLabel}>{children}</RateReference>:
        <div className="rate-pane">{legend}{children}</div>}
      </div>
      {at && <div data-rate-popup="" style={{position:'fixed',...at,zIndex:2000,padding:8,borderRadius:8,
          boxShadow:'0 4px 15px #13283844',display:'grid',gap:4,width:220,
          maxHeight:'min(90vh,440px)',overflowY:'auto'}} role="menu" aria-label={t('Rate map options')}
        onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setAt(null)}}
        onKeyDown={e=>{if(e.key==='Escape')setAt(null)}}>
        <details data-rate-types="">
          <summary>{t('Change Current Map Type')}</summary>
          {types.map(item=>'children' in item&&item.children?<details key={item.id}>
            <summary>{t(item.label)}</summary>
            <div>{item.children.map((child: LegacyRecord)=>choice(child as RateMapsItem,item.label))}</div>
          </details>:choice(item,item.label))}
          <button type="button" role="menuitem" data-rate-change="colocation" disabled={busy}
            onClick={()=>{setAt(null);setCoDialog(true)}}>{t('Co-location Map')}</button>
          {kind!=='risk'&&<details data-rate-custom="">
            <summary>{t('Custom Breaks')}</summary>
            <button type="button" role="menuitem" disabled={busy} data-rate-new-custom=""
              onClick={()=>{setAt(null);edit(true)}}>{t('Create New Custom…')}</button>
            {profiles.map((d: RateMapsProfileItem)=><button type="button" key={d.title} role="menuitemradio" data-rate-scheme={d.title}
              disabled={busy} aria-checked={rawOptions.definition?.title===d.title} onClick={()=>custom(d)}>{d.title}</button>)}
          </details>}
        </details>
        <button role="menuitem" type="button" autoFocus data-rate-context=""
          onClick={()=>saveMode(false)}>{t('Save Rates…')}</button>
        <button role="menuitem" type="button" onClick={()=>saveMode(true)}>{t('Save Categories…')}</button>
        {ratePeriods&&<details data-rate-time="">
          <summary style={{cursor:'pointer',padding:6}}>{t('Time Variable Options')}</summary>
          {fields.map((field,i)=>groupOf(time,field)&&<label key={i} style={{display:'flex',alignItems:'center',gap:6,padding:6}}>
            <input type="checkbox" data-rate-follow={i} checked={rateSync[i]}
              onChange={e=>{const enabled=e.target.checked;setRateSync((flags: boolean[])=>flags.map((flag,j)=>j===i?enabled:flag))}}/>
            {inputLabels[i]} · {t('Synchronize with Time Player')}
          </label>)}
        </details>}
        <details data-rate-network="">
          <summary style={{cursor:'pointer',padding:6}}>{t('Connectivity')}</summary>
          {network.page}
        </details>
        <strong style={{padding:'4px 6px'}}>{t('Rates')}</strong>
        {Object.entries<string>(rateTools).map(([id,label])=><button key={id} role="menuitemradio"
          type="button" data-rate-method={id} aria-checked={kind===id}
          onClick={()=>{setAt(null);switchRate(id)}}>{t(label)}</button>)}
      </div>}
    </div>
    <p data-rate-reference={reference}>
      {inputLabels[0]} · {events.toLocaleString('en-US')}　/　{inputLabels[1]} · {population.toLocaleString('en-US')}
      {'　'}{t('Reference rate')} · {fmt(reference)}
    </p>
    <CompareRates {...{kind,data,fields,result,...selection}}/>
    <BayesianRateSteps {...{kind,data,fields,result,...selection}}/>
  </>;
}
