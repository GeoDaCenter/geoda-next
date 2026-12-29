import type {LegacyRecord} from './types.ts';
import React,{useMemo,useState} from 'react';
import {perimeter} from './LisaLayers.tsx';
import {usePlotText} from './locale.tsx';

const defaults={outlines:true,boundary:false,background:null};
export function useLisaAppearance(shape: LegacyRecord,setShape: (value: {} | null) => void,status: LegacyRecord,setStatus: (value: {} | null) => void){
  const [options,update]=useState(defaults);
  function configure({shape,status,...style}: { shape: string; status: string; [attribute: string]: unknown }){
    if(shape!==undefined)setShape(shape);
    if(status!==undefined)setStatus(status);
    if(Object.keys(style).length)update(previous=>{
      const next={...previous,...style};
      if(style.outlines)next.boundary=false;
      if(style.boundary)next.outlines=false;
      return next;
    });
  }
  return {summary:{...options,shape,status},configure};
}

export function useLisaPerimeter(geo: LegacyRecord,appearance: LegacyRecord,z: number,enabled: boolean){
  const id=React.useId();
  const visible=enabled&&appearance.summary.boundary;
  const paths=geo.paths??geo.areas;
  return useMemo(()=>visible?perimeter(paths.flatMap((d: number,i: number)=>d?[[i,d]]:[]),[118,118,118],id,z):null,
    [visible,paths,z,id]);
}

export function MapColors({appearance:{summary:o,configure},edit,areas=true}: {
  appearance: LegacyRecord;
  edit?: () => void;
  areas?: boolean;
}){
  const t=usePlotText();
  return <>
    <label><input data-lisa-outlines="" type="checkbox" checked={o.outlines}
      onChange={e=>configure({outlines:e.target.checked})}/>{t('Outlines Visible')}</label>
    <label><input data-lisa-boundary-toggle="" type="checkbox" disabled={!areas||o.outlines} checked={!!o.boundary}
      onChange={e=>configure({boundary:e.target.checked})}/>{t('Show Map Boundary')}</label>
    {edit&&<button data-lisa-fill="" onClick={edit}>{t('Selectable Fill Color')}</button>}
    <label><input data-lisa-background="" type="color" value={o.background??'#ffffff'}
      onChange={e=>configure({background:e.target.value})}/>{t('Background Color')}</label>
    {edit&&<button data-reset-map-colors="" onClick={()=>configure(defaults)}>{t('Reset')}</button>}
  </>;
}
