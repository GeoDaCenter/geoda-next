import React,{useEffect,useMemo,useState} from 'react';
import {usePlotText} from './locale.jsx';
import {mapLayout} from './geometry18.mjs';
import {BaseMap36} from './BaseMap36.jsx';
import {OnlineMap,keyFor} from './onlineMap.jsx';
import {onlineThemes} from './view-state.cjs';

const rgb=c=>'rgb('+c.join(',')+')';
const pos=([x,y])=>(x*620).toFixed(2)+','+(y*500).toFixed(2);
const path=ring=>'M'+ring.map(pos).join('L');
const Offline=React.memo(function Offline({tiles}){
  const {palette,land,rivers,roads,borders,cities,transport}=tiles;
  return <g data-local-base="" pointerEvents="none">
    <rect width={620} height={500} fill={rgb(palette.water)}/>
    <g fill={rgb(palette.land)} fillRule="evenodd">{land.map((p,i)=>
      <path key={i} d={p.map(r=>path(r)+'Z').join('')}/>)}</g>
    {[rivers,roads,borders].map((lines,i)=>lines?.length?
      <path key={i} d={lines.map(path).join('')} fill="none" stroke={rgb(i?transport[i-1]:palette.river)} strokeWidth=".8"/>:null)}
    <g fontSize="11" fill="#364352" stroke="white" strokeWidth="2" paintOrder="stroke">
      {cities.map(([[x,y],label],i)=><text key={i} x={x*620} y={y*500}>{label}</text>)}
    </g>
  </g>;
});

export function useWindowBase({single,outline,opts,state,queue,live,viewportExtent,refresh}){
  const t=usePlotText();
  const [style,setStyle]=useState(()=>({
    source:opts?.basemap||'none',labels:opts?.labels??true,rivers:opts?.rivers??true,
    monochrome:opts?.monochrome??false,transparency:opts?.transparency??35
  }));
  const [dialog,show]=useState(false);
  const [allowed,allow]=useState(state.allowTiles===true);
  const [frame,receive]=useState(null);
  const [answer,save]=useState();
  const {source,...rest}=style;
  const enabled=single&&source!=='none';
  const online=Object.hasOwn(onlineThemes,source);
  const layout=useMemo(()=>viewportExtent?{extent:viewportExtent}:mapLayout(outline,enabled),[outline,enabled,viewportExtent]);
  const extent=layout.extent;
  const project=useMemo(()=>{
    if(!single)return null;
    const [x,y,w,h]=extent||mapLayout(outline,true).extent,t=Math.PI/8;
    return {baseMap:enabled?style:null,background:enabled,coverage:enabled,
      mapLibreCoverage:x>=-t&&x+w<=t&&y>=-4*t&&y+h<=-t,
      layers:[{active:true,opacity:1}],mapExtent:extent,camera:[.5,.5,1]};
  },[single,outline,style,extent,enabled]);
  useEffect(()=>{
    if(!enabled)return;
    let stale=false;
    queue.current=queue.current.then(async()=>{
      if(stale)return;
      try{
        const tiles=await live.current.query({model:'statmap',method:'basemap',options:{extent,style}});
        if(!stale)save({project,tiles});
      }catch(e){if(!stale)save({project,error:e.message});}
    });
    return ()=>{stale=true};
  },[project]);
  if(!single)return {layout};
  const apply=(action,next)=>{
    const base=action==='basemap'?next:{...style,source:'none'};
    allow(Object.hasOwn(onlineThemes,base.source));
    setStyle(base);
  };
  const ready=enabled&&answer?.project===project;
  const tiles=ready&&answer.tiles;
  const image=online&&allowed&&frame?.key===keyFor(project)?frame:null;
  const [left,top,width,height]=image?.bounds||[];
  const prompt=<>
    {dialog&&<BaseMap36 local project={project} change={apply} close={()=>show(false)}/>}
    {ready&&answer.error&&<span role="alert">{answer.error}</span>}
  </>;
  const controls=<>
    <button type="button" className="map-settings" aria-haspopup="dialog" onClick={()=>show(true)}>{t('Basemap')}</button>
    {prompt}
  </>;
  const connection=online?<OnlineMap key={refresh} project={project} epoch={state.epoch}
    local={{allowed,receive,connect:()=>allow(true)}}/>:null;
  const underlay=image||tiles?<svg width={620} height={500} overflow="hidden" pointerEvents="none">
    {image?<image href={image.url} x={left*620} y={top*500} width={width*620} height={height*500}
    pointerEvents="none" preserveAspectRatio="none"/>:<Offline tiles={tiles}/>}
  </svg>:null;
  return {layout,controls,underlay,connection,ready:!enabled||ready,
    prompt,open:()=>show(true),apply,tiles,image,
    opacity:underlay?1-style.transparency/100:1,
    summary:!enabled?'none':image?'online':!ready?'loading':answer.error?'unavailable':'offline',
    options:{basemap:source,...rest}};
}
