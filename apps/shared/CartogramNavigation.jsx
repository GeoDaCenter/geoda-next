import {useMapText} from './locale.jsx';
import React,{useLayoutEffect,useRef,useState} from 'react';
import select from '../../assets/icons/24x24/28.png';
import invert from '../../assets/icons/24x24/29.png';
import zoomIn from '../../assets/icons/24x24/30.png';
import zoomOut from '../../assets/icons/24x24/31.png';
import pan from '../../assets/icons/24x24/32.png';
import fit from '../../assets/icons/24x24/33.png';

import refresh from '../../assets/icons/24x24/36.png';
const full=[.5,.5,1];
const center=v=>Math.max(-1,Math.min(2,v));
const project=([x,y,z])=>[620*(x-.5/z),500*(y-.5/z),620/z,500/z].join(' ');
const local=(e,m)=>new DOMPoint(e.clientX,e.clientY).matrixTransform(m);
function zoom([x,y,z],point,factor){
  const scale=Math.min(24,Math.max(1,z*factor));
  return [center(x+(point.x/620-x)*(1-z/scale)),center(y+(point.y/500-y)*(1-z/scale)),scale];
}

// Change the SVG viewBox itself so the brush and the pointer share one
// screen-to-layout transform. Only the final pan is written to the project.
export function useCartogramNavigation(initial,setCamera,identity,invertSelection,redraw){
  const t=useMapText();
  const [mode,tool]=useState('select');
  const drag=useRef(),surface=useRef();
  function cancel(){
    const g=drag.current;
    if(!g)return;
    drag.current=null;
    g.el.setAttribute('viewBox',project(g.camera));
    g.el.style.cursor='grab';
  }
  useLayoutEffect(()=>{
    window.addEventListener('blur',cancel);
    return ()=>{window.removeEventListener('blur',cancel);cancel()};
  },[identity,mode]);
  useLayoutEffect(()=>{
    const svg=surface.current;
    if(!svg)return;
    const wheel=e=>{
      e.preventDefault();
      if(drag.current||e.buttons)return;
      const p=local(e,svg.getScreenCTM().inverse());
      const unit=e.deltaMode===1?12:e.deltaMode===2?svg.clientHeight:1;
      setCamera(c=>zoom(c,p,Math.exp(-.006*e.deltaY*unit)));
    };
    svg.addEventListener('wheel',wheel,{passive:false});
    return ()=>svg.removeEventListener('wheel',wheel);
  });
  function start(e){
    if(e.button!==0||drag.current)return;
    const el=e.currentTarget,m=el.getScreenCTM().inverse(),p=local(e,m);
    el.focus({preventScroll:true});
    if(mode!=='pan')return setCamera(zoom(initial,p,mode==='zoomIn'?2:.5));
    drag.current={id:e.pointerId,el,m,p,camera:initial};
    if(e.isTrusted)el.setPointerCapture(e.pointerId);
    el.style.cursor='grabbing';
  }
  function move(e,end){
    const g=drag.current;
    if(!g||g.id!==e.pointerId)return;
    const p=local(e,g.m),[x,y,z]=g.camera;
    const next=[center(x+(g.p.x-p.x)/620),center(y+(g.p.y-p.y)/500),z];
    g.el.setAttribute('viewBox',project(next));
    if(end){
      drag.current=null;
      g.el.style.cursor='grab';
      setCamera(next);
    }
  }
  const bind={ref:surface,viewBox:project(initial)};
  if(mode!=='select')Object.assign(bind,{
    style:{touchAction:'none',userSelect:'none',cursor:mode==='pan'?'grab':mode==='zoomIn'?'zoom-in':'zoom-out'},
    onPointerDown:start,onPointerMove:e=>move(e,false),onPointerUp:e=>move(e,true),
    onPointerCancel:cancel,onLostPointerCapture:cancel,
    onKeyDown:e=>{if(e.key==='Escape'){e.stopPropagation();if(drag.current)cancel();else tool('select')}}
  });
  const toolbar=<div className="cart-tools" role="toolbar" aria-label={t('Cartogram tools')}>
    {[[select,'Select','select'],[invert,'Invert Selection',null,invertSelection],
      [zoomIn,'Zoom In','zoomIn'],[zoomOut,'Zoom Out','zoomOut'],[pan,'Pan','pan'],
      [fit,'Full Extent',null,()=>{setCamera(full);tool('select')}],[refresh,'Refresh',null,redraw]].map(([icon,name,id,act])=>
        <button key={name} type="button" data-cart-tool={id??(act===invertSelection?'invert':act===redraw?'refresh':'fit')} aria-label={t(name)} title={t(name)}
          aria-pressed={id?mode===id:undefined} onClick={act??(()=>tool(id))}><img alt="" src={icon}/></button>)}
  </div>;
  return {bind,toolbar};
}
