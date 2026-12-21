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
export function LegendDock({title,configure,children}){
  const ref=useRef(null),drag=useRef(null);
  const [position,place]=useState(null);
  function fit({x,y}){
    const node=ref.current,host=node.parentElement;
    const top=host.querySelector(':scope > .study-tools > .lisa-bar')?.offsetHeight||0;
    return {left:clamp(x,0,host.clientWidth-node.offsetWidth),
      top:clamp(y,top,host.clientHeight-node.offsetHeight)};
  }
  useLayoutEffect(()=>{
    if(!position)return;
    const node=ref.current;
    const observer=new ResizeObserver(()=>place(old=>{
      if(!old)return old;
      const p=fit({x:old.left,y:old.top});
      return p.left===old.left&&p.top===old.top?old:p;
    }));
    observer.observe(node.parentElement);
    observer.observe(node);
    return ()=>observer.disconnect();
  },[!!position]);
  function start(e){
    if(e.button!==0||e.target.closest('button'))return;
    e.stopPropagation();
    const box=ref.current.getBoundingClientRect();
    drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,dx:e.clientX-box.left,dy:e.clientY-box.top};
    if(e.isTrusted)e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e){
    const d=drag.current;
    if(!d||d.id!==e.pointerId||Math.hypot(e.clientX-d.x,e.clientY-d.y)<4)return;
    const host=ref.current.parentElement,box=host.getBoundingClientRect();
    const x=e.clientX-box.left-d.dx,y=e.clientY-box.top-d.dy;
    const top=host.querySelector(':scope > .study-tools > .lisa-bar')?.offsetHeight||0;
    place(x<=16&&y<=top+16?null:fit({x,y}));
  }
  const end=()=>{drag.current=null};
  return <aside ref={ref} className="legend-dock" aria-label="Map legend"
    data-floating={!!position} style={position||undefined}
    onDoubleClick={e=>{if(!e.target.closest('button,input'))configure()}}
    onContextMenu={e=>{e.stopPropagation();if(!e.defaultPrevented){e.preventDefault();configure()}}}>
    <style>{css}</style>
    <div className="legend-grip" onPointerDown={start} onPointerMove={move} onPointerUp={end}
      onLostPointerCapture={end} onPointerCancel={end} title="Drag to move · Double-click for Legend Options">
      <span aria-hidden="true">☰</span><strong title={title}>{title}</strong>
      {position&&<button type="button" title="Dock legend on left" onClick={()=>place(null)}>↤</button>}
      <button type="button" title="Legend Options" onClick={configure}>⋮</button>
    </div>
    {children}
  </aside>;
}

const css=`
.map-window:has(>.legend-dock){position:relative;align-items:stretch}
.map-window:has(>.legend-dock)>.plot.map{flex:1;min-width:0;width:auto}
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
.stat-panel:has(>.legend-dock){position:relative;grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}
.stat-panel:has(>.legend-dock)>.study-tools{grid-column:1/-1;grid-row:1}
.stat-panel:has(>.legend-dock)>svg{grid-column:2;grid-row:2;min-width:0;min-height:0}
.stat-panel>.legend-dock{width:clamp(128px,22cqw,222px)}
.stat-panel>.legend-dock[data-floating=false]{grid-column:1;grid-row:2}
.stat-panel>.legend-dock[data-floating=true]{max-height:calc(100% - 46px)}
.stat-panel .legend-dock .stat-legend button[data-bin] span{white-space:normal;text-align:left;overflow-wrap:anywhere}
`;
