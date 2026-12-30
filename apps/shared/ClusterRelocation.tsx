import type {LegacyRecord, SelectSlots} from './types.ts';
import React,{useState} from 'react';

type ClusterRelocationOpts = {
  seedRows?: number[];
  explain?: boolean;
  iterations: number;
};

export type ClusterRelocationResult = {
  relocation: {
    rows: number[][];
    steps: {
      labels: number[];
      moved: number[];
      sizes: number[];
      next: number[][];
      groups: number[];
      centers: number[][];
      distances: number[][];
      errors: number[];
      within: number;
      ratio: number;
    }[];
    seeds: number[];
    draws: {probabilities: number[]; chosen: number; draws: number}[];
    mean: number[];
  };
  x: string[];
  labels: number[];
  total: number;
};

type ClusterRelocationStep = {
  labels: number[];
  centers: number[][];
  next: number[][];
  moved: number[];
};

const num=(v: number)=>v.toFixed(3);
const pct=(v: number)=>(100*v).toFixed(2)+'%';
const pair=(v: number[])=>'('+v.map(num).join(', ')+')';

export function RelocationSettings({opts,update,keys,k}: {
  opts: ClusterRelocationOpts;
  update: (value: LegacyRecord) => void;
  keys: string[];
  k: number;
}){
  const chosen=opts.seedRows||[];
  const toggle=(i: number)=>update({seedRows:chosen.includes(i)?chosen.filter((a: number)=>a!==i):[...chosen,i]});
  return <div>
    <label><input type="checkbox" style={{width:16}} data-relocate-steps="" checked={!!opts.explain}
      onChange={e=>update(e.target.checked?{explain:true,starts:1,iterations:Math.min(opts.iterations,100),
        init:'kmeans++',distance:'euclidean',boundField:'',bound:0,elbow:false,seedRows:[]}:{explain:false,seedRows:[]})}/>
      Show relocation steps</label>
    {opts.explain&&<>
      <p>One start · Euclidean distance · up to 100 updates. Leave seeds blank for KMeans++.</p>
      <strong>Initial seeds · {chosen.length} of {k||'k'}</strong>
      <div style={{display:'flex',gap:4,flexWrap:'wrap',marginTop:5}}>
        {keys.map((key,i)=><button type="button" key={key} data-seed-row={i}
          aria-pressed={chosen.includes(i)} disabled={k>0&&chosen.length>=k&&!chosen.includes(i)}
          style={chosen.includes(i)?{background:'#006d71',color:'white'}:{}}
          onClick={()=>toggle(i)}>{key}</button>)}
      </div>
      {chosen.length>0&&<p>{chosen.map((s: number,i: number)=>'S'+(i+1)+' = ID '+keys[s]).join(' · ')}</p>}
      {chosen.length>0&&chosen.length!==+k&&<small>Choose one row for each cluster.</small>}
    </>}
  </div>;
}

function Allocation({r,step,keys,colors,selected,onSelect}: {
  r: ClusterRelocationResult;
  step: ClusterRelocationStep;
  keys: string[];
  colors: string[];
  selected: Set<number>;
  onSelect: SelectSlots;
}){
  const rows=r.relocation.rows;
  const xs=rows.map((x: number[])=>x[0]),ys=rows.map((x: number[])=>x[1]);
  const center=(v: number[])=>(Math.max(...v)+Math.min(...v))/2;
  const range=(v: number[])=>Math.max(...v)-Math.min(...v);
  const scale=Math.min(385/(range(xs)||1),190/(range(ys)||1));
  const x=(row: number[])=>230+(row[0]-center(xs))*scale;
  const y=(row: number[])=>122-(row[1]-center(ys))*scale;
  const pick=(i: number)=>onSelect([i],'replace');
  return <svg viewBox="0 0 460 253" style={{width:'100%',background:'#f5f9fc',borderRadius:6}}
    aria-label="Observation allocation and center updates">
    {rows.map((point: number[],i: number)=>{
      const g=step.labels[i],target=step.centers[g];
      return <line key={i} x1={x(point)} y1={y(point)} x2={x(target)} y2={y(target)} stroke={colors[g]} opacity={.5}/>;
    })}
    {step.centers.map((c: number[],g: number)=><g key={g}>
      <line x1={x(c)} y1={y(c)} x2={x(step.next[g])} y2={y(step.next[g])} stroke={colors[g]} strokeWidth={2} strokeDasharray="4 3"/>
      <rect x={x(c)-8} y={y(c)-8} width={16} height={16} fill="none" stroke={colors[g]} strokeWidth={2}/>
      <path transform={'translate('+x(step.next[g])+' '+y(step.next[g])+')'} d="M-7 -7L7 7M7 -7L-7 7"
        fill="none" stroke={colors[g]} strokeWidth={3}><title>{pair(step.next[g])}</title></path>
    </g>)}
    {rows.map((point: number[],i: number)=><g key={i} transform={'translate('+x(point)+' '+y(point)+')'}
      style={{cursor:'pointer'}} onClick={()=>pick(i)}>
      <circle r={5} fill={selected.has(i)?'#ff681d':colors[step.labels[i]]} stroke="white" data-step-slot={i}/>
      {step.moved.includes(i)&&<circle r={10} fill="none" stroke="#df7213" strokeWidth={2}/>}
      <text x={10} y={-6} fontSize={11} fill="#173149">{keys[i]}</text>
    </g>)}
    <text x="230" y="247" fontSize={11} textAnchor="middle">{r.x[0]}</text>
    <text transform="translate(12 122) rotate(-90)" textAnchor="middle" fontSize={11}>{r.x[1]}</text>
  </svg>;
}

export function ClusterRelocation({r,keys,onSelect,selected,dot}: {
  r: ClusterRelocationResult;
  keys: string[];
  onSelect: SelectSlots;
  selected: Set<number>;
  dot: (group: number) => string;
}){
  const {steps,draws,mean,rows,seeds}=r.relocation;
  const [index,go]=useState(0);
  const current=Math.min(index,steps.length-1),step=steps[current];
  const colors=seeds.map((_: unknown,g: number)=>dot(r.labels[steps.at(-1)!.labels.indexOf(g)]));
  const select=(slots: number[])=>onSelect(slots,'replace');
  return <section data-relocation="" style={{border:'1px solid #d2e1ea',padding:12,borderRadius:8}}>
    <strong>Iterative relocation</strong>
    <p>Starting IDs {seeds.map((i: number)=>keys[i]).join(', ')} · TSS <b data-step-total={r.total}>{num(r.total)}</b> · Overall center {pair(mean)}</p>
    {draws.length>0&&<details data-draws=""><summary>KMeans++ · seed probabilities</summary>
      <p>The first draw is uniform. After each seed, a candidate’s probability is proportional to its squared distance from the nearest seed. Of the candidates, GeoDa keeps the one with the smallest total remaining squared distance.</p>
      <div className="md-scroll"><table><thead><tr><th>ID</th>
        {draws.map(({draws}: { draws: number },i: number)=><th key={i}>S{i+1} · {draws} draw{draws===1?'':'s'}</th>)}
      </tr></thead><tbody>{keys.map((key,i)=><tr key={key}><th><button type="button" onClick={()=>select([i])}>{key}</button></th>
        {draws.map(({probabilities,chosen}: { probabilities: number[]; chosen: number },j: number)=><td key={j} data-seed-p={probabilities[i]} data-chosen={i===chosen}
          style={i===chosen?{background:'#cbf0ec'}:{}}>{pct(probabilities[i])}{i===chosen?' ✓':''}</td>)}</tr>)}</tbody></table></div>
    </details>}
    <div style={{display:'flex',alignItems:'center',gap:6,margin:'8px 0',flexWrap:'wrap'}}>
      <button type="button" data-prev-pass="" disabled={!current} onClick={()=>go(current-1)}>Previous</button>
      <select aria-label="Relocation pass" value={current} style={{width:'auto'}} onChange={e=>go(+e.target.value)}>
        {steps.map((s: unknown,i: number)=><option key={i} value={i}>{i?'Update '+i:'Initial allocation'}</option>)}
      </select>
      <button type="button" data-next-pass="" disabled={current===steps.length-1} onClick={()=>go(current+1)}>Next</button>
      {step.moved.length>0&&<button type="button" data-moved-ids={step.moved.map((i: number)=>keys[i]).join(',')}
        onClick={()=>select(step.moved)}>Select moved · {step.moved.length}</button>}
    </div>
    <p>Within SS <b data-step-within={step.within}>{num(step.within)}</b> · Between / Total <b data-step-ratio={step.ratio}>{num(step.ratio)}</b>
      {current>0&&(!step.moved.length?' · Stable assignments':' · WSS decrease '+num(steps[current-1].within-step.within))}</p>
    {r.x.length===2&&<>
      <Allocation {...{r,step,keys,colors,selected,onSelect}}/>
      <small>□ Assignment center · × Updated mean · Orange ring for a moved point</small>
    </>}
    <p>Seed IDs keep the same order at each step. The final legend sorts clusters by size.</p>
    <div className="md-scroll"><table><thead><tr><th>Seed</th><th>Count</th><th>Updated mean</th><th>Within SS</th></tr></thead>
      <tbody>{step.sizes.map((n: number,g: number)=><tr key={g}>
        <th><button type="button" style={{borderLeft:'5px solid '+colors[g]}} onClick={()=>select(step.labels.flatMap((v: string | number,i: number)=>v===g?[i]:[]))}>S{g+1}</button></th>
        <td>{n}</td><td>{pair(step.next[g])}</td><td>{num(step.groups[g])}</td>
      </tr>)}</tbody></table></div>
    <details><summary>Distances and squared errors</summary>
      <p>Assign each row to the nearest center. A singleton keeps its member. Squared errors use the updated means.</p>
      <div className="md-scroll"><table><thead><tr><th>ID</th><th>Input</th>
        {step.centers.map((c: number[],g: number)=><th key={g}>S{g+1} {pair(c)}</th>)}<th>Error²</th>
      </tr></thead><tbody>{rows.map((row: number[],i: number)=><tr key={i}>
        <th><button type="button" onClick={()=>select([i])}>{keys[i]}</button></th><td>{pair(row)}</td>
        {step.distances[i].map((d: number,g: number)=><td key={g} style={step.labels[i]===g?{background:'#cbf0ec'}:{}}>{num(d)}</td>)}
        <td>{num(step.errors[i])}</td>
      </tr>)}</tbody></table></div>
    </details>
  </section>;
}
