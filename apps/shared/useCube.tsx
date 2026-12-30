import type {LegacyRecord, StudyData, SelectSlots} from './types.ts';
import {periodLabel} from './periods.ts';
import React,{useMemo,useRef,useState} from 'react';
import {usePlotText} from './locale.tsx';
import {screenDelta} from './arcball.ts';
import {project,cubeFrame,cubeBounds,cubeSelection,cubeOverlay} from './multivariate-scenes.ts';

type Cube20Camera = {
  pan?: number[];
  zoom?: number;
  w: number;
  h: number;
};

type Cube20Drag = {
  box: {center: number[]; size: number[]};
  id: number;
  x: number;
  scale: number;
  y: number;
};


const empty=()=>({center:[0,0,0],size:[.1,.1,.1]});
const clamp=(v: number,lo: number,hi: number)=>Math.min(hi,Math.max(lo,v));
export function useCube({data,time,names,selected,onSelect,onPreview,onCancel}: { data: StudyData; time: LegacyRecord; names: string[]; selected: number[]; onSelect: SelectSlots; onPreview: SelectSlots; onCancel: () => void },o: Partial<{
  angles:number[]; zoom:number; pan:number[]; roll:number; brushCenter:number[]; brushSize:number[];
  rotate:boolean; dataPoints:boolean; background:string; highlight:string; projectTo:number[];
  quality:number; radius:number; distances:boolean; neighbors:boolean; connections:boolean;
  lineColor:string; lineWidth:number;
}>={}){
  const [angles,turn]=useState(o.angles??[0,0]),[zoom,setZoom]=useState(o.zoom??1);
  const [pan,setPan]=useState(o.pan??[0,0]);
  function navigate(camera: Cube20Camera,action: string,dx: number,dy: number){
    if(action==='zoom')setZoom(clamp(camera.zoom!*Math.exp(dy*.008),.35,3));
    else setPan([clamp(camera.pan![0]+dx/camera.w,-1,1),clamp(camera.pan![1]+dy/camera.h,-1,1)]);
  }
  const [roll,spin]=useState(o.roll??0);
  function setAngles(next: number[],angle=roll){turn(next);spin(angle)}
  // Restore only the overlay. The active selection belongs to the whole layer,
  // and may have changed in another window since this box was last moved.
  const [box,setBox]=useState<ReturnType<typeof empty> | null>(()=>o.brushCenter&&o.brushSize?{center:o.brushCenter,size:o.brushSize}:null);
  const t=usePlotText();
  const [rotate,setRotate]=useState(o.rotate??true);
  const [dataPoints,setPoints]=useState(o.dataPoints??true);
  const [background,setBackground]=useState(o.background??'#000000');
  const [highlight,setHighlight]=useState(o.highlight??'#ffff00');
  const [projectTo,setPlanes]=useState(o.projectTo??[]);
  const [quality,setQuality]=useState(o.quality??3);
  const [radius,setRadius]=useState(o.radius??3),[showDistances,distances]=useState(o.distances??false);
  const [neighbor,setNeighbor]=useState(o.neighbors??true),[connections,setConnections]=useState(o.connections??true);
  const [lineColor,color]=useState(o.lineColor??'#ffffff'),[lineWidth,width]=useState(o.lineWidth??1);
  const neighbors=!!(neighbor&&data.hasWeights);
  const settings=useMemo(()=>({highlight,background,dataPoints,angles,roll,rotate,zoom,pan,projectTo,radius,quality,distances:showDistances,neighbors:neighbor,
    connections,lineWidth,lineColor,...(box?{brushCenter:box.center,brushSize:box.size}:{})}),
    [highlight,background,dataPoints,angles,roll,rotate,zoom,pan,projectTo,radius,quality,showDistances,neighbor,connections,lineWidth,lineColor,box]);
  const drag=useRef<Cube20Drag>(null);
  const bounds=useMemo(()=>cubeBounds(data.columns,names),[data.columns,names]);
  function reset(){ setAngles([0,0],0);setZoom(1);setPan([0,0]);setPlanes([]); }
  const pending=useRef<ReturnType<typeof setTimeout> | null>(undefined);
  const [editing,setEditing]=useState(false);
  React.useEffect(()=>()=>clearTimeout(pending.current ?? undefined),[]);
  function endSlider(){
    clearTimeout(pending.current ?? undefined);
    pending.current=null;
    setEditing(false);
  }
  function apply(next: ReturnType<typeof empty> | null,preview=false,slider=false){
    if(pending.current){
      endSlider();
      if(!next)onCancel?.();
    }
    setBox(next);
    if(next){
      const ids=cubeSelection(data.columns,names,bounds,next as Parameters<typeof cubeSelection>[3]);
      if(slider&&onPreview){
        // One owned gesture for a burst of slider input. The layer's last
        // revision may not have reached this window yet when the next tick arrives.
        setEditing(true);
        onPreview(ids,'replace');
        pending.current=setTimeout(()=>{
          endSlider();
          onSelect(ids,'replace');
        },120);
      }else if(preview&&onPreview)onPreview(ids,'replace');
      else onSelect(ids,'replace');
    }
  }
  function position(key: string,j: number,v: number){
    const copy={center:box!.center.slice(),size:box!.size.slice()};
    copy[key as keyof typeof copy][j]=v;
    apply(copy,false,true);
  }
  function toggle(j: number){
    setPlanes(projectTo.includes(j)?projectTo.filter(k=>k!==j):[...projectTo,j]);
  }
  function start(e: React.PointerEvent<HTMLElement | SVGElement>){
    if(!box || !(e.metaKey||e.ctrlKey) || e.button!==0 || (e.target as HTMLElement).tagName!=='CANVAS')return;
    e.stopPropagation();e.preventDefault();
    if(e.isTrusted)e.currentTarget.setPointerCapture(e.pointerId);
    const {width,height}=(e.target as HTMLElement).getBoundingClientRect();
    if(pending.current)endSlider();
    const frame=cubeFrame(width,height,angles,roll,zoom);
    drag.current={x:e.clientX,y:e.clientY,box,id:e.pointerId,scale:frame.length*project(box.center as [number,number,number],frame)[3]};
  }
  function move(e: React.PointerEvent<HTMLElement | SVGElement>){
    const d=drag.current;
    if(!d || d.id!==e.pointerId)return;
    e.stopPropagation();
    const dx=(e.clientX-d.x)/d.scale,dy=(d.y-e.clientY)/d.scale;
    const delta=screenDelta(angles,roll,dx,dy);
    const next={...d.box,center:d.box.center.map((v: number,j: number)=>clamp(v+delta[j],-.5,.5))};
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
  function wheel(e: React.WheelEvent){
    if(e.target instanceof Element&&e.target.tagName==='CANVAS')setZoom(z=>clamp(z*Math.exp(e.deltaY*.0015),.35,3));
  }
  function overlay(links: Parameters<typeof cubeOverlay>[2]['links']){
    return (ctx: CanvasRenderingContext2D,view: object)=>cubeOverlay(ctx,view as Parameters<typeof cubeOverlay>[1],{names,columns:data.columns,box,links,lineWidth,lineColor,radius});
  }
  const tabs=['Data','Rendering'];
  const [page,switchTo]=useState(0);
  const controls=<aside className="cube165" data-editing={editing}>
    <style>{`
      .m20 .cube165{font:12px system-ui;display:flex;flex-direction:column;gap:7px;box-sizing:border-box;max-width:34%;width:224px}
      .m20 .cube165 nav{display:flex;gap:3px;justify-content:center}
      .m20 .cube165 button{font-size:12px;padding:3px 6px;white-space:normal}
      .m20 .cube165 button[aria-pressed=true]{color:white;background:#06716e}
      .m20 .cube165 fieldset{margin:0;min-width:0;padding:5px;border:1px solid #8097a855;border-radius:6px}
      .m20 .cube165 label{display:flex;gap:3px;align-items:center;white-space:normal;margin:3px 0}
      .m20 .cube165 label:has([type=range]){flex-wrap:wrap}
      .m20 .cube165 input[type=range]{min-width:0;width:64px;flex:1}
      .cube165 section{display:flex;gap:4px}
      .cube165 output{display:block;font-variant-numeric:tabular-nums;font-size:11px}
      .m20 .cube165 strong{overflow-wrap:anywhere}
      .m20[data-explore="3d"] .xp-area{background:var(--plot-paper)}
    `}</style>
    <nav>{tabs.map((label,i)=><button key={label} data-cube-page={i} aria-pressed={i===page} onClick={()=>switchTo(i)}>{t(label)}</button>)}</nav>
    {page===0?<><fieldset><legend>{t('View')}</legend>
      <label><input type="checkbox" data-points="" checked={dataPoints}
        onChange={e=>setPoints(e.target.checked)}/>{t('Data Point')}</label>
      {[0,1,2].map(j=><label key={j}><input type="checkbox" data-project={j} checked={projectTo.includes(j)}
        onChange={()=>toggle(j)}/>{t('Project to')} {['Z-Y','X-Z','X-Y'][j]}</label>)}
    </fieldset>
    <label><input type="checkbox" data-cube-select="" checked={!!box}
      onChange={e=>apply(e.target.checked?empty():null,false,true)}/>{t('Select, hold Ctrl / ⌘ for brushing')}</label>
    {names.map((n,j)=>{
      const [lo,hi]=bounds[j],label=periodLabel(time,n);
      const span=box&&[0,1].map(a=>+(lo+clamp(box.center[j]+.5+(a-.5)*box.size[j],0,1)*(hi-lo)).toPrecision(4));
      return <div key={j}>
        <strong>{'XYZ'[j]} · {label}</strong>
        <section>{(['center','size'] as const).map(key=><input key={key} type="range" min={key==='size'?.0001:-.5} max={key==='size'?1:.5}
          step={key==='size'?.0001:.00005} disabled={!box} data-cube-axis={key+j} aria-label={label+' '+t(key)}
          title={t(key)} value={(box??empty())[key][j]} onChange={e=>position(key,j,+e.target.value)}/>)}</section>
        {span&&<output>{span.join(' – ')}</output>}
      </div>;
    })}
    <fieldset><legend>{t('Connectivity')}</legend>
      <label><input type="checkbox" data-cube-neighbors="" checked={neighbor}
        onChange={e=>setNeighbor(e.target.checked)}/>{t('Show selection and neighbors')}</label>
      <label><input type="checkbox" data-cube-lines="" checked={connections}
        onChange={e=>setConnections(e.target.checked)}/>{t('Show connection line')}</label>
      {!data.hasWeights&&<small>{t('Activate spatial weights first')}</small>}
    </fieldset>
    <label><input type="checkbox" data-empty-space="" checked={showDistances}
      onChange={e=>distances(e.target.checked)}/>{t('Nearest pairs')}</label>
    </>:<>
      <label>{t('Rendering quality')}<select aria-label={t('Rendering quality')} value={quality} onChange={e=>setQuality(+e.target.value)}>
        {[1,2,3].map(v=><option key={v} value={v}>{v}×</option>)}
      </select></label>
      <label>{t('Point radius')}<input aria-label={t('Point radius')} type="range" min="1" max="12" step=".5" value={radius}
        onChange={e=>setRadius(+e.target.value)}/></label>
      <label>{t('Line color')}<input aria-label={t('Line color')} type="color" value={lineColor} onChange={e=>color(e.target.value)}/></label>
      <label>{t('Line width')}<input aria-label={t('Line width')} type="range" min=".5" max="5" step=".5" value={lineWidth}
        onChange={e=>width(+e.target.value)}/></label>
    </>}
    <nav>
      <button aria-pressed={!rotate} onClick={()=>setRotate(false)}>{t('Brush')}</button>
      <button aria-pressed={rotate} onClick={()=>setRotate(true)}>{t('Rotate')}</button>
    </nav>
    <label>{t('Roll')}<input type="range" data-roll="" aria-label={t('Roll')} min="-180" max="180"
      value={Math.round(roll)} onChange={e=>spin(+e.target.value)}/><output>{Math.round(roll)}°</output></label>
    <label>{t('Zoom')}<input type="range" aria-label={t('Zoom')} min=".35" max="3" step=".05"
      value={zoom} onChange={e=>setZoom(+e.target.value)}/></label>
    <button data-reset-3d="" onClick={reset}>{t('Reset view')}</button>
  </aside>;
  const options=<>
    <label>{t('Highlight Color')}<input type="color" data-highlight="" value={highlight} onChange={e=>setHighlight(e.target.value)}/></label>
    <label>{t('Background Color')}<input type="color" data-cube-paper="" value={background} onChange={e=>setBackground(e.target.value)}/></label>
  </>;
  return {highlight,background,dataPoints,angles,roll,setAngles,rotate,zoom,pan,navigate,projectTo,radius,quality,overlay,controls,options,
    settings,distances:showDistances,neighbors,clear:()=>apply(null),
    bind:{onPointerDownCapture:start,onPointerMoveCapture:move,onPointerUpCapture:move,
      onPointerCancelCapture:cancel,onLostPointerCapture:cancel,onWheel:wheel}};
}
