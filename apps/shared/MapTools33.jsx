// Same order and icons as GeoDa's rc/toolbar.xrc / ToolBar_MAP.
import React,{useEffect,useState} from 'react';
import {BaseMap36} from './BaseMap36.jsx';
import select from '../../assets/icons/24x24/28.png';
import invert from '../../assets/icons/24x24/29.png';
import add from '../../assets/icons/24x24/39.png';
import layers from '../../assets/icons/24x24/40.png';
import zoomIn from '../../assets/icons/24x24/30.png';
import zoomOut from '../../assets/icons/24x24/31.png';
import pan from '../../assets/icons/24x24/32.png';
import fit from '../../assets/icons/24x24/33.png';
import basemap from '../../assets/icons/24x24/34.png';
import refresh from '../../assets/icons/24x24/36.png';

export function MapTools({project,counts,onAdd,onInvert,settings,change,theme,open}){
  const {mapTool='select',camera,coverage,background}=project;
  const spatial=project.layers.some(l=>l.epsg);
  const active=project.layers.find(l=>l.active);
  const disabled=!active?.epsg||!active.visible||!(project.mapOpacity??active.opacity);
  const [base,setBase]=useState(false);
  useEffect(()=>{
    const open=e=>{if(e.detail==='baseOptions'&&spatial)setBase(true)};
    window.addEventListener('geoda-map-options',open);
    return ()=>window.removeEventListener('geoda-map-options',open);
  },[spatial]);
  function tool(id,icon,title,action,blocked,pressed,text){
    return <button type="button" id={'layer-'+id}
      aria-label={title} title={id==='pan'?'Pan · Drag, or hold Space and drag from Select':title} disabled={!!blocked} aria-pressed={pressed}
      onClick={action}><img alt="" src={icon}/>{text}</button>
  }
  const mode=(id,icon,title)=>tool(id,icon,title,()=>change('maptool',id),id!=='select'&&disabled,mapTool===id);
  return <div className="map-tools" data-camera={JSON.stringify(camera)} data-tool={mapTool}
      role="toolbar" aria-label="Map toolbar" data-opacity={project.mapOpacity??active?.opacity}>
    <style>{`
      .gda-layers .map-tools {display:flex;align-items:center;gap:2px;flex-shrink:0}
      .gda-layers .map-tools button,.gda-layers .map-tools label {position:relative;padding:1px;
        width:auto;min-width:28px;height:27px;box-sizing:border-box;cursor:pointer;
        display:flex;align-items:center;justify-content:center;border-radius:5px;
        border:1px solid transparent;background:none;color:#205776}
      .gda-layers .map-tools img {width:22px;height:22px;margin:0}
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
    {tool('settings',layers,'Map Layer Settings',project.layers.length>1?settings:open,false,undefined,
      counts?.length?' · '+counts.reduce((n,c)=>n+c.related,0)+' linked':null)}
    <hr/>
    {mode('zoomIn',zoomIn,'Zoom In')}
    {mode('zoomOut',zoomOut,'Zoom Out')}
    {mode('pan',pan,'Pan')}
    {tool('fit',fit,'Full Extent',()=>change('camera',[.5,.5,1]),!spatial)}
    <hr/>
    {tool('base-options',basemap,'Base Map',()=>setBase(true),!spatial,!!(coverage&&background))}
    {coverage&&<input type="checkbox" id="layer-background" aria-label="Show base map"
      checked={!!background} title="Show base map" onChange={e=>change('background',e.target.checked)}/>}
    {base&&spatial&&<BaseMap36 {...{project,change}} close={()=>setBase(false)}/>}
    {tool('refresh',refresh,'Refresh',()=>{window.dispatchEvent(new Event('geoda-refresh-map'));change('camera',camera)},!spatial)}
    <button type="button" id="layer-palette" disabled={!window.geo&&disabled} title="Color palette" aria-label="Color palette"
      onClick={()=>window.dispatchEvent(new CustomEvent('geoda-map-options',{detail:'legendOptions'}))}>
      <span style={{display:'flex',width:32,height:15,overflow:'hidden',borderRadius:3}}>
        {theme.legend.slice(0,10).map(({color},i)=><span key={i} style={{flex:1,background:color}}/>)}
      </span>
    </button>
  </div>;
}
