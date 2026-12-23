import React,{useMemo,useState} from 'react';
import {perimeter} from './LisaLayers.jsx';
import {usePlotText} from './locale.jsx';

const defaults={outlines:true,boundary:false,background:null};
export function useLisaAppearance(shape,setShape,status,setStatus){
  const [options,update]=useState(defaults);
  function configure({shape,status,...style}){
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

export function useLisaPerimeter(geo,appearance,z,enabled){
  const id=React.useId();
  const visible=enabled&&appearance.summary.boundary;
  const paths=geo.paths??geo.areas;
  return useMemo(()=>visible?perimeter(paths.flatMap((d,i)=>d?[[i,d]]:[]),[118,118,118],id,z):null,
    [visible,paths,z,id]);
}

export function MapColors({appearance:{summary:o,configure},edit,areas=true}){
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
