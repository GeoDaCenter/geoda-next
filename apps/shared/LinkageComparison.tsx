import type {SelectSlots} from './types.ts';
import React,{useMemo,useState} from 'react';
import {type MergeStep,compareLinkages,updateLinkage} from './linkage.ts';
import {describe} from './HierarchicalClustering.tsx';

type LinkageComparisonResult = {
  options: {transform: string; linkage: string; distance: string};
  x: string[];
  labels: number[];
  k: number;
  ratio: number;
};

type LinkageComparisonBase = LinkageComparisonResult & {
  x: string[];
  options: {transform: string};
  labels: number[];
  ratio: number;
};


const fmt=(v: number)=>v.toFixed(5);
const rules={
  single:'min(u, v)',
  complete:'max(u, v)',
  average:'(m × u + n × v) / (m + n)',
  ward:'√[((m + p) × u² + (n + p) × v² − p × d²) / (m + n + p)]'
};

export function LinkageFormula({step,next,linkage,keys,onSelect}: {
  step: MergeStep;
  next: MergeStep|undefined;
  linkage: string;
  keys: string[];
  onSelect: SelectSlots;
}){
  const [index,pick]=useState(0);
  const values=updateLinkage(step,next,linkage);
  if(!values.length)return <p>All observations now belong to one group. There are no distances left to update.</p>;
  const row=values[index]||values[0];
  const [a,b]=step.pair.map((i: number)=>step.groups[i]);
  const ids=(slots: number[])=>slots.map((i)=>keys[i]).join(', ');
  const select=(slots: number[])=>onSelect(slots,'replace');
  const operand=(name: string,slots: number[])=><button type="button" onClick={()=>select(slots)}>{name} · {ids(slots)}</button>;
  const {u,v,d,m,n,p}=row;
  const expression=rules[linkage as keyof typeof rules].replace(/\b[mnpuvd]\b/g,(s: string)=>String(({m,n,p,u:fmt(u),v:fmt(v),d:fmt(d)})[s as 'm'|'n'|'p'|'u'|'v'|'d']));
  return <details data-update-linkage={linkage}>
    <summary>Update the distance to another cluster</summary>
    <p>Merge {operand('A',a)} and {operand('B',b)}. Choose another cluster P.</p>
    <label>Cluster P <select aria-label="Cluster P" style={{width:'auto'}} value={index} onChange={e=>pick(+e.target.value)}>
      {values.map(({ids:slots},i)=><option key={i} value={i}>{ids(slots)}</option>)}
    </select></label>
    <button style={{marginLeft:8}} type="button" data-update-select="" onClick={()=>select(row.ids)}>Select P</button>
    <p>Sizes m = {m}, n = {n}, p = {p} for A, B and P. Distances u = A–P, v = B–P, d = A–B.</p>
    <p>New distance = {rules[linkage as keyof typeof rules]}</p>
    <p style={{fontVariantNumeric:'tabular-nums'}}>{expression} ≈ <b data-update-distance={row.value}>{fmt(row.value)}</b></p>
    <p>Next matrix entry <b data-update-observed={row.observed}>{fmt(row.observed)}</b>.
      The update uses full precision. Displayed inputs are rounded.</p>
  </details>;
}

function caption(r: LinkageComparisonResult){
  return [r.k+' clusters',...describe(r.options)].join(' · ');
}
export function LinkageCutSensitivity({result:r,onSelect}: { result: LinkageComparisonResult; onSelect: SelectSlots }){
  const [base,keep]=useState<LinkageComparisonBase | null>(null);
  const stat=useMemo(()=>base&&compareLinkages(base.labels,r.labels),[base,r.labels]);
  const select=(slots: number[])=>onSelect(slots,'replace');
  return <section style={{border:'1px solid #c5d8e8',borderRadius:8,padding:12,margin:'12px 0'}} data-cuts-compare={[r.options.transform,r.options.linkage,r.options.distance,r.k].join("-")}>
    <strong>Compare partitions</strong>
    <p>Pin a result, then move the tree cut or run a different linkage, distance or transformation.</p>
    <button type="button" data-pin-cut="" onClick={()=>keep({k:r.k,options:r.options,x:r.x,labels:r.labels,ratio:r.ratio})}>
      {base?'Replace pinned result':'Pin current result'}</button>
    {base&&<button type="button" onClick={()=>keep(null)}>Clear</button>}
    {base&&stat&&<>
      <p>Pinned · {caption(base)} · Between / Total {fmt(base.ratio)}</p>
      <p>Current · {caption(r)} · Between / Total {fmt(r.ratio)}</p>
      {(base.x.join()!==r.x.join()||base.options.transform!==r.options.transform)&&
        <p>The input variables or scale changed. Interpret the ratios separately.</p>}
      <p>Compare pairs of observations that share a cluster. Renumbering a cluster has no effect.</p>
      <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
        <button type="button" data-separated={stat.lost} disabled={!stat.lost} onClick={()=>select(stat.split)}>
          Separated pairs · {stat.lost}</button>
        <button type="button" data-joined={stat.gained} disabled={!stat.gained} onClick={()=>select(stat.joined)}>
          Newly joined pairs · {stat.gained}</button>
        <button type="button" data-affected={stat.changed.length} disabled={!stat.changed.length} onClick={()=>select(stat.changed)}>
          Affected rows · {stat.changed.length}</button>
      </div>
      <details><summary>Membership changes by group</summary>
        <p>Choose a cell to highlight the observations. Losses and gains count neighbors in the same cluster per row.</p>
        <div className="md-scroll"><table><thead><tr>
          <th>Pinned</th><th>Current</th><th>Rows</th><th>Lost per row</th><th>New per row</th>
        </tr></thead><tbody>{stat.cells.map(c=><tr key={c.old+'-'+c.current}>
          <th>{c.old}</th><td>{c.current}</td>
          <td><button type="button" data-cut-overlap={c.old+'-'+c.current} onClick={()=>select(c.slots)}>{c.slots.length}</button></td>
          <td>{c.out}</td><td>{c.added}</td>
        </tr>)}</tbody></table></div>
      </details>
    </>}
  </section>;
}
