import React,{useEffect,useRef,useState} from 'react';

import {TieSettings} from './WeightOps39.jsx';
const operations={
  band:'Distance Band',knn:'K-Nearest Neighbors',queen:'Thiessen · Queen',rook:'Thiessen · Rook',
  block:'Block Weights',intersection:'Intersection',union:'Union',
  inclusive:'Make Symmetric · Union',mutual:'Make Symmetric · Intersection',average:'Average with transpose'
};
const transformations={raw:'Raw',demean:'Demean',standardize:'Standardize (Z)',range:'Range adjust',rangesd:'Range standardize'};
const metrics={euclidean:'Euclidean Distance',manhattan:'Manhattan Distance',km:'Arc Distance (km)',mi:'Arc Distance (mi)'};
const round=x=>Number(x.toPrecision(9)).toLocaleString('en-US',{maximumSignificantDigits:9});
const options=map=>Object.entries(map).map(([key,label])=><option key={key} value={key}>{label}</option>);

export function Distance22({data,entries=[],params={},onChange,run,advanced=false}){
  const cols=Array.isArray(data.columns)?data.columns:Object.keys(data.columns||{});
  const method=params.method||'band', fields=params.fields||[];
  const transform=params.transform||'raw',metric=params.metric||'euclidean';
  const distance=['band','knn'].includes(method);
  const geo=fields.length===0;
  const planar=['euclidean','manhattan'].includes(metric);
  const [stat,update]=useState(null),[message,note]=useState('');
  const queue=useRef(Promise.resolve()),api=useRef(run);
  api.current=run;
  const sample=JSON.stringify({metric,fields,transform,epsg:params.epsg,center:params.center});
  useEffect(()=>{
    if(!distance)return;
    let stale=false;
    note('');
    const t=setTimeout(()=>{
      queue.current=queue.current.then(async()=>{
        if(stale)return;
        const v=await api.current({model:'weights22',options:{action:'distance',params:JSON.parse(sample)}});
        if(!stale)update({sample,...v});
      }).catch(e=>{if(!stale)note(e.message);});
    },150);
    return ()=>{stale=true;clearTimeout(t);};
  },[sample,distance]);
  const info=stat?.sample===sample?stat:null;
  const edit=patch=>onChange({...params,...patch});
  const variables=patch=>edit({threshold:undefined,xyUnits:undefined,...patch});
  const names=cols.map(s=><option key={s}>{s}</option>);
  const matrixNames=entries.map(e=><option key={e.name}>{e.name}</option>);
  const pick=(k,label,list,value)=><label>{label}
    <select aria-label={label} value={value||''} onChange={e=>edit({[k]:e.target.value})}>
      <option disabled value="">Choose…</option>{list}
    </select></label>;
  const pair=(k,label)=>pick(k,label,matrixNames,params[k]);
  function changeSource(next){
    if(next==='geometry')variables({source:next,fields:[],transform:'raw'});
    else if(next==='variables')variables({source:next,fields:cols.slice(0,2),transform:'standardize',metric:'euclidean'});
    else variables({source:'xy',fields:cols.includes('COORD_X')&&cols.includes('COORD_Y')?
        ['COORD_X','COORD_Y']:cols.slice(0,2),transform:'raw',metric:'euclidean'});
  }
  const variablesMode=params.source==='variables'||fields.length>2;
  return <section className="distance22" aria-label="Distance Weight">
    <style>{`
      .distance22{display:flex;flex-direction:column;gap:8px;color:#214460;font-size:12px;min-width:0}
      .distance22 label{display:flex;align-items:center;gap:7px;min-width:0}
      .distance22 select,.distance22 input[type=number]{flex:1;min-width:48px;max-width:100%}
      .distance22 .d22-line{display:flex;gap:8px}.distance22 .d22-line label{flex:1}
      .distance22 .d22-info{border-radius:6px;background:#edf7f6;padding:8px;line-height:1.5;color:#245757}
      .distance22 .d22-notice{color:#8b4313}.distance22 input[type=range]{width:100%;accent-color:#00766e}
      .distance22 .d22-outline{display:grid;gap:7px;border:1px solid #d1dde7;padding:8px;border-radius:7px}
      .distance22 select[multiple]{min-height:95px}
    `}</style>
    {!(advanced&&params.family==='kernel')&&<label>Method
      <select id="distance22-method" aria-label="Distance method" value={method}
        onChange={e=>{
          const method=e.target.value;
          const carry=distance&&['knn','band'].includes(method);
          onChange({...(advanced||carry?params:{}),method,
            ...(method==='knn'?{ties:carry&&params.ties||'random'}:{})});
        }}>
        {options(advanced?{band:operations.band,knn:operations.knn}:operations)}
      </select>
    </label>}
    {method==='block'?<>
      {pick('block','Block variable',(data.fields||cols).filter(f=>!params.blockFields?.includes(f))
        .map(f=><option key={f}>{f}</option>),params.block)}
      {params.block&&<label>Additional fields
        <select id="block35-extra" multiple value={params.blockFields||[]}
          onChange={e=>edit({blockFields:Array.from(e.target.selectedOptions,o=>o.value)})}>
          {(data.fields||cols).filter(f=>f!==params.block).map(f=><option key={f}>{f}</option>)}
        </select>
      </label>}
      <small>Members must match on every selected field. A one-member block is an isolate.</small>
    </>:['intersection','union','inclusive','mutual','average'].includes(method)?<>
      {pair('left','First weights')}
      {['intersection','union'].includes(method)&&pair('right','Second weights')}
      <small>{method==='average'?'(W + Wᵀ) / 2 · A reciprocal link receives 1 and a one-way link receives ½ in each direction.':
        'Combine binary links in source row order.'} The result excludes self-links.</small>
    </>:<>
      <div className="d22-outline">
        <label>Variables<select id="distance22-source" aria-label="Source of distance" value={geo?'geometry':variablesMode?'variables':'xy'}
          onChange={e=>changeSource(e.target.value)}>
          <option value="geometry">Geometric centroids</option><option value="xy">X and Y coordinates</option>
          {distance&&<option value="variables">Variables</option>}
        </select></label>
        {geo?<>{distance&&<label>Center<select aria-label="Center" value={params.center||'centroid'}
          onChange={e=>variables({center:e.target.value})}><option value="centroid">Centroid</option><option value="mean">Mean Center</option></select></label>}
          {planar&&distance&&<label>Projection<input aria-label="Distance EPSG" type="number" step={1} min={1} placeholder={'EPSG '+(data.epsg||4326)}
            value={params.epsg??''} onChange={e=>variables({epsg:e.target.value?+e.target.value:undefined})}/></label>}
          {planar&&distance&&(params.epsg||data.epsg)===4326&&<small className="d22-notice">Unprojected coordinates use degrees. Choose Arc Distance for km or miles.</small>}
        </>:variablesMode?<>
          <select multiple aria-label="Attribute variables" value={fields} onChange={e=>{
            const names=Array.from(e.target.selectedOptions,o=>o.value);
            if(names.length)variables({fields:names});
          }}>{names}</select>
          <label>Transformation<select aria-label="Distance transformation" value={transform}
            onChange={e=>variables({transform:e.target.value})}>{options(transformations)}</select></label>
        </>:<div className="d22-line">{['X','Y'].map((s,i)=><label key={s}>{s}
          <select aria-label={'Distance '+s} value={fields[i]||''} onChange={e=>{
            const next=[...fields];next[i]=e.target.value;variables({fields:next});
          }}><option disabled value="">Choose…</option>{names}</select></label>)}</div>}
        {!advanced&&distance&&planar&&!geo&&!variablesMode&&<label>Coordinate units
          <select aria-label="Coordinate units" value={params.xyUnits||''}
            title="Label only. Use the units of the selected coordinates."
            onChange={e=>edit({xyUnits:e.target.value||undefined})}>
            <option value="">Field units</option><option value="m">Meters</option>
            <option value="km">Kilometers</option><option value="mi">Miles</option><option value="ft">Feet</option>
          </select></label>}
        {distance&&<label>Distance metric<select aria-label="Distance metric" value={metric}
          onChange={e=>variables({metric:e.target.value})}>
          {options(variablesMode?{euclidean:metrics.euclidean,manhattan:metrics.manhattan}:metrics)}
        </select></label>}
      </div>
      {distance&&<>
        {method==='band'?<>
          <label>Threshold distance
            <input type="number" min={0} step="any" id="distance22-threshold" aria-label="Threshold distance"
              value={params.threshold??''} placeholder={info?String(+info.threshold.toPrecision(10)):'Automatic'}
              onChange={e=>edit({threshold:e.target.value===''?undefined:+e.target.value})}/>
            <button type="button" title="Use the maximum nearest-neighbor distance" onClick={()=>edit({threshold:undefined})}>Auto</button>
          </label>
          {info&&info.maxDistance>0&&<input aria-label="Adjust threshold" type="range" min={0}
            step="any" max={info.maxDistance} value={params.threshold??info.threshold}
            onChange={e=>edit({threshold:+e.target.value})}/>}
        </>:<label>Neighbors<input type="number" min={1} max={data.keys.length-1} step={1} aria-label="Number of neighbors"
          value={params.k??4} onChange={e=>edit({k:e.target.value===''?0:+e.target.value})}/></label>}
        {method==='knn'&&<TieSettings {...{params,edit}}/>}
        {message?<small className="d22-notice">{message}</small>:info?<div className="d22-info" data-threshold={info.threshold}>
          Max–min distance <b>{round(info.threshold)}</b> {params.xyUnits||info.units}
          <br/>{info.exact?'Maximum':'Upper bound'} {round(info.maxDistance)}
          {info.duplicates>0&&<div>{info.duplicates} rows have coincident positions.</div>}
          {method==='band'&&params.threshold!=null&&params.threshold<info.threshold&&<div className="d22-notice">Below max–min. This band leaves isolates.</div>}
        </div>:<small>Computing distances…</small>}
      </>}
    </>}
  </section>;
}
