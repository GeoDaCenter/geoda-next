import React,{useState} from 'react';
import {Regions,swatch} from './Advanced.jsx';

const mode=e=>e.shiftKey?'add':e.metaKey||e.ctrlKey?'toggle':'replace';
const sum=values=>values.reduce((s,x)=>s+x,0);
export function Repair111({result:r,data,onSelect,onPreview,onCancel,selected}){
  const {before:start,moves}=r.spatial;
  const [index,pick]=useState(0);
  if(!moves.length)return <p>All original clusters are connected. No moves are needed.</p>;
  const m=moves[index],prev=index?moves[index-1]:start.metrics;
  const before=start.values.slice();
  for(let i=0;i<index;i++)for(const slot of moves[i].slots)before[slot]=moves[i].to;
  const after=before.slice();
  for(const slot of m.slots)after[slot]=m.to;
  const total=start.metrics.totalSS;
  const ratio=state=>1-state.withinSS/total;
  const select=slots=>onSelect(slots,'replace');
  const steps=moves.map((item,i)=>({item,i}));
  const related=steps.filter(({item})=>item.from===m.from);
  const affected=m.slots.filter(i=>start.values[i]!==m.from);
  const initial=start.values.flatMap((g,i)=>g===m.from?[i]:[]);
  return <section data-repair-step={index+1} data-repair-length={moves.length} data-repair-from={m.from} data-repair-to={m.to}>
    <h3>Make Spatial · component moves</h3>
    <p>Small disconnected parts join their largest adjoining part. A part can grow before it moves again. The maps use a fixed order for ties. GeoDa may visit tied parts in a different order.</p>
    <div className="top21">
      <button type="button" data-previous-move="" disabled={!index} onClick={()=>pick(index-1)}>Previous</button>
      <label>Move <select data-move111="" value={index+1} onChange={e=>pick(+e.target.value-1)}>
        {steps.map(({item,i})=><option key={i} value={i+1}>{i+1} · C{item.from} → C{item.to} ({item.slots.length})</option>)}
      </select></label>
      <button type="button" data-next-move="" disabled={index===moves.length-1} onClick={()=>pick(index+1)}>Next</button>
      <button type="button" data-final-move="" onClick={()=>pick(moves.length-1)}>Last</button>
    </div>
    <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(0,1fr))',gap:8,marginTop:8}}>
      {[prev,m].map((state,i)=><div key={i} data-move-map={i} data-ratio={ratio(state)} data-parts={sum(state.components)}>
        <strong>{i?'After':'Before'} · BSS/TSS {ratio(state).toFixed(5)}</strong>
        <p>{sum(state.components)} connected parts across {r.groups.length} clusters</p>
        <Regions {...{data,onSelect,onPreview,onCancel,mode,selected}} values={i?after:before}/>
      </div>)}
    </div>
    {m.from===m.to&&<p className="note21">Both parts now belong to C{m.to}. The solver merges its working lists. This step changes no cluster labels.</p>}
    <div className="top21">
      <button type="button" data-move-slots={m.slots.length} onClick={()=>select(m.slots)}>Moving part · {m.slots.length}</button>
      <button type="button" data-start111={initial.length} onClick={()=>select(initial)}>Original C{m.from} · {initial.length}</button>
      {affected.length>0&&<button type="button" data-arrivals111={affected.length} onClick={()=>select(affected)}>Joined earlier · {affected.length}</button>}
    </div>
    <p>Select a neighboring part to inspect the destination. Ties use the first part encountered.</p>
    <div className="top21">
      {m.targets.map((target,i)=><button type="button" key={i} data-destination={i} data-size={target.slots.length}
        aria-pressed={i===m.choice} onClick={()=>select(target.slots)}
        style={{borderLeft:'5px solid '+swatch(target.group-1),fontWeight:m.choice===i?700:400}}>
        {m.choice===i?'Chosen · ':''}C{target.group} ({target.slots.length})</button>)}
    </div>
    <div className="top21" style={{maxHeight:92,overflow:'auto',marginTop:10}}>
      <strong>All moves from C{m.from}</strong>
      {related.map(({i,item})=><button type="button" key={i} data-related={i+1} disabled={i===index} onClick={()=>pick(i)}>
        {i+1} → C{item.to}</button>)}
    </div>
    <p>The final partition and its save controls follow below.</p>
  </section>;
}
