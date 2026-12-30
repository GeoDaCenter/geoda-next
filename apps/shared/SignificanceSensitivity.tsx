import type {LegacyRecord, SelectSlots} from './types.ts';
import React,{useMemo} from 'react';
import {levels} from './local-inference.ts';

type InferenceSample = {
  inference: Record<string, number>;
  p: number[];
};

type PermutationSample = {
  permutations: number;
  inference: Record<string, number>;
  p: number[];
};

const fmt=(n: number)=>String(Number(n.toPrecision(6)));
const css=`
.lisa-root:has(.sensitivity58)>.xp-row{gap:5px;padding:5px 10px}
.lisa-root:has(.sensitivity58) .lisa-work{min-height:218px}
.lisa-root:has(.sensitivity58) .lisa-panel svg{min-height:110px}
.lisa-root .sensitivity58 button{min-height:21px;padding:2px 6px;max-width:none}
.lisa-root .sensitivity58{flex:0 0 auto;border-top:1px solid #bacfda;padding:6px 12px 9px;background:#f8fbfd;
  font-size:12px;color:#24455a;overflow:auto;max-height:44%;font-variant-numeric:tabular-nums}
.sensitivity58 table{border-collapse:collapse;width:100%;text-align:right}
.sensitivity58 td,.sensitivity58 th{padding:1px 4px;white-space:nowrap;border-bottom:1px solid #dae7ed}
.sensitivity58 tr[aria-current=true]{background:#dff2f0;color:#00685e}
.sensitivity58 th:first-child{text-align:left}
.sensitivity58 thead th{position:sticky;top:0;background:#eaf2f6}
.sensitivity58 button{font:inherit;cursor:pointer;border:1px solid #b3cbd7;background:white;color:#075580;
  padding:2px 7px;border-radius:4px}
.sensitivity58 button:hover:enabled,.sensitivity58 button:focus-visible{background:#e4f2f6;outline:1px solid #0e7187}
.sensitivity58 td button{width:100%;min-width:42px}
.sensitivity58 button:disabled{cursor:default}
.sensitivity58 tr[aria-current=true] th button{background:#006a63;color:white;border-color:#006a63}
.sensitivity58 [data-active=true]{background:#fff0df;color:#863e05}
.sensitivity58 header{display:flex;gap:14px;align-items:center;margin:2px 0 6px}
.sensitivity58 header button{margin-left:auto}
.sensitivity58 p{margin:6px 0 0}
`;
function sets(a: InferenceSample,b: InferenceSample | null){
  const thresholds:{key:string;method:string;label:string;t?:number}[]=levels.map(t=>({key:String(t),method:'alpha',label:'p ≤ '+t,t}));
  if(!levels.includes(a.inference.alpha))
    thresholds.push({key:'custom',method:'alpha',label:'Custom',t:a.inference.alpha});
  thresholds.push({key:'bonferroni',method:'bonferroni',label:'Bonferroni'},{key:'fdr',method:'fdr',label:'FDR'});
  return thresholds.map(row=>{
    const cutoff=row.t??a.inference[row.method];
    const right=b&&(row.t??b.inference[row.method]);
    const core=[],first=[],second=[],common=[],excluded=[];
    for(let i=0;i<a.p.length;i++){
      const x=Number.isFinite(a.p[i]),y=b&&Number.isFinite(b.p[i]);
      if(x&&a.p[i]<=cutoff)core.push(i);
      if(!b)continue;
      if(!x||!y){excluded.push(i);continue}
      const l=a.p[i]<=cutoff,r=b.p[i]<=right!;
      if(l&&r)common.push(i);
      else if(l)first.push(i);
      else if(r)second.push(i);
    }
    return {...row,cutoff,right,core,first,second,common,excluded};
  });
}

export function SignificanceSensitivity({a,b,selected,onSelect,filter,method,close,disabled,extend}: {
  a: PermutationSample;
  b: LegacyRecord | null;
  selected: number[];
  onSelect: SelectSlots;
  filter: (value: number | string, name: string) => void;
  method: string;
  close: () => void;
  disabled: boolean;
  extend: (slots: number[], name: string) => void;
}){
  const rows=useMemo(()=>sets(a,b as InferenceSample),[a,b]);
  const marked=new Set(selected);
  const n=a.permutations;
  const floor=1/(n+1);
  const unresolved=rows.some(r=>r.cutoff<floor||b&&r.right!<floor);
  const cell=(row: typeof rows[number],key:'core'|'first'|'common'|'second')=>{
    const ids=row[key],count=ids.reduce((n: number,i: number)=>n+Number(marked.has(i)),0);
    return <td><button disabled={!ids.length} title={count+' of '+ids.length+' selected'}
      data-select={key} data-active={count>0} data-count={ids.length}
      onClick={e=>onSelect(ids,e.shiftKey?'add':e.altKey?'subtract':e.ctrlKey||e.metaKey?'toggle':'replace')}>
      {ids.length}{count>0&&' · '+count}
    </button></td>;
  };
  return <fieldset disabled={disabled} className="sensitivity58"><style>{css}</style>
    <header><strong>Significance sensitivity</strong>
      <span>{n.toLocaleString('en-US')} permutations · Minimum p = {fmt(floor)}</span>
      <button id="end58" onClick={close}>Close</button>
    </header>
    <table aria-label="Compare significance filters">
      <thead><tr><th>Apply filter</th><th>Cutoff{b?' A':''}</th>
        {b&&<th>Cutoff B</th>}<th>Cores{b?' A':''}</th>
        {b&&<><th>A only</th><th>Both</th><th>B only</th></>}
        <th>Extend selection{b?' A':''}</th></tr></thead>
      <tbody>{rows.map(row=>{
        const possible=floor<=row.cutoff;
        const active=method===row.method && (method!=='alpha'||a.inference.alpha===row.t);
        return <tr key={row.key} data-level={row.key} aria-current={active}>
          <th><button data-filter={row.key} disabled={!possible}
            onClick={()=>filter(row.t??a.inference.alpha,row.method)}>{row.label}</button></th>
          <td data-left={row.cutoff}>{fmt(row.cutoff)}</td>
          {b&&<td data-right={row.right}>{fmt(row.right!)}</td>}
          {cell(row,'core')}
          {b&&<>{cell(row,'first')}{cell(row,'common')}{cell(row,'second')}</>}
          <td>{possible?<><button disabled={!row.core.length} data-add="neighbors"
            onClick={()=>extend(row.core,'neighbors')}>Neighbors</button>{' '}
            <button disabled={!row.core.length} data-add="both"
            onClick={()=>extend(row.core,'both')}>Cores + neighbors</button></>:
            <span data-impossible="">Below minimum p</span>}</td>
        </tr>
      })}</tbody>
    </table>
    <p>Select a count to highlight its locations. Apply a filter to recolor the maps using the same permutations.
      {b&&' A is the left map and B is the right. Overlap compares significance across the '+(a.p.length-rows[0].excluded.length)+' jointly tested records, regardless of cluster type.'}
      {unresolved&&' Cutoffs below the minimum p cannot yield any significant location.'}
    </p>
  </fieldset>;
}
