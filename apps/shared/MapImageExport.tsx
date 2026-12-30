import type {OnlineMapProject} from './onlineMap.tsx';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord} from './types.ts';
import React,{useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {dimensions,sceneImage,svg,uri,placeLegend,legendBox,encodeImage} from './map-image.ts';
import {ink,mapStyle,legendLabel,copyPng} from './MapLegend.tsx';
import {compactLegend} from './Theme.tsx';
import {currentFrame} from './onlineMap.tsx';
import {legendOrder} from './legend-order.ts';

type MapImageExportTheme = import('./MapLegend.tsx').MapLegendTheme;

type MapImageExportMapItem = {
  count: number;
  label: string;
};

type MapImageEvent = CustomEvent<string>;

type MapImageExportScene = import('./map-image.ts').ImageSnapshot & {
  name: string;
  project: OnlineMapProject;
  theme: MapImageExportTheme;
};

type MapImageExportDrag = {
  id: number;
  x: number;
  y: number;
  px: number;
  py: number;
  w: number;
  h: number;
};

const defaults={width:1800,height:1200,dpi:300,x:.035,y:.04,show:true,opacity:.92,scale:1};
function legendFor(theme: MapImageExportTheme){
  const style={background:"#ffffff",...mapStyle(theme)},auto=compactLegend(theme.legend);
  const order=legendOrder(theme);
  const labels=order.map((i: number)=>theme.legend[i]).map((c: MapImageExportMapItem)=>legendLabel(theme,c.label,auto)+' ('+c.count.toLocaleString('en-US')+')');
  return legendBox(theme,{...style,colors:order.map((i: number)=>style.colors[i]),categoryOutlines:order.map((i: number)=>style.categoryOutlines?.[i])},labels,ink(style.background));
}
export function MapImageExport({request,epoch}: { request: () => Promise<LegacyRecord>; epoch: number|string }){
  const [view,setView]=useState<LegacyRecord | null>(null);
  const present=(view: LegacyRecord)=>window.geo?.imageDialog?window.geo.imageDialog(epoch,view):setView(view);
  useEffect(()=>{
    let closed=false;
    const launch=async (e: MapImageEvent)=>{
      if(!['saveImage','copyImage'].includes(e.detail))return;
      try{
        const pending=request().then(value=>{
          const scene=value as MapImageExportScene;
          const frame=currentFrame(scene.project);
          if(frame){
            const [x,y,w,h]=frame.bounds;
            scene.online={bounds:[x,y,w,h],png:(frame.image as HTMLCanvasElement).toDataURL()};
          }
          return scene;
        });
        if(e.detail==='copyImage'){
          await copyPng(pending.then((scene: MapImageExportScene)=>encodeImage(sceneImage(scene,defaults.width,defaults.height),
            legendFor(scene.theme),defaults,'png')));
        }else{
          const scene=await pending;
          if(!closed)present({scene});
        }
      }catch(err){if(!closed)present({error:errorMessage(err)})}
    };
    window.addEventListener('geoda-map-options',launch);
    return ()=>{closed=true;window.removeEventListener('geoda-map-options',launch)};
  },[epoch]);
  return view?<ImageDialog {...view} epoch={epoch} close={()=>setView(null)}/>:null;
}

export function ImageDialog({scene,error,epoch,close}: {
  scene?: MapImageExportScene;
  error?: string;
  epoch: number|string;
  close: () => void;
}){
  const dialog=useRef<HTMLDialogElement>(null),drag=useRef<MapImageExportDrag | null>(undefined);
  const [o,edit]=useState(defaults),[format,choose]=useState('png');
  const [busy,wait]=useState(false),[message,notify]=useState(error);
  const update=(next: LegacyRecord)=>{edit(prev=>({...prev,...next}));notify('')};
  const valid=!!scene&&dimensions(o);
  const body=useMemo(()=>valid?sceneImage(scene,o.width,o.height):'',[scene,valid,o.width,o.height]);
  const legend=useMemo(()=>scene&&legendFor(scene.theme),[scene]);
  const preview=useMemo(()=>valid&&uri(svg(o.width,o.height,body)),[valid,body,o.width,o.height]);
  const label=useMemo(()=>legend&&uri(svg(legend.width,legend.height,legend.body)),[legend]);
  const place=valid&&legend&&placeLegend(legend,o);
  useLayoutEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>{el.close();};
  },[]);
  const name=scene?.name?.replace(/[/\\:\x00-\x1F]/g,'_').replace(/^\.+/,'').slice(0,40)||'Map';
  async function save(copy: boolean){
    if(!valid||busy||!legend)return;
    wait(true);notify('');
    try{
      const promise=encodeImage(body,legend,o,copy?'png':format);
      if(copy){await copyPng(promise);notify('Image copied.');return}
      const blob=await promise;
      if(window.geo?.saveImage){
        notify(await window.geo.saveImage({epoch,name,extension:format,bytes:new Uint8Array(await blob.arrayBuffer())}));
      }else{
        const a=document.createElement('a');
        a.download=name+'.'+format;
        a.href=URL.createObjectURL(blob);
        a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),30000);
        notify('Download requested for '+a.download);
      }
    }catch(e){notify(errorMessage(e))}
    finally{wait(false)}
  }
  const limit=(v: number)=>Math.max(0,Math.min(1,v));
  function move(e: React.PointerEvent<HTMLElement | SVGElement>){
    if(!drag.current||e.pointerId!==drag.current.id)return;
    const {x,y,px,py,w,h}=drag.current;
    update({x:limit(x+(e.clientX-px)/w),y:limit(y+(e.clientY-py)/h)});
  }
  const number=(id: string,title: string,min: number,max: number)=><label>{title}<input id={'map-image-'+id} type="number" min={min} max={max}
    value={o[id as Exclude<keyof typeof o,'show'>]||''} onChange={e=>update({[id]:e.target.valueAsNumber})}/></label>;
  return <dialog ref={dialog} id="map-image" aria-labelledby="map-image-title" onCancel={e=>busy?e.preventDefault():close()}>
    <style>{`
      #map-image {padding:18px;max-height:95vh;width:min(790px,95vw);max-width:none;
        border:1px solid #b5c7d9;border-radius:12px;box-shadow:0 14px 48px #132e4630;
        background:white;white-space:normal;color:#203b55;font:500 13px system-ui;
        box-sizing:border-box;-webkit-app-region:no-drag}
      #map-image::backdrop {background:#1b344b33}
      #map-image h2 {font:650 17px system-ui;margin:0 0 12px;color:#174475}
      #map-image .mi-grid {display:grid;grid-template-columns:1fr 205px;gap:14px}
      #map-image .mi-page {display:grid;place-items:center;overflow:hidden;background:#e9eff5;border:1px solid #c7d6db;border-radius:6px}
      #map-image .mi-art {position:relative;line-height:0;box-shadow:0 3px 14px #6589a344}
      #map-image .mi-art img {display:block;height:auto;width:100%;margin:0}
      #map-image fieldset {display:grid;gap:8px;min-width:0;border:none;margin:0;padding:0}
      #map-image label {display:flex;align-items:center;justify-content:space-between;gap:5px}
      #map-image input[type=number],#map-image select {width:92px;height:27px;border:1px solid #bccfdb;box-sizing:border-box;
        font:inherit;color:inherit;background:white;border-radius:5px;padding:3px 6px}
      #map-image input[type=range] {width:94px;accent-color:#087773}
      #map-image .mi-row {display:flex;justify-content:flex-end;align-items:center;gap:7px;flex-wrap:wrap;margin-top:14px}
      #map-image .mi-row span {margin-right:auto;font-size:12px;max-width:340px;overflow-wrap:anywhere}
      #map-image button {font:inherit;display:block;width:auto;height:auto;padding:6px 12px;cursor:pointer;
        background:#f1f7fa;color:#205776;border:1px solid #bdcfdc;border-radius:6px}
      #map-image button:disabled {opacity:.5}
      #map-image #map-image-save {background:#00746f;color:#fff}
      #map-image #map-image-legend {position:absolute;padding:0;cursor:move;touch-action:none;user-select:none;border:0}
      #map-image #map-image-legend:focus-visible {outline:2px solid #00746f}
      @media(max-width:630px){#map-image .mi-grid{grid-template-columns:1fr}}
    `}</style>
    <h2 id="map-image-title">Save Image As{scene?' · '+scene.name:''}</h2>
    {scene&&<div className="mi-grid">
      <div className="mi-page">
        {valid?<div className="mi-art" style={{width:'min(100%, '+(365*o.width/o.height)+'px)'}}>
          <img id="map-image-art" alt="Map preview" src={preview||undefined}/>
          {o.show&&place&&<button id="map-image-legend" type="button" aria-label="Move legend" disabled={busy}
            style={{left:100*place.left/o.width+'%',top:100*place.top/o.height+'%',opacity:o.opacity,
              width:100*place.w/o.width+'%'}}
            onPointerDown={e=>{
              const el=e.currentTarget;
              const parent=el.parentElement!.getBoundingClientRect(),rect=el.getBoundingClientRect();
              drag.current={id:e.pointerId,x:o.x,y:o.y,px:e.clientX,py:e.clientY,
                w:Math.max(1,parent.width-rect.width),h:Math.max(1,parent.height-rect.height)};
              if(e.isTrusted)el.setPointerCapture(e.pointerId);
            }} onPointerMove={move} onPointerUp={e=>{move(e);drag.current=null}}
            onLostPointerCapture={()=>{drag.current=null}} onPointerCancel={()=>{drag.current=null}}
            onKeyDown={e=>{
              const delta={ArrowLeft:[-.025,0],ArrowRight:[.025,0],ArrowUp:[0,-.025],ArrowDown:[0,.025]}[e.key];
              if(delta){e.preventDefault();update({x:limit(o.x+delta[0]),y:limit(o.y+delta[1])})}
            }}><img src={label} alt="Legend" draggable="false"/></button>}
        </div>:<p>Use 100–10,000 px, at most 25 megapixels, and 36–2,400 DPI.</p>}
      </div>
      <fieldset disabled={busy}>
        <label>Format<select id="map-image-format" value={format} onChange={e=>{notify('');choose(e.target.value)}}>
          {['png','bmp','svg'].map(ext=><option value={ext} key={ext}>{ext.toUpperCase()}</option>)}
        </select></label>
        {number('width','Width (px)',100,10000)}
        {number('height','Height (px)',100,10000)}
        {number('dpi','Resolution (dpi)',36,2400)}
        <label>Show legend<input id="map-image-show" type="checkbox" checked={o.show} onChange={e=>update({show:e.target.checked})}/></label>
        <label>Legend size<input id="map-image-scale" type="range" min=".2" max="2" step=".01" disabled={!o.show}
          value={o.scale} onChange={e=>update({scale:e.target.valueAsNumber})}/></label>
        <label>Opacity<input id="map-image-opacity" type="range" min="0" max="1" step=".01" disabled={!o.show}
          value={o.opacity} onChange={e=>update({opacity:e.target.valueAsNumber})}/></label>
        <button type="button" id="map-image-position" disabled={!o.show} onClick={()=>update({x:.96,y:.96})}>Bottom right</button>
        <small>Drag the legend or move it with arrow keys.</small>
      </fieldset>
    </div>}
    <div className="mi-row">
      <span role="status" id="map-image-result">{message}</span>
      <button type="button" id="map-image-close" disabled={busy} onClick={close}>Close</button>
      {scene&&<>
        <button type="button" id="map-image-copy" disabled={!valid||busy} onClick={()=>save(true)}>Copy Image</button>
        <button type="button" id="map-image-save" disabled={!valid||busy} onClick={()=>save(false)}>Save</button>
      </>}
    </div>
  </dialog>;
}
