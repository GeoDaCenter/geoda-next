import type {StudyData, SelectSlots} from './types.ts';
import React,{useState} from 'react';

type TsneProbabilitiesExamples = {
  kl: number[];
  values: number[];
  nats: number;
  bits: number;
  power: number;
  effective: number;
};

export type TsneProbabilitiesInspection = {
  conditional: {
    input: {rows: [number, number, number][]; beta: number; effective: number; nats: number};
    gaussian: {rows: [number, number, number][]; beta: number; effective: number; nats: number};
    examples: TsneProbabilitiesExamples[];
    target: number;
    unavailable: boolean;
  };
  slot: number;
};


// Vol. II §4.2. All weights come from the Rust run before symmetrization.
const number=(x: number)=>x.toFixed(4);
function Divergence({examples}: { examples: TsneProbabilitiesExamples[] }){
  const [p,source]=useState(0),[q,target]=useState(2);
  const list=examples.map((_,i)=><option key={i} value={i}>P{i+1}</option>);
  return <>
    <h3>Shannon entropy · four outcomes</h3>
    <div style={{overflowX:'auto'}}><table>
      <thead><tr><th>Distribution</th><th>Probabilities</th><th>H · nats</th><th>H · bits</th><th>Book 2<sup>H (nats)</sup></th><th>Effective count</th></tr></thead>
      <tbody>{examples.map((row,i)=><tr key={i} data-distribution={i} data-h={row.nats} data-book={row.power}>
        <th>P{i+1}</th>
        <td style={{minWidth:145}}>
          <div style={{display:'flex',height:7,borderRadius:5,overflow:'hidden'}} aria-hidden="true">
            {row.values.map((v: number,j: number)=><span key={j} style={{flex:v,background:['#6ab1db','#145981','#df8e38','#0d8079'][j]}}/>)}
          </div>{row.values.join(' · ')}
        </td>
        <td>{number(row.nats)}</td><td>{number(row.bits)}</td>
        <td>{number(row.power)}</td><td>{number(row.effective)}</td>
      </tr>)}</tbody>
    </table></div>
    <p>The printed example raises 2 to entropy in nats. GeoDa uses exp(H in nats), equivalent to 2 raised to H in bits.</p>
    <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
      <label>From <select value={p} data-from-p="" onChange={e=>source(+e.target.value)}>{list}</select></label>
      <button data-reverse-p="" type="button" onClick={()=>{source(q);target(p)}}>Reverse</button>
      <label>To <select value={q} data-to-q="" onChange={e=>target(+e.target.value)}>{list}</select></label>
      <strong data-divergence={examples[p].kl[q]}>KL(P{p+1} ‖ P{q+1}) = {number(examples[p].kl[q])} nats</strong>
    </div>
  </>;
}

export function TsneProbabilities({inspection:{conditional:d,slot},data,selected,onSelect}: {
  inspection: TsneProbabilitiesInspection;
  data: StudyData;
  selected: Set<number>;
  onSelect: SelectSlots;
}){
  const [mode,switchTo]=useState('input');
  if(!d)return null;
  const profile=d[mode as "input"|"gaussian"]||d.input;
  const rows=profile.rows.slice().sort((a: number[],b: number[])=>b[2]-a[2]||a[0]-b[0]);
  let mass=0;
  const cdf=rows.map((r: number[])=>mass+=r[2]);
  const choose=(k: number)=>onSelect([slot,...rows.slice(0,k+1).map((r: number[])=>r[0])],'replace');
  return <details data-information="" style={{margin:'8px 0 16px'}}>
    <summary style={{cursor:'pointer',color:'#195879',fontWeight:600}}>Entropy and stochastic neighbors · ID {data.keys[slot]}</summary>
    <Divergence examples={d.examples}/>
    <h3>Conditional probabilities · target perplexity {d.target}</h3>
    <label>Weights before symmetrization
      <select data-kernel="" value={mode} onChange={e=>switchTo(e.target.value)}>
        <option value="input">GeoDa · exp(−βd) · {d.input.rows.length} nearest</option>
        {d.gaussian&&<option value="gaussian">Textbook · exp(−βd²) · all {d.gaussian.rows.length} others</option>}
      </select>
    </label>
    {d.unavailable&&<p>Gaussian comparison unavailable. {d.unavailable}</p>}
    <p data-effective={profile.effective} data-beta={profile.beta}>β = {number(profile.beta)} · H = {number(profile.nats)} nats · effective count = {number(profile.effective)}.
      Switching weights leaves the fitted coordinates unchanged.</p>
    <div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}}>
      Select focal ID and neighbors by cumulative probability
      {[.5,.9].map(p=>{
        const k=cdf.findIndex((v: number)=>v>=p);
        return <button key={p} type="button" disabled={k<0} data-mass-cut={p} onClick={()=>choose(k)}>{p*100}% · {k+1} neighbors</button>;
      })}
    </div>
    <div key={mode} style={{overflow:'auto',maxHeight:210,marginTop:6}}>
      <table style={{width:'100%'}}>
        <thead style={{position:'sticky',top:0,background:'#f1f7fa'}}><tr>
          <th>Rank</th><th>Neighbor ID</th><th>{mode==='input'?'d':'d²'}</th><th>Probability</th><th>Cumulative</th>
        </tr></thead>
        <tbody>{rows.map(([j,x,p]: [number, number, number],r: number)=><tr key={j} data-neighbor-rank={r} data-probability={p} data-total={cdf[r]}
          style={{background:selected.has(j)?'#ffe6d2':undefined}}>
          <td>{r+1}</td>
          <td><button type="button" title="Select focal row and this neighbor" onClick={()=>onSelect([slot,j],'replace')}>{data.keys[j]}</button></td>
          <td>{number(x)}</td>
          <td style={{background:'linear-gradient(90deg,#b6e3dc '+100*p/Number(rows[0][2])+'%,transparent 0)'}}>{p.toPrecision(4)}</td>
          <td>{(100*cdf[r]).toFixed(2)}%</td>
        </tr>)}</tbody>
      </table>
    </div>
  </details>;
}
