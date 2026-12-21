import React,{useMemo} from 'react';
import {Band64,ReferenceRate} from './RatePair64.jsx';
import {compare124} from './rates124.mjs';
import {rateTools} from './rates19.cjs';
import methods from './category18.json';

export function PairControls124({weightNames=[],kind,source,choose,current,busy,reset,compare}){
  return <>
    <label style={{display:'inline-flex',alignItems:'center',gap:6,margin:0}}>Compare with
      <select data-source124="" value={source} disabled={busy} onChange={e=>choose(e.target.value)} style={{width:168,margin:0}}>
        <option value="rate">Raw Rate</option>
        <option value="eb">Empirical Bayes</option>
        <optgroup label={rateTools[kind]}>
          {current&&<option value="queen">Queen · first order</option>}
          {weightNames.filter(n=>n!==current).map(n=><option key={n} value={'weights:'+n}>{n}</option>)}
        </optgroup>
      </select>
    </label>
    <button type="button" data-compare124="" disabled={busy} aria-pressed={compare} onClick={reset}>
      {compare?'End Comparison':'Compare Maps'}
    </button>
  </>;
}

export function Pair124({raw,kind,source,result,classification,selected,onSelect,mode,children,label}){
  const {changes,transitions,correlation,different}=useMemo(()=>compare124(raw,result),[raw,result]);
  const left=source==='rate'||source==='eb'?rateTools[source]:source==='queen'?'Queen · first order':source.slice(8);
  const right=result.weightsName||'Queen · first order';
  const box=['box15','box30'].includes(classification);
  const names=['Lower outlier','Q1','Q2','Q3','Q4','Upper outlier'];
  const band=(m,k)=>box?names[k]:label(m.map.legend[k].label);
  const added=box?transitions.filter(t=>t.to===5).flatMap(t=>t.slots):[];
  return <div data-pair124="" data-source={source}>
    <div className="match64">
      <strong data-correlation124={correlation??''}>r = {correlation==null?'—':correlation.toFixed(3)}</strong>
      <small>Independent breaks · {different.length} different rates</small>
      <button type="button" data-changes124={changes.length} disabled={!changes.length}
        onClick={e=>onSelect(changes,mode(e))}>Changed class · {changes.length}</button>
      {box&&<button type="button" data-upper124={added.length} disabled={!added.length}
        onClick={e=>onSelect(added,mode(e))}>New upper outliers · {added.length}</button>}
    </div>
    <div className="pair64">
      <ReferenceRate title={left+' · '+(methods[classification]||'Quantile')} raw={raw} spatial>{children}</ReferenceRate>
      <section data-side124="1" aria-label={right}>
        <h3>{right} <small>· {methods[classification]||'Quantile'}</small></h3>
        <div className="rate-pane">
          <Band64 {...{result,selected,onSelect,mode,label}}/>
          {children}
        </div>
      </section>
    </div>
    {!!transitions.length&&<details data-transitions124="" style={{marginTop:8}}>
      <summary style={{cursor:'pointer'}}>Changes from {left} to {right}</summary>
      <div className="abar">
        {transitions.map(({from,to,slots})=><button type="button" key={from+'-'+to}
          data-shift124={from+'-'+to} data-n={slots.length}
          aria-pressed={slots.every(i=>selected.has(i))} onClick={e=>onSelect(slots,mode(e))}>
          {band(raw,from)} → {band(result,to)} · {slots.length}
        </button>)}
      </div>
    </details>}
    <p>Spatial rate smoothing uses neighbor membership. For a distance-weighted rate, calculate separate spatial lags of the event and base variables, then divide them in Table → Calculator.</p>
  </div>;
}
