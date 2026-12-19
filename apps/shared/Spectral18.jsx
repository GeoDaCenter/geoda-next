import React, {useState} from 'react';
import {Methods115} from './Methods115.jsx';
import {SaveHierarchy} from './Hierarchy18.jsx';

export const affinityChoices=(n,p)=>({
  neighbors:[...new Set([Math.ceil(Math.log10(n)),Math.ceil(Math.log(n))])].filter(v=>v>=1 && v<n),
  sigma:[1/Math.sqrt(p),Math.log10(n)+1,Math.log(n)+1].map(v=>+v.toFixed(6))
});
export const isSpirals=data=>data.keys.length===300 && ['x','y','cl'].every(k=>Object.hasOwn(data.columns,k));
export const spiralDefaults=base=>({...base,k:2,neighbors:3,iterations:1000});
export function SpectralChoices({spirals,params,fields,rows,change}){
  const key=params.affinity==='gaussian'?'sigma':'neighbors';
  const values=affinityChoices(rows,fields.length)[key];
  return <section>
    <p>{key==='sigma'?'Suggested Gaussian σ':'Suggested neighbor counts'}</p>
    <div style={{display:'flex',flexWrap:'wrap',gap:4,marginBottom:10}}>
      {[...values,...(spirals && key==='sigma'?[.08,.07]:[])].map(v=>
        <button type="button" key={v} data-affinity-value={v} aria-pressed={+params[key]===v}
          onClick={()=>change({[key]:v})}>{v}</button>)}
    </div>
    {spirals && <p>Spirals · Compare K-NN and Mutual K-NN with 3 neighbors. Then compare Gaussian σ = 0.707107 and 0.08.</p>}
  </section>
}

export function crossTab(truth,labels,k){
  const groups=new Map();
  const counts=new Array(k).fill(0);
  labels.forEach((g,i)=>{
    const v=truth[i];
    if(!groups.has(v))groups.set(v,Array.from({length:k},()=>[]));
    groups.get(v)[g-1].push(i);
    counts[g-1]++;
  });
  const pairs=n=>n*(n-1)/2;
  const rows=[...groups.entries()];
  let cells=0,expectedRows=0;
  for(const [,row] of rows){
    expectedRows+=pairs(row.reduce((s,c)=>s+c.length,0));
    for(const slots of row)cells+=pairs(slots.length);
  }
  const expectedCols=counts.reduce((s,n)=>s+pairs(n),0);
  const expected=expectedRows*expectedCols/pairs(labels.length);
  const max=(expectedRows+expectedCols)/2;
  return {rows,ari:max===expected?1:(cells-expected)/(max-expected)};
}
function Comparison({data,result:r,onSelect,selected}){
  const [field,choose]=useState(()=>isSpirals(data)?'cl':'');
  const k=r.groups.length;
  const truth=data.columns[field];
  let error='';
  if (truth) {
    const distinct=new Set();
    for(const v of truth){
      if(!Number.isFinite(v)){error='Choose a complete classification.'; break;}
      distinct.add(v);
      if(distinct.size>32){error='Choose a field with at most 32 classes.';break;}
    }
  }
  const table=truth&&!error?crossTab(truth,r.values,k):null;
  return <div style={{overflowX:'auto'}}>
    <label>Compare with
      <select value={field} onChange={e=>choose(e.target.value)}>
        <option value="">No reference</option>
        {Object.keys(data.columns).map(c=><option key={c}>{c}</option>)}
      </select>
    </label>
    {error && <p role="alert">{error}</p>}
    {table && <>
      <p>Adjusted Rand index · <strong data-spectral-ari="">{table.ari.toFixed(6)}</strong></p>
      <table>
        <thead><tr><th>{field}</th>{r.groups.map((_,i)=><th key={i}>C{i+1}</th>)}</tr></thead>
        <tbody>{table.rows.map(([name,cells])=><tr key={name}>
          <th>{name}</th>
          {cells.map((slots,i)=><td key={i}><button type="button" disabled={!slots.length}
            data-spectral-cell={name+'-'+(i+1)} onClick={()=>onSelect(slots,'replace')}>
            {selected.size?slots.filter(id=>selected.has(id)).length+' / ':''}{slots.length}
          </button></td>)}
        </tr>)}</tbody>
      </table>
    </>}
  </div>;
}

import {SpectralGraph48} from './Inspect48.jsx';
import {Modes79} from './Modes79.jsx';
export function SpectralSummary({data,result:r,run,onSelect,selected,params}){
  const s=r.statistics;
  const fmt=v=>v.toFixed(6);
  return <section>
    <Methods115 {...{data,result:r,params,run,onSelect,selected}}
      agreement={isSpirals(data)?labels=>crossTab(data.columns.cl,labels,2).ari:undefined}/>
    {r.modes&&<Modes79 {...{data,result:r,run,onSelect,selected}}/>}
    {r.graphRow&&<SpectralGraph48 result={r} keys={data.keys} onSelect={onSelect}/>}
    <SaveHierarchy {...{data,run}} result={{labels:r.values,model:'spectral'}}/>
    <p>{s.edges.toLocaleString()} affinity edges · {s.components} connected components excluding isolates</p>
    {s.components>r.groups.length && <p role="status" data-spectral-degenerate="">
      More components than clusters. The zero eigenvalue has multiplicity {s.components}, so assignments can vary across eigensolvers. Try increasing Neighbors.
    </p>}
    <p>Between / Total SS · <strong data-spectral-ratio="">{fmt(s.ratio)}</strong></p>
    <details open>
      <summary>Cluster centers · transformed variables</summary>
      <p>Within {fmt(s.within)}　Between {fmt(s.between)}　Total {fmt(s.total)}</p>
      <div style={{overflowX:'auto'}}>
        <table><thead><tr><th>Cluster</th><th>Within SS</th>{s.fields.map(name=><th key={name}>{name}</th>)}</tr></thead>
          <tbody>{s.centers.map((row,i)=><tr key={i}>
            <td><button type="button" onClick={()=>onSelect(r.groups[i].slots,'replace')}>C{i+1}</button></td>
            <td>{fmt(s.groups[i])}</td>{row.map((v,j)=><td key={j}>{fmt(v)}</td>)}
          </tr>)}</tbody>
        </table>
      </div>
    </details>
    <Comparison {...{data,result:r,onSelect,selected}}/>
  </section>;
}
