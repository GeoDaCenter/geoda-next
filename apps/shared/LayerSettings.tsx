import type {LegacyRecord} from './types.ts';
import {usePlotText} from './locale.tsx';
import {mapEdit,mapStyle} from './map-palette.ts';
import React, {useLayoutEffect, useRef, useState} from 'react';

type LayerSettingsLayerItem = LegacyRecord & {
  active: boolean;
};

type LayerSettingsLayer = LegacyRecord & {
  appearance: LegacyRecord & {
    fill: number[];
    outline: number[];
    visible: boolean;
    radius: number;
    boundary: boolean;
  };
  polygons: boolean;
  opacity: number;
  name: string;
  fields: string[];
  active: boolean;
  epsg: number;
  visible: boolean;
  rows: number;
  selected: number;
};

type LayerSettingsSource = LegacyRecord & {
  name: string;
  fields: string[];
  epsg: number;
};

type LayerSettingsLink = LegacyRecord & {
  layers: number[];
  fields: string[];
  lines: boolean;
  color: string;
};

type LayerSettingsCount = LegacyRecord & {
  pairs: number;
  related: number;
  unmatched: number;
  selectedUnmatched: number;
};

type LayerSettingsMenu = LegacyRecord & {
  x: number;
  y: number;
  index: number;
};

type LayerSettingsTargetLayer = LegacyRecord & {
  epsg: number;
};

export type LayerSettingsProject = LegacyRecord & {
  viewIds: number[];
  associations: LayerSettingsLink[];
  layers: LayerSettingsLayer[];
};

type LayerSettingsLayers = LayerSettingsLayer;

type LayerSettingsAssociationItem = LegacyRecord & {
  layers: number[];
};

type LayerSettingsCountItem = LayerSettingsCount & {
  target: number;
  related: number;
};


const hex=(color: number[])=>'#'+color.map((v: number)=>v.toString(16).padStart(2,'0')).join('');
const rgb=(value: string)=>value.slice(1).match(/../g)!.map((pair: string)=>parseInt(pair,16));
const format=(n: number)=>n.toLocaleString('en-US');

// A pointer drag previews a percentage locally. Publish one edit on release
// rather than reprojecting all layers for every pixel the thumb travels.
export function Opacity({ value, disabled, commit, id="layer-opacity" }: {value: number; disabled?: boolean; commit(value: number): void; id?: string}) {
  const t=usePlotText();
  const dragging = useRef(false);
  const [draft, setDraft] = useState<number | null>(null);
  const chosen = draft ?? value;
  const percent = Math.round(chosen * 1000) / 10 + '%';
  const release = (event: React.SyntheticEvent<HTMLInputElement>) => {
    if (!dragging.current) return;
    dragging.current = false;
    setDraft(null);
    const next = event.currentTarget.valueAsNumber;
    if (next !== value) commit(next);
  };
  return (
    <label>
      {t('Opacity')}
      <input
        id={id}
        type="range"
        min="0"
        max="1"
        step="any"
        value={chosen}
        aria-valuetext={percent}
        disabled={disabled}
        onPointerDown={(e) => {
          if (e.button === 0) dragging.current = true;
        }}
        onChange={(e) => {
          const next = e.currentTarget.valueAsNumber;
          if (dragging.current) setDraft(next);
          else commit(next);
        }}
        onPointerUp={release}
        onBlur={release}
        onPointerCancel={() => {
          dragging.current = false;
          setDraft(null);
        }}
      />
      <output>{percent}</output>
    </label>
  );
}

function CurrentAppearance({project,theme,onChange,close}: Required<Pick<React.ComponentProps<typeof LayerSettings>, 'project' | 'theme' | 'onChange' | 'close'>>){
  const t=usePlotText();
  const index=project.layers.findIndex((l: LayerSettingsLayerItem)=>l.active);
  const [style,setStyle]=useState(()=>mapStyle(theme));
  return <div className="layer-properties">
    <Opacity id="current-opacity" value={project.layers[index].opacity}
      commit={value=>onChange({action:'opacity',index,value})}/>
    <label>{t('Default Outline')}
      <input id="current-outline" type="color" value={style.outline} disabled={!style.outlines}
        onChange={e=>setStyle({...style,outline:e.target.value})}/>
    </label>
    <label><input id="current-outlines" type="checkbox" checked={style.outlines}
      onChange={e=>setStyle({...style,outlines:e.target.checked,boundary:false})}/>{t('Outlines Visible')}</label>
    <button id="current-apply" type="button" onClick={()=>{onChange(mapEdit(project,theme,style));close()}}>
      {t('Apply style')}
    </button>
  </div>;
}

function Appearance({layer,edit}: {layer: LayerSettingsLayer; edit(action: string, value: unknown): void}) {
  const t=usePlotText();
  const [fill,setFill]=useState(layer.appearance?.fill||null);
  const [outline,setOutline]=useState(layer.appearance?.outline||[37,72,106]);
  const [visible,setVisible]=useState(layer.appearance?.visible??layer.polygons);
  const [radius,setRadius]=useState<number|string>(layer.appearance?.radius??'');
  const invalid=radius!=='' && (!Number.isInteger(+radius) || +radius<1 || +radius>32);
  const [boundary,setBoundary]=useState(layer.appearance?.boundary||false);
  const [opacity,setOpacity]=useState(layer.opacity);
  return <div className="layer-properties">
    <h3>{t('Map appearance')}</h3>
    <label>
      {t('Change Fill Color')}
      <input type="color" id="overlay-fill" value={hex(fill||[143,193,190])}
        disabled={boundary} onChange={e=>setFill(rgb(e.target.value))}/>
    </label>
    <label>
      {t('Fill opacity')} · {Math.round(opacity*100)}%
      <input id="overlay-opacity" type="range" min="0" max="1" step=".01" value={opacity}
        disabled={boundary} onChange={e=>setOpacity(e.target.valueAsNumber)}/>
    </label>
    <>
      <label>
        {t('Change Outline Color')}
        <input id="overlay-outline" type="color" value={hex(outline)}
          disabled={!visible} onChange={e=>setOutline(rgb(e.target.value))}/>
      </label>
      <label>
        <input id="overlay-visible" type="checkbox" checked={visible} disabled={boundary}
          onChange={e=>setVisible(e.target.checked)}/> {t('Outline Visible')}
      </label>
      {layer.polygons?<label>
        <input id="overlay-boundary" type="checkbox" checked={boundary}
          onChange={e=>{setBoundary(e.target.checked);if(e.target.checked) setVisible(true);}}/>
        {t('Only Map Boundary')}
      </label>:<label>
        {t('Change Point Radius')}
        <input type="number" id="overlay-radius" min="1" step="1" max="32" placeholder={t('Auto')}
          style={{width:'68px'}} value={radius} aria-invalid={invalid} onChange={e=>setRadius(e.target.value)}/> px
        {invalid && <small role="alert">{t('Enter a whole number from 1 to 32, or leave blank for Auto.')}</small>}
      </label>}
    </>
    <div className="layer-buttons">
      <button type="button" id="overlay-reset" onClick={()=>edit('appearance',{opacity:1,style:null})}>{t('Reset')}</button>
      <button type="button" id="overlay-apply" disabled={invalid}
        onClick={()=>edit('appearance',{opacity,style:{fill,outline,visible,boundary,...(radius===''?{}:{radius:+radius})}})}>{t('Apply style')}</button>
    </div>
  </div>;
}

function Association({active,source,layer,link,count,edit}: {
  active: number;
  source: LayerSettingsSource;
  layer: LayerSettingsLayer;
  link?: LayerSettingsLink;
  count: LayerSettingsCount | undefined;
  edit: (action: string, value?: unknown, index?: number) => void;
}) {
  const t=usePlotText();
  const side=link?.layers.indexOf(active)??-1;
  const [field,setField]=useState(link?.fields[1-side]??null);
  const [associated,setAssociated]=useState(link?.fields[side]??null);
  const [lines,setLines]=useState(link?.lines??false);
  // A placeholder distinct from any source column (including a literal "?").
  const missing=(fields: string[])=>'?'.repeat(1+Math.max(...fields.map((f)=>f.length)));
  const options=(fields: string[])=><>
    <option value={missing(fields)} disabled>{t('Choose a field')}</option>
    <option value="">{t('(Use Sequences)')}</option>
    {fields.map((n)=><option key={n}>{n}</option>)}
  </>;
  const [color,setColor]=useState(link?.color||'#ff0000');
  return <div className="layer-properties">
    <h3>{t('Highlight Association')}</h3>
    <label>{t('Field')} · {layer.name}
      <select id="associate-field" value={field??missing(layer.fields)} onChange={e=>setField(e.target.value)}>
        {options(layer.fields)}
      </select>
    </label>
    <label>{t('Associated')} · {source.name}
      <select id="associate-source" value={associated??missing(source.fields)} onChange={e=>setAssociated(e.target.value)}>
        {options(source.fields)}
      </select>
    </label>
    <label><input type="checkbox" id="associate-lines" checked={lines}
      onChange={e=>setLines(e.target.checked)}/> {t('Show connect line')}</label>
    <label>{t('Change Associate Line Color')}
      <input type="color" id="associate-color" value={color} onChange={e=>setColor(e.target.value)} disabled={!lines}/>
    </label>
    <div className="layer-buttons">
      <button type="button" id="associate-set" disabled={field===null||associated===null} className="layer-primary"
        onClick={()=>edit('associate',{field,associated,lines,color})}>{t('Set Highlight Association')}</button>
      {link && <button type="button" id="associate-clear" onClick={()=>edit('clear_association')}>{t('Clear Highlight Association')}</button>}
    </div>
    {link && count && <>
      <small id="associate-summary">{format(count.pairs)} {t('matching pairs')} · {format(count.related)} {t('related records')}</small>
      {!!count.unmatched && <>
        <small id="associate-coverage" data-total={count.unmatched} data-selected={count.selectedUnmatched}>
          {format(count.unmatched)} {t('unmatched in')} {source.name} · {format(count.selectedUnmatched)} {t('selected')}
        </small>
        <button type="button" id="associate-unmatched" onClick={()=>edit('select_unmatched')}>
          {t('Select Unmatched Records')}
        </button>
      </>}
      <button type="button" id="associate-select" disabled={!count.related} onClick={()=>edit('select_associated')}>{t('Select Linked Records')}</button>
    </>}
    <small>{t('Brush the current map, plots or table to highlight related features. Select Linked Records switches to the linked layer and updates its selection.')}</small>
  </div>;
}

function PointRadius({layer,apply,close}: { layer: LayerSettingsLayer; apply: (index: number) => void; close: () => void }){
  const t=usePlotText();
  const dialog=useRef<HTMLDialogElement>(null);
  const [radius,setRadius]=useState<number|string>(layer.appearance?.radius??2);
  useLayoutEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    el.querySelector('input')!.select()!;
    return ()=>el.close();
  },[]);
  return <dialog ref={dialog} id="point-radius" aria-labelledby="radius-title" onCancel={e=>{e.stopPropagation();close();}}>
    <form onSubmit={e=>{e.preventDefault();apply(+radius);}}>
      <h3 id="radius-title">{t('Change Point Radius')}</h3>
      <label>{t('Point Radius')} <input type="number" required min="1" max="32" step="1" value={radius}
        onChange={e=>setRadius(e.target.value)}/> px</label>
      <div className="layer-buttons">
        <button type="submit" className="layer-primary">{t('OK')}</button>
        <button id="radius-close" type="button" onClick={close}>{t('Close')}</button>
      </div>
    </form>
  </dialog>;
}

function LayerMenu({menu,pointRadius,layer,source,targetLayer,link,picked,edit,dismiss,confirm}: {
  menu: LayerSettingsMenu;
  pointRadius: () => void;
  layer: LayerSettingsLayer;
  source: LayerSettingsSource;
  targetLayer: LayerSettingsTargetLayer;
  link?: LayerSettingsLink;
  picked?: number|null;
  edit: (action: string, value?: unknown, index?: number) => void;
  dismiss: () => void;
  confirm: () => void;
}) {
  const t=usePlotText();
  const ref=useRef<HTMLDivElement>(null);
  const current=layer.active;
  useLayoutEffect(()=>{
    const el=ref.current!;
    const {width,height}=el.getBoundingClientRect();
    el.style.left=Math.max(5,Math.min(menu.x,window.innerWidth-width-5))+'px';
    el.style.top=Math.max(5,Math.min(menu.y,window.innerHeight-height-5))+'px';
    el.querySelector<HTMLElement>('button:enabled')?.focus();
    function outside(e: PointerEvent){if(!el.contains(e.target as Node))dismiss();}
    document.addEventListener('pointerdown',outside,true);
    return ()=>document.removeEventListener('pointerdown',outside,true);
  },[menu]);
  function move(e: React.KeyboardEvent) {
    if(e.key==='Escape'){
      e.preventDefault();
      e.stopPropagation();
      dismiss();
      document.querySelector<HTMLElement>('[data-layer="'+menu.index+'"]')?.focus();
      return;
    }
    if(e.key==='Tab'){dismiss();return;}
    if(!['ArrowUp','ArrowDown','Home','End'].includes(e.key))return;
    e.preventDefault();
    const items=Array.from<HTMLButtonElement>(ref.current!.querySelectorAll('button:enabled'));
    const idx=items.indexOf(document.activeElement as HTMLButtonElement);
    items[e.key==='Home'?0:e.key==='End'?items.length-1:
      (idx+items.length+(e.key==='ArrowUp'?-1:1))%items.length]?.focus();
  }
  function item(id: string,text: string,run: () => void,disabled=false){
    return <button type="button" role="menuitem" id={'layer-menu-'+id}
      disabled={disabled} onClick={()=>{dismiss();run();}}>{t(text)}</button>;
  }
  // Style and key edits are reviewed together in the settings panel.
  function focus(id: string,toggle=false,requires: string | null=null) {
    const el=document.getElementById(id) as HTMLButtonElement;
    if(!el)return;
    const section=el.closest('details');
    if(section)section.open=true;
    if(requires && el.disabled)document.getElementById(requires)?.click();
    requestAnimationFrame(()=>{
      if(toggle)el.click();
      el.focus();
      el.scrollIntoView({block:'nearest'});
    });
  }
  return <div className="layer-menu" role="menu" aria-label={layer.name} ref={ref} onKeyDown={move}>
    {layer.epsg>0 && <>
      {item('full','Layer Full Extent',()=>edit('fitlayer',null,menu.index),!layer.visible)}
      {item('zoom','Zoom to Selected',()=>edit('fitselection',null,menu.index),!layer.visible||!picked)}
      {source.epsg>0 && <>
        <hr/>
        {item('associate','Set Highlight Association…',()=>focus('associate-field'),!targetLayer?.epsg)}
        {item('clear','Clear Highlight Association',()=>edit('clear_association'),!link)}
        {item('color','Change Associate Line Color…',()=>focus('associate-color',false,'associate-lines'),!link)}
      </>}
      {!current && <>
        <hr/>
        {item('fill','Change Fill Color…',()=>focus('overlay-fill',false,'overlay-boundary'))}
        {item('outline','Change Outline Color…',()=>focus('overlay-outline',false,'overlay-visible'))}
        {item('visible','Outline Visible',()=>focus('overlay-visible',true,'overlay-boundary'))}
        {layer.polygons?item('boundary','Only Map Boundary',()=>focus('overlay-boundary',true))
          :item('radius','Change Point Radius…',pointRadius)}
      </>}
      <hr/>
    </>}
    {item('show',layer.visible?'Hide':'Show',()=>edit('visible',!layer.visible,menu.index))}
    {!current && item('activate','Make Current',()=>edit('activate'))}
    {!current && item('remove','Remove…',confirm)}
  </div>;
}

// The active domain is independent of paint order. The active layer keeps
// its thematic legend. A row dialog follows the layer ID across reorderings.
export function LayerSettings({project,counts,selectionCount,onChange,close,onStyle,layerId,theme}: {
  layerId?: string | number;
  theme?: {field:string;method:string;k:number}&Parameters<typeof mapStyle>[0];
  project: LayerSettingsProject;
  counts: LayerSettingsCountItem[];
  selectionCount: number | null;
  onChange: (edit: LegacyRecord & {action:string}) => void;
  close: () => void;
  onStyle?: () => void;
}) {
  const t=usePlotText();
  const [menu,setMenu]=useState<LayerSettingsMenu | null>(null);
  const [radiusTarget,promptRadius]=useState<number | null>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const drag=useRef<number>(null);
  const layers: LayerSettingsLayers[]=project.layers, associations=project.associations??[];
  const active=layers.findIndex(l=>l.active), source=layers[active];
  const order=layers.map((_,i)=>i).reverse();
  const other=order.filter(i=>i!==active);
  const focused=layerId!=null;
  const id=(i: number)=>project.viewIds?.[i]??i;
  const row=focused?order.find(i=>id(i)===layerId):undefined;
  const current=focused&&row===active;
  const [selected,setSelected]=useState(()=>id(other.find(i=>layers[i].epsg)??other[0]));
  const target=focused&&!current?row??-1:other.find(i=>id(i)===selected)??other[0];
  const layer=layers[target];
  const link=associations.find((a: LayerSettingsAssociationItem)=>a.layers.includes(active) && a.layers.includes(target));
  const count=counts?.find((c: LayerSettingsCountItem)=>c.target===target);
  const [remove,setRemove]=useState(false);
  const edit=(action: string,value: unknown=null,index=target)=>{
    onChange({action,index,value});
    if(action!=='visible')close();
  };
  useLayoutEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  useLayoutEffect(()=>{
    if(focused&&row===undefined)close();
  },[focused,row]);
  function context(e: React.MouseEvent<HTMLElement | SVGElement> | React.KeyboardEvent<HTMLButtonElement>,i: number) {
    e.preventDefault();
    choose(i);
    const box=e.currentTarget.getBoundingClientRect();
    setMenu({index:i,x:('clientX' in e&&e.clientX)||box.left+30,y:('clientY' in e&&e.clientY)||box.bottom});
  }
  function choose(i: number) {
    setMenu(null);
    if(i!==active) {setSelected(id(i));setRemove(false);}
  }
  return <dialog ref={dialog} id="layer-settings-dialog" aria-labelledby="map-settings-title" onCancel={close}>
    <style>{`
      #layer-settings-dialog {font:500 13px system-ui;color:#213e56;border:1px solid #bdcfdc;
        border-radius:12px;box-shadow:0 14px 48px #132e4630;box-sizing:border-box;background:#fff;
        padding:0;width:min(670px,96vw);max-height:95vh;white-space:normal;-webkit-app-region:no-drag}
      #layer-settings-dialog::backdrop {background:#1b344b33}
      #layer-settings-dialog .layer-head {position:sticky;top:0;z-index:1;display:flex;align-items:center;
        justify-content:space-between;padding:12px 16px;background:#f1f6f9;gap:8px;border-bottom:1px solid #d9e4eb}
      #layer-settings-dialog h2,#layer-settings-dialog h3 {margin:0;color:#174475;font-size:16px}
      #layer-settings-dialog h3 {font-size:14px}
      #layer-settings-dialog .layer-grid {display:grid;grid-template-columns:1fr;gap:14px;padding:16px}
      #layer-settings-dialog .layer-properties {display:flex;flex-flow:column;align-items:stretch;gap:11px;min-width:0}
      #layer-settings-dialog label {display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-start;overflow-wrap:anywhere}
      #layer-settings-dialog select {width:100%;display:block;overflow:hidden;text-overflow:ellipsis}
      #layer-settings-dialog button {min-height:29px;height:auto;white-space:normal;padding:5px 8px}
      #layer-settings-dialog .layer-menu {position:fixed;z-index:5;display:grid;background:white;padding:5px;
        max-height:calc(100vh - 24px);max-width:calc(100vw - 24px);overflow:auto;box-sizing:border-box;
        border-radius:8px;border:1px solid #b5c9d8;box-shadow:0 7px 23px #1b344b33}
      #layer-settings-dialog .layer-menu button {justify-content:flex-start;border:0;cursor:pointer}
      #layer-settings-dialog .layer-menu button:focus {background:#e5f5f1;color:#07504e}
      #layer-settings-dialog .layer-menu hr {height:1px;border:none;background:#d9e4eb;width:100%;margin:3px 0}
      #layer-settings-dialog .layer-primary {background:#086d6c;color:white;border-color:#086d6c}
      #layer-settings-dialog .layer-buttons {display:flex;gap:6px;flex-wrap:wrap}
      #layer-settings-dialog .layer-stack {display:grid;gap:4px;max-height:245px;overflow:auto}
      #layer-settings-dialog .layer-stack button {justify-content:flex-start;cursor:grab;text-align:left;
        overflow-wrap:anywhere;gap:7px}
      #layer-settings-dialog .layer-stack button[aria-pressed=true] {border-color:#19837f;background:#e5f5f1}
      #layer-settings-dialog .layer-stack [data-current=true] {color:#507389;background:#f4f7fb}
      #point-radius {color:inherit;background:inherit;border:1px solid #9cafbf;border-radius:9px;padding:18px;min-width:230px}
      #point-radius h3 {margin:0 0 15px}
      #point-radius .layer-buttons {margin-top:15px}
      #layer-settings-dialog .layer-stack em {display:inline-block;flex:none;width:18px;height:12px;border:1px solid #8aa4b5;border-radius:2px}
      #layer-settings-dialog input[type=color] {height:23px;width:35px;padding:1px;border:1px solid #adbfca;background:white}
      #layer-settings-dialog input[type=range] {width:100%}
      #layer-settings-dialog small {display:block;line-height:1.5;font-size:12px;color:#486377;overflow-wrap:anywhere}
      #layer-settings-dialog .layer-head button {margin-left:auto}
      #layer-settings-dialog .layer-head button + button {margin-left:0}
      #layer-settings-dialog button {display:flex;align-items:center;justify-content:center;width:auto;flex-direction:row;font:inherit;color:#214462;background:white;border:1px solid #bdcdda;border-radius:5px;cursor:pointer}
      #layer-settings-dialog button:disabled {opacity:.5}
      #layer-settings-dialog button:not(:disabled):hover {background:#ecf7fa;color:#086d6c}
      #layer-settings-dialog .layer-row {display:flex;gap:9px;align-items:center}
      #layer-settings-dialog .layer-row [data-layer]{display:flex;flex:1;min-width:0;align-items:center;height:auto}
      #layer-settings-dialog .layer-row small {margin-left:auto;flex:none}
      #layer-settings-dialog .layer-row [role=switch]{width:30px;height:17px;min-height:0;border:none;border-radius:16px;padding:2px;background:#8493a1;cursor:pointer;display:block}
      #layer-settings-dialog .layer-row [role=switch][aria-checked=true]{background:#15836f}
      #layer-settings-dialog .layer-row [role=switch]::after{content:'';display:block;background:white;width:13px;height:13px;border-radius:50%}
      #layer-settings-dialog .layer-row [role=switch][aria-checked=true]::after{margin-left:auto}
      #layer-settings-dialog details{border-top:1px solid #dde6ec;padding-top:10px}
      #layer-settings-dialog summary{font-weight:650;cursor:pointer}
      #layer-settings-dialog details h3 {display:none}
      #layer-settings-dialog details .layer-properties{margin-top:12px}
      body.dialog-window #layer-settings-dialog{margin:0;width:100%;max-width:100%;max-height:100vh;border:0;box-shadow:none;border-radius:0}
      body.dialog-window #layer-settings-dialog::backdrop {background:transparent}
      @media(max-width:710px){#layer-settings-dialog .layer-grid{grid-template-columns:1fr}
        #layer-settings-dialog .layer-grid>div:first-child{grid-column:1/-1}
        #layer-settings-dialog .layer-stack{max-height:100px}}
      @media(max-width:480px){#layer-settings-dialog .layer-grid{grid-template-columns:1fr}}
    `}</style>
    <div className="layer-head">
      <h2 id="map-settings-title">{t('Map Layer Settings')}</h2>
      <small>{focused?layers[row??-1]?.name:t('Current map')+' · '+source.name}</small>
      {onStyle&&<button type="button" id="layer-styles" onClick={()=>{dialog.current?.close();close();onStyle()}}>{t('Layers & style…')}</button>}
      <button type="button" id="layer-settings-close" onClick={close}>{t('Close')}</button>
    </div>
    <div className="layer-grid">
      {!focused&&<div className="layer-properties">
        <h3>{t('Map order')}</h3>
        <div className="layer-stack">
          {order.map((i: number)=>{
            const l=layers[i],current=i===active;
            const selected=current?selectionCount:counts?.find((c: LayerSettingsCountItem)=>c.target===i)?.related??l.selected;
            return <div className="layer-row" key={i}>
            <button type="button" role="switch" aria-label={l.name} aria-checked={l.visible} onClick={()=>edit('visible',!l.visible,i)}/>
            <button type="button" data-name={l.name} draggable data-layer={i} data-current={current} aria-pressed={i===target}
              aria-haspopup="menu" aria-expanded={menu?.index===i}
              onClick={()=>choose(i)} onContextMenu={e=>context(e,i)}
              onKeyDown={e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')) context(e,i);}}
              onDragStart={e=>{drag.current=i;e.dataTransfer.setData('text/plain',String(i));}}
              onDragEnd={()=>{drag.current=null;}}
              onDragOver={e=>e.preventDefault()}
              onDrop={e=>{
                e.preventDefault();
                if(drag.current!==null && drag.current!==i) edit('move',i,drag.current);
              }}>
              <em style={{background:l.visible?hex(l.appearance?.fill||[108,175,180]):'transparent'}}/>
              {l.name}{current?' '+t('(current)'):''}
              <small>{format(selected??0)}/{format(l.rows)} {t('selected')}</small>
            </button></div>;
          })}
        </div>
        <small>{t('Drag to reorder. Right-click a layer for options or press Shift + F10.')}</small>
        {radiusTarget===target&&layer&&!layer.polygons&&<PointRadius layer={layer} close={()=>promptRadius(null)}
          apply={radius=>{
            const previous=layer.appearance??{fill:null,outline:[37,72,106],visible:true,boundary:false};
            onChange({index:target,action:'appearance',value:{opacity:layer.opacity,style:{...previous,radius}}});
            promptRadius(null);
          }}/>}
        {menu && <LayerMenu pointRadius={()=>promptRadius(target)} {...{menu,source,link,edit}} targetLayer={layer} layer={layers[menu.index]}
          picked={menu.index===active?selectionCount:link?count?.related:layer.selected}
          dismiss={()=>setMenu(null)} confirm={()=>{
            setRemove(true);
            requestAnimationFrame(()=>document.getElementById('layer-confirm-remove')?.focus());
          }}/>}
        {layer && <>
          {other.length>1&&<label>{t('Select layer')}
            <select id="associate-layer" value={target} onChange={e=>choose(+e.target.value)}>
              {other.map((i: number)=><option key={i} value={i}>{layers[i].name}</option>)}
            </select>
          </label>}
          <div className="layer-buttons">
            <button type="button" disabled={target===layers.length-1} onClick={()=>edit('up')}>{t('Move up')}</button>
            <button type="button" disabled={!target} onClick={()=>edit('down')}>{t('Move down')}</button>
            <button type="button" onClick={()=>edit('activate')}>{t('Make Current')}</button>
            <button type="button" id="layer-confirm-remove" onClick={()=>remove?edit('remove'):setRemove(true)}>{t(remove?'Confirm removal':'Remove')}</button>
          </div>
        </>}
      </div>}
      {current&&theme&&source.epsg>0&&<details open>
        <summary>{t('Map appearance')} · {source.name}</summary>
        <CurrentAppearance {...{project,theme,onChange,close}}/>
      </details>}
      {!current&&layer?.epsg>0&&<details open={focused}>
        <summary>{t('Map appearance')} · {layer.name}</summary>
        <Appearance key={'appearance'+target+JSON.stringify([layer.opacity,layer.appearance])} {...{layer,edit}}/>
      </details>}
      {source.epsg>0&&(layer?.epsg>0||current)&&<details open={focused}>
        <summary>{t('Highlight Association')}{layer?' · '+layer.name:''}</summary>
        {current&&other.length>1&&<label>{t('Select layer')}
          <select id="associate-layer" value={target} onChange={e=>choose(+e.target.value)}>
            {other.map(i=><option key={id(i)} value={i}>{layers[i].name}</option>)}
          </select>
        </label>}
        {layer?.epsg>0?<Association key={'links'+id(target)} {...{source,active,layer,link,count,edit}}/>:
          <small>{t('Add another map layer to link highlights.')}</small>}
      </details>}
    </div>
  </dialog>;
}
