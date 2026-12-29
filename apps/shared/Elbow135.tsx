import React,{useState} from 'react';
import {interval135,table135} from './elbow135.mjs';

export type ElbowPoint = {
  k: number;
  within: number;
  ratio: number;
};
type Elbow135Result = ElbowPoint & {
  gain: number | null;
  relative: number;
};


const value=(n: number | null,d=6)=>n==null?'—':n.toFixed(d);
function CompareGain({rows}: { rows: ElbowPoint[] }){
  const n=rows.length;
  const [bounds,set]=useState(n>=15?[5,8,15]:[1,Math.ceil(n/2),n]);
  const [a,b,c]=bounds;
  const groups=[interval135(rows,a,b),interval135(rows,b,c)];
  return <>
    <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
      {['Start','Split','End'].map((name,i)=><label key={name}>{name} k
        <select data-bound135={i} value={bounds[i]}
          onChange={e=>set(bounds.map((v,j)=>i===j?Number(e.target.value):v))}>
          {rows.filter(r=>r.k>(bounds[i-1]??0)&&r.k<(bounds[i+1]??n+1)).map(r=><option key={r.k}>{r.k}</option>)}
        </select>
      </label>)}
    </div>
    <table>
      <thead><tr><th>k</th><th>Gain</th><th>Relative %</th><th>Gain per cluster</th></tr></thead>
      <tbody>{groups.map(g=><tr key={g.from} data-interval135={g.from}>
        <td>{g.from} → {g.to}</td><td>{value(g.gain)}</td><td>{value(g.relative,3)}</td><td>{value(g.perGroup)}</td>
      </tr>)}</tbody>
    </table>
  </>;
}

export function Elbow135({rows,current,pick}: { rows: ElbowPoint[]; current: number; pick: (value: number) => void }){
  return <details data-gains135="">
    <summary>Evolution of fit · compare changes in BSS / TSS</summary>
    <p>Gain is the difference in fit. Relative change divides the gain by the earlier fit.
      At k = 1 the fit is zero, so the first relative change is undefined.</p>
    {rows.length>=3&&<CompareGain rows={rows}/>}
    <div style={{maxHeight:270,overflow:'auto'}}>
      <table><thead><tr><th>k</th><th>WSS</th><th>BSS / TSS</th><th>Gain</th><th>Relative %</th></tr></thead>
        <tbody>{table135(rows).map((r: Elbow135Result)=><tr key={r.k} data-curve135={r.k}>
          <td><button type="button" aria-pressed={r.k===current} onClick={()=>pick(r.k)}>{r.k}</button></td>
          <td>{value(r.within,3)}</td><td>{value(r.ratio)}</td><td>{value(r.gain)}</td><td>{value(r.relative,3)}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </details>;
}
