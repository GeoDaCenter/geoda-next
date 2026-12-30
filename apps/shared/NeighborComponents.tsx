import type {StudyData, SelectSlots} from './types.ts';
import React,{useMemo,useState} from 'react';
import {standardAxes} from './plot-options.ts';

export type NeighborComponentsSummary = {
  groups: number[][];
  mutual: number;
};

type NeighborComponentsView = {
  legends: Record<string, NeighborComponentsClusterItem[]>;
  cluster: number[];
  cores: number[];
};

type NeighborComponentsResult = {
  fields: string[];
  local: number[];
  p: number[];
  kind: string;
};

type NeighborComponentsClusterItem = {
  i: number;
  label: string;
};


const css=`
.connected54{background:#f7fbfc;border-top:1px solid #d9e6ee;flex:0 0 auto;color:#284c63}
.connected54 .xp-row{font-size:12px;flex-wrap:wrap;padding:6px 12px;gap:7px}
.connected54 button:last-child{margin-left:auto}
.connected54 .profiles54{max-height:132px;overflow:auto}
.connected54 table{font-size:12px;border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}
.connected54 td,.connected54 th{padding:4px 10px;text-align:right;border-bottom:1px solid #dde6eb}
.connected54 thead th{position:sticky;top:0;background:#eff5f8;color:#284c63}
.connected54 table button{font:inherit;background:none;border:none;text-decoration:underline;cursor:pointer;padding:1px 3px;color:#12637c}
.connected54 th:first-child{text-align:left}
.connected54 [aria-selected=true]{background:#ffebdb;color:#813703}
.connected54 .info54{padding:4px 14px 6px;color:#4d6777;font-size:11px}
`;

// Keep the original observation slots for both directions of brushing.
export function NeighborComponents({summary,view,result,data,selected,onSelect,change,close,busy}: {
  summary: NeighborComponentsSummary;
  view: NeighborComponentsView;
  result: NeighborComponentsResult;
  data: StudyData;
  selected: number[];
  onSelect: SelectSlots;
  change: (mutual?: boolean) => void;
  close: () => void;
  busy: boolean;
}){
  const {groups,mutual}=summary;
  const [index,jump]=useState(0),[start,page]=useState(0);
  const [standard,scale]=useState(result.kind==='gearyMulti');
  const slots=groups[index]||[];
  const labels=new Map<number,string>(view.legends.cluster.map((d: NeighborComponentsClusterItem)=>[d.i,d.label]));
  const transforms=useMemo(()=>{
    if(!standard)return [];
    const vars=result.fields.map((k: string)=>data.columns[k]);
    const valid=data.keys.flatMap((_,i)=>vars.every((v: number[])=>Number.isFinite(v[i]))?[i]:[]);
    return standardAxes(vars,valid);
  },[data,result.fields,standard]);
  const marked=new Set(selected);
  const pick=(n: number)=>{jump(n);page(0);onSelect(groups[n],'replace')};
  const count=slots.filter((i: number)=>marked.has(i)).length;
  return <div className="connected54"><style>{css}</style>
    <fieldset className="xp-row" disabled={busy}>
      <strong>Connected cores</strong>
      <label>Links<select value={mutual?'mutual':'either'} id="links54" onChange={e=>change(e.target.value==='mutual')}>
        <option value="mutual">Mutual</option><option value="either">Either direction</option>
      </select></label>
      {groups.length>0&&<>
        <select aria-label="Connected group" value={index} id="groups54" onChange={e=>pick(+e.target.value)}>
          {groups.map((g: number[],i: number)=><option key={i} value={i} data-count={g.length}>
            {i+1} · {labels.get(view.cluster[g[0]])} · {g.length} {g.length===1?'core':'cores'}
          </option>)}
        </select>
        <button id="select54" onClick={()=>pick(index)}>Select group</button>
        <span>{count} / {slots.length} selected</span>
        <label><input type="checkbox" checked={standard} onChange={e=>scale(e.target.checked)}/>Standardized</label>
        {slots.length>50&&<>
          <button disabled={!start} onClick={()=>page(start-50)}>Previous</button>
          <span>{start+1}–{Math.min(slots.length,start+50)}</span>
          <button disabled={start+50>=slots.length} onClick={()=>page(start+50)}>Next</button>
        </>}
      </>}
      <button id="done54" onClick={close}>Close</button>
    </fieldset>
    {slots.length>0&&<div key={index+'-'+start} className="profiles54">
      <table aria-label="Core profiles"><thead><tr><th>ID</th><th>Record</th>
        {result.fields.map((k: string)=><th key={k}>{k}</th>)}<th>Statistic</th><th>Pseudo p</th>
      </tr></thead>
      <tbody>{slots.slice(start,start+50).map((i: number)=><tr key={i} data-core={i} aria-selected={marked.has(i)}>
        <th><button onClick={e=>onSelect([i],e.shiftKey?'add':e.altKey?'subtract':e.metaKey||e.ctrlKey?'toggle':'replace')}>{data.keys[i]}</button></th>
        <td>{i+1}</td>
        {result.fields.map((k: string,j: number)=>{
          const v=data.columns[k][i],value=standard?transforms[j](v):v;
          return <td key={k} data-profile={value}>{+value.toPrecision(5)}</td>;
        })}
        <td>{+result.local[i].toPrecision(6)}</td><td>{result.p[i]}</td>
      </tr>)}</tbody></table>
    </div>}
    <div className="info54">{groups.length} groups · {view.cores.length} significant locations. Only connected cores of the same class are grouped. Changing links leaves the original weights and p-values unchanged.</div>
  </div>;
}
