import type {LegacyRecord} from './types.ts';
import React,{useState,useEffect,useLayoutEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import {legendOrder,transpose,moveCategory} from './legend-order.ts';
import {legendLabel,LegendOptions,ink,mapStyle} from './MapLegend.tsx';
import { groupedFields } from './periods.ts';
import categoryLabels from './category-labels.json';

const methods = [
  ...Object.entries(categoryLabels).filter(([id])=>id!=='unique'&&!id.startsWith('box')),
  ['quantile', 'Quantile (legacy)'],
  ['equal', 'Equal interval (legacy)'],
  ['jenks', 'Natural breaks (legacy)'],
  ['box', 'Box Map'],
  ['unique', 'Unique Values'],
];
const counts: [number,number][] = Array.from({ length: 8 }, (_, i) => [i + 2, i + 2]);

// Both hosts use the same controlled fields. Only the Rust response provides
// the legend and row colors. Changing a variable never issues a brush.
export function ThemeControls({ theme, onChange, onEdit, part }: {
  theme: MapTheme;
  onChange: (value: LegacyRecord) => void;
  onEdit?: (name: string) => void;
  part?: string;
}) {
  if (!theme) return null;
  const { x, y, field, method, k, columns } = theme;
  const box = method === 'box15' || method === 'box30';
  const custom=method.startsWith('custom:');
  const extreme=['percentile','stddev'].includes(method);
  const current = { x, y, field, method, k };
  const withProfiles=[...methods,...(theme.profiles||[]).map((p: ThemeProfileItem)=>['custom:'+p.title,p.title])];
  const valueFor = (name: string) => {
    if (name === 'hinge') return method === 'box15' ? '1.5' : '3';
    if (name === 'method' && box) return 'box';
    return current[name as keyof typeof current];
  };
  function change(name: string, value: string) {
    if (name === 'hinge' || (name === 'method' && value === 'box')) {
      onChange({ ...current, method: value === '3' ? 'box30' : 'box15', k: 6 });
    } else if (name==='method') {
      const definition=theme.profiles?.find((p: ThemeProfileItem)=>'custom:'+p.title===value);
      onChange({...current,method:value,k:definition?definition.colors.length:
        ['percentile','stddev'].includes(value)?6:Math.min(k,9)});
    } else {
      onChange({ ...current, [name]: name === 'k' ? Number(value) : value });
    }
  }
  const numeric = columns.map((column: string) => [column, column]);
  const input = (name: string, label: string, title: string, options: (string|number)[][]) => (
    <label className={'gda-picker gda-picker-' + name} title={title}>
      <span>{label}</span>
      <select
        id={'theme-' + name}
        value={valueFor(name)}
        aria-label={title}
        onChange={(event) => change(name, event.target.value)}
      >
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="gda-controls" role="group" aria-label="Plot variables and map style">
      <style>{`
        .gda-controls{display:flex;align-items:center;gap:8px 14px;flex-wrap:wrap;min-width:0;
          color:#415a72;font:500 12px system-ui;font-variant-numeric:tabular-nums}
        .gda-controls .gda-picker{display:flex;gap:6px;align-items:center;min-width:0;
          white-space:nowrap;flex:1 1 134px}
        .gda-controls .gda-picker-field{flex-basis:150px}
        .gda-controls .gda-editor{font:550 12px system-ui;color:#175d72;background:#e0f1f1;
          height:28px;border:1px solid #a4cbca;border-radius:5px;padding:0 9px;cursor:pointer}
        .gda-controls .gda-editor:hover{background:#c6e7e7}
        .gda-controls .gda-picker-method{flex-basis:186px}
        .gda-controls .gda-picker-k,.gda-controls .gda-picker-hinge{flex:0 0 110px}
        .gda-picker select{flex:1 1 auto;width:0;min-width:0;height:28px;padding:0 4px;
          background:white;border:1px solid #bdcdda;border-radius:5px;font:500 12px system-ui;
          color:#153e5e;text-overflow:ellipsis;cursor:pointer}
        .gda-picker select:hover{border-color:#418693}
        .gda-picker select:focus-visible{outline:2px solid #007a78;outline-offset:1px}
        .gda-controls .gda-picker-x span,.gda-controls .gda-picker-y span{
          background:#d9efec;color:#086763;text-align:center;padding:3px 6px;border-radius:4px}
      `}</style>
      {part!=='map'&&<>
      {input('x', 'X', 'Scatter X and histogram', numeric)}
      {input('y', 'Y', 'Scatter Y', numeric)}
      </>}
      {part!=='axes'&&<>
      {input('field', 'Map', 'Map variable', groupedFields(columns,theme.time))}
      {input('method', 'Method', 'Classification method', withProfiles)}
      {method === 'unique'||custom||extreme ? <span>{theme.breaks.length+1} categories</span> : box ? input('hinge', 'Hinge', 'IQR multiplier', [['1.5', '1.5'], ['3', '3']])
           : input('k', 'Classes', 'Number of classes', method.startsWith('geo')?[...counts,[10,10]]:counts)}
      {onEdit&&<button type="button" className="gda-editor" id="category-editor" onClick={()=>onEdit('edit')}>Category Editor</button>}
      </>}
    </div>
  );
}

// Only the starter plots share these defaults. An open study always owns its
// fields. Keep this editor off the main toolbar, including in narrow windows.
export function OverviewVariables({theme,onChange,standalone,close}: {
  theme: MapTheme;
  onChange: (settings: LegacyRecord) => void;
  standalone?: boolean;
  close?: () => void;
}){
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const el=ref.current!;
    if(standalone){el.showModal();return}
    const launch=(event:Event)=>{
      const e=event as CustomEvent<string>;
      if(e.detail!=='overviewVariables'||el.open)return;
      el.showModal();
    };
    window.addEventListener('geoda-map-options',launch);
    return ()=>window.removeEventListener('geoda-map-options',launch);
  },[]);
  return <dialog ref={ref} aria-label="Overview variables" onClose={close}
    style={{width:'min(480px,90vw)',border:'1px solid #bcced8',borderRadius:10,color:'#1c3c55',font:'13px system-ui',WebkitAppRegion:'no-drag'}}>
    <h3>Overview variables</h3>
    <p>X also sets the overview histogram. Plots opened with Explore keep their own variables.</p>
    <ThemeControls part="axes" theme={theme} onChange={onChange}/>
    <p><button type="button" onClick={()=>ref.current?.close()}>Done</button></p>
  </dialog>;
}
// Round only the displayed interval. Class membership and tooltips use the original values.
export function compactLegend(_legend?: unknown) {
  return (value: number | string) => String(Number(Number(value).toFixed(3)));
}

import {LegendDock,useLegendClick} from './LegendDock.tsx';

export type MapTheme = LegacyRecord & {
  method: string;
  profiles: ThemeProfileItem[];
  columns: string[];
  breaks: number[];
  mapStyle: import('./Appearance.tsx').AppearanceStyle;
  legend: (LegacyRecord & {
    ranks?: LegacyRecord & {ties: RankTie[]; first: number; last: number; min: number; max: number};
    count: number;
    label: string;
    color: string;
  })[];
  x: string;
  y: string;
  field: string;
  k: number;
  time: import('./VariableColumn.tsx').VariableColumnTime;
};

type ThemeProfileItem = LegacyRecord & {
  title: string;
  colors: string[];
  boundary: string;
  labels?: string[];
  breaks: number[];
};

type RankTie = LegacyRecord & {
  value: string;
  last: number;
  first: number;
};


export function Legend({ theme, onSelect, selected, onEdit, onStyle, dock=false, position, onPosition, width, onWidth, layerTree }: {
  layerTree?: React.ReactNode;
  theme: Pick<MapTheme,'field'|'legend'> & Partial<MapTheme>;
  onSelect?: (index: number, value?: number) => void;
  selected?: number[];
  onEdit?: (name: string) => void;
  onStyle?: (value: LegacyRecord | null) => void;
  dock?: boolean;
  position?: number[];
  onPosition?: (position: number[] | null) => void;
  width?: number;
  onWidth?: (width: number, position?: number[]) => void;
}) {
  const click=useLegendClick(dock&&[theme?.field,theme?.method,theme?.k].join('/'));
  const [chosen,show]=useState<number | null>(null),drag=useRef<number>(null);
  useEffect(()=>{
    if(!onStyle)return;
    const launch=(event:Event)=>{
      const e=event as CustomEvent<string>;
      const style=mapStyle(theme);
      switch(e.detail){
        case 'legendOptions':show(0);break;
        case 'statusBar':onStyle({...style,hide_status:!style.hide_status});break;
        case 'outlineVisible':onStyle({...style,outlines:!style.outlines,boundary:false});break;
        case 'mapBoundary':if(!style.outlines)onStyle({...style,boundary:!style.boundary});break;
      }
    };
    window.addEventListener('geoda-map-options',launch);
    return ()=>window.removeEventListener('geoda-map-options',launch);
  },[onStyle,theme]);
  useLayoutEffect(()=>show(null),[theme?.field,theme?.method,theme?.k]);
  if (!theme) return null;
  const style=theme.mapStyle;
  const order=legendOrder(theme);
  function swap(from: number,to: number){
    const draft=mapStyle(theme),next=transpose(order,draft.colors,from,to);
    if(next)onStyle?.({...draft,...next});
  }
  const { legend, field } = theme;
  const definition=theme.profiles?.find((d: ThemeProfileItem)=>'custom:'+d.title===theme.method);
  const compact = compactLegend(legend);
  const content=(
    <div className="gda-legend" role="list"
      style={style?.background?{backgroundColor:style.background,color:ink(style.background),borderRadius:5}:undefined}
      data-map-field={field} data-map-boundary={!!style?.boundary} data-method={theme.method} data-k={theme.k} data-breaks={JSON.stringify(theme.breaks)} aria-label={field + ' legend, all observations'}>
      <style>{`
        .gda-legend{display:flex;align-items:center;gap:6px 14px;min-width:0;flex-wrap:wrap;
          color:#30465e;font:12px system-ui;font-variant-numeric:tabular-nums}
        .gda-legend[data-method=percentile],.gda-legend[data-method=stddev],
        .gda-legend[data-method=unique],.gda-legend[data-method^="custom:"],.gda-legend[data-method^="geo"]{overflow:auto;max-height:58px;padding:3px}
        .gda-legend-title{font-weight:650;color:#174475;overflow:hidden;
          white-space:nowrap;text-overflow:ellipsis;max-width:125px}
        .gda-class{display:flex;align-items:center;gap:5px;white-space:nowrap;min-width:0;
          flex:0 1 auto}
        .gda-class-content{display:flex;flex-direction:row;width:auto;align-items:center;gap:5px;min-width:0;font:inherit;color:inherit;
          border:0;border-radius:3px;padding:0;background:none}
        .gda-class-content>span{font:inherit;color:inherit}
        button.gda-class-content{cursor:pointer;-webkit-app-region:no-drag}
        button.gda-class-content:disabled{opacity:1}
        button.gda-class-content:disabled{cursor:default}
        button.gda-class-content:enabled:hover{color:#075b72;text-decoration:underline}
        button.gda-class-content:focus-visible{outline:2px solid #007a78;outline-offset:1px}
        .gda-class-content[data-highlight=true]{background:#ffead8;box-shadow:0 0 0 2px light-dark(#ffead8,#503326)}
        .gda-swatch{width:14px;height:14px;box-shadow:inset 0 0 0 1px #19386022;
          border-radius:3px;flex:none}
        .gda-legend[style] .gda-legend-title,.gda-legend[style] .gda-class-total{color:inherit}
        .gda-legend[style] .gda-class-content[data-highlight=true]{color:#183e62}
        .gda-class-meta{display:contents}
        .gda-class-label{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .gda-class-content .gda-class-total{color:#65758a;font-size:11px}
      `}</style>
      <span className="gda-legend-title" title={definition?definition.title+' · '+field:field}>
        {definition?definition.title+' · '+field:field}
      </span>
      {order.map((index: number) => {
        const {label,count,color,ranks}=legend[index];
        const tied=ranks?.ties.reduce((n: number,t: RankTie)=>n+t.last-t.first+1,0);
        const Tag = onSelect ? 'button' : 'span';
        const active = selected?.[index] || 0;
        const total = count.toLocaleString('en-US');
        const title = label + ' · ' + total + ' observations' +
          (selected ? ' · ' + active + ' selected' : '');
        return (
          <span role="listitem" className="gda-class" key={index}
            onDoubleClick={dock?e=>{e.stopPropagation();click.cancel();show(index)}:undefined}>
            <Tag
              onContextMenu={onEdit?e=>{e.preventDefault();if(onStyle){click.cancel();show(index)}else onEdit('edit');}:undefined}
              className="gda-class-content"
              data-legend-item=""
              {...(onStyle&&theme.method==='unique'?moveCategory(drag,index,order,swap):{})}
              data-count={count}
              data-color={color}
              data-selected={selected?.[index]}
              data-highlight={active > 0}
              title={title}
              {...(onSelect ? {
                type: 'button',
                disabled: !count,
                'aria-label': 'Select ' + title,
                onClick: e => click.select(e,()=>onSelect(index)),
              } : {})}
            >
              <span className="gda-swatch" aria-hidden="true" style={{ backgroundColor: color,boxShadow:style?(style.outlines?'inset 0 0 0 1px '+(style.categoryOutlines?.[index]||style.outline):'none'):undefined }} />
              <span className="gda-class-label">
                {legendLabel(theme,label,compact)}
              </span>
              <span className="gda-class-meta" data-ties={tied||undefined}>
                <span className="gda-class-total" data-reserve={dock?'('+total+'/'+total+')':undefined}>
                  <span>({active > 0 ? active.toLocaleString('en-US') + '/' : ''}{total})</span>
                </span>
              </span>
            </Tag>
          </span>
        );
      })}
      {chosen!==null && onStyle && legend[chosen] && createPortal(<LegendOptions theme={theme} index={chosen} compact={compact}
        edit={onEdit} inspect={onSelect?(rank: number)=>onSelect(chosen,rank):undefined} apply={onStyle} close={()=>show(null)}/>,document.body)}
    </div>
  );
  return dock?<LegendDock width={width} onWidth={onWidth} position={position} onPosition={onPosition} title={definition?definition.title+' · '+field:field}
    configure={()=>{click.cancel();show(0)}}>{content}{layerTree}</LegendDock>:content;
}
