import type {LegacyRecord} from './types.ts';
// Same order and icons as GeoDa's rc/toolbar.xrc / ToolBar_MAP.
import React,{useEffect,useState} from 'react';
import {mapPan} from './panShortcut.ts';
import {baseMenu,baseChoice} from './baseMenu.ts';
import {BasemapSettings} from './BasemapSettings.tsx';
import {usePlotText} from './locale.tsx';
import select from '../../assets/icons/24x24/select.png';
import invert from '../../assets/icons/24x24/invert-selection.png';
import add from '../../assets/icons/24x24/add-layer.png';
import layers from '../../assets/icons/24x24/layers.png';
import zoomIn from '../../assets/icons/24x24/zoom-in.png';
import zoomOut from '../../assets/icons/24x24/zoom-out.png';
import pan from '../../assets/icons/24x24/pan.png';
import fit from '../../assets/icons/24x24/fit.png';
import basemap from '../../assets/icons/24x24/basemap.png';
import refresh from '../../assets/icons/24x24/refresh.png';

type MapToolbarProject = React.ComponentProps<typeof BasemapSettings>['project'] & {
  layers: MapToolbarLayerItem[];
  mapTool: string;
  camera: number[];
  coverage: boolean;
  background: boolean;
  mapSelectable: boolean;
  mapOpacity: number;
};

type MapToolbarLayerItem = LegacyRecord & {
  epsg: number;
  active: boolean;
};

type MapToolbarItem = LegacyRecord & {
  submenu?: MapToolbarItem[];
  type?: string;
  label?: string;
  id?: string;
  enabled?: boolean;
  checked?: boolean;
  click?: React.MouseEventHandler<HTMLButtonElement>;
};

type MapToolEvent = CustomEvent<string>;


export function MapTools({project,counts,onAdd,onInvert,settings,change,open}: {
  project: MapToolbarProject;
  counts:{related:number}[];
  onAdd: () => void;
  onInvert: () => void;
  settings: () => void;
  change: (action: string, value: unknown) => void;
  open: () => void;
}){
  const t=usePlotText();
  const {mapTool='select',camera,coverage,background}=project;
  const spatial=project.layers.some((l: MapToolbarLayerItem)=>l.epsg);
  const active=project.layers.find((l: MapToolbarLayerItem)=>l.active);
  const disabled=!(project.mapSelectable??(active?.epsg&&active.visible&&(project.mapOpacity??active.opacity)));
  const [base,setBase]=useState<boolean | string>(false);
  const popup=React.useRef<HTMLDivElement>(null);
  const choose=(id: string)=>{
    popup.current?.hidePopover();
    if(id==='config'||id==='transparency')return setBase(id);
    const {action,value}=baseChoice(project,id);
    change(action,value);
  };
  const showMenu=(e: React.MouseEvent<HTMLElement | SVGElement>)=>{
    const anchor=e.currentTarget.getBoundingClientRect(),el=popup.current!;
    el.showPopover();
    el.style.left=Math.max(4,Math.min(anchor.left,innerWidth-el.offsetWidth-6))+'px';
    el.style.top=Math.max(4,Math.min(anchor.bottom+2,innerHeight-el.offsetHeight-6))+'px';
    el.querySelector('button')?.focus();
  };
  const entry=(item: MapToolbarItem):React.ReactNode=>item.type==='separator'?<hr key="sources"/>:
    item.submenu?<div key={item.label}><strong>{item.label}</strong>{item.submenu.map(entry)}</div>:
    <button type="button" key={item.id} id={item.id} disabled={!item.enabled}
      aria-pressed={item.checked} onClick={item.click}>{item.label}</button>;
  useEffect(()=>{
    const open=(e: MapToolEvent)=>{
      if(spatial&&['baseOptions','transparency'].includes(e.detail))setBase(e.detail);
    };
    window.addEventListener('geoda-map-options',open);
    return ()=>window.removeEventListener('geoda-map-options',open);
  },[spatial]);
  function tool(id: string,icon: string,title: string,action: React.MouseEventHandler<HTMLButtonElement>,blocked: boolean,pressed?: boolean,text?: React.ReactNode){
    return <button type="button" id={'layer-'+id}
      aria-label={t(title)} title={id==='pan'?t('Pan')+' · '+t(mapPan.tip):t(
        id==='zoomIn'?'Zoom In · Drag a rectangle, or hold Shift to zoom out':
        id==='zoomOut'?'Zoom Out · Click to halve the scale around the view center':title)} disabled={!!blocked} aria-pressed={pressed}
      onClick={action}><img alt="" src={icon}/>{text}</button>
  }
  const mode=(id: string,icon: string,title: string)=>tool(id,icon,title,()=>change('maptool',id),id!=='select'&&disabled,mapTool===id);
  return <div className="map-tools" data-camera={JSON.stringify(camera)} data-tool={mapTool}
      role="toolbar" aria-label={t('Map toolbar')} data-opacity={project.mapOpacity??active?.opacity}>
    <style>{`
      .gda-layers .map-tools {display:flex;align-items:center;gap:2px;flex-shrink:0}
      .gda-layers .map-tools button,.gda-layers .map-tools label {position:relative;padding:1px;
        width:auto;min-width:28px;height:27px;box-sizing:border-box;cursor:pointer;
        display:flex;align-items:center;justify-content:center;border-radius:5px;
        border:1px solid transparent;background:none;color:#205776}
      [data-appearance="dark"] .gda-layers .map-tools img {filter:contrast(.72) brightness(1.45)}
      .gda-layers .map-tools img {width:22px;height:22px;margin:0}
      #base-choices{inset:auto;margin:0;border-radius:7px;border:1px solid #94a8ba;padding:5px;
        width:min(265px,90vw);max-height:90vh;overflow:auto;background:Canvas;color:CanvasText;
        box-shadow:0 6px 18px #132e4630;-webkit-app-region:no-drag}
      #base-choices button{display:block;text-align:left;color:inherit;background:transparent;
        font:13px system-ui;width:100%;padding:3px 8px 3px 24px;border:0;height:27px}
      #base-choices button[aria-pressed=true]::before{content:'✓';position:absolute;left:7px}
      #base-choices button:enabled:is(:hover,:focus-visible),#base-choices button[aria-pressed=true]{background:#147b7929;color:inherit}
      #base-choices strong{display:block;margin:6px 8px 2px;font-size:11px;opacity:.78}
      #base-choices hr{height:1px;margin:3px;width:auto}
      .gda-layers .map-tools hr {width:1px;height:18px;border:none;background:#b7c6ce;margin:0 4px}
      .gda-layers .map-tools button[aria-pressed=true],.gda-layers .map-tools label:has(input:checked){
        background:#d9f1ed;color:#086c66;border-color:#648f91}
      .gda-layers .map-tools button:disabled,.gda-layers .map-tools label:has(input:disabled){
        opacity:.48;cursor:default}
      .gda-layers .map-tools label:focus-within{outline:2px solid #007a78}
      .gda-layers .map-tools #layer-background {width:13px;height:13px;flex-shrink:0}
    `}</style>
    {mode('select',select,'Select')}
    {tool('invert',invert,'Invert Select',onInvert,!onInvert)}
    {tool('add',add,'Add Map Layer',onAdd,project.layers.length>=20)}
    {tool('settings',layers,'Map Layer Settings',settings,false,undefined,
      counts?.length?' · '+counts.reduce((n,c)=>n+c.related,0)+' linked':null)}
    <hr/>
    {mode('zoomIn',zoomIn,'Zoom In')}
    {mode('zoomOut',zoomOut,'Zoom Out')}
    {mode('pan',pan,'Pan')}
    {tool('fit',fit,'Full Extent',()=>change('camera',[.5,.5,1]),!spatial)}
    <hr/>
    {tool('base-options',basemap,'Base Map',showMenu,!spatial,!!(coverage&&background))}
    <div id="base-choices" popover="auto" ref={popup} aria-label={t('Base Map')}>{baseMenu(project,choose,t).map(entry)}</div>
    {coverage&&<input type="checkbox" id="layer-background" aria-label={t('Show base map')}
      checked={!!background} title={t('Show base map')} onChange={e=>change('background',e.target.checked)}/>}
    {base&&spatial&&<BasemapSettings live={base==='transparency'} {...{project,change}} close={()=>setBase(false)}/>}
    {tool('refresh',refresh,'Refresh',()=>{window.dispatchEvent(new Event('geoda-refresh-map'));change('refresh',null)},!spatial)}
  </div>;
}
