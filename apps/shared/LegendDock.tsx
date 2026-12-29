import {usePlotText} from './locale.tsx';
import React,{useLayoutEffect,useRef,useState} from 'react';

type LegendDockEvent = {detail: number};

type LegendDockDrag = {
  next?: number[] | null;
  id: number;
  moved?: boolean;
  x: number;
  y: number;
  dx: number;
  dy: number;
};

type LegendDockResize = {
  next?: {width: number; fixed: number; left: boolean};
  id: number;
  x: number;
  left: boolean;
  fixed: number;
  width: number;
};

type LegendDockSizing = {
  left: boolean;
  width: number;
  fixed: number;
};


// A second click opens the editor without first brushing the dataset.
// Keyboard activation remains immediate.
export function useLegendClick(scope: string | false | undefined){
  const timer=useRef<number>(undefined);
  const cancel=()=>clearTimeout(timer.current);
  useLayoutEffect(()=>cancel,[scope]);
  return {
    cancel,
    select(event: LegendDockEvent,action: () => void){
      cancel();
      if(!scope||!event.detail)action();
      else if(event.detail===1)timer.current=window.setTimeout(action,420);
    }
  };
}

const clamp=(value: number,min: number,max: number)=>Math.max(min,Math.min(value,max));
export function LegendDock({title,configure,children,position,onPosition,width,onWidth}: {
  title?:string; configure?:()=>void; children:React.ReactNode;
  position?:number[]|null; onPosition?:(point:number[] | null)=>Promise<void> | void; width?:number;
  onWidth?:(width:number, position?:number[])=>Promise<void> | void;
}){
  const t=usePlotText();
  const ref=useRef<HTMLDivElement>(null),drag=useRef<LegendDockDrag>(null);
  const [preview,setPreview]=useState<number[] | null>();
  const [travel,measure]=useState({top:0,x:0,y:0,width:0});
  const [pending,setPending]=useState<{task:Promise<unknown>; next:number[] | null}>();
  const anchor=preview===undefined?(pending?pending.next:position):preview;
  function commit(next: number[] | null){
    const task=onPosition?.(next);
    if(!task || !task.then)return;
    // Keep the released position while the Web worker applies the edit.
    setPending({task,next});
    const finish=()=>setPending(p=>p?.task===task?undefined:p);
    task.then(finish,finish);
  }
  const floating=!!anchor;
  const resize=useRef<LegendDockResize>(null);
  const [sizing,setSizing]=useState<LegendDockSizing | null>(null);
  const left=sizing?.left??(floating&&anchor[0]>.5);
  const preferred=sizing?.width??width;
  useLayoutEffect(()=>{
    const host=ref.current?.parentElement;
    if (!host) return;
    if(preferred)host.style.setProperty('--legend-width', 'min(55%, '+preferred+'px)');
    return ()=>{ host.style.removeProperty('--legend-width'); };
  },[preferred]);
  function beginResize(e: React.PointerEvent<HTMLElement | SVGElement>){
    if(e.button!==0)return;
    e.stopPropagation();
    const node=ref.current!;
    resize.current={id:e.pointerId,x:e.clientX,width:node.offsetWidth,left,
      fixed:node.offsetLeft+(left?node.offsetWidth:0)};
    if(e.isTrusted)e.currentTarget.setPointerCapture(e.pointerId);
  }
  function updateResize(e: React.PointerEvent<HTMLElement | SVGElement>){
    const d=resize.current;
    if(d?.id!==e.pointerId)return;
    const delta=(e.clientX-d.x)*(d.left?-1:1);
    if(!d.next&&Math.abs(delta)<2)return;
    d.next={fixed:d.fixed,left:d.left,width:clamp(Math.round(d.width+delta),140,480)};
    setSizing(d.next);
  }
  function abortResize(){
    if(!resize.current)return;
    resize.current=null;
    setSizing(null);
  }
  function finishResize(e: React.PointerEvent<HTMLElement | SVGElement>){
    if(resize.current?.id!==e.pointerId)return;
    const next=resize.current.next;
    resize.current=null;
    if(!next)return;
    const hostWidth=ref.current!.parentElement!.clientWidth;
    const shown=Math.min(next.width,hostWidth*.55);
    const x=clamp((next.fixed-(next.left?shown:0))/Math.max(1,hostWidth-shown),0,1);
    const task=onWidth?.(next.width,floating?[x,anchor[1]]:undefined);
    const finish=()=>setSizing(s=>s===next?null:s);
    if(task && task.then)task.then(finish,finish);
    else finish();
  }
  function bounds(){
    const node=ref.current!,host=node.parentElement;
    const top=host!.querySelector<HTMLElement>(':scope > .study-tools > .lisa-bar')?.offsetHeight||0;
    return {top,width:node.offsetWidth,x:Math.max(0,host!.clientWidth-node.offsetWidth),
      y:Math.max(0,host!.clientHeight-top-node.offsetHeight)};
  }
  useLayoutEffect(()=>{
    const node=ref.current!;
    const refresh=()=>{
      const boundsNow=bounds();
      measure(old=>Object.keys(boundsNow).every(k=>old[k as keyof typeof old]===boundsNow[k as keyof typeof boundsNow])?old:boundsNow);
    };
    const observer=new ResizeObserver(refresh);
    if (node.parentElement) observer.observe(node.parentElement);
    observer.observe(node);
    refresh();
    return ()=>observer.disconnect();
  },[floating]);
  function start(e: React.PointerEvent<HTMLElement | SVGElement>){
    if(e.button!==0||(e.target as HTMLElement).closest('button'))return;
    e.stopPropagation();
    const box=ref.current!.getBoundingClientRect();
    drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,dx:e.clientX-box.left,dy:e.clientY-box.top};
    if(e.isTrusted)e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: React.PointerEvent<HTMLElement | SVGElement>){
    const d=drag.current;
    if(!d||d.id!==e.pointerId)return;
    if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<4)return;
    d.moved=true;
    const box=ref.current!.parentElement!.getBoundingClientRect();
    const b=bounds(),x=e.clientX-box.left-d.dx,y=e.clientY-box.top-d.dy-b.top;
    d.next=x<=16&&y<=16?null:[x,y];
    setPreview(d.next);
  }
  const cancel=()=>{drag.current=null;setPreview(undefined)};
  function end(e: React.PointerEvent<HTMLElement | SVGElement>){
    const d=drag.current;
    if(d?.id!==e.pointerId)return;
    if(d.moved){
      const b=bounds();
      commit(d.next!&&d.next.map((v: number,i: number)=>clamp(v/Math.max(1,i?b.y:b.x),0,1)));
    }
    cancel();
  }
  // During a drag use pixels to follow the pointer. Persist only on release.
  const style=floating?{left:sizing?clamp(sizing.fixed-(left?travel.width:0),0,travel.x):
    preview?clamp(anchor[0],0,travel.x):anchor[0]*travel.x,
    top:travel.top+(preview?clamp(anchor[1],0,travel.y):anchor[1]*travel.y)}:undefined;
  return <div ref={ref} className="legend-dock" role="complementary" aria-label={t('Map legend')}
    data-floating={floating} style={style}
    onDoubleClick={e=>{if(!(e.target as HTMLElement).closest('button,input'))configure?.()}}
    onContextMenu={e=>{e.stopPropagation();if(!e.defaultPrevented){e.preventDefault();configure?.()}}}>
    <style>{css}</style>
    <div className="legend-grip" onPointerDown={start} onPointerMove={move} onPointerUp={end}
      onLostPointerCapture={cancel} onPointerCancel={cancel} title={t('Drag to move · Double-click for Legend Options')}>
      <span aria-hidden="true">☰</span><strong title={title}>{title}</strong>
      {floating&&<button type="button" title={t('Dock legend on left')} onClick={()=>commit(null)}>↤</button>}
      <button type="button" title={t('Legend Options')} onClick={configure}>⋮</button>
    </div>
    {children}
    {onWidth&&<div className="legend-resize" data-left={left} role="separator" tabIndex={0}
      aria-label={t('Legend width')} aria-orientation="vertical" aria-valuemin={140} aria-valuemax={480}
      aria-valuenow={clamp(travel.width,140,480)} aria-valuetext={travel.width+' '+t('pixels')}
      title={t('Drag to resize · Double-click to reset')}
      onPointerDown={beginResize} onPointerMove={updateResize} onPointerUp={finishResize}
      onLostPointerCapture={abortResize} onPointerCancel={abortResize}
      onDoubleClick={e=>{e.stopPropagation();onWidth(0)}}
      onKeyDown={e=>{
        if(!['ArrowLeft','ArrowRight','Home'].includes(e.key))return;
        e.preventDefault();e.stopPropagation();
        const step=(e.key==='ArrowLeft'?-1:1)*(left?-1:1)*(e.shiftKey?32:8);
        onWidth(e.key==='Home'?0:clamp(ref.current!.offsetWidth+step,140,480));
      }}/>}
  </div>;
}

const css=`
/* The map stays centered in the space to the right of the dock. Reveal the
   already projected left strip under a floating legend without refitting. */
.map-window:has(>.legend-dock){position:relative;align-items:stretch;justify-content:start;--legend-width:min(38%,clamp(150px,22%,225px))}
.map-window>.legend-dock{width:var(--legend-width)}
.map-window:has(>.legend-dock)>.plot.map{position:absolute;left:0;top:0;width:calc(100% + var(--legend-width))}
.legend-dock{box-sizing:border-box;display:flex;flex-direction:column;min-height:0;flex:none;
 width:min(38%,clamp(150px,22%,225px));position:relative;z-index:3;overflow:hidden;
 border-right:1px solid #d6e2eb;background:white;color:#244760;font:12px system-ui;text-align:left}
.legend-dock[data-floating=true]{position:absolute;max-height:100%;height:auto;border:1px solid #bdcedc;
 border-radius:7px;box-shadow:0 3px 13px #19375626;grid-column:auto;grid-row:auto}
.legend-resize{position:absolute;inset:0 0 0 auto;width:7px;cursor:ew-resize;touch-action:none;user-select:none;z-index:2}
.legend-resize[data-left=true]{left:0;right:auto}
.legend-resize::after{content:"";display:block;position:absolute;top:calc(50% - 15px);right:1px;height:30px;width:3px;border-radius:3px;background:#9db5c6}
.legend-resize[data-left=true]::after{left:1px}
.legend-resize:is(:hover,:focus-visible,:active){background:#007a781a;outline:none}
.legend-resize:is(:hover,:focus-visible,:active)::after{background:#007a78}
.legend-dock .legend-grip{display:flex;align-items:center;gap:7px;padding:3px 6px 3px 10px;min-height:26px;
 background:#f4f8fb;border-bottom:1px solid #dce6ed;cursor:grab;touch-action:none;user-select:none}
.legend-grip:active{cursor:grabbing}
.legend-dock .legend-grip strong{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;
 font:600 13px system-ui;letter-spacing:0;color:#244760}
.legend-dock .legend-grip button{display:block;background:transparent;color:inherit;padding:1px 4px;
 border:0;width:auto;height:auto;font:600 16px system-ui;cursor:pointer}
.legend-dock .legend-grip button:hover{background:#dfebf4}
.legend-dock .gda-legend-title{display:none}
.legend-dock>.gda-legend[role=list],.stat-panel .legend-dock>.stat-legend{
 display:flex;flex-direction:column;align-items:stretch;flex-wrap:nowrap;max-height:none;min-height:0;
 gap:6px;padding:10px;overflow:auto;overscroll-behavior:contain;border:0;flex:1 1 auto}
.legend-dock .gda-class,.legend-dock .stat-legend>div{flex:none}
.legend-dock .gda-class,.legend-dock .stat-legend{container-type:inline-size}
.legend-dock .gda-class-content{position:relative;box-sizing:border-box;width:100%;padding:2px 0 2px 20px;
 flex-wrap:wrap;justify-content:flex-start;gap:1px 6px;text-align:left}
.legend-dock .gda-swatch{position:absolute;left:0;top:50%;transform:translateY(-50%)}
.legend-dock .gda-class-content .gda-class-label{white-space:normal;max-width:100%;line-height:15px;text-align:left}
.legend-dock .gda-class-content .gda-class-meta{display:flex;align-items:baseline;flex-wrap:wrap;gap:1px 6px;
 max-width:100%;font:11px/14px system-ui;font-variant-numeric:tabular-nums}
.legend-dock .gda-class-total{display:inline-grid}
.legend-dock .gda-class-total::before{content:attr(data-reserve);visibility:hidden}
.legend-dock .gda-class-total>span,.legend-dock .gda-class-total::before{grid-area:1/1}
.stat-panel:has(>.legend-dock){position:relative;--legend-width:clamp(128px,22cqw,222px);grid-template-columns:var(--legend-width) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}
.stat-panel:has(>.legend-dock)>.study-tools{grid-column:1/-1;grid-row:1}
.stat-panel:has(>.legend-dock)>svg{grid-column:2;grid-row:2;min-width:0;min-height:0}
.stat-panel>.legend-dock{width:var(--legend-width)}
.stat-panel>.legend-dock[data-floating=false]{width:100%;grid-column:1;grid-row:2}
.stat-panel>.legend-dock[data-floating=true]{max-height:calc(100% - 46px)}
.stat-panel .legend-dock .stat-legend button[data-bin]{display:flex;flex-wrap:wrap;gap:2px 6px;align-items:baseline;justify-content:flex-start}
.stat-panel .legend-dock .stat-legend button[data-bin] span{white-space:normal;text-align:left;overflow-wrap:normal}
@container (max-width:187px){
 .legend-dock .gda-class-label,.stat-panel .legend-dock .stat-legend button[data-bin] span{flex-basis:100%}
}
`;
