import type {LegacyRecord} from './types.ts';
import React,{useLayoutEffect,useRef} from 'react';

import {usePlotText} from './locale.tsx';

type LisaOptionsMenu = LisaOptionsAnchor & {
  page: string;
};

export type MapMenuEvent = React.MouseEvent | React.KeyboardEvent;

type LisaOptionsAnchor = {
  x?: number;
  y?: number;
  page: string;
};

export const shapes=[['rectangle','Rectangle'],['circle','Circle'],['line','Line']];
export function ShapeOptions({shape,setShape}: { shape: string; setShape: (name: string) => void }){
  const t=usePlotText();
  return <>
    {shapes.map(([key,label])=><button key={key} data-lisa-shape={key} aria-pressed={key===shape}
      onClick={()=>setShape(key)}>{t(label)}</button>)}
    <small className="aside">{t('Drag to select or move · Shift to add · Esc to clear')}</small>
  </>;
}

export function useWindowMenu(disabled=false,id: string | undefined,props: LegacyRecord | undefined,t=(s: string)=>s){
  const [menu,setMenu]=React.useState<LisaOptionsMenu | null>(null);
  const optionsButton=useRef<HTMLButtonElement>(null);
  function dismiss(focus=false){
    setMenu(null);
    if(focus)optionsButton.current?.focus({preventScroll:true});
  }
  function toggleMenu(page: string){
    setMenu(prev=>prev?.page===page?null:{page});
  }
  function openMapMenu(e: MapMenuEvent){
    if(disabled||e.target instanceof Element && e.target.closest('input,select,textarea,.lisa-actions,.lm-colors,.lisa-setup'))return;
    if(e.type==='keydown'&&'key' in e&&e.key!=='ContextMenu'&&!(e.shiftKey&&e.key==='F10'))return;
    e.preventDefault();
    setMenu({page:'main',x:'clientX' in e && e.clientX||undefined,y:'clientY' in e && e.clientY||undefined});
  }
  const trigger=<button {...props} id={id} ref={optionsButton} className="lisa-trigger" data-lisa-trigger=""
    aria-expanded={!!menu&&menu.page!=='overlap'} disabled={disabled}
    title={t('Right-click the result or press Shift+F10')} onClick={()=>toggleMenu('main')}>{t('Options')}</button>;
  return {menu,setMenu,dismiss,toggleMenu,openMapMenu,trigger};
}

// One command surface for the Options button, keyboard and map context click.
// Subpages replace the list so they also fit the narrowest floating window.
export function WindowMenu({anchor,close,children}: { anchor: LisaOptionsAnchor | null; close: (restore?: boolean) => void; children: React.ReactNode }){
  const ref=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    if(!anchor)return;
    const el=ref.current!;
    function position(){
      const r=el.offsetParent!.getBoundingClientRect();
      const x=anchor?.x??r.right-el.offsetWidth-8;
      const y=anchor?.y??r.top+38;
      el.style.left=Math.max(5,Math.min(x-r.left,r.width-el.offsetWidth-5))+'px';
      el.style.top=Math.max(5,Math.min(y-r.top,r.height-el.offsetHeight-5))+el.offsetParent!.scrollTop+'px';
    }
    const dismiss=(e: Event)=>{
      if(!(e.target instanceof Element))return;
      if(!el.contains(e.target)&&!el.parentElement!.querySelector('.lisa-bar')?.contains(e.target.closest('[data-lisa-trigger]')))close();
    };
    const escape=(e: KeyboardEvent)=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close(true)}
    };
    position();
    el.scrollTop=0;
    el.focus({preventScroll:true});
    const resize=new ResizeObserver(position);
    resize.observe(el);resize.observe(el.offsetParent!);
    document.addEventListener('pointerdown',dismiss,true);
    document.addEventListener('focusin',dismiss,true);
    window.addEventListener('keydown',escape,true);
    window.addEventListener('blur',dismissWindow);
    function dismissWindow(){close()}
    return ()=>{
      resize.disconnect();
      document.removeEventListener('pointerdown',dismiss,true);
      document.removeEventListener('focusin',dismiss,true);
      window.removeEventListener('keydown',escape,true);
      window.removeEventListener('blur',dismissWindow);
    };
  },[anchor]);
  function move(e: React.KeyboardEvent){
    if((e.target as HTMLElement).matches('select,input'))return;
    if(e.key==='ArrowLeft'&&anchor?.page!=='main'){
      e.preventDefault();ref.current!.querySelector<HTMLElement>('[data-back]:not([hidden])')?.click();return;
    }
    if(e.key==='ArrowRight'&&(e.target as HTMLElement).hasAttribute('data-submenu')){
      e.preventDefault();(e.target as HTMLElement).click();return;
    }
    if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
    e.preventDefault();
    const items=[...ref.current!.querySelectorAll('button:enabled,select:enabled,input:enabled')].filter(el=>el.getClientRects().length);
    const i=items.indexOf(e.target as Element);
    const next=e.key==='Home'?0:e.key==='End'?items.length-1:e.key==='ArrowDown'?i+1:i<=0?items.length-1:i-1;
    (items[next%items.length] as HTMLElement)?.focus();
  }
  return <div ref={ref} hidden={!anchor} className="lisa-actions" role="group" aria-label="Window options" tabIndex={-1}
    onKeyDown={move} onClick={e=>{if((e.target as HTMLElement).closest('button:not([data-submenu],[data-stay])'))close()}}>
    {children}
  </div>;
}

export {useWindowMenu as useLisaMenu,WindowMenu as LisaMenu};
export const menuStyle=`
.lisa-root [hidden]{display:none!important}
:is(.lisa-root,.study-tools) .lisa-bar{display:flex;gap:7px;align-items:center;flex:none;background:white;border-bottom:1px solid #dbe5ea;padding:7px 10px 7px 14px}
:is(.lisa-root,.study-tools) .lisa-bar h3{margin:0 auto 0 0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px;letter-spacing:-.1px}
:is(.lisa-root,.study-tools) .lisa-bar :is(select,button){font-size:12px;font-weight:500;max-width:145px;padding:4px 9px;white-space:nowrap}
:is(.lisa-root,.study-tools) .lisa-bar button{display:inline-flex;align-items:center;gap:6px}
:is(.lisa-root,.study-tools) .lisa-bar button[aria-expanded=true]{background:#edf8f6;border-color:#58a89f;color:#075951}
:is(.lisa-root,.study-tools) .lisa-bar .lisa-trigger{background:#f6f9fb}
:is(.lisa-root,.study-tools) .lisa-bar .lisa-trigger:after{content:"";width:5px;height:5px;border-right:1.5px solid;border-bottom:1.5px solid;transform:translateY(-1px) rotate(45deg);margin-left:2px}
:is(.lisa-root,.study-tools) .lisa-actions{position:absolute;z-index:12;max-height:calc(100% - 12px);overflow:auto;overscroll-behavior:contain;width:min(258px,96%);background:white;border:1px solid #c9d6df;border-radius:10px;padding:5px;box-shadow:0 10px 32px #12304c29,0 2px 5px #12304c0c;outline:none}
:is(.lisa-root,.study-tools) .lisa-actions hr{border:0;border-top:1px solid #e1e9ed;margin:4px 6px}
:is(.lisa-root,.study-tools) .lisa-actions button,:is(.lisa-root,.study-tools) .lisa-actions label{width:100%;min-height:30px;max-width:none;font:500 12.5px system-ui;display:flex;justify-content:flex-start;gap:8px;align-items:center;text-align:left;border:0;padding:5px 10px;border-radius:5px}
:is(.lisa-root,.study-tools) .lisa-actions button:is(:hover,:focus-visible):enabled{background:#e7f4f2;color:#075e57}
:is(.lisa-root,.study-tools) .lisa-actions button:disabled{opacity:.45}
:is(.lisa-root,.study-tools) .lisa-actions button>:is(small,strong){margin-left:auto;font-size:12px;color:#587086;font-variant-numeric:tabular-nums}
:is(.lisa-root,.study-tools) .lisa-actions button strong{color:#00756e}
:is(.lisa-root,.study-tools) .lisa-actions button[data-submenu]:not([data-back]):after{content:"›";font-size:18px;line-height:12px;margin-left:auto;color:#5b7489}
:is(.lisa-root,.study-tools) .lisa-actions button[data-back]{font-weight:650;color:#087068}
:is(.lisa-root,.study-tools) .lisa-actions button[aria-pressed=true]:before{content:"✓";color:inherit}
:is(.lisa-root,.study-tools) .lisa-actions .lm-pair{display:block;padding:0;border:0}
:is(.lisa-root,.study-tools) .lisa-actions .lm-pair select{width:100%;max-width:none}
:is(.lisa-root,.study-tools) .lisa-actions .aside{display:block;padding:5px 10px;color:#5c7183;line-height:1.45}
:is(.lisa-root,.study-tools) .lisa-actions label select{margin-left:auto;max-width:134px}
:is(.lisa-root,.study-tools) .lisa-actions label>input{accent-color:#00756e}
:is(.lisa-root,.study-tools) .lisa-actions .lm-pair .actions{display:block}
:is(.lisa-root,.study-tools) .lisa-actions .lm-pair button{white-space:normal}
:is(.lisa-root,.study-tools) .lisa-actions .lm-pair button strong{margin-left:auto}
.lisa-root .lisa-setup{background:#f7fafc;flex:none;border-bottom:1px solid #dae3ea}
.lisa-root .lisa-setup .xp-row{border:0}
.lisa-root .lisa-setup footer{display:flex;align-items:center;gap:8px;padding:0 14px 10px}
.lisa-root .lisa-setup footer button{max-width:none}
.lisa-root .lisa-setup footer button:last-child{margin-left:auto}
.lisa-root[data-lisa-results]>.lisa-popup{position:absolute;top:46px;right:8px;bottom:auto;max-height:calc(100% - 55px);margin:0;padding:5px 4px 12px}
.lisa-root[data-linked-lisa] .lisa-panel>h3{display:none}
:is(.lisa-root,.study-tools) .lisa-bar #lisa26-filter{width:113px}
.lisa-root[data-lisa-results] .lm-colors{top:6px}
.lisa-root .lisa-summary{display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:#f5f8fa;border-top:1px solid #dae4e9;padding:5px 12px;font-size:11.5px;color:#486278}
.lisa-root .lisa-summary b{color:#22556a;font-weight:600}
.lisa-root .lisa-summary span:last-child{margin-left:auto}
.lisa-root[data-lisa-results] .lm-status{position:absolute;bottom:4px;right:4px;pointer-events:none;border:1px solid #dae4e9;background:#fffffff5;border-radius:5px}
:is(.lisa-root,.study-tools) .lisa-actions button[aria-pressed=true]:not(:hover){background:#e3f3ef;color:#005f55}
`;
