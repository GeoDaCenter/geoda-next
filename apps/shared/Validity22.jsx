import {AnalysisFrame} from './WindowFrame.jsx';
import React,{useState} from 'react';
import {match63,pair63} from './validity63.mjs';
import {Information139} from './Information139.jsx';
import {Pooled131} from './Pooled131.jsx';
import {Connectivity95} from './Connectivity95.jsx';
import {Counts63,Matrix63,SaveMatch63} from './Validation63.jsx';
import {Regions,swatch} from './Advanced.jsx';
import {regionInputs,RegionFields,regionStyle,weightsChoices,cearaFields,cearaExample} from './Spatial21.jsx';

const solutions={kmeans:'K-Means',ward:'Hierarchical · Ward',skater:'SKATER',schc:'SCHC',redcap:'REDCAP'};
const title=v=>solutions[v]??v.slice(6);
const colors=['#076d73','#264b73'];
const mode=e=>e.shiftKey?'add':e.metaKey||e.ctrlKey?'toggle':'replace';
const fmt=v=>v==null?'—':v.toFixed(4);
const dot=i=><span aria-hidden style={{display:'inline-block',width:9,height:9,background:swatch(i),borderRadius:2,marginRight:4}}/>;
const style=regionStyle+`
.region21 .measure22{display:flex;gap:16px;flex-wrap:wrap;margin:10px 0;color:#395776}
.region21 .measure22 strong{font-size:19px;font-variant-numeric:tabular-nums;color:#084d59;display:block}
.region21 .maps22{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.region21 .maps22 h3{font-size:14px;margin:0}.region21 .maps22 section{min-width:0}
.region21 .matrix22 td,.region21 .matrix22 th{padding:3px}
.region21 .matrix22 button{padding:4px 6px;border:0}
.region21 .matrix22 th:first-child{position:sticky;left:0;text-align:left}
.region21 button[aria-pressed=true]{background:#ddeff0;box-shadow:inset 0 0 0 1px #257880}
.region21 .legend22{display:flex;gap:4px;flex-wrap:wrap;margin:5px 0 10px}
.region21 .legend22 button{font-size:12px;padding:3px 6px}`;

export function overlap22(result,i,j){
  return result.origin.values.flatMap((v,id)=>(i==null||v===i+1)&&(j==null||result.target.values[id]===j+1)?[id]:[]);
}
function ValidityTable({name,part:p,select}){
  const b=p.balance;
  return <details open><summary>{name} · {p.connected?'Connected regions':'Fragmentation'}</summary>
    <div className="measure22">
      {p.fit&&<><span>TSS<strong>{fmt(p.fit.totalSS)}</strong></span><span>BSS<strong>{fmt(p.fit.totalSS-p.fit.withinSS)}</strong></span><span>WSS<strong>{fmt(p.fit.withinSS)}</strong></span><span>BSS / TSS<strong>{fmt(p.fit.betweenRatio)}</strong></span></>}
      <span>Entropy · standardized<strong>{fmt(b.entropy)} · {fmt(b.stdEntropy)}</strong></span>
      <span>Simpson · standardized<strong>{fmt(b.simpson)} · {fmt(b.stdSimpson)}</strong></span>
      <span>Join count ratio<strong>{fmt(p.ratio)}</strong></span>
    </div>
    <p>{b.n} clusters · Min {b.min} · Mean {b.mean.toFixed(2)} · Max {b.max} · {p.joins} joins / {p.neighbors} neighbors</p>
    <div style={{overflowX:'auto'}}>
      <table><thead><tr>{['Cluster','N','Fraction','Neighbors','Joins','Ratio',...(p.connected?
        ['IPQ','Diameter','Steps / N']:['#Sub','Entropy','Std. E','Simpson','Std. S','Min','Max','Mean'])].map(v=><th key={v}>{v}</th>)}</tr></thead>
        <tbody>{p.detail.map((d,i)=>{
          const f=d.fragmentation;
          return <tr key={i} data-validity-row={i} data-detail={JSON.stringify(d)}>
            <td><button onClick={e=>select(i,e)}>{dot(i)}{p.ids[i]}</button></td>
            <td>{p.sizes[i]}</td><td>{fmt(p.sizes[i]/p.values.length)}</td>
            <td>{d.neighbors}</td><td>{d.joins}</td><td>{fmt(d.ratio)}</td>
            {p.connected?<><td>{fmt(d.ipq)}</td><td>{d.diameter}</td><td>{fmt(d.stepsPerObservation)}</td></>:
              <><td>{f?.n??0}</td><td>{fmt(f?.entropy)}</td><td>{fmt(f?.stdEntropy)}</td>
              <td>{fmt(f?.simpson)}</td><td>{fmt(f?.stdSimpson)}</td><td>{f?.min??'—'}</td><td>{f?.max??'—'}</td><td>{fmt(f?.mean)}</td></>}
          </tr>;
        })}</tbody>
      </table>
    </div>
    {p.connected?<small>IPQ follows GeoDa. Polygon perimeters include shared borders. Point clusters use the convex hull.</small>:
       <small>Connected clusters have no subcluster fragmentation measures.</small>}
  </details>;
}

export function ValidityResults({data,result:r,settings:o,selected,onSelect,onPreview,onCancel,run,match=false}){
  const {origin:a,target:b,comparison:c}=r;
  const [checked,check]=useState([o.origin==='skater'?1:0]),[mask,setMask]=useState(match);
  const focus=checked[0];
  const setFocus=i=>check([i]);
  const {masked,sizes,unmatched,values}=match63(r,checked);
  const active=new Set(selected);
  const select=(i,j,e)=>{if(i!=null)setFocus(i);onSelect(overlap22(r,i,j),mode(e));};
  const matchedSlots=j=>masked.flatMap((v,i)=>v===j+1?[i]:[]);
  const heat=Math.max(...c.counts.flat());
  return <>
    <div className="measure22">
      <span>Adjusted Rand Index<strong data-ari={c.ari}>{fmt(c.ari)}</strong></span>
      <span>Normalized Information Distance<strong data-nid={c.nid}>{fmt(c.nid)}</strong></span>
      <span>Mutual information<strong>{fmt(c.mi)}</strong></span>
    </div>
    {!match&&a.connected&&b.connected&&<Pooled131 origin={a} target={b} titles={[title(o.origin),title(o.target)]}
      {...{data,run,selected,onSelect,onPreview,onCancel}}/>}
    <Counts63 {...{r,data,focus,onSelect}}/>
    {!match&&<Information139 {...{r,select}}/>}
    <div className="maps22">
      {[a,b].map((p,k)=><section key={k}>
        <h3 style={{color:colors[k]}}>{k?'Target':'Origin'} · {title(k?o.target:o.origin)}</h3>
        <Regions {...{data,mode,onSelect,onPreview,onCancel}} selected={active}
          values={k&&mask?masked:p.values}/>
        <div className="legend22">
          {p.ids.map((id,i)=>{
            const count=k&&mask?sizes[i]:p.sizes[i];
            return <button key={id} data-cluster={k+'-'+i} disabled={!count}
                onClick={e=>k?mask?onSelect(matchedSlots(i),mode(e)):select(null,i,e):select(i,null,e)}>
              {dot(i)}{id} ({count})</button>;
          })}
          {k===1&&mask&&<button onClick={e=>onSelect(matchedSlots(-1),mode(e))}>Unmatched ({unmatched})</button>}
        </div>
      </section>)}
    </div>
    <h3>Cluster Match Map</h3>
    <div className="top21">
      <label>Origin cluster
        <select value={focus} data-match-origin="" onChange={e=>setFocus(+e.target.value)}>
          {a.ids.map((id,i)=><option value={i} key={id}>{id} ({a.sizes[i]})</option>)}
        </select>
      </label>
      <button data-mask="" aria-pressed={mask} onClick={()=>setMask(!mask)}>{mask?'Show all targets':'Map matching categories'}</button>
      <span data-unmatched={unmatched}>{a.values.length-unmatched} matched · {unmatched} unmatched</span>
    </div>
    <details open={match}>
      <summary>Select clusters to compare</summary>
      <div className="legend22">{a.ids.map((id,i)=><label key={id}>
        <input type="checkbox" data-origin-check={i} checked={checked.includes(i)}
          disabled={checked.length===1&&i===focus} onChange={e=>{
            check(e.target.checked?[...checked,i]:checked.filter(k=>k!==i));
            setMask(true);
          }}/> {id} ({a.sizes[i]})</label>)}</div>
      {run&&<SaveMatch63 {...{data,run,values}}/>}
    </details>
    <p>Select a cell to highlight the intersection on both maps. Rows show origin clusters and columns show target clusters.</p>
    <div style={{overflowX:'auto'}}>
      <table className="matrix22">
        <thead><tr><th>Origin ↓</th>
          {b.ids.map((v,j)=><th key={v}><button onClick={e=>select(null,j,e)}>{dot(j)}{v}</button></th>)}<th>N</th></tr>
        </thead>
        <tbody>{c.counts.map((row,i)=><tr key={i}>
          <th><button aria-pressed={checked.includes(i)} onClick={e=>select(i,null,e)}>{dot(i)}{a.ids[i]}</button></th>
          {row.map((n,j)=><td key={j} style={{background:'rgba(0,123,133,'+Math.sqrt(n/heat)*.35+')'}}>
            {n?<button data-overlap={i+'-'+j} style={{background:'transparent'}} title={a.ids[i]+' × '+b.ids[j]}
              onClick={e=>select(i,j,e)}>{n}</button>:'·'}
          </td>)}<td>{a.sizes[i]}</td></tr>)}
        </tbody>
      </table>
    </div>
    <h3>Internal Validation</h3>
    <ValidityTable name={title(o.origin)} part={a} select={(i,e)=>select(i,null,e)}/>
    <ValidityTable name={title(o.target)} part={b} select={(j,e)=>select(null,j,e)}/>
  </>;
}

function Compare63({r,o,...rest}){
  const [pair,pick]=useState([0,1]);
  const keys=[o.origin,o.target,...o.additional];
  const [origin,target]=pair.map(i=>keys[i]);
  return <>
    {o.inspectConnectivity&&<Connectivity95 result={r} labels={keys.map(title)} {...{...rest,mode}}/>}
    {r.matrix&&<Matrix63 result={r} labels={keys.map(title)} current={pair} choose={pick}/>}
    <ValidityResults key={pair.join('-')} result={pair63(r,...pair)} settings={{origin,target}} {...rest}/>
  </>;
}

export function Validity22({kind,data,run,onClose,...link}){
  const match=kind==='match22',cols=Object.keys(data.columns),demo=cearaExample(data);
  const [o,set]=useState({origin:match?'skater':'ward',target:'kmeans',k:demo?12:Math.min(3,data.keys.length),
    weights:'queen',epsg:demo?32724:3857,additional:[]});
  const [fields,choose]=useState(demo?cearaFields:cols.slice(0,3));
  const [busy,wait]=useState(false),[error,fail]=useState(''),[r,show]=useState(null);
  const saved=[o.origin,o.target,...o.additional].every(v=>v.startsWith('field:'));
  function patch(part){
    show(null);fail('');
    const next={...o,...part};
    set({...next,additional:next.additional.filter(k=>k!==next.origin&&k!==next.target)});
  }
  async function submit(e){
    e.preventDefault();if(busy)return;
    wait(true);fail('');show(null);
    try{show(await run({model:'cluster_tool',method:'validity22',x:fields,options:o}));}
    catch(err){fail(err.message);}finally{wait(false);}
  }
  const choices={...solutions,...Object.fromEntries(cols.map(c=>['field:'+c,'Table · '+c]))};
  const {select,numeric}=regionInputs(o,patch);
  return <AnalysisFrame heading={match?'Cluster Match Map':'Validation'} result={r} selected={link.selected} rows={data.keys.length}
    {...{busy,error,onClose}} onSelect={link.onSelect} className="region21"><style>{style}</style>
    <form onSubmit={submit}><h2>{match?'Cluster Match Map':'Validation'} Settings</h2>
      <fieldset disabled={busy}>
        {select('origin','Origin Cluster Indicator',choices)}
        {select('target','Target Cluster Indicator',choices)}
        <button type="button" onClick={()=>patch({origin:o.target,target:o.origin})}>Swap indicators</button>
        {!saved&&numeric('k','Number of clusters',2,Math.min(64,data.keys.length))}
        {select('weights','Spatial weights',weightsChoices(data))}
        {select('epsg','Compactness projection',{3857:'Web Mercator',32724:'UTM 24S',...Object.fromEntries(
          [32600,32700].flatMap(code=>Array.from({length:60},(_,i)=>[code+i+1,'UTM '+(i+1)+(code===32600?'N':'S')])) )})}
        <RegionFields max={30} min={saved?0:1} fields={fields} columns={cols} change={v=>{choose(v);patch({});}}/>
        {!match&&<details>
          <summary>Compare more indicators ({o.additional.length})</summary>
          <p>Select up to six more indicators to build an ARI and NID matrix.</p>
          <select aria-label="Additional indicators" multiple size="8" value={o.additional}
            onChange={e=>patch({additional:Array.from(e.target.selectedOptions,s=>s.value)})}>
            {Object.entries(choices).filter(([v])=>v!==o.origin&&v!==o.target).map(([v,name])=>
              <option key={v} value={v} disabled={o.additional.length>=6&&!o.additional.includes(v)}>{name}</option>)}
          </select>
        </details>}
        {!match&&<label style={{display:'block',margin:'10px 0'}}><input style={{width:'auto'}} data-inspect-paths="" type="checkbox"
          checked={!!o.inspectConnectivity} onChange={e=>patch({inspectConnectivity:e.target.checked})}/> Rank solutions and inspect connectivity</label>}
        <small>{saved?'Clear the variables to omit measures of fit.':'New solutions use standardized variables and default algorithm settings.'}</small>
        <p className="top21"><button type="submit" disabled={!fields.length&&!saved}>{busy?'Computing…':'Run'}</button>
          <button type="button" onClick={onClose}>Close</button></p>
      </fieldset>
      {error&&<p role="alert">{error}</p>}
    </form>
    <article><div className="top21"><strong>{data.keys.length} observations · {link.selected.length} selected</strong>
      <button onClick={()=>link.onSelect([],'replace')}>Clear selection</button></div>
      {r?<Compare63 {...{r,o,data,run,match,...link}}/>:
        <p>Choose two saved integer cluster indicators or compute new solutions. Run to compare spatial cohesion, fit and membership.</p>}
    </article>
  </AnalysisFrame>;
}
