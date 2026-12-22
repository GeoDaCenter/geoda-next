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
const local=(e,m)=>new DOMPoint(e.clientX,e.clientY).matrixTransform(m);
function zoom([x,y,z],point,factor,width,height){
  const scale=Math.min(24,Math.max(1,z*factor));
  return [center(x+(point.x/width-x)*(1-z/scale)),center(y+(point.y/height-y)*(1-z/scale)),scale];
}

// Change the SVG viewBox itself so the brush and the pointer share one
// screen-to-layout transform. Only the final pan is written to the project.
export function useCartogramNavigation(initial,setCamera,identity,invertSelection,redraw){
  return useSvgNavigation(initial,setCamera,identity,invertSelection,redraw,620,500,'Cartogram tools',false);
}

export function useSvgNavigation(initial,setCamera,identity,invertSelection,redraw,width,height,label,rectZoom=true,extras={}){
  const project=([x,y,z])=>[width*(x-.5/z),height*(y-.5/z),width/z,height/z].join(' ');
  const t=useMapText();
  const [mode,tool]=useState('select');
  const drag=useRef(),surface=useRef();
  const [box,draw]=useState(null);
  function cancel(){
    const g=drag.current;
    if(!g)return;
    drag.current=null;
    if(g.zoom){draw(null);return}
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
      setCamera(c=>zoom(c,p,Math.exp(-.006*e.deltaY*unit),width,height));
    };
    svg.addEventListener('wheel',wheel,{passive:false});
    return ()=>svg.removeEventListener('wheel',wheel);
  });
  function start(e){
    if(e.button!==0||drag.current)return;
    const el=e.currentTarget,m=el.getScreenCTM().inverse(),p=local(e,m);
    el.focus({preventScroll:true});
    const zooming=mode!=='pan';
    if(zooming&&!rectZoom)return setCamera(zoom(initial,p,mode==='zoomIn'?2:.5,width,height));
    drag.current={id:e.pointerId,el,m,p,camera:initial,zoom:zooming,out:(mode==='zoomOut')!==e.shiftKey};
    if(e.isTrusted)el.setPointerCapture(e.pointerId);
    if(!zooming)el.style.cursor='grabbing';
  }
  function move(e,end){
    const g=drag.current;
    if(!g||g.id!==e.pointerId)return;
    const p=local(e,g.m),[x,y,z]=g.camera;
    if(g.zoom){
      const w=Math.abs(p.x-g.p.x),h=Math.abs(p.y-g.p.y);
      if(!end){
        draw({x:Math.min(p.x,g.p.x),y:Math.min(p.y,g.p.y),width:w,height:h});
        return;
      }
      drag.current=null;
      draw(null);
      if(Math.min(w,h)*g.el.getScreenCTM().a<4){
        setCamera(zoom(g.camera,p,g.out ? .5 : 2,width,height));
        return;
      }
      const ratio=Math.max(1,Math.min(width/w,height/h)/z);
      const next=Math.min(24,Math.max(1,z*(g.out?1/ratio:ratio)));
      setCamera([center((p.x+g.p.x)/2/width),center((p.y+g.p.y)/2/height),next]);
      return;
    }
    const next=[center(x+(g.p.x-p.x)/width),center(y+(g.p.y-p.y)/height),z];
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
  const toolbar=<div className="cart-tools" role="toolbar" aria-label={t(label)}>
    {[[select,'Select','select'],[invert,'Invert Selection',null,invertSelection],
      [zoomIn,'Zoom In','zoomIn'],[zoomOut,'Zoom Out','zoomOut'],[pan,'Pan','pan'],
      [fit,'Full Extent',null,()=>{setCamera(full);tool('select')}],[refresh,'Refresh',null,redraw]].map(([icon,name,id,act])=>
        <React.Fragment key={name}>
        {id==='zoomIn'&&extras.layers}
        {act===redraw&&extras.basemap}
        <button type="button" data-cart-tool={id??(act===invertSelection?'invert':act===redraw?'refresh':'fit')} aria-label={t(name)} title={t(name)}
          aria-pressed={id?mode===id:undefined} onClick={act??(()=>tool(id))}><img alt="" src={icon}/></button></React.Fragment>)}
  </div>;
  const overlay=box&&<rect {...box} data-zoom-box="" stroke="#0767b9" fill="#2280d325" vectorEffect="non-scaling-stroke" pointerEvents="none"/>;
  return {bind,toolbar,overlay,mode};
}
