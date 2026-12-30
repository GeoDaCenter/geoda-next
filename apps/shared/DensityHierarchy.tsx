import type {SelectSlots} from './types.ts';
import React,{useMemo,useState} from 'react';
import {useMapBrush} from './Brush.tsx';
import {reachabilityLayout} from './ReachabilityPlot.tsx';

export type DensityHierarchyResult = {
  points: number[][];
  pruning: {components: number[][][]; direct: number[]};
  hierarchy: BranchHierarchy;
  edges: [number, number, number][];
  core: number[];
};

type DensityHierarchyData = {
  keys: string[];
};

type PruningOptions = {
  alpha: number;
};

type BranchHierarchy = {
  branches: DensityBranch[];
  parent: number[];
  exit: number[];
};

export type DensityBranch = {
  size: number;
  id: number;
  display?: {birth: number; sum: number; reciprocalSum: number};
  contributions?: {slot: number; leave: number; delta: number; rounded: number[]}[];
  parent: number;
  birth: number;
  selected: boolean;
  children: number[];
  stability: number;
  childMass: number;
  death: number;
};

type StabilityOptions = {
  allowSingle: boolean;
  selection: string;
};

type DensityHierarchyRowItem = {
  slot: number;
};


const fixed=(a: number,d=6)=>Number.isFinite(a)?(a!==0&&Math.abs(a)<10**(-d)?a.toExponential(3):
  Math.abs(a)>1e9?a.toExponential(4):a.toFixed(d)):'∞';
const lambda=(d: number)=>d>0?1/d:Infinity;
const mode=(e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>)=>e.shiftKey?'add':e.metaKey||e.ctrlKey?'toggle':'replace';
const css=`
.region21 .h56 .h56-tools{display:flex;align-items:center;flex-wrap:wrap;gap:6px;margin:8px 0}
.region21 .h56 .h56-tools select{max-width:250px}
.region21 .h56 button[aria-pressed=true]{background:#176575;color:white;border-color:#176575}
.region21 .h56 p{margin:5px 0}
.region21 .h56 svg{max-height:310px}
.region21 .h56 svg :is([role=button],[data-slot]){cursor:pointer}
.region21 .h56 svg text{font:500 12px system-ui;pointer-events:none;fill:#203652;paint-order:stroke;stroke:#fff;stroke-width:3px}
.region21 .h56 .h56-info{background:#eef6fa;padding:9px 12px;border-left:3px solid #5893a3;margin-top:8px}
.region21 .h56 input[type=range]{flex:1;min-width:92px;padding:0;accent-color:#006d72}
.region21 .h56 tr[data-mark=true]{background:#ffe4be}
.region21 .h56 .h56-rows{max-height:300px;overflow:auto;margin-top:8px}
.region21 .h56 .h56-rows thead{position:sticky;top:0;background:white}
.region21 .h56 td button{padding:3px 6px;min-width:32px}
.region21 .h56 summary{font-size:14px}
.region21 .h56 .edge56:focus line,.region21 .h56 .edge56:hover line{stroke:#db6608}
`;

// This is the schematic in §20.5.1, not a density estimate of the loaded
// layer. A cosine interpolation retains the three valleys/peaks at the
// stated levels. Measurements are only for this illustrative profile.
const knots=[[0,0],[.25,.16],[.35,.10],[.46,.16],[.62,.03],[.77,.08],[1,0]];
const profile=Array.from({length:501},(_,i)=>{
  const x=i/500;
  const j=knots.findIndex(([u],index)=>index&&u>=x);
  const [a,y]=knots[j-1],[b,z]=knots[j];
  return [x,y+(z-y)*(1-Math.cos(Math.PI*(x-a)/(b-a)))/2];
});
function islands(y: number){
  const groups:number[][][]=[];
  for(const p of profile){
    if(p[1]<=y)continue;
    if(!groups.length||p[0]-groups.at(-1)!.at(-1)![0]>.00201)groups.push([]);
    groups.at(-1)!.push(p);
  }
  return groups;
}
const excess=(bottom: number,top: number)=>profile.reduce((a,[x,y])=>
  a+(x<=.62?Math.max(0,Math.min(y,top)-bottom):0)/500,0);

function LevelSet(){
  const [y,raise]=useState(.04);
  const groups=islands(y);
  const x=(v: number)=>40+464*v,z=(v: number)=>173-940*v;
  const line=(values: number[][])=>values.map(([a,b]: number[])=>x(a)+','+z(b)).join(' ');
  const parent=excess(.03,.10),children=excess(.10,.16);
  return <>
    <p>Illustration · Vol. I, Figure 20.13. This profile illustrates changes in density independently of the active map.</p>
    <svg viewBox="0 0 525 190" aria-label="Level sets">
      <polygon fill="#e0e8ed" points={line(profile)}/>
      {groups.map((points,i)=><polygon key={i} data-island={i} fill={['#2884a2','#4da577','#80569b'][i]}
        points={line([[points[0][0],y],...points,[points.at(-1)![0],y]])}/>)}
      <polyline points={line(profile)} fill="none" stroke="#263f5a" strokeWidth="1.8"/>
      {[0,.03,.08,.10,.16].map(v=><g key={v}>
        <text x={4} y={z(v)+4}>{v.toFixed(2)}</text>
        <path d={'M40 '+z(v)+'H504'} stroke="#486272" strokeOpacity={.5} strokeDasharray="4 4"/>
      </g>)}
      <path d={'M40 '+z(y)+'H504'} stroke="#d66710" strokeWidth="2"/>
    </svg>
    <div className="h56-tools">
      <label htmlFor="density-level56">p = {y.toFixed(3)}</label>
      <input id="density-level56" type="range" min={0} max={.17} step={.001} value={y} onChange={e=>raise(+e.target.value)}/>
      <strong aria-live="polite" data-islands={groups.length}>{groups.length} connected regions above p</strong>
    </div>
    <div className="h56-info" data-parent={parent} data-children={children}>
      <strong>Excess of mass · left branch</strong>
      <p>0.03 to 0.10 · {fixed(parent)}　Above 0.10 · {fixed(children)}</p>
      <small>For this curve, the parent has greater area than the two children combined. Retain the parent.</small>
    </div>
  </>;
}

function Pruning({r,data,o,palette,selected,...link}: {
  r: DensityHierarchyResult;
  data: DensityHierarchyData;
  o: PruningOptions;
  palette: (index: number) => string;
  selected: Set<number>;
  onSelect: SelectSlots; [prop: string]: unknown;
}){
  const [step,setStep]=useState(0);
  const {xy}=useMemo(()=>reachabilityLayout(r.points),[r.points]);
  const brush=useMapBrush(xy,link);
  const edges=useMemo(()=>r.edges.slice().reverse(),[r.edges]);
  const groups=r.pruning.components[step];
  const component: number[]=[];
  groups.forEach((g: number[],j: number)=>g.forEach((i: number)=>{component[i]=g.length>1?j+1:0}));
  const index=Math.max(0,step-1);
  const [i,j,d]=edges[index],actual=r.pruning.direct[index],alpha=o.alpha??1;
  const which=edges.filter(e=>e[2]===d).length;
  const short=data.keys.length<=15;
  const pick=(e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>,ids: number[])=>link.onSelect(ids,mode(e));
  return <>
    <div className="h56-tools">
      <button data-less="" disabled={!step} onClick={()=>setStep(step-1)}>Previous</button>
      <input aria-label="MST edges removed" type="range" min={0} max={edges.length} step={1} value={step} onChange={e=>setStep(+e.target.value)}/>
      <button data-more="" disabled={step===edges.length} onClick={()=>setStep(step+1)}>Next</button>
      <strong>{step} / {edges.length} cuts</strong>
    </div>
    <svg data-mst56="" {...brush.bind} viewBox="0 0 540 300" aria-label="Mutual reachability minimum spanning tree">
      {edges.map(([a,b,value]: [number, number, number],k: number)=>{
        const [x,y]=xy[a],[u,v]=xy[b];
        const active=index===k,removed=k<step;
        return <g key={k} data-mst-edge={k} data-endpoints={[a,b].join(',')} data-weight={value}
          role="button" aria-label={'Cut edge '+data.keys[a]+' to '+data.keys[b]} tabIndex={0} className="edge56"
          onPointerDown={e=>e.stopPropagation()} onClick={()=>setStep(k+1)}
          onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setStep(k+1)}}}>
          <path d={'M'+x+','+y+'L'+u+','+v} stroke="transparent" strokeWidth={13}/>
          <line x1={x} y1={y} x2={u} y2={v} strokeDasharray={removed?'5 4':undefined}
            stroke={active?'#ca5721':removed?'#adb8c2':'#366478'} strokeWidth={active?3:2}/>
          {(short||active)&&<text textAnchor="middle" x={(x+u)/2} y={(y+v)/2-5}>{fixed(value,2)}</text>}
          <title>{fixed(value)} · λ {fixed(lambda(value))}</title>
        </g>;
      })}
      {xy.map(([x,y]: number[],id)=><g key={id}>
        <circle cx={x} cy={y} r={short?8:4} data-slot={id} fill={selected.has(id)?'#ff6313':palette(component[id])}
          stroke="#fff" strokeWidth={1} onClick={e=>pick(e,[id])}/>
        {(short||selected.has(id)||i===id||j===id)&&<text x={x} y={y<28?y+25:y-13} textAnchor="middle">{data.keys[id]}</text>}
      </g>)}
      {brush.overlay}
    </svg>
    <div className="h56-tools" data-forest={step}>
      {groups.map((g: number[])=><button key={g[0]} data-part={g.join(',')} onClick={e=>pick(e,g)}
        aria-pressed={g.every((id: number)=>selected.has(id))&&selected.size===g.length}>
        {short?g.map((id: number)=>data.keys[id]).join(' · '):g.length+' points · '+data.keys[g[0]]}</button>)}
    </div>
    <div className="h56-info" aria-live="polite" data-direct={actual} data-lambda={step?lambda(d):0}>
      <strong>{step?'Removed':'Next'} · {data.keys[i]} ↔ {data.keys[j]}　λ = {step?fixed(lambda(d)):'0'}</strong>
      <p>Mutual reachability = max({fixed(actual,3)}{alpha!==1?' / '+alpha:''}, {fixed(r.core[i],3)}, {fixed(r.core[j],3)}) = {fixed(d,3)}</p>
      <small>{which>1?which+' equally weighted edges follow the tree order at one density level. ':''}
        Dashed edges have been removed. Select a component above to link its observations.</small>
    </div>
  </>;
}

// For large trees derive the requested branch in linear space. A point
// leaves an ancestor when its child branch forms, not at its final exit.
function contributions(h: BranchHierarchy,id: number): {slot:number; leave:number; delta:number; rounded?:number[]}[]{
  const b=h.branches[id];
  if(b.contributions)return b.contributions;
  const exit: number[]=[];
  h.branches.forEach((v: DensityBranch,i: number)=>{
    if(i!==id&&i!==0)exit[i]=v.parent===id?v.birth:exit[v.parent];
  });
  return h.parent.flatMap((owner: number,slot: number)=>{
    const leave=owner===id?h.exit[slot]:exit[owner];
    return leave==null?[]:[{slot,leave,delta:leave-b.birth}];
  });
}

function Stability({r,o,data,selected,onSelect}: {
  r: DensityHierarchyResult;
  o: StabilityOptions;
  data: DensityHierarchyData;
  selected: Set<number>;
  onSelect?: SelectSlots;
}){
  const [id,choose]=useState(0),[rounded,round]=useState(false),[page,setPage]=useState(0);
  const h=r.hierarchy,b=h.branches[id];
  const rows=useMemo(()=>contributions(h as BranchHierarchy,id),[h,id]);
  const pick=(next: number)=>{choose(next);setPage(0)};
  const display=rounded&&b.display;
  const slots=rows.map((v: DensityHierarchyRowItem)=>v.slot);
  const full=slots.length===selected.size&&slots.every((i: number)=>selected.has(i));
  return <>
    <div className="h56-tools">
      <select aria-label="Condensed tree branch" value={id} onChange={e=>pick(+e.target.value)}>
        {h.branches.map((v: DensityBranch,i: number)=><option key={i} value={i}>C{i+1} · {v.size} points
          {i===0?' · root':''}{v.selected?' · retained':''}</option>)}
      </select>
      <button data-select-branch="" aria-pressed={full} onClick={e=>onSelect?.(slots,mode(e))}>Select members</button>
      {!!id&&<button data-parent-branch="" onClick={()=>pick(b.parent)}>Parent · C{b.parent+1}</button>}
      {b.children.map((i: number)=><button key={i} data-child-branch={i} onClick={()=>pick(i)}>Child · C{i+1}</button>)}
    </div>
    <div className="h56-info" data-branch-id={id} data-stability={b.stability} data-child-mass={b.childMass}
      data-retained-branch={b.selected} data-birth={b.birth}>
      <strong>Stability {fixed(b.stability)} · Descendants {fixed(b.childMass)}</strong>
      <p>λ birth {fixed(b.birth)} · λ end {fixed(b.death)}</p>
      <small>{!id&&!o.allowSingle?'The root is excluded by the current settings.':
        b.selected?'Retained by '+(o.selection==='leaf'?'leaf selection.':'excess of mass.'):
          'Excluded from the selected partition.'} Branch numbers refer to the condensed tree.</small>
    </div>
    {b.display&&<label>
      <input type="checkbox" data-round56="" checked={rounded} onChange={e=>round(e.target.checked)}/>
      Use displayed distances (2 decimals) and λ (6 decimals) for this table
    </label>}
    <div className="h56-rows" key={id+':'+page}>
      <table aria-label="Point contributions to cluster stability">
        <thead><tr><th>Point</th><th>Core d</th><th>1 / Core d</th><th>λ exit</th><th>λ birth</th><th>Contribution</th></tr></thead>
        <tbody>{rows.slice(100*page,100*(page+1)).map(({slot,leave,delta,rounded:pair}: { slot: number; leave: number; delta: number; rounded?: number[] })=>{
          const core=r.core[slot],shown=display?Math.round(100*core)/100:core;
          const end=display&&pair?pair[0]:leave,birth=display?display.birth:b.birth,value=display&&pair?pair[1]:delta;
          return <tr key={slot} data-member={slot} data-mark={selected.has(slot)} data-core={core}
            data-leave={end} data-delta={value}>
            <td><button onClick={e=>onSelect?.([slot],mode(e))}>{data.keys[slot]}</button></td>
            <td>{fixed(shown,display?2:6)}</td><td>{fixed(lambda(shown))}</td>
            <td>{fixed(end)}</td><td>{fixed(birth)}</td><td>{fixed(value)}</td>
          </tr>;
        })}</tbody>
      </table>
    </div>
    {rows.length>100&&<div className="h56-tools"><button disabled={!page} onClick={()=>setPage(page-1)}>Previous</button>
      {page+1} / {Math.ceil(rows.length/100)}
      <button disabled={(page+1)*100>=rows.length} onClick={()=>setPage(page+1)}>Next</button></div>}
    <p><b data-sum56={display?display.sum:b.stability}>Σ (λ exit − λ birth) = {fixed(display?display.sum:b.stability)}</b></p>
    {display&&<small data-reciprocal={display.reciprocalSum}>
      Summing before rounding λ gives {fixed(display.reciprocalSum,8)}. Selection always uses full precision.
    </small>}
  </>;
}

export function DensityHierarchy({result:r,...props}: { result: DensityHierarchyResult; o: PruningOptions & StabilityOptions; data: DensityHierarchyData; selected: Set<number>; palette: (index: number) => string; onSelect: SelectSlots; [attribute: string]: unknown }){
  const [tab,switchTab]=useState(r.pruning?'tree':'mass');
  const buttons=[...(r.pruning?[['tree','MST cuts']]:[]),
    ...(r.hierarchy?[['mass','Cluster stability'],['level','Level sets']]:[])];
  return <details className="d30-panel h56" open={r.points.length<=15}>
    <style>{css}</style>
    <summary>{r.pruning?'Mutual reachability and pruning':'Cluster stability and level sets'}</summary>
    <div className="h56-tools">{buttons.map(([key,name])=>
      <button key={key} data-h56={key} aria-pressed={key===tab} onClick={()=>switchTab(key)}>{name}</button>)}</div>
    {tab==='tree'?<Pruning {...props} r={r}/>:tab==='mass'?<Stability {...props} r={r}/>:<LevelSet/>}
  </details>;
}
