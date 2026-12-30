import type {SelectSlots} from './types.ts';
import React,{useMemo,useState} from 'react';
import {useMapBrush} from './Brush.tsx';

export type ReachabilityPlotResult = {
  inspection: {
    trace: {added: number[]; point: number; noise: boolean}[];
    parents: number[][];
    distances: number[][];
    neighbors: number[][];
  };
  core: number[];
  graph: {links: number[][]};
  values: number[];
  points: number[][];
  bandwidth: number;
  radius: number;
};

type ReachabilityPlotData = {
  keys: string[];
};

type ReachabilityOptions = {
  minPts: number;
};


export const colors={Core:'#b73c51',Border:'#7951aa',Noise:'#2776ba',Pending:'#becbd4'};
export const role=(r: ReachabilityPlotResult,i: number)=>r.values[i]?(r.core[i]<=r.radius?'Core':'Border'):'Noise';
const fmt=(v: number)=>Number(v.toFixed(4));
const css=`
.region21 .trace51 .t51-tools{display:flex;flex-wrap:wrap;align-items:center;gap:6px}
.region21 .trace51 .t51-tools label{display:flex;align-items:center;white-space:nowrap;gap:6px;margin:0}
.region21 .trace51 .t51-tools select{max-width:135px}
.region21 .trace51 p{margin:5px 0}
.region21 .trace51 .t51-note{margin:8px 0;padding:8px;background:#edf6f8;border-left:3px solid #44838a}
.region21 .trace51 svg{max-height:350px}
.region21 .trace51 svg text{pointer-events:none;fill:#243c53;paint-order:stroke;stroke:#fff;stroke-width:3px}
.region21 .trace51 [data-slot]{cursor:pointer}
.region21 .trace51 i{display:inline-block;border-radius:50%;width:9px;height:9px;margin-right:5px}
`;

function chain(parent: number[],target: number){
  if(parent[target]==null)return [];
  const route=[target];
  while(parent[target]!==target){
    target=parent[target];
    route.unshift(target);
  }
  return route;
}

// Each step belongs to a real expansion in Rust, including visits temporarily
// marked as noise before that point is reached from a later core.
function snapshot(trace: ReachabilityPlotResult['inspection']['trace'],length: number,step: number | null){
  if(step==null)return null;
  const state=Array(length).fill('Pending');
  for(const {point,noise,added} of trace.slice(0,step+1)){
    if(noise)state[point]='Noise';
    else for(const i of added)state[i]='Member';
  }
  return state;
}

export function reachabilityLayout(points: number[][]){
  const xs=points.map((p)=>p[0]),ys=points.map((p)=>p[1]);
  const l=Math.min(...xs),r=Math.max(...xs),b=Math.min(...ys),t=Math.max(...ys);
  const scale=Math.min(490/(r-l||1),254/(t-b||1));
  const xy=points.map(([x,y]: number[])=>[270+(x-(l+r)/2)*scale,150-(y-(b+t)/2)*scale]);
  return {scale,xy};
}

export function ReachabilityPlot({data,result:r,o,selected,onSelect,...link}: {
  data: ReachabilityPlotData;
  result: ReachabilityPlotResult;
  o: ReachabilityOptions;
  selected: Set<number>;
  onSelect: SelectSlots;
  [attribute: string]: unknown;
}){
  const {neighbors,parents,distances,trace}=r.inspection;
  const {keys}=data,n=keys.length,small=n<=15;
  const [from,start]=useState(0),[to,end]=useState(1),[step,move]=useState<number | null>(null);
  const [distance,measure]=useState(small),[ring,outline]=useState(true);
  const [links,draw]=useState(true);
  const {scale,xy}=useMemo(()=>reachabilityLayout(r.points),[r.points]);
  const event=trace[step!],source=event?.point??from;
  const current=snapshot(trace,n,step);
  const type=(i: number)=>!current||current[i]==='Member'?role(r,i):current[i];
  const brush=useMapBrush(xy,{...link,onSelect(ids: number[],mode: string){
    if(ids.length===1&&mode==='replace'){start(ids[0]);move(null);}
    onSelect(ids,mode);
  }});
  const go=(index: number | null)=>{
    if(index==null) return move(null); const action=trace[index];
    move(index);
    if(action)onSelect(action.added.length?action.added:[action.point],'replace');
  };
  const route=step==null?chain(parents[source],to):[];
  const directions=parents[source].flatMap((j: number,i: number)=>j!=null&&source!==i?[i]:[]);
  const metric=Math.max(r.core[source],r.core[to],distances[source][to]);
  const point=(name: string,value: number,change: (index: number) => void)=><label>{name}
    <select aria-label={name+' point'} value={value} onChange={e=>{move(null);change(+e.target.value)}}>
      {keys.map((key: string,i: number)=><option key={i} value={i}>{key}</option>)}
    </select></label>;
  const inPath=(i: number,j: number)=>route.some((k,m)=>m>0&&((k===i&&route[m-1]===j)||(k===j&&route[m-1]===i)));
  const anchor=xy[source];
  const degrees=neighbors.map((a: number[])=>a.length);
  const count=neighbors[source].length;
  return <details className="trace51 d30-panel" open={small}>
    <summary>Core, border and noise · Reachability</summary>
    <style>{css}</style>
    <p data-maxmin={r.bandwidth} data-radius={r.radius} data-degree={Math.min(...degrees)+','+Math.max(...degrees)}>
      Max-min {fmt(r.bandwidth)} · ε {fmt(r.radius)} · {Math.min(...degrees)}–{Math.max(...degrees)} neighbors · MinPts {o.minPts} including self
    </p>
    <div className="t51-tools">{point('From',source,start)}
      <button data-swap-points="" title="Reverse direction" onClick={()=>{start(to);end(source);move(null)}}>⇄</button>
      {point('To',to,end)}
      <label><input type="checkbox" checked={ring} onChange={e=>outline(e.target.checked)}/> ε range</label>
      <label><input type="checkbox" checked={links} onChange={e=>draw(e.target.checked)}/> Links</label>
      <label><input type="checkbox" checked={distance} onChange={e=>measure(e.target.checked)}/> Lengths</label>
    </div>
    <svg {...brush.bind} viewBox="0 0 540 300" aria-label="DBSCAN density reachability">
      {ring&&<circle cx={anchor[0]} cy={anchor[1]} r={Math.min(900,r.radius*scale)}
        fill="#126b8610" stroke="#40809e" strokeDasharray="5 3" pointerEvents="none"/>}
      {links&&<g pointerEvents="none">
        {r.graph.links.map(([i,j]: number[])=>{
          const [x,y]=xy[i],[u,v]=xy[j],a=type(i),b=type(j);
          const edge=step==null?inPath(i,j):[i,j].includes(source)&&!event.noise;
          const core=a==='Core'&&b==='Core';
          return <g key={i+'-'+j} data-edge={i+','+j} data-distance={distances[i][j]}>
            <line x1={x} y1={y} x2={u} y2={v} stroke={edge?'#df6010':core?'#145678':'#95a8ba'}
              strokeWidth={edge?3:core?2:1.4} strokeDasharray={core?undefined:'5 3'}/>
            {distance&&<text x={(x+u)/2} y={(y+v)/2-5} textAnchor="middle" fontSize={11}>{+distances[i][j].toFixed(2)}</text>}
          </g>;
        })}
      </g>}
      {xy.map(([x,y]: number[],i)=><g key={i}>
        {selected.has(i)&&<circle cx={x} cy={y} r={small?12:6} fill="none" stroke="#ff711c" strokeWidth="3" pointerEvents="none"/>}
        <circle data-slot={i} data-role={type(i)} data-cluster={r.values[i]} data-core={r.core[i]}
          cx={x} cy={y} r={small?8:4} fill={colors[type(i) as keyof typeof colors]} stroke={source===i?'#132f4b':'white'}
          strokeWidth={source===i?2.5:1} onClick={()=>{start(i);move(null)}}>
          <title>{keys[i]+' · '+type(i)+' · '+degrees[i]+' neighbors'}</title>
        </circle>
        {(small||i===source||selected.has(i))&&<text x={x} y={y>28?y-15:y+25}
          fontWeight="600" textAnchor="middle" fontSize={12}>{keys[i]}</text>}
      </g>)}
      {brush.overlay}
    </svg>
    <div className="t51-tools">
      {Object.keys(colors).map(key=>{
        const ids=xy.flatMap((_: unknown,i)=>type(i)===key?[i]:[]);
        return ids.length>0&&<button key={key} data-role-group={key} onClick={()=>onSelect(ids,'replace')}>
          <i style={{background:colors[key as keyof typeof colors]}}/>{key} ({ids.length})</button>;
      })}
      <button data-inspect-neighbors="" disabled={!count} onClick={()=>onSelect(neighbors[source],'replace')}>Neighbors ({count})</button>
      {step==null&&<button data-inspect-reachable="" disabled={!directions.length}
        onClick={()=>onSelect(directions,'replace')}>Reachable ({directions.length})</button>}
    </div>
    <div className="t51-note" aria-live="polite">
      <strong>{keys[source]} · {type(source)}</strong> · {count} neighbors + self {count+1>=o.minPts?'≥':'<'} {o.minPts}
      {event?<p data-step={step} data-assigned={JSON.stringify(event.added)}>
        {event.noise?'Mark as noise unless a core reaches it later.':
          event.added.length?'Add to cluster '+r.values[source]+' → '+event.added.map((i: number)=>keys[i]).join(', '):'All neighbors already assigned.'}
      </p>:<>
        <p data-chain={JSON.stringify(route)}>{route.length?route.map(i=>keys[i]).join(' → '):keys[to]+' is not reachable from '+keys[source]+'.'}
          {' '}{route.length>1&&<button data-inspect-path="" onClick={()=>onSelect(route,'replace')}>Select path</button>}</p>
        <small data-mutual={metric}>Distance {fmt(distances[source][to])} · Core distances {fmt(r.core[source])}, {fmt(r.core[to])}
          {' · Mutual reachability distance '+fmt(metric)}</small>
      </>}
    </div>
    <div className="t51-tools">
      <button data-replay="" onClick={()=>go(0)}>Replay DBSCAN</button>
      <button data-previous="" disabled={step==null||!step} onClick={()=>go(step!-1)}>Previous</button>
      <button data-next="" disabled={step==null||step===trace.length-1} onClick={()=>go(step!+1)}>Next</button>
      {step!=null&&<span>{step+1} / {trace.length}</span>}
      <button data-final="" disabled={step==null} onClick={()=>go(null)}>Final clusters</button>
    </div>
  </details>;
}
