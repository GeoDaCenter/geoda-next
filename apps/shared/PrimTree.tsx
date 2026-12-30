import React from 'react';

type PrimTreeData = import('./GeometryView.tsx').GeometryResult;

type PrimTreeTrace = {
  steps: {to: number; from: number; d: number; length: number}[];
  index: number | null;
  showBand: boolean;
};


// The GWT export is sorted by observation ID slot. Prim visits the same
// edges in cut order. Preserve that distinction for nonzero starting rows.
export function primSteps(data: PrimTreeData){
  const byTarget=new Map<number,[number,number,number]>(data.edges.map((edge)=>[edge[0],edge]));
  let length=0;
  return data.order.map((slot: number,index: number)=>{
    const [to,from,d]=index?byTarget.get(slot)!:[slot,slot,0];
    length+=d;
    return {from,to,d,length};
  });
}

export function PrimLines({data,locations,selected,width,color,trace}: {
  data: import('./GeometryView.tsx').GeometryResult;
  locations: number[][];
  selected: Set<number>;
  width: number;
  color: string;
  trace: PrimTreeTrace;
}){
  const {steps,index,showBand}=trace;
  const active=index!==null;
  const labels=active&&locations.length<=16;
  const key=(i: number)=>data.keys[i];
  return <g pointerEvents="none">
    {showBand&&data.band?.map(([i,j,d]: [number, number, number])=><path key={i+'-'+j} data-band49=""
      d={'M'+locations[i].join(',')+'L'+locations[j].join(',')} stroke="#a7b8c6" strokeWidth="1.4"
      strokeDasharray="4 3"><title>{String(d)}</title></path>)}
    {steps.slice(1,active?index+1:undefined).map(({from:i,to:j,d}: { from: number; to: number; d: number },k: number)=>{
      const [x,y]=locations[i],[u,v]=locations[j];
      const latest=active&&k+1===index;
      return <g key={j}>
        <line data-edge={j} data-from={key(i)} data-to={key(j)} data-length={d}
          x1={x} y1={y} x2={u} y2={v}
          stroke={selected.has(i)||selected.has(j)?'#df641e':latest?'#b03941':color}
          strokeWidth={latest?width+1:width}><title>{key(i)} → {key(j)} · {d}</title></line>
        {labels&&<text x={(x+u)/2} y={(y+v)/2-5} fontSize="12" fill="#415b71"
          textAnchor="middle" stroke="#fff" strokeWidth="3" paintOrder="stroke">{d.toFixed(2)}</text>}
      </g>;
    })}
    {active&&<circle data-prim-focus="" cx={locations[steps[index].to][0]} cy={locations[steps[index].to][1]}
      r="9" stroke="#087d79" fill="none" strokeWidth="2"/>}
    {labels&&locations.map(([x,y]: number[],i)=>(
      <text key={i} x={x} y={y-12} textAnchor="middle" fontWeight="600" fill="#17405d"
        stroke="#fff" strokeWidth="3" paintOrder="stroke">{key(i)}</text>))}
  </g>;
}

export function PrimControls({data,trace,index,step,showBand,band,center,chooseCenter,chooseRoot,selected,select}: {
  data: import('./GeometryView.tsx').GeometryResult;
  trace: PrimTreeTrace;
  index: number | null;
  step: (value: number | null) => void;
  showBand: boolean;
  band: (enabled: boolean) => void;
  center: string;
  chooseCenter: (name: string) => void;
  chooseRoot: (index: number) => void;
  selected: number[];
  select: (slots: number[]) => void;
}){
  const active=index!==null;
  const {steps}=trace;
  const n=steps.length;
  const {from,to,d,length}=steps[index??n-1];
  const root=steps[0].to;
  const distance=(x: number)=>x.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
  return <div style={{display:'grid',gap:8}} data-prim49="" data-size={n} data-threshold={data.threshold}
      data-root={root} data-index={index} data-center={center} data-total={length}>
    {data.areas&&<label>Polygon centers<select id="prim49-center" value={center}
      onChange={e=>chooseCenter(e.target.value)}>
      <option value="centroid">Centroids</option><option value="mean">Mean Centers</option>
    </select></label>}
    <button type="button" id="prim49-start" onClick={()=>step(active?null:0)} aria-pressed={active}>
      {active?'Show complete tree':'Trace Prim’s algorithm'}
    </button>
    {active&&<>
      <div style={{display:'flex',gap:6}}>
        <button type="button" id="prim49-first" disabled={root===0} onClick={()=>chooseRoot(0)}>First row</button>
        <button type="button" id="prim49-root" disabled={selected.length!==1||selected[0]===root}
          title="Select one observation on the map to use as the starting point"
          onClick={()=>chooseRoot(selected[0])}>Start at selection</button>
      </div>
      <div style={{background:'#eef3f7',padding:10,borderRadius:7,lineHeight:1.6}} aria-live="polite">
        <b>Step {index} / {n-1}</b><br/>
        {index===0?'Start at '+data.keys[root]:data.keys[from]+' → '+data.keys[to]+' · '+distance(d)}
        <br/>{index+1} reached · {distance(length)} total
      </div>
      <input id="prim49-step" type="range" min={0} max={n-1} value={index}
        aria-label="Prim step" onChange={e=>step(+e.target.value)} style={{height:18,padding:0,accentColor:'#087d79'}}/>
      <div style={{display:'flex',gap:6}}>
        <button id="prim49-prev" type="button" disabled={!index} onClick={()=>step(index-1)}>Previous</button>
        <button id="prim49-next" type="button" disabled={index===n-1} onClick={()=>step(index+1)}>Next</button>
      </div>
      <button id="prim49-endpoints" type="button" disabled={!index} onClick={()=>select([from,to])}>Select endpoints</button>
      <button id="prim49-reached" type="button" onClick={()=>select(data.order.slice(0,index+1))}>Select reached points</button>
      {data.band&&<label style={{display:'flex',gap:7,alignItems:'center'}}>
        <input id="prim49-band" type="checkbox" checked={showBand} onChange={e=>band(e.target.checked)}
          style={{width:15,height:15,margin:0}}/>
        Distance band · {distance(data.threshold)}
      </label>}
      <small>Each step adds the shortest link from a reached point to an unreached point.
        {showBand&&data.band?' Dashed links show the max-min band. The tree can bridge disconnected groups.':''}
        {' '}Save GWT exports the full tree.</small>
    </>}
  </div>;
}
