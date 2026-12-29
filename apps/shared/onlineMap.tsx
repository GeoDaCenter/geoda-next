import type {LegacyRecord} from './types.ts';
import React,{useEffect,useRef,useState} from 'react';
import {usePlotText} from './locale.tsx';
import {onlineThemes} from './mapCommands.mjs';

type OnlineMapFrame = LegacyRecord & {
  bounds: number[];
  image: CanvasImageSource;
  source: string;
  key: string;
  epoch: number | string;
};

type OnlineMapPoint = OnlineMapProject;

export type OnlineMapProject = LegacyRecord & {
  baseMap: {
    transparency: number;
    source: string;
    labels: boolean;
    rivers: boolean;
    monochrome: boolean;
  } | null;
  background: boolean;
  mapExtent?: number[];
  camera: number[];
};

type OnlineMapLocal = LegacyRecord & {
  allowed: boolean;
  receive: (
    frame: {key: string; bounds: number[]; image: HTMLCanvasElement; url: string} | null
  ) => void;
  connect: () => void;
};

type OnlineMapCamera = import('maplibre-gl').Map;


type OnlineMapMap = OnlineMapCamera;

type OnlineMapLayerItem = LegacyRecord & {
  type: string;
  'source-layer': string;
};


// One offline-by-default renderer per workspace. Only the style and tile
// requests leave the browser. Project paths, features and field values stay local.
const origin='https://tiles.openfreemap.org';
let engine: Promise<typeof import("maplibre-gl")> | null,frame: OnlineMapFrame | null,granted:number|string;
export function enableTiles(epoch: number|string){
  granted=epoch;
  window.dispatchEvent(new Event('geoda-tiles-enable'));
}
let frameId=0;
// Opacity affects the overlay only. Keep the existing tiles during live edits.
function tileStyle({transparency,...style}: { transparency: number; [attribute: string]: unknown }){return style}
const sourceFor=(p: OnlineMapPoint)=>p?.mapExtent&&p.background?JSON.stringify([p.mapExtent,tileStyle(p.baseMap!)]):'';
export function currentFrame(project: OnlineMapProject,preview=false){
  return frame && (preview ? frame.source===sourceFor(project) : frame.key===keyFor(project)) ? frame : null;
}
export const keyFor=(p: OnlineMapPoint)=>p?.mapExtent&&p.background?JSON.stringify([p.mapExtent,p.camera,tileStyle(p.baseMap!)]):'';
function load(){
  if(!engine)engine=new Promise((resolve,reject)=>{
    const path=window.geo||window.study?'../../dist/':'./';
    const script=document.createElement('script');
    script.src=path+'maplibre-gl-csp.js';
    script.onerror=()=>{engine=null;reject(Error('MapLibre unavailable'))};
    script.onload=()=>{
      const lib=window.maplibregl;
      lib.setWorkerUrl(new URL(path+'maplibre-gl-csp-worker.js',document.baseURI).href);
      lib.setWorkerCount(2);
      resolve(lib);
    };
    document.head.append(script);
  });
  return engine;
}

export function OnlineMap({project,epoch,redraw,local,viewport,producerOnly=false}: {
  project: OnlineMapProject;
  epoch: number|string;
  redraw?: () => void;
  local?: OnlineMapLocal;
  viewport?: number[] | null;
  producerOnly?: boolean;
}){
  const t=usePlotText();
  const source=project?.baseMap?.source;
  // Independent map windows never read or publish the main map's frame.
  const allowed=local?local.allowed:granted===epoch;
  const isolated=!!local;
  const receive=useRef<OnlineMapLocal['receive']>(undefined);
  receive.current=local?.receive;
  const active=!!(project?.background&&project?.mapExtent&&Object.hasOwn(onlineThemes,source!));
  const [attempt,retry]=useState(0),[state,status]=useState('offline');
  const [problem,describe]=useState('');
  const ref=useRef<HTMLDivElement>(null),camera=useRef<OnlineMapCamera | null>(undefined),render=useRef<() => void>(undefined);
  const key=keyFor(project);
  const [width,height,fitWidth]=viewport||[];
  // Include a border for dragging. Respect the native PNG bridge's 3072px
  // texture limit at pixelRatio 2, without changing the projection aspect.
  const sized=!isolated && width>0 && height>0 && fitWidth>0;
  const resolution=sized?Math.min(1,1536/(width*2),1536/(height*2)):1;
  const frameWidth=sized?Math.ceil(width*2*resolution):window.geo?1200:600;
  const frameHeight=sized?Math.ceil(height*2*resolution):600;
  render.current=redraw;
  const request=()=>retry(n=>n+1);
  useEffect(()=>{
    if(!isolated)window.addEventListener('geoda-tiles-enable',request);
    window.addEventListener('online',request);
    if(!isolated)window.addEventListener('geoda-refresh-map',request);
    const refresh=(e: Event)=>{if(!isolated&&(e as CustomEvent<string>).detail==='refresh')request()};
    window.addEventListener('geoda-map-options',refresh);
    return ()=>{
      window.removeEventListener('geoda-tiles-enable',request);
      window.removeEventListener('online',request);
      window.removeEventListener('geoda-refresh-map',request);
      window.removeEventListener('geoda-map-options',refresh);
    };
  },[]);
  useEffect(()=>{
    if(isolated)receive.current!(null);
    else if(frame && (!allowed || !active || frame.epoch!==epoch || !currentFrame(project,true))){
      frame=null;render.current?.();
    }
    if(!active || !allowed){status('offline');return;}
    let canceled=false,map: OnlineMapMap,timer: ReturnType<typeof setTimeout>;
    const [ox,oy,w,h]=project.mapExtent!;
    const [u,v,z]=project.camera;
    const tau=2*Math.PI;
    const pixelsPerRadian=sized?fitWidth*resolution/w:(window.geo?340:470)/Math.max(w,h);
    const zoom=Math.max(0,Math.min(18,Math.log2(pixelsPerRadian*z*tau/512)));
    const center:[number,number]=[(ox+w*u)*360/tau,Math.atan(Math.sinh(-oy-h*v))*360/tau];
    status('loading');
    function fallback(e?: unknown){
      if(!canceled){status('fallback');describe((e as Error | undefined)?.message||'timeout');console.warn('MapLibre',(e as Error | undefined)?.message||'Tiles unavailable');}
    }
    async function draw(){
      try{
        if(!navigator.onLine)throw Error('Offline');
        const gl=await load();
        if(canceled)return;
        if(!camera.current){
          const style=await fetch(origin+'/styles/'+source,{signal:abort.signal,credentials:'omit',referrerPolicy:'no-referrer'});
          if(!style.ok)throw Error('Style '+style.status);
          const spec=await style.json();
          if(canceled)return;
          spec.layers=spec.layers.filter((l: OnlineMapLayerItem)=>(project.baseMap!.labels||l.type!=='symbol')&&
            (project.baseMap!.rivers||l['source-layer']!=='waterway'));
          map=new gl.Map({container:ref.current!,style:spec,center,zoom,interactive:false,attributionControl:false,
            pixelRatio:2,fadeDuration:0,canvasContextAttributes:{preserveDrawingBuffer:true},
            transformRequest:(url: string)=>{
              if(new URL(url).origin!==origin)throw Error('Unexpected map source');
              // MapLibre's type omits the Fetch 'omit' value. Keep it on the
              // actual request and expose the shared fields to MapLibre.
              const request={url,credentials:'omit',referrerPolicy:'no-referrer'} as const;
              return request as Pick<typeof request,'url'|'referrerPolicy'>;
            }});
          camera.current=map;
        }else{
          map=camera.current;
          map.resize();
          map.jumpTo({center,zoom});
        }
        map.on('error',failed);
        map.once('idle',finish);
        map.triggerRepaint();
      }catch(e){fallback(e)}
    }
    let error:unknown;
    const failed=(e:{error:Error})=>{error=e.error};
    async function finish(){
      if(canceled)return;
      clearTimeout(timer);
      try{
        if(error||!map.isSourceLoaded('openmaptiles')){fallback(error);return;}
        const canvas=map.getCanvas(),image=document.createElement('canvas');
        image.width=canvas.width;image.height=canvas.height;
        const ctx=image.getContext('2d')!;
        if(project.baseMap!.monochrome)ctx.filter='grayscale(1)';
        ctx.drawImage(canvas,0,0);
        // Use the actual camera. MapLibre can constrain its center near the poles.
        const c=map.getCenter(),scale=tau/(512*2**map.getZoom());
        const width=ref.current!.clientWidth*scale,height=ref.current!.clientHeight*scale;
        const bounds=[(c.lng*tau/360-width/2-ox)/w,(-Math.asinh(Math.tan(c.lat*tau/360))-height/2-oy)/h,width/w,height/h];
        if(window.geo&&!isolated){
          const blob=await new Promise<Blob | null>(resolve=>image.toBlob(resolve));
      if(!blob)throw Error('Map image unavailable');
          const bytes=new Uint8Array(await blob.arrayBuffer());
          if(canceled)return;
          window.geo.mapFrame(epoch,source,project.camera,bounds,bytes);
        }
        if(isolated)receive.current!({key,bounds,image,url:image.toDataURL()});
        else frame={key,bounds,image,epoch,source:sourceFor(project),id:++frameId};
        status('ready');
        render.current?.();
      }catch(e){fallback(e)}
    }
    const abort=new AbortController();
    const start=setTimeout(draw,200);
    timer=setTimeout(()=>fallback(),20000);
    return ()=>{
      canceled=true;abort.abort();clearTimeout(start);clearTimeout(timer);
      map?.off('idle',finish);map?.off('error',failed);
    };
  },[key,epoch,attempt,allowed,isolated,width,height,fitWidth]);
  useEffect(()=>()=>{camera.current?.remove();camera.current=null;},
    [active,epoch,source,project?.baseMap?.labels,project?.baseMap?.rivers,attempt]);
  if(!active)return null;
  return <>
    <div ref={ref} aria-hidden="true" style={{position:'fixed',top:0,left:-2600,width:frameWidth,height:frameHeight,pointerEvents:'none',visibility:'hidden'}}/>
    {producerOnly?<output hidden data-online-map={state} data-source={source} title={state==='fallback'?problem:''}>
      {state==='fallback'?'Natural Earth':null}</output>:<div data-online-map={isolated?undefined:state} data-window-tiles={isolated?state:undefined} title={state==='fallback'?problem:''} data-source={source} style={{...(isolated&&{flex:'none',height:28,boxSizing:'border-box',whiteSpace:'nowrap',overflow:'auto'}),font:'11px system-ui',color:'#385266',padding:'3px 8px',background:'#f7fafc',WebkitAppRegion:'no-drag'}}>
      {state==='ready'||(state==='loading'&&!isolated&&allowed&&currentFrame(project,true))?'OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors':
        state==='loading'?t('Loading tiles')+' '+t(onlineThemes[source as keyof typeof onlineThemes])+' · Natural Earth':<>
        Natural Earth · {t(state==='offline'?'online tiles paused':'tiles unavailable')}{' '}
        <button type="button" style={{display:'inline',padding:1,width:'auto',color:'#00686a'}} onClick={()=>local?(allowed?request():local.connect()):enableTiles(epoch)}>
          {t(state==='offline'?'Connect to OpenFreeMap':'Retry')}</button></>}
    </div>}
  </>;
}
