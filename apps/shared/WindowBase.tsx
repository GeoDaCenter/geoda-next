import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord} from './types.ts';
import React,{useEffect,useMemo,useState} from 'react';
import {usePlotText} from './locale.tsx';
import {mapLayout} from './geometry-layout.ts';
import {BasemapSettings} from './BasemapSettings.tsx';
import {OnlineMap,keyFor} from './onlineMap.tsx';
import {onlineThemes} from './view-state.ts';

type WindowBaseTiles = {
  palette: {water: number[]; land: number[]; river: number[]};
  land: number[][][][];
  transport: number[][];
  cities: [number[], string][];
  rivers: number[][][];
  roads: number[][][];
  borders: number[][][];
};

type WindowBaseOpts = {
  basemap: string;
  labels: boolean;
  rivers: boolean;
  monochrome: boolean;
  transparency: number;
};

export type WindowBaseState = {
  allowTiles: boolean;
  epoch: number | string;
};

type WindowBaseLive = {
  query: import('./types.ts').RunModel;
};

type WindowBaseStyle = Omit<WindowBaseOpts, 'basemap'> & {
  source: string;
  labels: boolean;
  rivers: boolean;
  monochrome: boolean;
  transparency: number;
};

type WindowBaseFrame = {
  image: CanvasImageSource;
  key: string;
  bounds: number[];
  url: string;
};

type WindowBaseBase = {
  source: string;
};


const rgb=(c: number[])=>'rgb('+c.join(',')+')';
const pos=([x,y]: number[])=>(x*620).toFixed(2)+','+(y*500).toFixed(2);
const path=(ring: number[][])=>'M'+ring.map(pos).join('L');
const Offline=React.memo(function Offline({tiles}: {tiles:WindowBaseTiles}){
  const {palette,land,rivers,roads,borders,cities,transport}=tiles;
  return <g data-local-base="" pointerEvents="none">
    <rect width={620} height={500} fill={rgb(palette.water)}/>
    <g fill={rgb(palette.land)} fillRule="evenodd">{land.map((p: number[][][],i: number)=>
      <path key={i} d={p.map((r: number[][])=>path(r)+'Z').join('')}/>)}</g>
    {[rivers,roads,borders].map((lines,i)=>lines?.length?
      <path key={i} d={lines.map(path).join('')} fill="none" stroke={rgb(i?transport[i-1]:palette.river)} strokeWidth=".8"/>:null)}
    <g fontSize="11" fill="#364352" stroke="white" strokeWidth="2" paintOrder="stroke">
      {cities.map(([[x,y],label]: [number[], string],i: number)=><text key={i} x={x*620} y={y*500}>{label}</text>)}
    </g>
  </g>;
});

export function useWindowBase({single,outline,workingOutline,opts,state,queue,live,viewportExtent,refresh,camera,ratio,overlays}: {
  single:boolean; outline?:LegacyRecord; workingOutline?:LegacyRecord; opts?:WindowBaseOpts; state:WindowBaseState; queue:React.RefObject<Promise<void>>;
  live:React.RefObject<WindowBaseLive | null | undefined>; viewportExtent?:number[]; refresh:number; camera?:number[]|null; ratio?:number|null; overlays?:boolean;
}){
  const t=usePlotText();
  const [style,setStyle]=useState<WindowBaseStyle>(()=>({
    source:opts?.basemap||'none',labels:opts?.labels??true,rivers:opts?.rivers??true,
    monochrome:opts?.monochrome??false,transparency:opts?.transparency??35
  }));
  const [dialog,show]=useState(false);
  const [allowed,allow]=useState(state.allowTiles===true);
  const [frame,receive]=useState<WindowBaseFrame | null>(null);
  const [answer,save]=useState<{project:typeof project; tiles?:WindowBaseTiles; frameBox?:typeof frameBox; error?:string}>();
  const {source,...rest}=style;
  const enabled=single&&source!=='none';
  const online=Object.hasOwn(onlineThemes,source);
  const projected=enabled||overlays;
  const scene=projected?outline:workingOutline??outline;
  const layout=useMemo(()=>viewportExtent?{extent:viewportExtent}:mapLayout(scene as Parameters<typeof mapLayout>[0],projected),[scene,projected,viewportExtent]);
  // In an independent map keep geometry in its original layout, but fetch
  // the basemap for the whole displayed rectangle, including wide margins.
  const frameBox=useMemo(()=>{
    if(!camera||!ratio||!enabled||!layout.extent)return null;
    const [u,v,z]=camera,[x,y,w,h]=layout.extent;
    const width=Math.max(620,500*ratio)/z,height=Math.max(500,620/ratio)/z;
    const left=620*u-width/2,top=500*v-height/2;
    return {left,top,width,height,extent:[x+w*left/620,y+h*top/500,w*width/620,h*height/500]};
  },[camera,ratio,layout,enabled]);
  const extent=frameBox?.extent??layout.extent;
  const project=useMemo(()=>{
    if(!single)return null;
    const [x,y,w,h]=extent||mapLayout(outline as Parameters<typeof mapLayout>[0],true).extent!,t=Math.PI/8;
    return {baseMap:enabled?style:null,background:enabled,coverage:enabled,
      mapLibreCoverage:x>=-t&&x+w<=t&&y>=-4*t&&y+h<=-t,
      layers:[{active:true,opacity:1}],mapExtent:extent,camera:[.5,.5,1]};
  },[single,outline,style,extent,enabled]);
  useEffect(()=>{
    // A provisional extent would publish a ready map before the window is measured.
    if(!enabled||camera&&!frameBox)return;
    let stale=false;
    queue.current=queue.current.then(async()=>{
      if(stale)return;
      try{
        const tiles=await live.current!.query({model:'statmap',method:'basemap',options:{extent,style}}) as WindowBaseTiles;
        if(!stale)save({project,tiles,frameBox});
      }catch(e){if(!stale)save({project,error:errorMessage(e)});}
    });
    return ()=>{stale=true};
  },[project]);
  if(!single)return {layout};
  const apply=(action: string,next: unknown)=>{
    const base=action==='basemap'?next as WindowBaseStyle:{...style,source:'none'} as WindowBaseBase;
    allow(Object.hasOwn(onlineThemes,base.source));
    setStyle(base as WindowBaseStyle);
  };
  const ready=enabled&&answer?.project===project;
  // During pan and resize keep the old tiles at their original coordinates.
  const previous=!ready&&frameBox&&answer?.project?.baseMap===style&&answer.frameBox;
  const tiles=(ready||previous)&&answer.tiles;
  const image=online&&allowed&&project&&frame?.key===keyFor(project)?frame:null;
  const [left,top,width,height]=image?.bounds||[];
  const prompt=<>
    {dialog&&project&&<BasemapSettings project={project} change={apply} close={()=>show(false)}/>}
    {ready&&answer.error&&<span role="alert">{answer.error}</span>}
  </>;
  const controls=<>
    <button type="button" className="map-settings" aria-haspopup="dialog" onClick={()=>show(true)}>{t('Basemap')}</button>
    {prompt}
  </>;
  const connection=online&&(!camera||frameBox)?<OnlineMap key={refresh} project={project!} epoch={state.epoch}
    local={{allowed,receive,connect:()=>allow(true)}}/>:null;
  const artwork=image||tiles?<svg width={620} height={500} overflow="hidden" pointerEvents="none">
    {image?<image href={image.url} x={left*620} y={top*500} width={width*620} height={height*500}
    pointerEvents="none" preserveAspectRatio="none"/>:<Offline tiles={tiles as WindowBaseTiles}/>}
  </svg>:null;
  const bounds=image?frameBox:previous||frameBox;
  const underlay=artwork&&bounds?<g data-map-background="" pointerEvents="none"
    transform={'translate('+bounds.left+' '+bounds.top+') scale('+bounds.width/620+' '+bounds.height/500+')'}>{artwork}</g>:artwork;
  return {layout,controls,underlay,connection,ready:!enabled||ready,
    prompt,open:()=>show(true),apply,tiles,image,
    opacity:underlay?1-style.transparency/100:1,
    summary:!enabled?'none':image?'online':!ready?'loading':answer.error?'unavailable':'offline',
    options:{basemap:source,...rest}};
}
