import React,{useEffect,useState} from 'react';
import {usePlotText} from './locale.tsx';
import {calculatorSpec} from './rateCalculations.ts';

type SpatialLagDetailsSettings = {
  name: string;
  x: string;
  binary: boolean;
  median: boolean;
  xAll?: boolean;
  standard: boolean;
  diagonal: boolean;
};

type SpatialLagDetailsEntry = {
  summary: {weighted: boolean};
  params: {method: string; family: string; format: string};
  kind: string;
};

type SpatialLagDetailsApply = import('./table-preview.ts').Write;

type SpatialLagDetailsClient = {
  queryWeights: import('./tableTypes.ts').TableWeights;
};

export type SpatialLagDetailsData = {
  terms: SpatialLagDetailsTermItem[];
  slot: number;
  id: string;
  result: number;
  normalizer: number;
  idField: string;
  value: number;
  reason: string;
  median: number;
  standard: boolean;
  key: string;
};


type SpatialLagDetailsTermItem = {
  slot: number;
  key: string;
  id: string;
  weight: number;
  effective: number;
  value: number;
  contribution: number;
};

type SpatialLagDetailsFilterItem = {
  slot: number;
};


export function SpatialLagFormula({settings,entry,field}: { settings: SpatialLagDetailsSettings; entry: SpatialLagDetailsEntry; field: string }){
  const t=usePlotText();
  const {name,x,binary=false,median=false,xAll=false}=settings;
  const weighted=entry.summary.weighted && (entry.kind!=='distance'||entry.params.method==='average')&&!binary;
  const kernel=entry.params.family==='kernel'||entry.params.format==='kwt';
  const standard=settings.standard??!weighted;
  const diagonal=settings.diagonal??kernel;
  const title=median?'Median spatial lag':kernel?'Kernel lag':
    weighted&&entry.params.family==='inverse'&&!standard?'Inverse distance potential':
    standard?(weighted?'Weighted average':'Average'):(weighted?'Weighted sum':'Sum');
  const value=xAll?'xⱼ':x+'ⱼ';
  const term=(weighted?'wᵢⱼ × ':'')+value;
  const own=diagonal&&!weighted?' + xᵢ':'';
  const sum='Σ('+term+')'+own;
  const denominator=weighted?'Σwᵢⱼ':diagonal?'n + 1':'n';
  const formula=median?'median('+value+')':
    (standard?'('+sum+') / ('+denominator+')':sum)+(diagonal&&weighted?(kernel?' + wᵢᵢ × xᵢ':' + xᵢ'):'');
  return <div className="tool-wide" style={{background:'color-mix(in srgb,currentColor 6%,transparent)',padding:'8px 11px',borderRadius:5,overflowWrap:'anywhere'}}>
    <strong>{t(title)}</strong> · {name} · {xAll?t('All Times'):x}
    <div id="lag69-formula" style={{fontSize:13,marginTop:4}}>{field||t('Result')} = {formula}</div>
  </div>;
}
const fmt=(v: number)=>v==null?'—':String(Number(v.toPrecision(8)));
export function SpatialLagDetail({steps,apply,epoch,client,active,ready,select}: {
  steps: {settings:import('./FieldCalculator.tsx').FieldCalculatorSettings;label?:string}[];
  apply: SpatialLagDetailsApply;
  epoch: number|string;
  client: SpatialLagDetailsClient;
  active: Set<number>;
  ready: boolean;
  select: (slots: number[]) => void;
}){
  const tr=usePlotText();
  const [expanded,show]=useState(false);
  const [index,period]=useState(0);
  const [request,inspect]=useState<{slot:number} | {weightId:string}>({slot:0});
  const [input,setInput]=useState('');
  const [data,setData]=useState<SpatialLagDetailsData | null>(null);
  const [error,fail]=useState('');
  const [page,setPage]=useState(0);
  const step=steps[index];
  const target=apply.fields?apply.fields[index]:apply;
  const first=active.size===1?active.values().next().value:null;
  useEffect(()=>{
    if(!expanded)return;
    let live=true;
    setData(null);fail('');setPage(0);
    const options={...calculatorSpec(step.settings).options,action:'lagdetail' as const,...request};
    client.queryWeights({epoch,options}).then((d)=>{
      if(!live)return;
      if(apply.keys[d.slot]!==d.key||d.terms.some((t: SpatialLagDetailsTermItem)=>apply.keys[t.slot]!==t.key)||
          target.values[d.slot]!== (target.integer&&d.result!=null?Math.trunc(d.result):d.result))throw Error('The active data changed. Refresh the preview.');
      setData(d);setInput(d.id);
    }).catch((e: Error)=>{if(live)fail(e.message||String(e));});
    return ()=>{live=false;};
  },[expanded,epoch,step,request,apply]);
  const neighbors=data?.terms.filter((t: SpatialLagDetailsTermItem)=>t.slot!==data.slot).map((t: SpatialLagDetailsFilterItem)=>t.slot)??[];
  const terms=data?.terms.slice(page*50,page*50+50)??[];
  const find=()=>inspect({weightId:input.trim()});
  return <section className="lag69">
    <div className="controls">
      <button type="button" id="lag69-detail" aria-expanded={expanded} onClick={()=>show(!expanded)}>
        {expanded?'▾':'▸'} {tr('Show calculation')}</button>
      {expanded&&steps.length>1&&<select aria-label="Calculation period" id="lag69-period" value={index}
        onChange={e=>period(+e.target.value)}>{steps.map(({label},i)=><option key={i} value={i}>{label}</option>)}</select>}
      {expanded&&<button type="button" id="lag69-current" disabled={first==null} onClick={()=>inspect({slot:first!})}>
        {tr('Use selected row')}</button>}
    </div>
    {expanded&&<>
      <div className="controls">
        <label>{tr('Weights ID')} <input id="lag69-id" value={input} onChange={e=>setInput(e.target.value)}
          onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();find();}}}/></label>
        <button type="button" id="lag69-find" disabled={!input.trim()} onClick={find}>{tr('Find')}</button>
        {data&&<><button type="button" disabled={!ready} id="lag69-focal" onClick={()=>select([data.slot])}>{tr('Select focal')}</button>
          <button type="button" disabled={!ready||!neighbors.length} id="lag69-neighbors" onClick={()=>select(neighbors)}>
            {tr('Select neighbors')} ({neighbors.length})</button></>}
      </div>
      {error?<span role="alert">{tr(error)}</span>:!data?<p>{tr('Reading weights…')}</p>:<>
        <div className="total" id="lag69-summary" data-id={data.id} data-slot={data.slot}
          data-result={data.result??''} data-normalizer={data.normalizer??''}>
          {data.idField==='__geoda_id'?tr('Key'):data.idField} {data.id} · {step.settings.x} = {fmt(data.value)}
          {data.normalizer!=null&&' · '+tr('Divisor')+' '+fmt(data.normalizer)}<br/>
          <strong>{target.field} = {fmt(data.result)}</strong>{data.reason&&' · '+tr(data.reason)}
        </div>
        {!!terms.length&&<div className="terms">
          <div role="table" aria-label="Spatial lag terms">
            <div role="row"><span role="columnheader">{data.idField==='__geoda_id'?tr('Key'):data.idField}</span>
              <span role="columnheader">{step.settings.x}</span>
              {!data.median&&<><span role="columnheader">{tr('Weight')}</span>{data.standard&&<span role="columnheader">{tr('Effective')}</span>}<span role="columnheader">{tr('Product')}</span></>}
            </div>
            {terms.map((t: SpatialLagDetailsTermItem)=><div role="row" key={t.slot} data-focal={t.slot===data.slot} data-term69={t.id}
                data-weight={t.weight??''} data-effective={t.effective??''}
                data-value={t.value??''} data-product={t.contribution??''}>
              <span role="cell"><button type="button" disabled={!ready} aria-pressed={active.has(t.slot)}
                    title={t.key} onClick={()=>select([t.slot])}>{t.id}{t.slot===data.slot?' · '+tr('self'):''}</button></span>
              <span role="cell" title={String(t.value??tr('Missing'))}>{fmt(t.value)}</span>
              {!data.median&&<><span role="cell">{fmt(t.weight)}</span>{data.standard&&<span role="cell">{fmt(t.effective)}</span>}
                <span role="cell">{fmt(t.contribution)}</span></>}
            </div>)}
          </div>
        </div>}
        {data.terms.length>50&&<div className="controls">
          <button type="button" disabled={!page} onClick={()=>setPage(page-1)}>{tr('Previous')}</button>
          {page+1} {tr('of')} {Math.ceil(data.terms.length/50)}
          <button type="button" disabled={(page+1)*50>=data.terms.length} onClick={()=>setPage(page+1)}>{tr('Next')}</button>
        </div>}
      </>}
    </>}
  </section>;
}
