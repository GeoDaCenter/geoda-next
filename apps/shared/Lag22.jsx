import React,{useEffect,useState} from 'react';

import {LagFormula69} from './Lag69.jsx';

export function RateWeights22({names=[],value,onChange}){
  return <label>Weights
    <select data-rate-weights="" value={value} onChange={e=>onChange(e.target.value)}>
      <option value="">Queen · first order</option>
      {names.map(name=><option key={name}>{name}</option>)}
    </select>
  </label>;
}

export function Lag22({field,settings,change,numeric,client,epoch,project}){
  const [catalog,show]=useState(null);
  const [error,fail]=useState('');
  const [refresh,reload]=useState(0);
  const version=JSON.stringify([project?.activeWeights,project?.weightNames]);
  useEffect(()=>{
    let live=true;
    fail('');
    client.weights22({epoch,options:{action:'catalog'}})
      .then(c=>{if(live)show(c);})
      .catch(e=>{if(live)fail(e.message);});
    return ()=>{live=false;};
  },[epoch,version,refresh,client]);
  const {name,x,standard,diagonal,median=false,binary=false}=settings;
  const entry=catalog?.entries.find(e=>e.name===name);
  const kernel=entry?.params.family==='kernel'||entry?.params.format==='kwt';
  const weighted=entry?.summary.weighted && (entry.kind!=='distance'||entry.params.method==='average');
  const locked=kernel||median;
  const reset={median:false,binary:false,standard:undefined,diagonal:undefined};
  function check(label,id,checked,disabled,onChange){
    return <label className="tool-wide" style={{display:'flex',alignItems:'center',gap:8}}>
      <input id={'calc-'+id} type="checkbox" style={{width:'auto',margin:0}} checked={checked}
        disabled={disabled} onChange={e=>onChange(e.target.checked)}/>{label}
    </label>;
  }
  return <>
    <label>Weights
      <select id="calc-weights" value={entry?name:''} onChange={e=>change({...reset,name:e.target.value})}>
        <option value="">Choose weights…</option>
        {catalog?.entries.map(e=><option key={e.name}>{e.name}</option>)}
      </select>
    </label>
    <label>Variable
      <select id="calc-x" value={x} onChange={e=>change({x:e.target.value})}>
        {numeric.map(c=><option key={c.name}>{c.name}</option>)}
      </select>
    </label>
    {!entry && <div className="tool-wide">
      <small>{error||'Create or load weights in Tools → Weights Manager.'}</small>
      {' '}<button type="button" onClick={()=>reload(refresh+1)}>Refresh</button>
    </div>}
    {entry && <>
      {check('Use row-standardized weights','standard',median?false:standard??!(weighted&&!binary),locked,standard=>change({standard}))}
      {check('Include diagonal of weights matrix','diagonal',median?false:diagonal??kernel,locked,diagonal=>change({diagonal}))}
      {check('Median spatial lag','median',median,kernel,median=>change({median}))}
      {weighted && !kernel && check('Use binary weights','binary',binary,median,binary=>change({...reset,binary}))}
      <LagFormula69 {...{field,settings,entry}}/>
      <small className="tool-wide">{kernel?'Kernel values include the diagonal. ':
        median?'Median excludes the focal value. ':weighted&&!binary?'Stored weights apply. The focal value, if included, is added after standardization. ':
        'Each neighbor counts once. '}Isolates are blank. Missing neighboring values are omitted.</small>
    </>}
  </>;
}
