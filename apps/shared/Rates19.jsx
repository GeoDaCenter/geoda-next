import React,{useRef,useState} from 'react';
import {rateFields,rateTools,saveRates} from './rates19.cjs';
import methods from './category18.json';
import {RateExtrema} from './WeightLab35.jsx';
import {RateSteps32} from './RateSteps32.jsx';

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
export function RateResult({data,kind,fields,result,run,children,switchRate,...selection}){
  const [name,setName]=useState(rateFields[kind]);
  const [message,setMessage]=useState('');
  const [busy,setBusy]=useState(false);
  const [at,setAt]=useState(null);
  const input=useRef(null);
  const {events,population,reference}=result.rate;
  async function save(){
    if (busy) return;
    setBusy(true); setMessage('');
    try{
      await run(saveRates(name,data.keys,result.values));
    }catch(e){ setMessage(e.message); }
    finally{ setBusy(false); }
  }
  function context(e){
    e.preventDefault();
    setAt({left:Math.max(4,Math.min(e.clientX,window.innerWidth-228)),top:Math.max(4,Math.min(e.clientY,window.innerHeight-250))});
  }
  return <>
    <strong data-rate-title="">{rateTools[kind]} {fields[0]} over {fields[1]}{result.weightsName && ' · '+result.weightsName}</strong>
    <p data-rate-reference={reference}>
      {fields[0]} · {events.toLocaleString('en-US')}　/　{fields[1]} · {population.toLocaleString('en-US')}
      {'　'}Reference rate · {fmt(reference)}
    </p>
    <div className="abar">
      <input ref={input} style={{width:150,marginTop:0}} data-rate-field="" aria-label="New rate field" value={name}
        onChange={e=>{setName(e.target.value);setMessage('')}} disabled={busy}/>
      <button data-save-rates="" type="button" disabled={!name.trim()||busy} onClick={save}>
        {busy?'Saving…':'Save Rates'}</button>
      {message && <small role="alert">{message}</small>}
    </div>
    <CompareRates {...{kind,data,fields,result,...selection}}/>
    <RateSteps32 {...{kind,data,fields,result,...selection}}/>
    <div onContextMenu={context}>
      {children}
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
