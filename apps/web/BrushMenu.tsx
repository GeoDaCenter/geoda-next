import React,{useLayoutEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import {popupTemplate} from '../shared/brush-menu.ts';

import {useLanguage,usePlotText} from '../shared/locale.tsx';

type BrushMenuMenu = {
  el: HTMLElement | SVGElement;
  x: number;
  y: number;
  map: boolean;
};


export function BrushMenu({menu,close,choose}: { menu: BrushMenuMenu; close: () => void; choose: (id: string) => void }) {
  const ref=useRef<HTMLDivElement>(null);
  type MenuItem={id?:string;type?:string;label?:string;enabled?:boolean;checked?:boolean;click?:()=>void;submenu?:MenuItem[]};
  const [shape,...commands]:MenuItem[]=popupTemplate(menu as Parameters<typeof popupTemplate>[0],choose,useLanguage());
  const t=usePlotText();
  useLayoutEffect(()=>{
    const el=ref.current!;
    const {width,height}=el.getBoundingClientRect();
    el.style.left=Math.max(4,Math.min(menu.x,innerWidth-width-4))+'px';
    el.style.top=Math.max(4,Math.min(menu.y,innerHeight-height-4))+'px';
    el.querySelector<HTMLElement>('[aria-checked=true]')?.focus();
    const outside=(e: Event)=>{if(!el.contains(e.target as Node))close();};
    window.addEventListener('pointerdown',outside,true);
    window.addEventListener('focusin',outside,true);
    return ()=>{
      window.removeEventListener('pointerdown',outside,true);
      window.removeEventListener('focusin',outside,true);
    };
  },[menu]);
  function keys(event: React.KeyboardEvent) {
    const buttons=[...ref.current!.querySelectorAll('button,summary')].filter(el=>el.getClientRects().length);
    const i=buttons.indexOf(event.target as Element);
    if(event.key==='Escape') {close();menu.el.focus();}
    else if(event.key==='ArrowDown') (buttons[(i+1)%buttons.length] as HTMLElement).focus();
    else if(event.key==='ArrowUp') (buttons[(i+buttons.length-1)%buttons.length] as HTMLElement).focus();
    else return;
    event.preventDefault();
  }
  return createPortal(<div id="brush-menu" ref={ref} role="menu"
      style={{maxHeight:'calc(100vh - 12px)',overflowY:'auto'}} aria-label={t(menu.map?'Map options':'Scatter plot options')} onKeyDown={keys}>
    <strong>{shape.label}</strong>
    {shape.submenu!.map(({id,checked,label,click})=>
      <button id={id} key={id} role="menuitemradio" aria-checked={checked} onClick={click}>{label}</button>)}
    <hr/>
    {commands.map(({type,label,checked,click,submenu,enabled},i)=>type==='separator'?<hr key={i}/>:
      submenu?<details key={label} onToggle={e=>{if (e.currentTarget.open)
        e.currentTarget.scrollIntoView({block:'nearest'});}}>
        <summary role="menuitem" style={{padding:'5px 12px',cursor:'pointer'}}>{label}</summary>
        {submenu.map(item=><button key={item.id} id={item.id} role={item.type==='checkbox'?'menuitemcheckbox':'menuitem'}
          aria-checked={item.checked} disabled={item.enabled===false}
          style={{paddingLeft:28}} onClick={item.click}>{item.label}</button>)}
      </details>:
      <button key={label} disabled={enabled===false} role={type==='checkbox'?'menuitemcheckbox':'menuitem'}
        aria-checked={checked} onClick={click}>{label}</button>)}
  </div>,document.body);
}
