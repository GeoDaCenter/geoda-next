import type {LegacyRecord, SelectSlots} from './types.ts';
import {usePlotText} from './locale.tsx';
import React,{useMemo,useState} from 'react';
import {rankTests,classTable,comparisonValues} from './comparison46.mjs';

type Comparison46Result = {
  inference: Record<string, number> & {joinPopulation?: number; fdr: number};
  p: number[];
};

type ComparisonSide = {
  keys: string[];
  result: {fields: string[]; extra?: {label: string}[]};
  view: {legends: Record<string, {i: number; label: string}[]>};
};
type Comparison46Pair = {left: ComparisonSide; right: ComparisonSide; type: string};


type InferenceCutoff = {
  cutoff: number;
};

const fmt=(x: number)=>String(+x.toPrecision(7));
const colors={alpha:'Unadjusted',bonferroni:'Bonferroni',fdr:'FDR'};
const mode=(e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>)=>e.shiftKey?'add':e.altKey?'subtract':e.ctrlKey||e.metaKey?'toggle':'replace';
const css=`
.lisa46 {font-size:12px;line-height:1.45;padding:8px 12px;color:#24455a}
.lisa46 table{border-collapse:collapse;width:100%;font:inherit;font-variant-numeric:tabular-nums}
.lisa46 th,.lisa46 td{padding:3px;text-align:right;border-bottom:1px solid #dfebef}
.lisa46 th{font-weight:600;color:#43667a}
.lisa46 thead th{position:sticky;top:0;background:#edf4f7;z-index:1}
.lisa46 button{font:inherit;padding:3px 6px;margin:0;border:1px solid #c4d6e2;color:#155776;border-radius:4px;background:white;cursor:pointer}
.lisa46 button:enabled:hover{background:#e1f2f6;border-color:#4686a9}
.lisa46 button:focus-visible{outline:2px solid #056da4}
.lisa46 [data-hit=true],.lisa46 [data-hit=true] button{color:#873d00;background:#ffe3c7}
.lisa46 .numbers46{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 7px}
.lisa46 .numbers46 button{flex:1;min-width:92px}
.lisa46 .numbers46 strong{display:block;font-size:16px}
.lisa46 .ranks46 {max-height:212px;overflow:auto}
.lisa46 [data-included=true]{font-weight:600;color:#007164}
.lisa46 .step46{border-bottom:2px solid #138e80}
.lisa46 .actions46{display:flex;align-items:center;gap:6px;margin:8px 0}
.lisa46 .actions46 button:last-child{margin-left:auto}
.lisa46 .pair-rows{max-height:190px;overflow:auto;margin-top:6px}
.lisa46 .pair-rows table{white-space:nowrap}
.lisa46 .pair-rows td,.lisa46 .pair-rows th{padding:3px 6px}
.lisa46 .pair-rows td:first-child{position:sticky;left:0;background:white;text-align:left}
.lisa46 .cross46 td button {width:100%;min-width:34px}
.lisa46 .cross46 th{text-align:center}
.lisa46 .cross46 th:first-child{text-align:left}
.lisa46 .cross46 th i{display:inline-block;width:9px;height:9px;margin-right:3px;border:1px solid #0012}
.lisa46 .cross46 button:disabled{background:#f0f4f6;border-color:transparent}
.lisa46 .cross46 span{font-size:11px;color:#9a4309}
`;
export function Ranking46({result,keys,selected,onSelect,save}: {
  result: Comparison46Result;
  keys: string[];
  selected: number[];
  onSelect: SelectSlots;
  save: (extra: LegacyRecord[]) => void;
}){
  const t=usePlotText();
  const {p,inference}=result;
  const {rows,keep,ranks,limits}=useMemo(()=>rankTests(result as Parameters<typeof rankTests>[0]),[p,inference]);
  const marked=new Set(selected);
  const size=25;
  const [page,go]=useState(0);
  const pages=Math.ceil(rows.length/size);
  const resetPage=(n: number)=>{
    go(n);
    const box=document.getElementById('ranks46');
    if(box)box.scrollTop=0;
  };
  return <div className="lisa46"><style>{css}</style>
    <div className="numbers46">
      {Object.entries(colors).map(([key,label])=><button key={key} data-select-rank={key}
        onClick={e=>onSelect(keep[key as keyof typeof keep],mode(e))}>
        {t(label)}<strong>{keep[key as keyof typeof keep].length}</strong>p ≤ {fmt(inference[key])}
      </button>)}
    </div>
    {inference.joinPopulation!=null&&<small>{t('Correction population')} {inference.joinPopulation} · {t('Zero joins count toward the correction, but are never significant.')}</small>}
    <p>{t('Click a count to select locations. GeoDa stops at the first rank where p ≥ rank × α / n. The fallback cutoff is α / n.')}</p>
    <div className="ranks46" id="ranks46"><table aria-label={t('Ranked pseudo p-values')}>
      <thead><tr><th>{t('Rank')}</th><th>{t('Record')}</th><th>ID</th><th>{t('Pseudo p')}</th><th>{t('Rank × α / n')}</th><th>FDR</th></tr></thead>
      <tbody>{rows.slice(size*page,size*(page+1)).map(({rank,slot,p,limit})=>
        <tr key={slot} data-rank={rank} data-hit={marked.has(slot)} className={rank===rows[keep.fdr.length-1]?.rank?'step46':undefined}>
          <td>{rank}</td><td>{slot+1}</td>
          <td><button onClick={e=>onSelect([slot],mode(e))}>{keys[slot]}</button></td>
          <td data-p={p}>{fmt(p)}</td><td data-limit={limit}>{fmt(limit)}</td>
          <td data-included={p<=inference.fdr}>{t(p<=inference.fdr?'Yes':'No')}</td>
        </tr>)}</tbody>
    </table></div>
    <div className="actions46">
      <button disabled={!page} onClick={()=>resetPage(page-1)}>{t('Previous')}</button>
      {page+1} / {pages}
      <button disabled={page+1===pages} onClick={()=>resetPage(page+1)}>{t('Next')}</button>
      <button onClick={()=>resetPage(Math.floor(Math.max(0,keep.fdr.length-1)/size))}>{t('FDR cutoff')}</button>
      <button id="ranks-save" onClick={()=>save([{field:'pOrder',label:'Rank',values:ranks},
        {field:'pLimit',label:'Rank × α / n',values:limits},{field:'LISA_P',label:'Pseudo p-value',values:p}])}>{t('Save to Table…')}</button>
    </div>
    <small>{t('Record numbers follow source order. Ties are ordered by record. Untested locations have no rank.')}</small>
  </div>;
}

function ComparisonRows({pair,selected,onSelect}: { pair: Comparison46Pair; selected: number[]; onSelect: SelectSlots }){
  const {left,right,type}=pair;
  const [start,seek]=useState(0);
  const at=Math.min(start,Math.floor((selected.length-1)/25)*25);
  const number=(v: number)=>Number.isFinite(v)?fmt(v):'—';
  const sides=[left,right];
  return <details>
    <summary>Inspect selected records ({selected.length})</summary>
    <div className="pair-rows">
      <table aria-label="Paired values">
        <thead><tr><th>Row key</th>{sides.map(({result},j)=><React.Fragment key={j}>
          <th>{j?'Linked':'Main'}</th>{result.fields.map((f: string)=><th key={f}>{f}</th>)}
          {result.extra?.length&&<th>{result.extra[0].label}</th>}
          <th>z</th><th>Lag</th><th>Statistic</th><th>p</th>
        </React.Fragment>)}</tr></thead>
        {/* Web sends Uint32Array. Its own map would coerce each JSX row to a number. */}
        <tbody>{Array.from(selected.slice(at,at+25) as ArrayLike<number>,i=><tr key={i}>
          <td><button onClick={e=>onSelect([i],mode(e))}>{left.keys[i]}</button></td>
          {sides.map((side,j)=>{
            const v=comparisonValues(side,type,i);
            return <React.Fragment key={j}>
              <td>{side.view.legends[type].find((row)=>row.i===v.category)?.label}</td>
              {v.inputs.map((value: number,k: number)=><td key={k}>{number(value)}</td>)}
              {'derived' in v&&<td>{number(v.derived)}</td>}
              <td>{number(v.z)}</td><td>{number(v.lag)}</td><td>{number(v.local)}</td><td>{number(v.p)}</td>
            </React.Fragment>;
          })}
        </tr>)}</tbody>
      </table>
    </div>
    {selected.length>25&&<div className="actions46">
      <button disabled={!at} onClick={()=>seek(at-25)}>Previous</button>
      {at+1}–{Math.min(at+25,selected.length)} of {selected.length}
      <button disabled={at+25>=selected.length} onClick={()=>seek(at+25)}>Next</button>
    </div>}
  </details>;
}

export function Comparison46({a,b,selected,onSelect,leftTitle,rightTitle,type='cluster',pair}: {
  a: InferenceCutoff;
  b: InferenceCutoff;
  selected: number[];
  onSelect: SelectSlots;
  leftTitle: string;
  rightTitle: string;
  type?: string;
  pair?: Comparison46Pair | null;
}){
  const {cells,left,right,omitted}=useMemo(()=>classTable(a,b,type),[a,b,type]);
  const marked=new Set(selected);
  const cell=(slots: number[],key: string)=>{
    const count=slots.reduce((n,i)=>n+Number(marked.has(i)),0);
    return <td key={key}><button disabled={!slots.length} data-cross={key} data-count={slots.length}
      data-hit={count>0} data-selected={count} onClick={e=>onSelect(slots,mode(e))}>
      {slots.length}{count>0&&<span> · {count}</span>}</button></td>;
  };
  const label=({label,color}: { label: string; color: string })=><><i style={{background:color}}/>{label}</>;
  return <div className="lisa46"><style>{css}</style>
    <p>Rows · {leftTitle} (p ≤ {fmt(a.cutoff)})<br/>Columns · {rightTitle} (p ≤ {fmt(b.cutoff)})</p>
    {pair&&selected.length>0&&<ComparisonRows {...{pair,selected,onSelect}}/>}
    <table className="cross46" aria-label={type==='cluster'?'Cluster intersections':'Significance intersections'}>
      <thead><tr><th>{type==='cluster'?'Cluster':'Significance'}</th>{right.map((v: {i:number;label:string;color:string})=><th key={v.i}>{label(v)}</th>)}<th>Total</th></tr></thead>
      <tbody>{cells.map((row: number[][],i: number)=><tr key={i}>
        <th>{label(left[i])}</th>
        {row.map((slots: number[],j)=>cell(slots,i+'-'+j))}
        {cell(row.flat(),i+'-all')}
      </tr>)}
      <tr><th>Total</th>{right.map((_: unknown,j: number)=>cell(cells.flatMap((row: number[])=>row[j]),'all-'+j))}
        {cell(cells.flat(2),'all-all')}</tr>
      </tbody>
    </table>
    <p>Choose a cell or marginal total to select its observations in both maps. The second number is the selected count. {omitted} untested in at least one map.</p>
  </div>;
}
