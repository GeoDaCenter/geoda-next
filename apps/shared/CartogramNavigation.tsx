import type {LegacyRecord} from './types.ts';
import type {useBrush} from './Brush.tsx';
type Bindings = ReturnType<typeof useBrush>['bind'];
type Pointer = React.PointerEvent<SVGSVGElement>;
import {mapPan} from './panShortcut.ts';
import {useMapText} from './locale.tsx';
import React,{useLayoutEffect,useRef,useState} from 'react';
import select from '../../assets/icons/24x24/select.png';
import invert from '../../assets/icons/24x24/invert-selection.png';
import zoomIn from '../../assets/icons/24x24/zoom-in.png';
import zoomOut from '../../assets/icons/24x24/zoom-out.png';
import pan from '../../assets/icons/24x24/pan.png';
import fit from '../../assets/icons/24x24/fit.png';

import refresh from '../../assets/icons/24x24/refresh.png';

type CartogramNavigationPoint = DOMPoint;

type CartogramNavigationDrag = {
  el: SVGSVGElement;
  press: number[] | null;
  p: DOMPoint;
  zoom: boolean;
  camera: number[];
  cursor: string;
  id: number;
  out: boolean;
  m: DOMMatrix;
};

const full=[.5,.5,1];
const center=(v: number)=>Math.max(-1,Math.min(2,v));
const local=(e: Pick<MouseEvent, 'clientX' | 'clientY'>,m: DOMMatrix)=>new DOMPoint(e.clientX,e.clientY).matrixTransform(m);
function zoom([x,y,z]: number[],point: CartogramNavigationPoint,factor: number,width: number,height: number){
  const scale=Math.min(24,Math.max(1,z*factor));
  return [center(x+(point.x/width-x)*(1-z/scale)),center(y+(point.y/height-y)*(1-z/scale)),scale];
}

// Change the SVG viewBox itself so the brush and the pointer share one
// screen-to-layout transform. Only the final pan is written to the project.
export function useCartogramNavigation(initial: number[],setCamera: React.Dispatch<React.SetStateAction<number[]>>,identity: unknown,invertSelection: () => void,redraw: () => void){
  return useSvgNavigation(initial,setCamera,identity,invertSelection,redraw,620,500,'Cartogram tools',false);
}

export function useSvgNavigation(initial: number[],setCamera: React.Dispatch<React.SetStateAction<number[]>>,identity: unknown,invertSelection: () => void,redraw: () => void,width: number,height: number,label: string,rectZoom=true,extras: {basemap?:React.ReactNode; layers?:React.ReactNode}={}){
  const project=([x,y,z]:number[])=>[width*(x-.5/z),height*(y-.5/z),width/z,height/z].join(' ');
  const t=useMapText();
  const [mode,tool]=useState('select');
  const drag=useRef<CartogramNavigationDrag | null>(undefined),surface=useRef<SVGSVGElement | null>(null);
  const [box,draw]=useState<LegacyRecord | null>(null);
  function cancel(){
    const g=drag.current;
    if(!g)return;
    drag.current=null;
    if(g.zoom){draw(null);return}
    g.el.setAttribute('viewBox',project(g.camera));
    g.el.style.cursor=g.cursor;
  }
  useLayoutEffect(()=>{
    window.addEventListener('blur',cancel);
    return ()=>{window.removeEventListener('blur',cancel);cancel()};
  },[identity,mode]);
  useLayoutEffect(()=>{
    const svg=surface.current;
    if(!svg)return;
    const wheel=(e: WheelEvent)=>{
      e.preventDefault();
      if(drag.current||e.buttons)return;
      const p=local(e,svg.getScreenCTM()!.inverse()!);
      const unit=e.deltaMode===1?12:e.deltaMode===2?svg.clientHeight:1;
      setCamera((c: number[])=>zoom(c,p,Math.exp(-.006*e.deltaY*unit),width,height));
    };
    svg.addEventListener('wheel',wheel,{passive:false});
    return ()=>svg.removeEventListener('wheel',wheel);
  });
  function start(e: Pointer,brush: Bindings){
    if(e.button!==0||drag.current)return;
    const shortcut=mode!=='pan'&&mapPan.matches(e);
    if(mode==='select'){
      brush.onPointerDown(e);
      if(!shortcut)return;
    }
    const el=e.currentTarget,m=el.getScreenCTM()!.inverse(),p=local(e,m);
    if(mode!=='select')el.focus({preventScroll:true});
    const zooming=mode!=='pan'&&!shortcut;
    if(zooming&&!rectZoom)return setCamera(zoom(initial,p,mode==='zoomIn'?2:.5,width,height));
    drag.current={id:e.pointerId,el,m,p,camera:initial,zoom:zooming,
      cursor:el.style.cursor,press:shortcut?[e.clientX,e.clientY]:null,out:(mode==='zoomOut')!==e.shiftKey};
    if(mode!=='select'&&e.isTrusted)el.setPointerCapture(e.pointerId);
    if(!zooming&&!shortcut)el.style.cursor='grabbing';
  }
  function move(e: Pointer,end: boolean,brush: Bindings){
    const g=drag.current;
    if(!g){
      if(mode==='select')return end?brush.onPointerUp(e):brush.onPointerMove(e);
      return;
    }
    if(g.id!==e.pointerId)return;
    if(g.press){
      if(Math.abs(e.clientX-g.press[0])+Math.abs(e.clientY-g.press[1])<=2){
        if(!end)return;
        drag.current=null;
        if(mode==='select')return brush.onPointerUp(e);
        return setCamera(zoom(g.camera,g.p,g.out ? .5 : 2,width,height));
      }
      // The brush has seen only a press. Disarm it before the first pan frame.
      if(mode==='select')brush.onPointerCancel(e);
      g.press=null;
      g.el.style.cursor='grabbing';
    }
    const p=local(e,g.m),[x,y,z]=g.camera;
    if(g.zoom){
      const w=Math.abs(p.x-g.p.x),h=Math.abs(p.y-g.p.y);
      if(!end){
        draw({x:Math.min(p.x,g.p.x),y:Math.min(p.y,g.p.y),width:w,height:h});
        return;
      }
      drag.current=null;
      draw(null);
      if(Math.min(w,h)*g.el.getScreenCTM()!.a<4){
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
      g.el.style.cursor=g.cursor;
      setCamera(next);
    }
  }
  function bind(brush: Bindings){
    const abort=(e: Pointer | React.KeyboardEvent)=>{
      if(drag.current&&'pointerId' in e&&e.pointerId!=null&&e.pointerId!==drag.current.id)return;
      cancel();
      brush.onPointerCancel(e);
    };
    return {
      ref:surface,viewBox:project(initial),
      ...(mode==='select'?{}:{style:{touchAction:'none',userSelect:'none' as const,cursor:mode==='pan'?'grab':mode==='zoomIn'?'zoom-in':'zoom-out'}}),
      onPointerDown:(e: Pointer)=>{
        if(mode==='select'&&e.button!==0)return brush.onPointerDown(e);
        start(e,brush);
      },
      onPointerMove:(e: Pointer)=>move(e,false,brush),onPointerUp:(e: Pointer)=>move(e,true,brush),
      onPointerCancel:abort,onLostPointerCapture:abort,
      onKeyDown:(e: React.KeyboardEvent)=>{
        if(e.key!=='Escape')return;
        e.stopPropagation();
        if(drag.current)abort(e);
        else if(mode==='select')brush.onKeyDown(e);
        else tool('select');
      }
    };
  }
  const toolbar=<div className="cart-tools" data-window-header="" role="toolbar" aria-label={t(label)}>
    {([[select,'Select','select'],[invert,'Invert Selection',null,invertSelection],
      [zoomIn,'Zoom In','zoomIn'],[zoomOut,'Zoom Out','zoomOut'],[pan,'Pan','pan'],
      [fit,'Full Extent',null,()=>{setCamera(full);tool('select')}],[refresh,'Refresh',null,redraw]] as const).map(([icon,name,id,act])=>
        <React.Fragment key={name}>
        {id==='zoomIn'&&extras.layers}
        {act===redraw&&extras.basemap}
        <button type="button" data-cart-tool={id??(act===invertSelection?'invert':act===redraw?'refresh':'fit')} aria-label={t(name)} title={t(name)}
          aria-pressed={id?mode===id:undefined} onClick={act??(()=>id && tool(id))}><img alt="" src={icon}/></button></React.Fragment>)}
  </div>;
  const overlay=box&&<rect {...box} data-zoom-box="" stroke="#0767b9" fill="#2280d325" vectorEffect="non-scaling-stroke" pointerEvents="none"/>;
  return {bind,toolbar,overlay,mode};
}
