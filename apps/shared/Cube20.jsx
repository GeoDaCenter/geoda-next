import React,{useMemo,useRef,useState} from 'react';
import {cubeBounds,cubeSelection,cubeOverlay} from './multiview20.mjs';

const empty=()=>({center:[0,0,0],size:[.2,.2,.2]});
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
export function useCube({data,names,selected,onSelect,onPreview,onCancel},o={}){
  const [angles,setAngles]=useState(o.angles??[35,23]),[zoom,setZoom]=useState(o.zoom??1);
  // Restore only the overlay. The active selection belongs to the whole layer,
  // and may have changed in another window since this box was last moved.
  const [box,setBox]=useState(()=>o.brushCenter?{center:o.brushCenter,size:o.brushSize}:null);
  const [rotate,setRotate]=useState(o.rotate??false);
  const [projectTo,setPlanes]=useState(o.projectTo??[]);
  const [quality,setQuality]=useState(o.quality??3);
  const [radius,setRadius]=useState(o.radius??4.5),[showDistances,distances]=useState(o.distances??false);
  const [neighbor,setNeighbor]=useState(o.neighbors??false),[connections,setConnections]=useState(o.connections??false);
  const [lineColor,color]=useState(o.lineColor??'#408582'),[lineWidth,width]=useState(o.lineWidth??1.5);
  const neighbors=!!(neighbor&&data.hasWeights);
  const settings=useMemo(()=>({angles,rotate,zoom,projectTo,radius,quality,distances:showDistances,neighbors,
    connections:neighbors&&connections,lineWidth,lineColor,...(box?{brushCenter:box.center,brushSize:box.size}:{})}),
    [angles,rotate,zoom,projectTo,radius,quality,showDistances,neighbors,connections,lineWidth,lineColor,box]);
  const drag=useRef(null);
  const bounds=useMemo(()=>cubeBounds(data.columns,names),[data.columns,names]);
  function reset(){ setAngles([35,23]);setZoom(1);setPlanes([]); }
  function apply(next,preview=false){
    setBox(next);
    if(next){
      const ids=cubeSelection(data.columns,names,bounds,next);
      if(preview&&onPreview)onPreview(ids,'replace');
      else onSelect(ids,'replace');
    }
  }
  function position(key,j,v){
    const copy={center:box.center.slice(),size:box.size.slice()};
    copy[key][j]=v;
    apply(copy);
  }
  function toggle(j){
    setPlanes(projectTo.includes(j)?projectTo.filter(k=>k!==j):[...projectTo,j]);
  }
  function start(e){
    if(!box || !(e.metaKey||e.ctrlKey) || e.button!==0 || e.target.tagName!=='CANVAS')return;
    e.stopPropagation();e.preventDefault();
    if(e.isTrusted)e.currentTarget.setPointerCapture(e.pointerId);
    const {width,height}=e.target.getBoundingClientRect();
    drag.current={x:e.clientX,y:e.clientY,box,id:e.pointerId,scale:Math.max(1,Math.min(width-128,height-44))*.57*zoom};
  }
  function move(e){
    const d=drag.current;
    if(!d || d.id!==e.pointerId)return;
    e.stopPropagation();
    const dx=(e.clientX-d.x)/d.scale,dy=(d.y-e.clientY)/d.scale;
    const [yaw,pitch]=angles.map(a=>a*Math.PI/180);
    const delta=[dx*Math.cos(yaw)+dy*Math.sin(yaw)*Math.sin(pitch),dy*Math.cos(pitch),
      -dx*Math.sin(yaw)+dy*Math.cos(yaw)*Math.sin(pitch)];
    const next={...d.box,center:d.box.center.map((v,j)=>clamp(v+delta[j],-.5,.5))};
    const finish=e.type==='pointerup';
    if(finish)drag.current=null;
    apply(next,!finish);
  }
  function cancel(){
    if(!drag.current)return;
    setBox(drag.current.box);
    drag.current=null;
    onCancel?.();
  }
  function wheel(e){
    if(e.target.tagName==='CANVAS')setZoom(z=>clamp(z*Math.exp(e.deltaY*.0015),.35,3));
  }
  function overlay(result){
    return (ctx,view)=>cubeOverlay(ctx,view,{names,columns:data.columns,box,selected,
      neighbors:neighbor?result.neighbors:null,connections,lineWidth,lineColor});
  }
  const controls=<>
    <button aria-pressed={!rotate} onClick={()=>setRotate(false)}>Brush</button>
    <button aria-pressed={rotate} onClick={()=>setRotate(true)}>Rotate</button>
    <label>Zoom<input type="range" aria-label="Zoom" min=".35" max="3" step=".05"
      value={zoom} onChange={e=>setZoom(+e.target.value)}/></label>
    <button onClick={reset}>Reset view</button>
    <label><input type="checkbox" data-cube-select="" checked={!!box}
      onChange={e=>apply(e.target.checked?empty():null)}/>Selection</label>
    {[2,1,0].map((j,i)=><label key={j}><input type="checkbox" data-project={j} checked={projectTo.includes(j)}
      onChange={()=>toggle(j)}/>Project to {['X-Y','X-Z','Y-Z'][i]}</label>)}
    <label><input type="checkbox" data-empty-space="" checked={showDistances}
      onChange={e=>distances(e.target.checked)}/>Nearest pairs</label>
    {box&&<div className="m20-cube">
      {names.map((n,j)=><div key={j}><strong>{'XYZ'[j]} · {n}</strong>
        {['center','size'].map(key=><label key={key}>{key}
          <input type="range" min={key==='size'?.01:-.5} max={key==='size'?1:.5} step=".01"
            data-cube-axis={key+j} aria-label={n+' '+key} value={box[key][j]}
            onChange={e=>position(key,j,+e.target.value)}/></label>)}
        <span>{[0,1].map(t=>{
          const [lo,hi]=bounds[j];
          return +(lo+clamp(box.center[j]+.5+(t-.5)*box.size[j],0,1)*(hi-lo)).toPrecision(4);
        }).join(' – ')}</span></div>)}
      <small>Ctrl / ⌘ drag to move the red box.</small>
    </div>}
  </>;
  const options=<>
    <strong title="Rendering controls from the GeoDa OpenGL pane">Rendering</strong>
    <label>Rendering quality<select aria-label="Rendering quality" value={quality} onChange={e=>setQuality(+e.target.value)}>
      <option value="1">1×</option><option value="2">Up to 2×</option><option value="3">Up to 3×</option>
    </select></label>
    <label>Point radius <input aria-label="Point radius" type="range" min="1" max="12" step=".5" value={radius}
      onChange={e=>setRadius(+e.target.value)}/></label>
    <label>Line color <input aria-label="Line color" type="color" value={lineColor} onChange={e=>color(e.target.value)}/></label>
    <label>Line width <input aria-label="Line width" type="range" min=".5" max="5" step=".5" value={lineWidth}
      onChange={e=>width(+e.target.value)}/></label>
    <strong>Data</strong>
    <label title={data.hasWeights?'':'Activate spatial weights first'}>
      <input type="checkbox" disabled={!data.hasWeights} checked={neighbor&&data.hasWeights}
        onChange={e=>setNeighbor(e.target.checked)}/>Show selection and neighbors</label>
    <label><input type="checkbox" disabled={!neighbor||!data.hasWeights} checked={connections}
      onChange={e=>setConnections(e.target.checked)}/>Show connection line</label>
    {!data.hasWeights&&<small>Activate spatial weights to display neighbors and connection lines.</small>}
  </>;
  return {angles,setAngles,rotate,zoom,projectTo,radius,quality,overlay,controls,options,
    settings,distances:showDistances,neighbors,clear:()=>setBox(null),
    bind:{onPointerDownCapture:start,onPointerMoveCapture:move,onPointerUpCapture:move,
      onPointerCancelCapture:cancel,onLostPointerCapture:cancel,onWheel:wheel}};
}
