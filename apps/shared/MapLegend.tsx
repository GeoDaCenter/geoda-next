import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord} from './types.ts';
import {usePlotText} from './locale.tsx';
import {useDark,displayMap} from './Appearance.tsx';
import React,{useLayoutEffect,useRef,useState} from 'react';
import {usePlotAlpha} from './PlotTransparency.tsx';
import {SelectionTransparency} from './SelectionTransparency.tsx';
import {coloredClasses,recolor,mapStyle,selectionAlpha,observeMapAlpha,mapAlphaProfile} from './map-palette.ts';
import {PalettePicker} from './PalettePicker.tsx';
import {legendOrder} from './legend-order.ts';

export type MapLegendTheme = LegacyRecord & {
  profiles?: MapLegendProfileItem[];
  legend: (LegacyRecord & {
    ranks?: LegacyRecord & {
      ties: {first: number; last: number; value: string}[];
      first: number;
      last: number;
      min: number;
      max: number;
    };
    color:string;
    label: string;
    count: number;
  })[];
  mapStyle?: Partial<import('./map-palette.ts').MapStyle>;
  breaks?:number[];
  method?: string | null;
  field?: string;
};

type MapLegendProfileItem = LegacyRecord & {
  title: string;
};

type MapLegendMapItem = LegacyRecord & {
  count: number;
  label: string;
};

export type MapLegendHex = string;


// Presentation only. The Rust theme retains numeric breaks, class membership,
// and exact labels in both hosts even when displayed precision is reduced.
export function legendLabel(theme: Partial<MapLegendTheme>,label: string,auto: ((value: string) => string) | undefined,style=theme.mapStyle){
  const custom=theme.profiles?.find((d: MapLegendProfileItem)=>'custom:'+d.title===theme.method);
  if(custom?.labels || theme.method==='unique')return label;
  const at=label.lastIndexOf(' · ')+3;
  const start=at===2?0:at;
  const format=(s: string)=>{
    if(style?.scientific)return Number(s).toExponential(style.precision??3);
    if(style?.precision!=null){
      const formatted=Number(s).toFixed(style.precision);
      return style.trimZeros&&formatted.includes('.')?formatted.replace(/\.?0+$/,''):formatted;
    }
    return auto?auto(s):s;
  };
  return label.slice(0,start)+label.slice(start).replace(/[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?/g,format);
}

export {mapEdit,mapStyle} from './map-palette.ts';

export function legendImage(theme: MapLegendTheme,original=mapStyle(theme),compact?: (value: string) => string){
  const style=displayMap(original,false);
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d')!;
  const order=legendOrder(theme);
  const rows=order.map((i: number)=>theme.legend[i]).map((c: MapLegendMapItem)=>legendLabel(theme,c.label,compact,style)+' ('+c.count.toLocaleString('en-US')+')');
  ctx.font='bold 15px system-ui';
  const width=Math.max(215,Math.ceil(Math.max(...[theme.field??'',...rows].map(text=>ctx.measureText(text).width)))+51);
  canvas.width=width*2;
  canvas.height=(48+26*rows.length)*2;
  ctx.scale(2,2);
  ctx.fillStyle=style.background;
  ctx.fillRect(0,0,width,canvas.height/2);
  ctx.fillStyle=ink(style.background);
  ctx.font='bold 15px system-ui';
  ctx.fillText(theme.field??'',13,25);
  ctx.font='14px system-ui';
  rows.forEach((label: string,i: number)=>{
    const y=40+i*26;
    ctx.fillStyle=style.colors[order[i]];
    ctx.fillRect(13,y,18,17);
    if(style.outlines){ctx.strokeStyle=style.categoryOutlines?.[order[i]]||style.outline||'#f7faff';ctx.strokeRect(13,y,18,17)}
    ctx.fillStyle=ink(style.background);
    ctx.fillText(label,39,y+14);
  });
  return canvas;
}
export function ink(hex: MapLegendHex){
  const [r,g,b]=hex.slice(1).match(/../g)!.map((n: string)=>parseInt(n,16));
  return r*.3+g*.59+b*.11<140?'#fff':'#112b43';
}

export function legendPng(theme: MapLegendTheme,style: import('./map-palette.ts').MapStyle,compact: (value: string) => string){
  const canvas=legendImage(theme,style,compact);
  // Browser clipboard writes need transient user activation: start the write
  // within the click handler and let the browser await the PNG promise.
  return new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('PNG encoding failed.'))));

}

export async function copyPng(png: Blob | Promise<Blob>){
  if(window.geo?.copyImage)return window.geo.copyImage(new Uint8Array(await (await png).arrayBuffer()));
  if(!navigator.clipboard?.write||!window.ClipboardItem)throw Error('Image clipboard unavailable. Use a secure window.');
  await navigator.clipboard.write([new ClipboardItem({'image/png':png})]);
}

function LegendPalettes({theme,colors,change}: { theme: MapLegendTheme; colors: string[]; change: (patch: LegacyRecord) => void }){
  const t=usePlotText(),ids=coloredClasses(theme);
  if(!ids.length)return null;
  function set(ramp:string[]){change({colors:recolor(theme,colors,ramp)})}
  return <div aria-label="GeoDa palettes" style={{marginTop:12}}>
    <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:6}}>
      <strong>{t('Color scheme')}</strong>
      <button type="button" id="legend-reverse" onClick={()=>set(ids.map((i: number)=>colors[i]).reverse())}>{t('Reverse colors')}</button>
    </div>
    <PalettePicker colors={ids.map((id: number)=>colors[id])} onChange={set}/>
    <div style={{display:'flex',alignItems:'center',gap:5,marginTop:12}}>
      <strong style={{marginRight:'auto'}}>{t('Edit colors')}</strong>
      {ids.map((id: number,i: number)=><input key={id} type="color" aria-label={t('Class')+' '+(i+1)+' · '+t('Fill Color')} title={theme.legend[id].label}
        value={colors[id]} data-swatch={id} style={{minWidth:0,width:27,height:29,padding:0,cursor:'pointer'}}
        onChange={e=>change({colors:colors.map((c,k)=>k===id?e.target.value:c)})}/>)}
    </div>
  </div>;
}

export function LegendOptions({theme,index,compact,edit,apply,close,inspect,independent=false,allowBoundary=!independent,cartogram=false}: {
  theme: MapLegendTheme;
  index: number;
  compact: (value: string) => string;
  edit?: (name: string) => void;
  apply: (value: LegacyRecord | null) => void;
  close: () => void;
  inspect?: (value: number) => void;
  independent?: boolean;
  allowBoundary?: boolean;
  cartogram?: boolean;
}){
  const t=usePlotText();
  const [style,set]=useState(()=>mapStyle(theme));
  const ownStroke=style.categoryOutlines?.[index];
  function stroke(value: string){
    const list=theme.legend.map((_: unknown,i: number)=>i===index?value:style.categoryOutlines?.[i]||'');
    change({categoryOutlines:list.some(Boolean)?list:undefined,outlines:true,boundary:false});
  }
  const plotAlpha=usePlotAlpha();
  const profile=React.useSyncExternalStore(observeMapAlpha,mapAlphaProfile);
  const visual=displayMap(style,useDark());
  const ranks=theme.legend[index].ranks;
  const [status,notify]=useState('');
  const dialog=useRef<HTMLDialogElement>(null);
  const change=(patch: LegacyRecord)=>{set(old=>({...old,...patch}));notify('')};
  const fill=(color: string)=>change({colors:style.colors.map((c: string,i: number)=>i===index?color:c)});
  useLayoutEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>{el.close();};
  },[]);
  const save=(next: LegacyRecord | null)=>{apply(next);close()};
  const copy=async()=>{
    try{
      const png=legendPng(theme,visual,compact);
      if(window.study?.copyImage)await window.study.copyImage(new Uint8Array(await (await png).arrayBuffer()));
      else await copyPng(png);
      notify(t('Copied legend.'));
    }
    catch(e){notify(errorMessage(e))}
  };
  return <dialog id="legend-options" aria-labelledby="legend-title" ref={dialog} onCancel={close}>
    <style>{`
      #legend-options{font:500 13px system-ui;white-space:normal;color:#203b55;background:white;
        box-shadow:0 14px 48px #132e4630;padding:16px;border:1px solid #b5c7d9;border-radius:12px;
        max-height:93vh;width:min(502px,94vw);max-width:none;box-sizing:border-box;-webkit-app-region:no-drag}
      #legend-options::backdrop{background:#1b344b33}
      #legend-options h2{font:650 17px system-ui;color:#174475;margin:0 0 12px}
      #legend-options strong{font:600 13px system-ui;letter-spacing:0}
      #legend-options button span{font:inherit}
      #legend-options .lg-preview{display:flex;align-items:center;gap:8px;padding:10px;border-radius:6px;
        font-variant-numeric:tabular-nums;overflow-wrap:anywhere;border:1px solid #cad8de}
      #legend-options .lg-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px 16px;margin:15px 0}
      #legend-options label{display:flex;align-items:center;justify-content:space-between;gap:5px}
      #legend-options input[type=color]{width:34px;height:26px;border-radius:4px;background:white;border:1px solid #b5c7d9}
      #legend-options input[type=checkbox]{width:16px;height:16px;accent-color:#00746f}
      #legend-options .lg-grid select{width:auto;max-width:60%;margin:0;padding:3px;border:1px solid #b5c7d9;border-radius:5px}
      #legend-options .selection-transparency summary{cursor:pointer;font-weight:600}
      #legend-options .selection-transparency label{margin-top:6px}
      #legend-options .selection-transparency input{margin-left:auto;width:40%;min-width:60px;accent-color:#00746f}
      #legend-options .selection-transparency output{font-variant-numeric:tabular-nums}
      #legend-options .lg-actions{display:flex;justify-content:flex-end;gap:6px;flex-wrap:wrap;margin-top:10px}
      #legend-options button{font:inherit;display:block;height:auto;width:auto;color:#205776;background:#f1f7fa;
        border:1px solid #c0d4e1;padding:6px 10px;border-radius:6px;cursor:pointer}
      #legend-options button:hover{border-color:#00746f}
      #legend-options #legend-apply{background:#00746f;color:#fff;border-color:#00746f;min-width:64px}
    `}</style>
    <form onSubmit={e=>{e.preventDefault();save(style)}}>
      <h2 id="legend-title">{t('Legend Options')} · {theme.field}</h2>
      <div className="lg-preview" style={{background:visual.background,color:ink(visual.background)}}>
        <span style={{width:17,height:17,flex:'none',background:style.colors[index],
          border:style.outlines?'2px solid '+(ownStroke||style.outline):'none'}}/>
        {legendLabel(theme,theme.legend[index].label,compact,style)} ({theme.legend[index].count})
      </div>
      {ranks&&inspect&&<div className="lg-ranks" style={{display:'grid',gap:6,marginTop:10}}>
        <button type="button" data-rank={ranks.first} onClick={()=>{close();inspect(ranks.first)}}>
          View ranks {ranks.first}–{ranks.last} in Table · {compact(String(ranks.min))} to {compact(String(ranks.max))}
        </button>
        {ranks.ties.length>0&&<small>Equal values stay together at a quantile break. Show the class in Table and go to a tie.</small>}
        {ranks.ties.map(({first,last,value}: { first: number; last: number; value: string })=><button type="button" data-rank-tie={first} key={first}
          title={'Sort '+theme.field+' ascending · '+value} onClick={()=>{close();inspect(first)}}>
          {compact(value)} · {last-first+1} tied · ranks {first}–{last}
        </button>)}
      </div>}
      <LegendPalettes theme={theme} colors={style.colors} change={change}/>
      <div className="lg-grid">
        <label>{t('Fill Color')}<input type="color" id="legend-fill" value={style.colors[index]} onChange={e=>fill(e.target.value)}/></label>
        <label>{t('Category Outline')}<input type="color" id="legend-category-outline"
          value={ownStroke||style.outline} onChange={e=>stroke(e.target.value)}/></label>
        <button type="button" id="legend-inherit" disabled={!ownStroke} onClick={()=>stroke('')}>{t('Use default outline')}</button>
        <label>{t('Default Outline')}<input type="color" id="legend-outline" value={style.outline} onChange={e=>change({outline:e.target.value})}/></label>
        <label>{t('Legend Background Color')}<input type="color" id="legend-bg" value={visual.background} onChange={e=>change({background:e.target.value})}/></label>
        <label>{t('Outlines Visible')}<input type="checkbox" id="legend-outlines" checked={style.outlines} onChange={e=>change({outlines:e.target.checked,boundary:false})}/></label>
        <label>{t('Map Background')}<input id="map-background" type="color" value={visual.map_background} onChange={e=>change({map_background:e.target.value})}/></label>
        {allowBoundary&&<label>{t('Show Map Boundary')}<input type="checkbox" id="map-boundary" disabled={style.outlines} checked={!!style.boundary}
          onChange={e=>change({boundary:e.target.checked})}/></label>}
        <label>{t('Display Precision')}<select id="legend-precision" value={style.precision??''}
            onChange={e=>change({precision:e.target.value===''?null:+e.target.value})}>
          <option value="">{t('Auto')}</option>{Array.from({length:16},(_,i)=><option key={i}>{i}</option>)}
        </select></label>
        <label>{t('Scientific Notation')}<input type="checkbox" id="legend-scientific" checked={style.scientific} onChange={e=>change({scientific:e.target.checked})}/></label>
        {!independent&&<label>{t('Show Status Bar')}<input id="map-show-status" type="checkbox" checked={!style.hide_status}
          onChange={e=>change({hide_status:!e.target.checked})}/></label>}
      </div>
      <SelectionTransparency t={t} value={selectionAlpha(style,cartogram,profile,plotAlpha)}
        change={selectionAlpha=>change({selectionAlpha})}/>
      {style.selectionAlpha&&<button type="button" id="legend-use-profile"
        onClick={()=>change({selectionAlpha:undefined})}>{t('Use profile defaults')}</button>}
      <div className="lg-actions">
        <button type="button" id="legend-copy" onClick={copy}>{t('Copy Legend to Clipboard')}</button>
        {!independent&&<><button type="button" id="legend-export" onClick={()=>{close();window.dispatchEvent(new CustomEvent('geoda-map-options',{detail:'saveImage'}))}}>{t('Save Image As…')}</button>
        <button type="button" onClick={()=>{close();edit!('edit')}}>{t('Category Editor…')}</button></>}
      </div>
      {status&&<p role="status">{status}</p>}
      <div className="lg-actions" style={{position:'sticky',bottom:-16,padding:'10px 0',background:'white'}}>
        <button type="button" id="legend-reset" onClick={()=>save(null)}>{t('Restore Defaults')}</button>
        <button type="button" onClick={close}>{t('Cancel')}</button>
        <button id="legend-apply">{t('OK')}</button>
      </div>
    </form>
  </dialog>;
}
