import type {LegacyRecord, SelectSlots} from './types.ts';
import React,{useState} from 'react';
import {Regions} from './Advanced.tsx';

type GrowthConstraints = LegacyRecord & {
  graph: number[][];
  values: number[];
  upperValues: number[];
  maxSize: number;
  ceiling: number;
  minSize: number;
  minimum: number;
};

type GrowthBound = GrowthConstraints &
  LegacyRecord & {
    minimum: number;
    values: number[];
    field: string;
  };

type BoundaryMoves = LegacyRecord & {
  moves: MoveWorksheet33OptionItem[];
  initial: number[];
  within: number;
};

type MoveWorksheet33Trial = LegacyRecord & {
  slot: number;
  from: number;
  reason: string;
};

type MoveWorksheet33MoveItem = LegacyRecord & {
  to: number;
};

type MoveWorksheet33OptionItem = MoveWorksheet33MoveItem &
  LegacyRecord & {
    within: number;
    slot: number;
    from: number;
    reason: string;
  };


const decision={bound:'Region size or sum limit',disconnect:'Disconnects donor',
  improve:'Improves fit',noGain:'No improvement'};
export function growthStatus(w: GrowthConstraints,slots: number[]){
  const connected=new Set<number>();
  if(slots.length)connected.add(slots[0]);
  for(const i of connected)for(const j of w.graph[i])if(slots.includes(j))connected.add(j);
  const total=slots.reduce((s,i)=>s+w.values[i],0);
  const upper=slots.reduce((s,i)=>s+(w.upperValues[i]||0),0);
  const next=w.graph.flatMap((row: number[],i: number)=>!slots.includes(i)&&(!slots.length||row.some((j: number)=>slots.includes(j)))?[i]:[]);
  const reason=connected.size!==slots.length?'Disconnected':
    slots.length>w.maxSize||(w.ceiling>0&&upper>w.ceiling)?'Upper limit exceeded':
    slots.length<w.minSize?'Too few observations':total<w.minimum?'Below minimum':'Meets bounds';
  return {total,reason,next};
}

function Growth33({w,keys,selected,onSelect}: {
  w: GrowthBound;
  keys: string[];
  selected: Set<number>;
  onSelect?: SelectSlots;
}){
  const slots=[...selected];
  const {total,reason,next}=growthStatus(w,slots);
  return <>
    <p>Pick a seed, then add a neighboring observation to test a possible region.
      Use Clear to try a different starting point. Each test uses the current linked selection.</p>
    <strong>{w.field} · <output data-growth-total={total}>{total.toLocaleString('en-US')}</output>
      {' / '+w.minimum.toLocaleString('en-US')} · <span data-growth-verdict="">{reason}</span></strong>
    <p>Selected IDs · {slots.map(i=>keys[i]).join(', ')||'none'}</p>
    <div className="abar">
      {next.map((i: number)=><button type="button" key={i} data-grow={keys[i]} onClick={()=>onSelect?.([...slots,i],'replace')}>
        + {keys[i]} · {w.values[i].toLocaleString('en-US')}
      </button>)}
      <button type="button" data-growth-clear="" onClick={()=>onSelect?.([],'replace')}>Clear</button>
    </div>
  </>;
}

function Boundary33({w,data,selected,onSelect,onCancel,onPreview,mode}: {
  w: BoundaryMoves;
  data: React.ComponentProps<typeof Regions>['data'];
  selected: Set<number>;
  onSelect?: SelectSlots;
  onCancel?: () => void;
  onPreview?: SelectSlots;
  mode: import('./types.ts').SelectionMode;
}){
  const groups=[...new Set<number>(w.initial)].sort((a,b)=>a-b);
  const [target,change]=useState(groups[0]);
  const [trial,pick]=useState<MoveWorksheet33Trial | null>(null);
  const options=w.moves.filter((m: MoveWorksheet33MoveItem)=>m.to===target);
  const proposed=w.initial.map((label: number,i: number)=>trial?.slot===i?target:label);
  return <>
    <p>Initial within SS · <strong data-first-ss={w.within}>{w.within.toFixed(6)}</strong>.
      Each move starts from this same initial partition. Region numbers precede the final size ordering.</p>
    <label>Destination region
      <select data-move-target="" value={target} onChange={e=>{change(+e.target.value);pick(null)}}>
        {groups.map(g=><option key={g} value={g}>{g} · {w.initial.flatMap((label: string | number,i: number)=>label===g?[data.keys[i]]:[]).join(', ')}</option>)}
      </select>
    </label>
    <table><thead><tr><th>ID</th><th>From</th><th>To</th><th>Proposed SS</th><th>Local search</th></tr></thead>
      <tbody>{options.map((m: MoveWorksheet33OptionItem)=><tr key={m.slot}>
        <td><button type="button" data-move-id={data.keys[m.slot]} aria-pressed={trial===m}
          onClick={()=>{pick(m);onSelect?.([m.slot],'replace')}}>{data.keys[m.slot]}</button></td>
        <td>{m.from}</td><td>{target}</td><td data-swap-cost={m.within}>{m.within?.toFixed(6)??'—'}</td>
        <td data-swap-decision={m.reason}>{decision[m.reason as keyof typeof decision]}</td>
      </tr>)}</tbody>
    </table>
    {trial&&<div>
      <p data-trial={data.keys[trial.slot]}>Trial {data.keys[trial.slot]} · {trial.from} → {target} · {decision[trial.reason as keyof typeof decision]}</p>
      <div className="abar">
        <button type="button" data-donor="" onClick={()=>onSelect?.(proposed.flatMap((v: number,i: number)=>v===trial.from?[i]:[]),'replace')}>Select remaining donor</button>
        <button type="button" data-recipient="" onClick={()=>onSelect?.(proposed.flatMap((v: number,i: number)=>v===target?[i]:[]),'replace')}>Select proposed region</button>
      </div>
      <Regions values={proposed} {...{data,selected,onSelect,onCancel,onPreview,mode}}/>
    </div>}
  </>;
}

export function MoveWorksheet33({w,...props}: { w: GrowthBound | BoundaryMoves } & Omit<React.ComponentProps<typeof Boundary33>,'w'> & { [attribute: string]: unknown }){
  const [opened,setOpen]=useState(false);
  return <details className="region-audit" data-worksheet="" onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>{w.graph?'Test a region against the bounds':'Compare boundary moves from the initial regions'}</summary>
    {opened&&(w.graph?<Growth33 w={w as GrowthBound} keys={props.data.keys} {...props}/>:<Boundary33 w={w as BoundaryMoves} {...props}/>)}
    <small>Exploration only · The fitted regions and saved cluster labels stay unchanged.</small>
  </details>;
}
