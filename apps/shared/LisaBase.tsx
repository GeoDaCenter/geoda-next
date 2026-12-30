import type {LegacyRecord} from './types.ts';
import React,{useLayoutEffect,useMemo,useRef,useState} from 'react';
import {usePlotText} from './locale.tsx';
import {useWindowBase} from './WindowBase.tsx';
import basemap from '../../assets/icons/24x24/basemap.png';

export type LisaBaseGeo = {
  extent?: number[];
};

// Use the displayed SVG rectangle, including letterboxing, in Mercator radians.
// Increasing the camera zoom requests fresh tiles without moving any row centers.
export function useLisaBase(geo: LisaBaseGeo,camera: number[],epoch: number|string,query: import('./types.ts').RunModel,split: LegacyRecord | null | undefined | boolean,refresh: number,{settings,allowTiles}: {settings?:object; allowTiles?:boolean}={}){
  const t=usePlotText(),live=useRef<{query:import('./types.ts').RunModel}|null>(undefined),queue=useRef(Promise.resolve()),canvas=useRef<HTMLDivElement>(null);
  live.current={query};
  const [ratio,resize]=useState(584/370);
  useLayoutEffect(()=>{
    if(!canvas.current||split)return;
    const observer=new ResizeObserver(([{contentRect:{width,height}}])=>{
      if(width&&height)resize(width/height);
    });
    observer.observe(canvas.current);
    return ()=>observer.disconnect();
  },[split]);
  const [u,v,z]=camera;
  const [x,y,w,h]=geo.extent||[];
  const available=!split&&!!geo.extent;
  const viewport=useMemo(()=>{
    const width=Math.max(584,370*ratio)/z,height=Math.max(370,584/ratio)/z;
    const left=584*u-width/2,top=370*v-height/2;
    return {left,top,width,height,extent:[x+w*left/584,y+h*top/370,w*width/584,h*height/370]};
  },[x,y,w,h,u,v,z,ratio]);
  const base=useWindowBase({single:available,opts:settings as Parameters<typeof useWindowBase>[0]['opts'],state:{epoch,allowTiles:!!allowTiles},live,queue,refresh,viewportExtent:viewport.extent});
  if(!available)return {canvas,layer:undefined,opacity:undefined,button:undefined,prompt:undefined,connection:undefined,options:undefined};
  const {left,top,width,height}=viewport;
  const button=<button type="button" data-lisa-basemap="" aria-label={t('Base Map')} title={t('Base Map')}
    aria-pressed={base.options!.basemap!=='none'} aria-haspopup="dialog" onClick={base.open}>
    <img src={basemap} alt=""/>
  </button>;
  const layer=base.underlay&&<g data-lisa-background={base.summary} pointerEvents="none"
    transform={'translate('+left+' '+top+') scale('+width/620+' '+height/500+')'}>{base.underlay}</g>;
  function configure({basemap:source,online,...settings}: { basemap: string; online: LegacyRecord; [attribute: string]: unknown }){
    const {basemap:prior,...options}=base.options??{};
    base.apply?.(source==='none'?'background':'basemap',{source,...options,...settings});
  }
  return {...base,viewport,canvas,button,layer,configure};
}
