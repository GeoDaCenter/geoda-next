import React,{useEffect,useState} from 'react';
import {calculatorSpec} from './rates19.cjs';

export function LagFormula69({settings,entry,field}){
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
  return <div className="tool-wide" style={{background:'#f1f6fa',color:'#234963',padding:'8px 11px',borderRadius:5,overflowWrap:'anywhere'}}>
    <strong>{title}</strong> · {name} · {x}{xAll?' (All Times)':''}
    <div id="lag69-formula" style={{fontSize:13,marginTop:4}}>{field||'Result'} = {formula}</div>
  </div>;
}
const fmt=v=>v==null?'—':String(Number(v.toPrecision(8)));
export function LagDetail69({steps,apply,epoch,client,active,ready,select}){
  const [expanded,show]=useState(false);
  const [index,period]=useState(0);
  const [request,inspect]=useState({slot:0});
  const [input,setInput]=useState('');
  const [data,setData]=useState(null);
  const [error,fail]=useState('');
  const [page,setPage]=useState(0);
  const step=steps[index];
  const target=apply.fields?.[index]||apply;
  const first=active.size===1?active.values().next().value:null;
  useEffect(()=>{
    if(!expanded)return;
    let live=true;
    setData(null);fail('');setPage(0);
    const options={...calculatorSpec(step.settings).options,action:'lagdetail',...request};
    client.weights22({epoch,options}).then(d=>{
      if(!live)return;
      if(apply.keys[d.slot]!==d.key||d.terms.some(t=>apply.keys[t.slot]!==t.key)||
          target.values[d.slot]!==d.result)throw Error('The active data changed. Refresh the preview.');
      setData(d);setInput(d.id);
    }).catch(e=>{if(live)fail(e.message||String(e));});
    return ()=>{live=false;};
  },[expanded,epoch,step,request,apply]);
  const neighbors=data?.terms.filter(t=>t.slot!==data.slot).map(t=>t.slot)??[];
  const terms=data?.terms.slice(page*50,page*50+50);
  const find=()=>inspect({weightId:input.trim()});
  return <section className="lag69">
    <style>{`
      .lag69{background:#f4f8fb;color:#1c4664;padding:7px 10px;margin:0 4px 6px;border-radius:6px}
      .lag69 button,.lag69 select,.lag69 input{padding:3px 6px;height:auto;border:1px solid #b5c7da;border-radius:4px;
        color:#184972;font:inherit;background:white;min-width:0;max-width:100%}
      .lag69 button[aria-pressed=true]{background:#176e68;color:white}
      .lag69 button:enabled{cursor:pointer}
      .lag69 button:disabled{opacity:.5}
      .lag69 .controls{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
      .lag69 [role=alert]{color:#a84332}
      .lag69 .controls+.controls,.lag69 footer{margin-top:6px}
      .lag69 input{width:85px}
      .lag69 .terms{max-height:215px;overflow:auto}
      .lag69 [role=table]{display:table;width:100%;font-variant-numeric:tabular-nums}
      .lag69 [role=row]{display:table-row}
      .lag69 [role=row]>span{display:table-cell;text-align:right;padding:3px 5px;white-space:nowrap}
      .lag69 [role=columnheader]{color:#385973;font-weight:600}
      .lag69 [role=row]>span:first-child{text-align:left}
      .lag69 [data-focal=true]{background:#dcf1ee}
      .lag69 .total{margin:8px 0;overflow-wrap:anywhere}
    `}</style>
    <div className="controls">
      <button type="button" id="lag69-detail" aria-expanded={expanded} onClick={()=>show(!expanded)}>
        {expanded?'▾':'▸'} Show calculation</button>
      {expanded&&steps.length>1&&<select aria-label="Calculation period" id="lag69-period" value={index}
        onChange={e=>period(+e.target.value)}>{steps.map(({label},i)=><option key={i} value={i}>{label}</option>)}</select>}
      {expanded&&<button type="button" id="lag69-current" disabled={first==null} onClick={()=>inspect({slot:first})}>
        Use selected row</button>}
    </div>
    {expanded&&<>
      <div className="controls">
        <label>Weights ID <input id="lag69-id" value={input} onChange={e=>setInput(e.target.value)}
          onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();find();}}}/></label>
        <button type="button" id="lag69-find" disabled={!input.trim()} onClick={find}>Find</button>
        {data&&<><button type="button" disabled={!ready} id="lag69-focal" onClick={()=>select([data.slot])}>Select focal</button>
          <button type="button" disabled={!ready||!neighbors.length} id="lag69-neighbors" onClick={()=>select(neighbors)}>
            Select neighbors ({neighbors.length})</button></>}
      </div>
      {error?<span role="alert">{error}</span>:!data?<p>Reading weights…</p>:<>
        <div className="total" id="lag69-summary" data-id={data.id} data-slot={data.slot}
          data-result={data.result??''} data-normalizer={data.normalizer??''}>
          {data.idField==='__geoda_id'?'Key':data.idField} {data.id} · {step.settings.x} = {fmt(data.value)}
          {data.normalizer!=null&&' · Divisor '+fmt(data.normalizer)}<br/>
          <strong>{target.field} = {fmt(data.result)}</strong>{data.reason&&' · '+data.reason}
        </div>
        {!!terms.length&&<div className="terms">
          <div role="table" aria-label="Spatial lag terms">
            <div role="row"><span role="columnheader">{data.idField==='__geoda_id'?'Key':data.idField}</span>
              <span role="columnheader">{step.settings.x}</span>
              {!data.median&&<><span role="columnheader">Weight</span>{data.standard&&<span role="columnheader">Effective</span>}<span role="columnheader">Product</span></>}
            </div>
            {terms.map(t=><div role="row" key={t.slot} data-focal={t.slot===data.slot} data-term69={t.id}
                data-weight={t.weight??''} data-effective={t.effective??''}
                data-value={t.value??''} data-product={t.contribution??''}>
              <span role="cell"><button type="button" disabled={!ready} aria-pressed={active.has(t.slot)}
                    title={t.key} onClick={()=>select([t.slot])}>{t.id}{t.slot===data.slot?' · self':''}</button></span>
              <span role="cell" title={String(t.value??'Missing')}>{fmt(t.value)}</span>
              {!data.median&&<><span role="cell">{fmt(t.weight)}</span>{data.standard&&<span role="cell">{fmt(t.effective)}</span>}
                <span role="cell">{fmt(t.contribution)}</span></>}
            </div>)}
          </div>
        </div>}
        {data.terms.length>50&&<div className="controls">
          <button type="button" disabled={!page} onClick={()=>setPage(page-1)}>Previous</button>
          {page+1} of {Math.ceil(data.terms.length/50)}
          <button type="button" disabled={(page+1)*50>=data.terms.length} onClick={()=>setPage(page+1)}>Next</button>
        </div>}
      </>}
    </>}
  </section>;
}
