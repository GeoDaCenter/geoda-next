import type {LegacyRecord, SelectSlots, RunModel} from './types.ts';
import React,{useEffect,useState} from 'react';
import {useSvgNavigation} from './CartogramNavigation.tsx';
import {useLisaBase} from './LisaBase.tsx';
import {useLisaLayers} from './LisaLayers.tsx';

export function MapViewport({children,settings,allowTiles,onNavigation,geo,epoch,owner,run,warn,keys,selected,onSelect,images,ready=true}: {
  children: (viewport: LegacyRecord) => React.ReactNode;
  settings?: LegacyRecord;
  allowTiles?: boolean;
  onNavigation?: (value: LegacyRecord) => void;
  geo: LegacyRecord;
  epoch: number;
  owner: string;
  run: RunModel;
  warn: LegacyRecord;
  keys: string[];
  selected: number[];
  onSelect: SelectSlots;
  images: LegacyRecord;
  ready?: boolean;
}){
  const [camera,setCamera]=useState(settings?.camera??[.5,.5,1]);
  const [redraw,refresh]=useState(0);
  const stack=useLisaLayers({geo},{epoch,run,warn},camera[2]);
  const base=useLisaBase(geo,camera,epoch,run,false,redraw,{settings,allowTiles});
  const style=JSON.stringify(base.options);
  useEffect(()=>{onNavigation?.({camera,...base.options})},[camera,style,onNavigation]);
  const nav=useSvgNavigation(camera,setCamera,owner,()=>{
    const marked=new Set(selected);
    onSelect(keys.flatMap((_: unknown,i: number)=>marked.has(i)?[]:[i]),'replace');
  },()=>refresh(n=>n+1),584,370,'Map tools',true,{basemap:base.button,layers:stack.buttons});
  const capture={id:epoch+'/'+owner,images,camera,setCamera,base,stack,ready};
  return <>
    {nav.toolbar}{base.prompt}{base.connection}
    {children({nav,base,stack,redraw,capture})}
  </>;
}
