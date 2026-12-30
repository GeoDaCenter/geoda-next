import type {LegacyRecord, SelectSlots} from './types.ts';
import React, {useState} from 'react';

export type ClusterRestartsResult = LegacyRecord & {
  initializations: ClusterRestartsTrialItem[];
  options: LegacyRecord & {init: string; randomArithmetic?: string; bound: number; distance: string};
  labels: number[];
  k: number;
  bestSeed: number;
  accepted: number;
  starts: number;
};

type ClusterRestartsTrialItem = LegacyRecord & {
  cost: number;
  iterations: number;
  feasible: boolean;
  seed: number;
  labels: number[];
};


// Restart IDs reflect construction order. Map labels follow the size
// order and can be dragged by the user. Compare pairs and intersections.
export function restartOverlap(labels: number[],map: number[],k: number) {
  const cells: number[][][]=Array.from({length:k},()=>Array.from({length:k},()=>[]));
  labels.forEach((v,i)=>cells[v][map[i]-1].push(i));
  const pairs=(n: number)=>n*(n-1)/2;
  const sum=(a: number[][])=>a.reduce((n,c)=>n+c.length,0);
  const same=cells.flat().reduce((n,c)=>n+pairs(c.length),0);
  const split=cells.reduce((n,row)=>n+pairs(sum(row)),0)-same;
  const joined=cells.reduce((n,_,i)=>n+pairs(sum(cells.map(row=>row[i]))),0)-same;
  return {cells,split,joined};
}

export function ClusterRestarts({r,onSelect,selected}: { r: ClusterRestartsResult; onSelect: SelectSlots; selected: Set<number> }) {
  const [index,set]=useState(0);
  const trials=r.initializations, t=trials[index];
  const {cells,split,joined}=restartOverlap(t.labels,r.labels,r.k);
  const scores=trials.map((s: ClusterRestartsTrialItem)=>s.cost);
  const lo=Math.min(...scores), hi=Math.max(...scores);
  const x=(i: number)=>74+424*i/Math.max(1,scores.length-1);
  const y=(c: number)=>111-97*(c-lo)/(hi-lo||1);
  let best=Infinity;
  const points=trials.map((s: ClusterRestartsTrialItem,i: number)=>{
    if(s.feasible)best=Math.min(s.cost,best);
    return isFinite(best)?x(i)+','+y(best):'';
  });
  const winner=trials.findIndex((s: ClusterRestartsTrialItem)=>s.seed===r.bestSeed);
  const digits=(v: number)=>Number(v.toPrecision(5)).toLocaleString('en-US',{maximumSignificantDigits:5});
  const random=r.options.init==='random';
  const variant=random?r.options.randomArithmetic||'fused':'plus';
  return <section data-restarts={trials.length} data-random-mode={variant} data-best-seed={r.bestSeed}
    data-accepted={r.accepted} data-bound={r.options.bound||0}>
    <h3>Initialization Re-runs · {random?'Random':'KMeans++'}</h3>
    <p>Each point shows the final search cost for one start. The orange line tracks the lowest accepted cost so far. {r.accepted<r.starts&&'Gray points missed the minimum bound.'}</p>
    {r.options.distance==='manhattan'&&<p>GeoDa ranks starts by the sum of square roots of Manhattan distances. The distance summary uses the unmodified distances.</p>}
    <svg viewBox="0 0 516 138" style={{width:'100%',maxHeight:196}} aria-label="Search cost by restart">
      {[hi,lo].filter((c,i)=>!i||hi!==lo).map(c=><g key={c}>
        <line x1="72" x2="503" y1={y(c)} y2={y(c)} stroke="#bed4e3"/>
        <text x="66" y={y(c)+4} textAnchor="end" fontSize="11">{digits(c)}</text>
      </g>)}
      <text x="74" y="131" fontSize="11">{trials[0].seed}</text>
      <text x="500" y="131" fontSize="11" textAnchor="end">Restart {trials.at(-1)!.seed}</text>
      <line x1={x(index)} x2={x(index)} y1="6" y2="117" stroke="#196aa5" strokeDasharray="3 2"/>
      {trials.map((s: ClusterRestartsTrialItem,i: number)=><circle key={i} data-restart-point={s.seed} cx={x(i)} cy={y(s.cost)} r={index===i?4.8:2.7}
        style={{cursor:'pointer'}} fill={s.feasible?'#167082':'#aeb9c1'} onClick={()=>set(i)}>
        <title>Restart {s.seed} · {s.cost.toFixed(6)} · {s.feasible?'Accepted':'Below minimum'}</title>
      </circle>)}
      <polyline points={points.join(' ')} strokeWidth="1.8" fill="none" stroke="#d45720" pointerEvents="none"/>
      <circle cx={x(winner)} cy={y(scores[winner])} r="4.5" fill="none" stroke="#d45720" strokeWidth="2" pointerEvents="none"/>
    </svg>
    <div style={{display:'flex',alignItems:'center',gap:8}}>
      <label style={{flex:1}}>Inspect restart {t.seed}
        <input aria-label="Inspect restart" type="range" min={0} max={trials.length-1} value={index}
          onChange={e=>set(+e.target.value)} style={{width:'100%'}}/>
      </label>
      <button type="button" data-best-restart="" onClick={()=>set(winner)}>Best · {r.bestSeed}</button>
    </div>
    <p data-inspected-restart={t.seed} data-cost={t.cost} data-feasible={t.feasible} data-split={split} data-joined={joined}>
      Cost {t.cost.toFixed(6)} · {t.iterations} iterations · {t.converged?'Converged':'Limit reached'} · {t.feasible?'Accepted':'Below minimum'}<br/>
      From restart {t.seed} to the fitted map, {split.toLocaleString()} pairs split and {joined.toLocaleString()} pairs joined.
    </p>
    <p>Rows show the inspected start in construction order. Columns follow map labels. Select a cell to highlight the shared observations.</p>
    <div style={{overflow:'auto',maxHeight:300}}>
      <table aria-label="Restart by map cluster">
        <thead><tr><th>Start ↓</th>{cells.map((_,i)=><th key={i}>C{i+1}</th>)}</tr></thead>
        <tbody>{cells.map((row,i)=><tr key={i}>
          <th>R{i+1}</th>
          {row.map((slots,j)=>{
            const n=slots.filter(s=>selected.has(s)).length;
            return <td key={j} style={{padding:2}}>
              {slots.length?<button type="button" data-restart-cell={i+'-'+j} data-cell-count={slots.length} data-linked={n}
                style={{padding:'4px 7px',width:'100%',color:'#123b54',background:n?'#ffd89b':'#ddf0f2'}}
                title={'R'+(i+1)+' × C'+(j+1)+' · '+n+' selected'}
                onClick={e=>onSelect(slots,e.shiftKey?'add':'replace')}>{slots.length}</button>:'·'}
            </td>;
          })}
        </tr>)}</tbody>
      </table>
    </div>
  </section>;
}
