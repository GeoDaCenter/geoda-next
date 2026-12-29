import {usePlotText} from './locale.tsx';
import React,{useState,useRef,useLayoutEffect} from 'react';
import {palette,presets} from './palette106.mjs';

type ColorRamp = {
  ramp: string[];
};

function Strip({colors}: { colors: string[] }){
  return <span className="pal-strip" aria-hidden="true">
    {colors.map((color,i)=><span key={i} data-sample={color} style={{background:color,flex:1}}/>)}
  </span>;
}

export function PalettePicker({colors,onChange,embedded=false}: { colors: string[]; onChange: (ramp: string[]) => void; embedded?: boolean }){
  // Multiple independent study windows can share one Web document.
  const t=usePlotText();
  const uid=React.useId().replace(/[^a-z0-9]/gi,'');
  const prefix=embedded?'map-'+uid+'-':'';
  const scope=embedded?'.stat-view':'#legend-options';
  const anchor='--palette'+prefix;
  const menu=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),search=useRef<HTMLInputElement>(null);
  const [query,filter]=useState(''),[cursor,move]=useState(0),[open,toggle]=useState(false);
  const all=Object.entries<{label:string; group:string}>(presets).map(([id,{label,group}])=>({id,label,group,ramp:palette(id,colors.length)}));
  // Derive the name from the actual colors so reopened projects and hand edits agree.
  const match=(r: number[])=>r.join()===colors.join().toLowerCase();
  const selected=all.find(p=>match(p.ramp))||all.find(p=>match([...p.ramp].reverse()));
  const title=selected?t(selected.label)+(match(selected.ramp)?'':' · '+t('reversed')):t('Custom');
  const list=all.filter(p=>(p.group+' '+p.label+' '+t(p.group)+' '+t(p.label)).toLowerCase().includes(query.trim().toLowerCase()));
  const active=list[cursor];
  useLayoutEffect(()=>{
    if(open){
      search.current?.focus({preventScroll:true});
      menu.current!.querySelector('[data-active=true]')?.scrollIntoView({block:'nearest'});
    }
  },[open,cursor,query]);
  function choose(p: ColorRamp | null){
    if(p)onChange(p.ramp);
    menu.current!.hidePopover();
    trigger.current?.focus({preventScroll:true});
  }
  function key(e: React.KeyboardEvent<HTMLInputElement>){
    if(e.nativeEvent.isComposing)return;
    if(e.key==='Tab'){menu.current!.hidePopover();return}
    if(e.key==='Enter'){if(active)choose(active)}
    else if(e.key==='Escape')choose(null);
    else if(e.key==='ArrowDown')move(Math.max(0,Math.min(list.length-1,cursor+1)));
    else if(e.key==='ArrowUp')move(Math.max(0,cursor-1));
    else return;
    e.preventDefault();
    e.stopPropagation();
  }
  return <>
    <style>{`
      #legend-options .pal-row{display:grid;grid-template-columns:32% 1fr 16px;align-items:center;gap:10px;
        width:100%;text-align:left;background:white;color:#203b55;min-height:33px;border:1px solid transparent}
      #legend-options .pal-strip{display:flex;height:17px;border-radius:4px;overflow:hidden;outline:1px solid #16364b15}
      #legend-options #legend-palette{height:39px;border-color:#aec5d5;anchor-name:--palette}
      #legend-options #legend-palette:hover,#legend-options #legend-palette[aria-expanded=true]{border-color:#00746f}
      #legend-options #palette-menu{position:fixed;position-anchor:--palette;position-area:bottom;inset:auto;
        align-self:start;margin:3px 0;width:anchor-size(width);box-sizing:border-box;max-height:min(345px,100% - 8px);
        padding:6px;background:white;border:1px solid #b5c7d9;border-radius:9px;box-shadow:0 9px 24px #17365030;
        font:500 13px system-ui;color:#203b55;position-try-fallbacks:flip-block}
      #legend-options #palette-menu:popover-open{display:flex;flex-direction:column}
      #legend-options #palette-filter{font:inherit;color:inherit;background:white;width:100%;box-sizing:border-box;
        border-radius:5px;padding:7px 9px;height:34px;border:1px solid #abc4d6;outline-color:#00746f;flex:none}
      #legend-options #palette-list{overflow-y:auto;overscroll-behavior:contain;margin-top:4px}
      #legend-options .pal-caption{padding:7px 10px 4px;color:#506f85;font:650 11px system-ui;letter-spacing:.05em;text-transform:uppercase}
      #legend-options .pal-row[aria-selected=true]{background:#e2f4f1;color:#00655e}
      #legend-options .pal-row[data-active=true],#legend-options .pal-row:hover{border-color:#00746f}
    `.replaceAll('#legend-options',scope).replaceAll('#palette-', '#'+prefix+'palette-')
      .replaceAll('#legend-palette','#'+prefix+'legend-palette').replaceAll('--palette',anchor)}</style>
    <button type="button" ref={trigger} id={prefix+'legend-palette'} className="pal-row" popoverTarget={prefix+'palette-menu'}
      aria-label={t('Palette')+' · '+title} aria-expanded={open} data-preset={selected?.id||'custom'}>
      <span>{title}</span><Strip colors={colors}/><span aria-hidden="true">▾</span>
    </button>
    <div id={prefix+'palette-menu'} ref={menu} popover="auto" onToggle={e=>{
      const shown=e.currentTarget.matches(':popover-open');
      toggle(shown);
      filter('');
      move(Math.max(0,selected?all.indexOf(selected):-1));
    }}>
      <input ref={search} id={prefix+'palette-filter'} role="combobox" autoComplete="off" aria-label={t('Find a palette')}
        placeholder={t('Search palettes by name or group')} aria-expanded={open} aria-controls={prefix+'palette-list'}
        aria-activedescendant={active?prefix+'pal-'+active.id:undefined} value={query} onKeyDown={key}
        onChange={e=>{filter(e.target.value);move(0)}}/>
      <div id={prefix+'palette-list'} role="listbox" aria-label={t('Color palettes')}>
        {list.map((p,i)=><React.Fragment key={p.id}>
          {list[i-1]?.group!==p.group&&<div className="pal-caption" role="presentation">{t(p.group)}</div>}
          <button type="button" className="pal-row" role="option" id={prefix+'pal-'+p.id} data-ramp={p.id}
            tabIndex={-1} aria-selected={selected===p} data-active={active===p}
            onMouseDown={e=>e.preventDefault()} onClick={()=>choose(p)}>
            <span>{t(p.label)}</span><Strip colors={p.ramp}/><span aria-hidden="true">{selected===p?'✓':''}</span>
          </button>
        </React.Fragment>)}
      </div>
      {!list.length&&<div role="status" style={{padding:12}}>{t('No matching palettes')}</div>}
    </div>
  </>;
}
