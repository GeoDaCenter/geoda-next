import type {LegacyRecord} from './types.ts';
import React,{useMemo,useState} from 'react';
import {information139} from './information139.mjs';

type Information139Result = import('./Validity22.tsx').Validity22Result;

type Information139AllItem = {
  contribution: number;
};

type ObservedCell = {
  i: number;
  j: number;
  observed: number;
};

type Information139RowItem = ObservedCell & {
  j: number;
  contribution: number;
  observed: number;
};


const fmt=(v: number)=>v.toFixed(6);

function CellTable({r,select}: { r: Information139Result; select: (index: number, other: number | null, event: React.MouseEvent) => void }){
  const [bits,unit]=useState(false),[at,choose]=useState([0,0]);
  const m=useMemo(()=>information139(r.comparison.counts,bits),[r.comparison.counts,bits]);
  const {origin:a,target:b}=r;
  const now=m.terms[at[0]][at[1]],all=m.terms.flat();
  const bottom=all.reduce((best: Information139AllItem,c: Information139AllItem)=>best.contribution<c.contribution?best:c);
  const top=all.reduce((best: Information139AllItem,c: Information139AllItem)=>best.contribution>c.contribution?best:c);
  const max=Math.max(Math.abs(bottom.contribution),Math.abs(top.contribution),1e-12);
  function inspect(c: ObservedCell,e: React.MouseEvent){
    choose([c.i,c.j]);
    if(c.observed)select(c.i,c.j,e);
  }
  function tint(v: number){
    return v===0?'transparent':'rgba('+(v>0?'25,137,135':'180,56,107')+','+(0.1+0.26*Math.sqrt(Math.abs(v)/max))+')';
  }
  return <section data-unit139={bits?'bits':'nats'}>
    <div className="top21">{['Nats','Bits'].map((label,i)=>
      <button type="button" key={i} data-unit-choice139={i} aria-pressed={!!i===bits}
        onClick={()=>unit(!!i)}>{label}</button>)}
      <button type="button" data-min139="" onClick={e=>inspect(bottom,e)}>Lowest term</button>
      <button type="button" onClick={e=>inspect(top,e)}>Highest term</button>
    </div>
    <p>Each cell counts observations shared by two groups. Teal adds to mutual information, pink subtracts.
      Select a count to link those observations on the maps. Empty cells contribute zero and leave the selection unchanged.</p>
    <p>Origin {a.ids[now.i]} × target {b.ids[now.j]} · Observed <strong data-observed139="">{now.observed}</strong> ·
      Expected under independence {m.rows[now.i]} × {m.columns[now.j]} / {m.n} = <strong data-expected139="">{fmt(now.expected)}</strong><br/>
      {now.observed>0&&<>{now.observed} / {m.n} × {bits?'log₂':'ln'}({now.observed} / {fmt(now.expected)}) = </>}
      <strong data-term139="">{fmt(now.contribution)}</strong> {bits?'bits':'nats'}</p>
    <div style={{overflow:'auto',maxHeight:370}}>
      <table className="matrix22">
        <thead><tr><th>Origin ↓</th>{b.ids.map((id: string,j: number)=><th key={j}>{id}</th>)}<th>Row sum of terms</th></tr></thead>
        <tbody>{m.terms.map((row: Information139RowItem[],i: number)=><tr key={i}>
          <th><button type="button" data-origin139={i+1} onClick={e=>select(i,null,e)}>{a.ids[i]}</button></th>
          {row.map((c: Information139RowItem)=><td key={c.j} style={{background:tint(c.contribution)}}>
            <button type="button" data-intersect139={(i+1)+'-'+(c.j+1)} aria-pressed={c===now}
              style={{background:'transparent',outline:c===now?'2px solid #234167':undefined}}
              title={'Contribution '+fmt(c.contribution)} onClick={e=>inspect(c,e)}>{c.observed}</button>
          </td>)}
          <td>{fmt(m.byRow[i])}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <p>Mutual information <strong data-info139="">{fmt(m.mi)}</strong> {bits?'bits':'nats'} ·
      Entropies {m.h.map(fmt).join(' and ')} · NID <strong data-distance139="">{fmt(m.nid)}</strong><br/>
      Changing the logarithm base rescales the information and both entropies equally. The normalized distance stays the same.</p>
  </section>;
}

export function Information139(props: LegacyRecord){
  const [open,expand]=useState(false);
  return <details data-table139="" onToggle={e=>expand(e.currentTarget.open)}>
    <summary>Mutual information · inspect the contribution of each cell</summary>
    {open&&<CellTable {...props as React.ComponentProps<typeof CellTable>}/>}
  </details>;
}
