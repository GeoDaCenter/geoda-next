import React,{useLayoutEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import {popupTemplate} from '../shared/Brush17.cjs';

export function BrushMenu({menu,close,choose}) {
  const ref=useRef(null);
  const [shape,...commands]=popupTemplate(menu,choose);
  useLayoutEffect(()=>{
    const el=ref.current;
    const {width,height}=el.getBoundingClientRect();
    el.style.left=Math.max(4,Math.min(menu.x,innerWidth-width-4))+'px';
    el.style.top=Math.max(4,Math.min(menu.y,innerHeight-height-4))+'px';
    el.querySelector('[aria-checked=true]')?.focus();
    const outside=e=>{if(!el.contains(e.target))close();};
    window.addEventListener('pointerdown',outside,true);
    window.addEventListener('focusin',outside,true);
    return ()=>{
      window.removeEventListener('pointerdown',outside,true);
      window.removeEventListener('focusin',outside,true);
    };
  },[menu]);
  function keys(event) {
    const buttons=[...ref.current.querySelectorAll('button')];
    const i=buttons.indexOf(event.target);
    if(event.key==='Escape') {close();menu.el.focus();}
    else if(event.key==='ArrowDown') buttons[(i+1)%buttons.length].focus();
    else if(event.key==='ArrowUp') buttons[(i+buttons.length-1)%buttons.length].focus();
    else return;
    event.preventDefault();
  }
  return createPortal(<div id="brush-menu" ref={ref} role="menu"
      aria-label={menu.map?'Map options':'Scatter plot options'} onKeyDown={keys}>
    <strong>{shape.label}</strong>
    {shape.submenu.map(({id,checked,label,click})=>
      <button id={id} key={id} role="menuitemradio" aria-checked={checked} onClick={click}>{label}</button>)}
    <hr/>
    {commands.map(({type,label,checked,click},i)=>type==='separator'?<hr key={i}/>:
      <button key={label} role={type==='checkbox'?'menuitemcheckbox':'menuitem'}
        aria-checked={checked} onClick={click}>{label}</button>)}
  </div>,document.body);
}
