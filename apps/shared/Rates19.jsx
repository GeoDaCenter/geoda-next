import React,{useRef,useState} from 'react';
import {rateFields,rateTools,saveRates} from './rates19.cjs';
import methods from './category18.json';
import {RateExtrema} from './WeightLab35.jsx';
import {RateSteps32} from './RateSteps32.jsx';
import {RatePair64} from './RatePair64.jsx';
import {Pair124,PairControls124} from './Pair124.jsx';
import {comparisonSpec124} from './rates124.mjs';

const cases=[
  {x:['DIS20','PTOT20'],classification:'box15',label:'Disability · 2020'},
  {x:['gdp','pop'],classification:'box15',label:'GDP per capita'},
  {x:['acu_zik_3q','pop_zikv'],classification:'geoquantile',label:'Zika incidence'},
];
export function rateCases(columns,kind){
  const available=cases.filter(c=>c.x.every(f=>columns.includes(f)));
  if(kind==='eb'||kind==='spatialeb') available.reverse();
  return available;
}
export function RateSettings({cases,kind,classification,change,preset}){
  return <>
    {cases.length>0 && <div className="abar">
      {cases.map(c=><button type="button" key={c.label} data-rate-case={c.x[0]}
        onClick={()=>preset(c)}>{c.label}</button>)}
    </div>}
    {kind==='risk'?<p>Six bands compare observed and expected values. A ratio of 1 matches the overall rate.</p>:
      <label>Map Type
        <select data-rate-theme="" value={classification} onChange={e=>change(e.target.value)}>
          {Object.entries(methods).map(([id,label])=><option key={id} value={id}>{label}</option>)}
          <option value="quantile">Quantile (legacy)</option>
        </select>
      </label>}
  </>;
}

const fmt=v=>Number.isFinite(v)?String(+v.toPrecision(6)):'—';
export const rateLabel=label=>label.replace(/-?\d+\.\d{5,}(?:e[+-]?\d+)?/gi,x=>fmt(Number(x)));

function CompareRates({data,kind,fields,result,onSelect,selected,mode}){
  const [sort,setSort]=useState(kind==='risk'?'high':'small');
  const [per,setPer]=useState(kind==='eb'?100000:1);
  const [x,y]=fields.map(f=>data.columns[f]);
  const {scale,weights}=result.rate;
  const risk=kind==='risk';
  const rows=data.keys.map((key,i)=>{
    return {i,key,base:y[i],raw:x[i]/y[i]*per,value:result.values[i]/scale*(risk?1:per)};
  });
  const value=sort==='high'?'value':'base', order=sort==='small'?1:-1;
  const shown=rows.slice().sort((a,b)=>order*(a[value]-b[value])).slice(0,10);
  return <details data-rate-comparison="" style={{margin:'8px 0'}}>
    <summary style={{cursor:'pointer'}}>Compare {risk?'raw rates and excess risk':'raw and mapped rates'}</summary>
    <div className="abar">
      <select value={sort} data-rate-sort="" aria-label="Order rates" onChange={e=>setSort(e.target.value)}>
        <option value="small">10 smallest base values</option>
        <option value="large">10 largest base values</option>
        <option value="high">10 highest mapped values</option>
      </select>
      <select value={per} data-rate-per="" aria-label="Display rates per" onChange={e=>setPer(+e.target.value)}>
        {[1,1000,100000].map(n=><option key={n} value={n}>Raw {risk?'':'and mapped '}per {n.toLocaleString('en-US')}</option>)}
      </select>
    </div>
    <RateExtrema comparison={result.rate.comparison} {...{rows,onSelect,mode,risk}}/>
    <table style={{width:'100%',textAlign:'right',fontVariantNumeric:'tabular-nums'}}>
      <thead><tr><th>Key</th><th>{fields[1]}</th><th>Raw</th>
        {weights.length>0 && <th title="Weight on the raw rate">Weight</th>}
        <th>{risk?'Ratio':'Mapped'}</th></tr></thead>
      <tbody>{shown.map(({i,key,base,raw,value})=><tr key={key} data-rate-slot={i}
        style={{background:selected.has(i)?'#ffe3cf':'transparent'}}>
        <td><button type="button" onClick={e=>onSelect([i],mode(e))}>{key}</button></td>
        <td>{base}</td><td>{fmt(raw)}</td>{weights.length>0 && <td>{fmt(weights[i])}</td>}<td>{fmt(value)}</td>
      </tr>)}</tbody>
    </table>
  </details>;
}
export function RateResult({referenceRate,setReferenceRate,data,kind,fields,result,run,children,switchRate,rawOptions,weightNames,...selection}){
  const [name,setName]=useState(rateFields[kind]);
  const local=kind==='spatialrate'||kind==='spatialeb';
  const start=referenceRate||(kind==='spatialeb'?'eb':'rate');
  const [source,setSource]=useState(start);
  const [rawName,setRawName]=useState(rateFields[start]);
  function choose(next){
    setReferenceRate('');setRaw(null);setBoth(false);setMessage('');setSource(next);
    setRawName(rateFields[next]|| (kind==='spatialrate'?'R_SPAT_RT2':'R_SP_EBS2'));
  }
  const [raw,setRaw]=useState(null);
  const [saveBoth,setBoth]=useState(false);
  const pairable=['risk','eb'].includes(kind)&&data.geometry.some(g=>g?.type==='Point'||g?.type==='MultiPolygon');
  React.useEffect(()=>{
    if(referenceRate)togglePair();
  },[]);
  async function togglePair(){
    if(busy)return;
    setMessage('');
    if(raw){setReferenceRate('');setRaw(null);setBoth(false);return;}
    setBusy(true);
    try {
      const answer=await run(comparisonSpec124(source,kind,fields,rawOptions));
      if(answer.values.length!==data.keys.length)throw Error('Row count changed');
      setRaw(answer);setReferenceRate(source);
    }catch(e){setReferenceRate('');setMessage(e.message)}
    finally{setBusy(false)}
  }
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const [at,setAt]=useState(null);
  const input=useRef(null);
  const {events,population,reference}=result.rate;
  async function save(){
    if (busy) return;
    setBusy(true); setMessage('');
    try{
      const spec=saveRates(name,data.keys,result.values);
      if(raw&&saveBoth)spec.fields.unshift(...saveRates(rawName,data.keys,raw.values).fields);
      const names=spec.fields.map(f=>f.field.toLowerCase());
      if(new Set(names).size!==names.length)throw Error('Choose different field names for the two rates.');
      if(Object.keys(data.columns).some(col=>names.includes(col.toLowerCase())))
        throw Error('A field with this name already exists. Choose a new field name.');
      await run(spec);
    }catch(e){ setMessage(e.message); }
    finally{ setBusy(false); }
  }
  function context(e){
    e.preventDefault();e.stopPropagation();
    setAt({left:Math.max(4,Math.min(e.clientX,window.innerWidth-228)),top:Math.max(4,Math.min(e.clientY,window.innerHeight-250))});
  }
  return <>
    <strong data-rate-title="">{rateTools[kind]} {fields[0]} over {fields[1]}{result.weightsName && ' · '+result.weightsName}</strong>
    <p data-rate-reference={reference}>
      {fields[0]} · {events.toLocaleString('en-US')}　/　{fields[1]} · {population.toLocaleString('en-US')}
      {'　'}Reference rate · {fmt(reference)}
    </p>
    <div className="abar">
      {local&&<PairControls124 {...{weightNames,kind,source,choose,busy}} current={result.weightsName}
        reset={togglePair} compare={!!raw}/>}
      {pairable&&<button type="button" data-compare64="" disabled={busy} aria-pressed={!!raw} onClick={togglePair}>
        {raw?'End Comparison':'Compare with Raw Rate'}
      </button>}
      <input ref={input} style={{width:120,marginTop:0}} data-rate-field="" aria-label="New rate field" value={name}
        onChange={e=>{setName(e.target.value);setMessage('')}} disabled={busy}/>
      {raw&&<label style={{margin:0}}><input type="checkbox" data-both64="" disabled={busy}
        style={{minHeight:0,width:'auto',verticalAlign:'middle',margin:0}} checked={saveBoth}
        onChange={e=>{setBoth(e.target.checked);setMessage('')}}/> {local?'Also save comparison':'Also save raw rate'}</label>}
      {raw&&saveBoth&&<input style={{width:120,marginTop:0}} data-raw64="" aria-label={local?'New comparison field':'New raw rate field'}
        value={rawName} disabled={busy} onChange={e=>{setRawName(e.target.value);setMessage('')}}/>}
      <button data-save-rates="" type="button" disabled={!name.trim()||busy||(saveBoth&&!rawName.trim())} onClick={save}>
        {busy?'Saving…':'Save Rates'}</button>
      {message && <small role="alert">{message}</small>}
    </div>
    <CompareRates {...{kind,data,fields,result,...selection}}/>
    <RateSteps32 {...{kind,data,fields,result,...selection}}/>
    <div onContextMenu={context}>
      {raw&&local?<Pair124 {...{raw,kind,result,source,...selection}} classification={rawOptions.classification}
        label={rateLabel}>{children}</Pair124>:raw?<RatePair64 {...{raw,kind,result,...selection}} classification={rawOptions.classification}
        label={rateLabel}>{children}</RatePair64>:children}
      {at && <div style={{position:'fixed',...at,zIndex:2000,padding:8,borderRadius:8,
          boxShadow:'0 4px 15px #13283844',background:'white',display:'grid',gap:4,width:220,
          maxHeight:'95vh',overflowY:'auto'}} role="menu" aria-label="Rate map options"
        onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setAt(null)}}
        onKeyDown={e=>{if(e.key==='Escape')setAt(null)}}>
        <button role="menuitem" type="button" autoFocus data-rate-context=""
          onClick={()=>{setAt(null);input.current.focus();input.current.select();}}>Save Rates…</button>
        <strong style={{padding:'4px 6px'}}>Rates</strong>
        {Object.entries(rateTools).map(([id,label])=><button key={id} role="menuitemradio"
          type="button" data-rate-method={id} aria-checked={kind===id}
          onClick={()=>{setAt(null);if(kind!==id)switchRate(id)}}>{label}</button>)}
      </div>}
    </div>
  </>;
}
