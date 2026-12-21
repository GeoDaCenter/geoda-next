import React,{useLayoutEffect,useRef,useState} from 'react';

// A second click opens the editor without first brushing the dataset.
// Keyboard activation remains immediate.
export function useLegendClick(scope){
  const timer=useRef(null);
  const cancel=()=>clearTimeout(timer.current);
  useLayoutEffect(()=>cancel,[scope]);
  return {
    cancel,
    select(event,action){
      cancel();
      if(!scope||!event.detail)action();
      else if(event.detail===1)timer.current=setTimeout(action,420);
    }
  };
}

const clamp=(value,min,max)=>Math.max(min,Math.min(value,max));
export function LegendDock({title,configure,children,position,onPosition}){
  const ref=useRef(null),drag=useRef(null);
  const [preview,setPreview]=useState(undefined);
  const [travel,measure]=useState({top:0,x:0,y:0});
  const [pending,setPending]=useState();
  const anchor=preview===undefined?(pending?pending.next:position):preview;
  function commit(next){
    const task=onPosition(next);
    if(!task?.then)return;
    // Keep the released position while the Web worker applies the edit.
    setPending({task,next});
    const finish=()=>setPending(p=>p?.task===task?undefined:p);
    task.then(finish,finish);
  }
  const floating=!!anchor;
  function bounds(){
    const node=ref.current,host=node.parentElement;
    const top=host.querySelector(':scope > .study-tools > .lisa-bar')?.offsetHeight||0;
    return {top,x:Math.max(0,host.clientWidth-node.offsetWidth),
      y:Math.max(0,host.clientHeight-top-node.offsetHeight)};
  }
  useLayoutEffect(()=>{
    if(!floating)return;
    const node=ref.current;
    const refresh=()=>measure(bounds());
    const observer=new ResizeObserver(refresh);
    observer.observe(node.parentElement);
    observer.observe(node);
    refresh();
    return ()=>observer.disconnect();
  },[floating]);
  function start(e){
    if(e.button!==0||e.target.closest('button'))return;
    e.stopPropagation();
    const box=ref.current.getBoundingClientRect();
    drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,dx:e.clientX-box.left,dy:e.clientY-box.top};
    if(e.isTrusted)e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e){
    const d=drag.current;
    if(!d||d.id!==e.pointerId)return;
    if(!d.moved&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<4)return;
    d.moved=true;
    const box=ref.current.parentElement.getBoundingClientRect();
    const b=bounds(),x=e.clientX-box.left-d.dx,y=e.clientY-box.top-d.dy-b.top;
    d.next=x<=16&&y<=16?null:[x,y];
    setPreview(d.next);
  }
  const cancel=()=>{drag.current=null;setPreview(undefined)};
  function end(e){
    const d=drag.current;
    if(d?.id!==e.pointerId)return;
    if(d.moved){
      const b=bounds();
      commit(d.next&&d.next.map((v,i)=>clamp(v/Math.max(1,i?b.y:b.x),0,1)));
    }
    cancel();
  }
  // During a drag use pixels to follow the pointer. Persist only on release.
  const style=floating?{left:preview?clamp(anchor[0],0,travel.x):anchor[0]*travel.x,
    top:travel.top+(preview?clamp(anchor[1],0,travel.y):anchor[1]*travel.y)}:undefined;
  return <div ref={ref} className="legend-dock" role="complementary" aria-label="Map legend"
    data-floating={floating} style={style}
    onDoubleClick={e=>{if(!e.target.closest('button,input'))configure()}}
    onContextMenu={e=>{e.stopPropagation();if(!e.defaultPrevented){e.preventDefault();configure()}}}>
    <style>{css}</style>
    <div className="legend-grip" onPointerDown={start} onPointerMove={move} onPointerUp={end}
      onLostPointerCapture={cancel} onPointerCancel={cancel} title="Drag to move · Double-click for Legend Options">
      <span aria-hidden="true">☰</span><strong title={title}>{title}</strong>
      {floating&&<button type="button" title="Dock legend on left" onClick={()=>commit(null)}>↤</button>}
      <button type="button" title="Legend Options" onClick={configure}>⋮</button>
    </div>
    {children}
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
 gap:9px;padding:10px;overflow:auto;overscroll-behavior:contain;border:0;flex:1 1 auto}
.legend-dock .gda-class,.legend-dock .stat-legend>div{flex:none}
.legend-dock .gda-class-label{white-space:normal;text-align:left;overflow-wrap:anywhere}
.stat-panel:has(>.legend-dock){position:relative;--legend-width:clamp(128px,22cqw,222px);grid-template-columns:var(--legend-width) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}
.stat-panel:has(>.legend-dock)>.study-tools{grid-column:1/-1;grid-row:1}
.stat-panel:has(>.legend-dock)>svg{grid-column:2;grid-row:2;min-width:0;min-height:0}
.stat-panel>.legend-dock{width:var(--legend-width)}
.stat-panel>.legend-dock[data-floating=false]{grid-column:1;grid-row:2}
.stat-panel>.legend-dock[data-floating=true]{max-height:calc(100% - 46px)}
.stat-panel .legend-dock .stat-legend button[data-bin] span{white-space:normal;text-align:left;overflow-wrap:anywhere}
`;
