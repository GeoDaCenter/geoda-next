import React,{useMemo,useState} from 'react';
import {layoutPoint} from './geometry-layout.ts';
import {GeometryMarkers,geometryCoordinates} from './GeometryView.tsx';
import {Projection,coordinateLabel} from './Projection.tsx';
import {downloadTree} from './ShapeLayers.tsx';
import {usePlotText} from './locale.tsx';
import {errorMessage} from './errorMessage.ts';
import menu from './geometry-actions.json';

export type PrimSettings = {epsg:number;root:number;center:string};
export type PrimTreeData = {
  keys:string[];
  columns:string[];
  points:number[][];
  mapPoints?:number[][];
  epsg:number;
  edges:[number,number,number][];
  identifiers:[string,string[]][];
  band?:[number,number,number][];
  areas:boolean;
  order:number[];
  threshold:number;
};

type PrimTreeTrace = {
  steps: {to: number; from: number; d: number; length: number}[];
  index: number | null;
  showBand: boolean;
};


// The GWT export is sorted by observation ID slot. Prim visits the same
// edges in cut order. Preserve that distinction for nonzero starting rows.
function primSteps(data: PrimTreeData){
  const byTarget=new Map<number,[number,number,number]>(data.edges.map((edge)=>[edge[0],edge]));
  let length=0;
  return data.order.map((slot: number,index: number)=>{
    const [to,from,d]=index?byTarget.get(slot)!:[slot,slot,0];
    length+=d;
    return {from,to,d,length};
  });
}

function PrimLines({data,locations,selected,width,color,trace,zoom}: {
  zoom:number;
  data: PrimTreeData;
  locations: number[][];
  selected: Set<number>;
  width: number;
  color: string;
  trace: PrimTreeTrace;
}){
  const {steps,index,showBand}=trace;
  const active=index!==null;
  const labels=active&&locations.length<=16;
  const edges=steps.slice(1,active?index+1:undefined);
  const key=(i: number)=>data.keys[i];
  return <g pointerEvents="none" data-geometry="tree" data-tree-edges={edges.length}>
    {showBand&&data.band?.map(([i,j,d]: [number, number, number])=><path key={i+'-'+j} data-band49=""
      d={'M'+locations[i].join(',')+'L'+locations[j].join(',')} stroke="#a7b8c6" strokeWidth="1.4"
      vectorEffect="non-scaling-stroke" strokeDasharray="4 3"><title>{String(d)}</title></path>)}
    {edges.length>0&&<path fill="none" stroke="white" strokeOpacity=".72" strokeWidth={width+1.6}
      vectorEffect="non-scaling-stroke" d={edges.map(({from,to})=>'M'+locations[from]+'L'+locations[to]).join('')}/>}
    {edges.map(({from:i,to:j,d},k)=>{
      const [x,y]=locations[i],[u,v]=locations[j];
      const latest=active&&k+1===index;
      return <g key={j}>
        <line data-edge={j} data-from={key(i)} data-to={key(j)} data-length={d}
          x1={x} y1={y} x2={u} y2={v}
          stroke={selected.has(i)||selected.has(j)?'#df641e':latest?'#b03941':color}
          vectorEffect="non-scaling-stroke" strokeWidth={latest?width+1:width}><title>{key(i)} → {key(j)} · {d}</title></line>
        {labels&&<text x={(x+u)/2} y={(y+v)/2-5/zoom} fontSize={12/zoom} fill="#415b71"
          textAnchor="middle" stroke="#fff" strokeWidth={3/zoom} paintOrder="stroke">{d.toFixed(2)}</text>}
      </g>;
    })}
    {active&&<circle data-prim-focus="" cx={locations[steps[index].to][0]} cy={locations[steps[index].to][1]}
      r={9/zoom} vectorEffect="non-scaling-stroke" stroke="#087d79" fill="none" strokeWidth="2"/>}
    {labels&&locations.map(([x,y]: number[],i)=>(
      <text key={i} x={x} y={y-12/zoom} fontSize={14/zoom} textAnchor="middle" fontWeight="600" fill="#17405d"
        stroke="#fff" strokeWidth={3/zoom} paintOrder="stroke">{key(i)}</text>))}
  </g>;
}

function PrimControls({data,trace,index,step,showBand,band,center,chooseCenter,chooseRoot,selected,select}: {
  data: PrimTreeData;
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
      <div style={{background:'color-mix(in srgb, currentColor 7%, transparent)',padding:10,borderRadius:7,lineHeight:1.6}} aria-live="polite">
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

const widths={light:1,normal:1.8,strong:3.5};

export function usePrimMap(data:PrimTreeData|undefined,projection:Parameters<typeof layoutPoint>[0]|undefined,
  zoom:number,selected:Set<number>,color:string,thickness:string){
  const [index,step]=useState<number|null>(null),[showBand,band]=useState(false);
  const steps=useMemo(()=>data&&primSteps(data),[data]);
  const locations=useMemo(()=>data&&projection&&(data.mapPoints??data.points).map(p=>layoutPoint(projection,p)),[data,projection]);
  const trace=steps?{steps,index,showBand:showBand&&index!==null}:null;
  const width=widths[thickness as keyof typeof widths];
  const overlay=data&&trace&&locations&&<>
    <PrimLines {...{data,locations,selected,width,color,trace,zoom}}/>
    {data.areas&&<GeometryMarkers {...{data,locations,selected,zoom}}/>}
  </>;
  function coordinates(i:number){
    return data?geometryCoordinates(data,i):'';
  }
  return {data,locations,overlay,trace,step,showBand,band,width,color,coordinates};
}

export function PrimSettingsPanel({settings,configure,tree,selected,select,layer,style,visible}:{
  settings:PrimSettings;
  configure:(value:PrimSettings)=>void;
  tree:ReturnType<typeof usePrimMap>;
  selected:number[];
  select:(slots:number[])=>void;
  layer:string;
  style:(changes:{treeWidth?:string;treeColor?:string;spanningTree?:boolean})=>void;
  visible:boolean;
}){
  const t=usePlotText();
  const {data,trace,step,showBand,band,width,color}=tree;
  const {epsg,center}=settings;
  const [id,choose]=useState(''),[error,report]=useState('');
  const field=data?.identifiers.find(([name])=>name===id)?.[0]??data?.identifiers[0]?.[0]??'';
  const update=(patch:Partial<PrimSettings>)=>{
    if(trace?.index!=null)step(0);
    report('');
    configure({...settings,...patch});
  };
  return <div className="prim-settings">
    <strong>{t(menu.tree.label)}</strong>
    {!visible?<button onClick={()=>style({spanningTree:true})}>{t(menu.tree.actions.display)}</button>:<>
      <Projection value={epsg} select={epsg=>update({epsg})}/>
      {epsg===4326&&<small>Planar calculations in degrees. Use a local UTM zone to measure distance in meters.</small>}
      {data&&trace&&<>
        <output>{data.edges.length} edges · {coordinateLabel(trace.steps[trace.steps.length-1].length,epsg)}</output>
        <PrimControls {...{data,trace,step,showBand,band,center,selected,select}} index={trace.index}
          chooseRoot={root=>update({root})} chooseCenter={center=>update({center})}/>
        <div className="stat-row">
          <label>{t('Edge Thickness')}<select id="geometry-width" value={width}
            onChange={e=>style({treeWidth:e.target.selectedOptions[0].dataset.width})}>
            {Object.entries(widths).map(([key,value])=><option key={key} value={value} data-width={key}>{t(key[0].toUpperCase()+key.slice(1))}</option>)}
          </select></label>
          <label>{t('Edge Color')}<input type="color" value={color} onChange={e=>style({treeColor:e.target.value})}/></label>
        </div>
        <label>{t('ID variable')}<select id="geometry-id" value={field} onChange={e=>choose(e.target.value)}>
          {data.identifiers.map(([f])=><option key={f}>{f}</option>)}</select></label>
        {!field&&<small>The tree needs a unique ID column for GWT export.</small>}
        <button type="button" className="primary" id="geometry-save" disabled={!field} onClick={()=>{
          report('');
          try{downloadTree(data,layer,field)}catch(e){report(errorMessage(e))}
        }}>{t('Save GWT…')}</button>
        {error&&<div role="alert">{error}</div>}
      </>}
    </>}
  </div>;
}
