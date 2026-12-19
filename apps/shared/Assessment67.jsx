import React from 'react';

export function interval67(trace){
  let lo=0,hi=1;
  return trace.map(row=>{
    const step={lo,hi,...row};
    if(row.connected)hi=row.weight;
    else lo=row.weight;
    return step;
  });
}
const standard={attributes:'Attributes only',schc:'SCHC · Ward',skater:'SKATER',redcap:'REDCAP · Ward'};
export function caption67(id){
  return standard[id]||'XY '+(+id.slice(1)/100).toFixed(2);
}
const key=percent=>'w'+Math.round(percent*100);

export function Assessment67({result,view,change,onSelect}){
  const {assessment:a,spatial:s}=result;
  const order=['attributes',...Object.keys(a.entries).filter(k=>k.startsWith('w')).sort((x,y)=>+x.slice(1)- +y.slice(1)),
    ...['schc','skater','redcap'].filter(k=>a.entries[k])];
  const current=a.entries[view];
  const select=slots=>onSelect(slots,'replace');
  const applied=Number(a.chosen.slice(1))/100;
  const ratio=trial=>trial.metrics.betweenRatio;
  const eligible=order.filter(id=>id.startsWith('w')&&!a.entries[id].audit.fragments.length)
    .sort((x,y)=>ratio(a.entries[y])-ratio(a.entries[x]));
  const step=(row,i)=>{
    const id=key(row.applied),snap=a.entries[id];
    return <tr key={i}>
      <th>{i+1}</th><td>{row.lo.toFixed(6)}</td><td>{row.hi.toFixed(6)}</td><td>{row.weight.toFixed(6)}</td>
      <td><button type="button" data-weight-step={i+1} onClick={()=>change(id)} aria-pressed={view===id}>{row.applied.toFixed(2)}</button></td>
      <td>{row.components}</td><td>{row.connected?'Decrease weight':'Increase weight'}</td>
      <td>{ratio(snap).toFixed(6)}</td>
    </tr>;
  };
  return <section data-assessment={view}>
    {s.mode==='auto'&&<details>
      <summary>Bisection · {s.trace.length} trials</summary>
      <p>Start with [0, 1]. Test each midpoint using the whole percentage on the slider. Click a weight to inspect its map.</p>
      <div style={{overflow:'auto',maxHeight:260}}><table>
        <thead><tr>{['Step','Lower','Upper','Test','Slider','Components','Next','BSS / TSS'].map(k=><th key={k}>{k}</th>)}</tr></thead>
        <tbody>{interval67(s.trace).map(step)}</tbody>
      </table></div>
      <p>Stop once the interval is no wider than 0.0001 or the midpoint leaves the 1–99% range. If no midpoint succeeds, check 100%.</p>
    </details>}
    <h3>Assess fit and contiguity</h3>
    <p>Compare the same variables and weights graph across methods. Each ratio uses the indicated variables alone.
      Join ratio counts neighbors in the same group. Select a row to change the map and the result saved below.</p>
    <div style={{overflowX:'auto'}}><table>
      <thead><tr>{['Solution','K','Attribute fit','XY fit','Join ratio','Split groups','Singletons'].map(k=><th key={k}>{k}</th>)}</tr></thead>
      <tbody>{order.map(id=>{
        const {audit,metrics:m}=a.entries[id];
        const pct=100*(audit.links?audit.joins/audit.links:0);
        return <tr key={id} data-evaluation={id} style={id===view?{background:'#dcefee'}:{}}>
          <th><button type="button" data-review={id} aria-pressed={id===view} onClick={()=>change(id)}>
            {caption67(id)}{id===a.chosen?' · Run':''}</button></th>
          <td>{m.sizes.length}</td><td>{m.betweenRatio.toFixed(6)}</td><td>{audit.spatialRatio.toFixed(6)}</td>
          <td title={audit.joins+' / '+audit.links} style={{background:'linear-gradient(90deg,#cae6ef '+pct+'%, transparent '+pct+'%)'}}>
            {audit.links?(audit.joins/audit.links).toFixed(4):'—'}</td>
          <td>{audit.fragments.length}</td><td>{m.sizes.filter(n=>n===1).length}</td>
        </tr>;
      })}</tbody>
    </table></div>
    <small>A split group has more than one connected component.</small>
    {a.skipped.map(({method,reason})=><p className="note21" key={method}>{caption67(method)} · {reason}</p>)}
    {a.isolates.length>0&&<button type="button" onClick={()=>select(a.isolates)}>Select isolated observations ({a.isolates.length})</button>}
    {eligible.length>0&&<p>The best attribute fit among the contiguous XY rows shown is at {caption67(eligible[0])}.
      The search tests a limited set of weights, including two slider positions on either side of {applied.toFixed(2)}. A global optimum is not guaranteed.</p>}
    <div className="top21">
      <strong data-review-label="">Map · {caption67(view)}</strong>
      {view!==a.chosen&&<button type="button" onClick={()=>change(a.chosen)}>Return to run</button>}
    </div>
    {current.audit.fragments.length>0&&<details open>
      <summary>Inspect disconnected clusters</summary>
      <p>Choose a component to highlight only its members.</p>
      {current.audit.fragments.map(g=><div key={g.id} className="top21">
        <b>Cluster {g.id}</b>
        {g.parts.map((slots,j)=><button type="button" key={j} data-fragment={g.id+'-'+j} onClick={()=>select(slots)}>
          Part {j+1} · {slots.length}</button>)}
      </div>)}
    </details>}
  </section>;
}
