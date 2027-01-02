import React,{useLayoutEffect,useRef,useState} from 'react';
import {usePlotText} from './locale.tsx';

const storageKey='geoda-next.regression.panel.';
const gap=12;

// Keep the preferred size separate from the current usable size. Shrinking a
// window temporarily should not erase a user's setting for a larger window.
function limits(frame:HTMLElement){
  const stacked=frame.clientWidth<610;
  const height=frame.clientHeight-(frame.querySelector<HTMLElement>('[data-result-bar]')?.offsetHeight??0);
  const space=(stacked?height:frame.clientWidth)-gap;
  const max=Math.max(0,space-(stacked?Math.min(155,Math.round(space*.35)):285));
  const min=Math.min(max,stacked?230:280);
  const initial=Math.min(stacked?520:560,Math.round(space*(stacked ? .58 : .42)));
  return {stacked,min,max,initial,key:storageKey+(stacked?'height':'width')};
}

function read(key:string){
  try{return Number(localStorage.getItem(key))||undefined}catch{return undefined}
}

export function RegressionSplitter(){
  const t=usePlotText();
  const grip=useRef<HTMLDivElement>(null);
  const drag=useRef<{id:number;offset:number}|null>(null);
  const [range,setRange]=useState({stacked:false,min:0,max:0,size:0});
  function apply(target?:number,save=false){
    const frame=grip.current!.parentElement!;
    const {stacked,min,max,initial,key}=limits(frame);
    const size=Math.round(Math.min(max,Math.max(min,target??read(key)??initial)));
    frame.style.setProperty('--settings-size',size+'px');
    frame.style.setProperty('--divider-size',gap+'px');
    frame.toggleAttribute('data-stacked',stacked);
    setRange({stacked,min,max,size});
    if(save)try{localStorage.setItem(key,String(size))}catch{/* Storage can be unavailable in a private window. */}
  }
  useLayoutEffect(()=>{
    const frame=grip.current!.parentElement!;
    const resize=new ResizeObserver(()=>apply());
    resize.observe(frame);
    const bar=frame.querySelector('[data-result-bar]');
    if(bar)resize.observe(bar);
    apply();
    return ()=>resize.disconnect();
  },[]);
  const {stacked,size,min,max}=range;
  const position=(event:React.PointerEvent<HTMLDivElement>)=>stacked?event.clientY:event.clientX;
  function reset(){
    const frame=grip.current!.parentElement!;
    const {key,initial}=limits(frame);
    try{localStorage.removeItem(key)}catch{/* Use default for this window. */}
    apply(initial);
  }
  return <div className="md-divider" ref={grip} role="separator" tabIndex={0}
    aria-label={t('Resize model settings')} title={t('Drag to resize. Double-click to reset.')}
    aria-orientation={stacked?'horizontal':'vertical'} aria-valuemin={min} aria-valuemax={max} aria-valuenow={size}
    onDoubleClick={reset}
    onPointerDown={event=>{
      if(!event.isPrimary||event.button!==0)return;
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current={id:event.pointerId,offset:position(event)-size};
    }}
    onPointerMove={event=>{
      if(drag.current?.id===event.pointerId)apply(position(event)-drag.current.offset);
    }}
    onPointerUp={event=>{
      if(drag.current?.id!==event.pointerId)return;
      apply(position(event)-drag.current.offset,true);
      drag.current=null;
    }}
    onLostPointerCapture={()=>{drag.current=null}}
    onKeyDown={event=>{
      const step=event.shiftKey?48:12;
      const changes:Record<string,number>={Home:min,End:max,[stacked?'ArrowUp':'ArrowLeft']:size-step,
        [stacked?'ArrowDown':'ArrowRight']:size+step};
      if(event.key==='Enter')reset();
      else if(Object.hasOwn(changes,event.key))apply(changes[event.key],true);
      else return;
      event.preventDefault();event.stopPropagation();
    }}/>;
}
