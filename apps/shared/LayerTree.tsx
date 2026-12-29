import React,{useRef,useState} from 'react';
import {usePlotText} from './locale.tsx';

// The active layer owns the table. The frontmost layer is listed first.
export function LayerTree({project,counts,selectionCount,onChange,settings,options}: {
  project: {layers: {name: string; active: boolean; visible: boolean; rows: number; selected?: number}[]; viewIds?: (string | number)[]};
  counts?: {target: number; related: number}[];
  selectionCount: number | null;
  onChange(edit: {index: number; action: string; value: number | boolean | null}): void;
  settings(): void;
  options(id: string | number): void;
}){
  const t=usePlotText();
  const [expanded,expand]=useState(true);
  const drag=useRef<string | number>(null);
  const {layers,viewIds}=project;
  const edit=(index: number,action: string,value: number | boolean | null=null)=>onChange({action,index,value});
  const label=t('Map Layer Settings');
  return <section id="map-layer-tree" aria-label={t('Layers')}
    onContextMenu={e=>e.stopPropagation()} onDoubleClick={e=>e.stopPropagation()}>
    <style>{`
      #map-layer-tree{box-sizing:border-box;flex:0 1 auto;min-height:30px;max-height:55%;overflow:auto;
        overscroll-behavior:contain;background:#fff;border-top:1px solid #bdcfdc;color:#214462;font:12px system-ui}
      #map-layer-tree header,#map-layer-tree .layer-row{display:flex;align-items:center;gap:4px;padding:2px 7px}
      #map-layer-tree header{position:sticky;top:0;background:#f4f8fb;justify-content:space-between}
      #map-layer-tree button{font:inherit;color:inherit;cursor:pointer;min-height:22px;min-width:0;padding:2px 4px;
        border:0;border-radius:4px;background:transparent;white-space:normal;overflow-wrap:anywhere;text-align:left}
      #map-layer-tree header button{font-size:13px;font-weight:650;min-height:26px}
      #map-layer-tree button:hover:enabled{background:#dcecf2}
      #map-layer-tree button:disabled{opacity:.38;cursor:default}
      #map-layer-tree .layer-row{border-top:1px solid #d6e2eb}
      #map-layer-tree .layer-row:has([data-current=true]){background:#e6f5f1;font-weight:650}
      #map-layer-tree [data-layer]{flex:1}
      #map-layer-tree small{display:block;font-size:11px;font-weight:400;color:#527086;border-left:1px solid #bbd1db;padding-left:6px}
      #map-layer-tree [role=switch]{flex:none;width:18px;min-height:14px;background:#859aab;padding:2px;border-radius:9px}
      #map-layer-tree [role=switch][aria-checked=true]{background:#127b72}
      #map-layer-tree [role=switch]::after{content:'';display:block;width:10px;height:10px;border-radius:50%;background:white}
      #map-layer-tree [role=switch][aria-checked=true]::after{margin-left:auto}
      #map-layer-tree .reorder{display:grid}
      #map-layer-tree .reorder button{width:22px;text-align:center;font-size:14px}
    `}</style>
    <header>
      <button aria-expanded={expanded} onClick={()=>expand(!expanded)}>{expanded?'▾':'▸'} {t('Layers')} ({layers.length})</button>
      <button aria-label={label} title={label} onClick={settings}>•••</button>
    </header>
    {expanded&&layers.map((layer,i)=>{
      const id=viewIds?.[i]??i;
      const selected=layer.active?selectionCount:counts?.find(c=>c.target===i)?.related??layer.selected??0;
      const open=(e: React.SyntheticEvent)=>{e.preventDefault();e.stopPropagation();options(id)};
      return <div className="layer-row" key={id} onContextMenu={open}
        onKeyDown={e=>{if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10'))open(e)}}
        onDragOver={e=>e.preventDefault()} onDrop={e=>{
          e.preventDefault();
          const from=layers.findIndex((_,j)=>(viewIds?.[j]??j)===drag.current);
          if(from>=0&&from!==i)edit(from,'move',i);
        }}>
        <button role="switch" aria-label={layer.name} aria-checked={layer.visible}
          onClick={()=>edit(i,'visible',!layer.visible)}/>
        <button data-layer={i} data-current={layer.active} data-name={layer.name} aria-pressed={layer.active}
          title={layer.name+' · '+t('Right-click for layer settings')} aria-haspopup="dialog"
          onClick={()=>{if(!layer.active)edit(i,'activate')}} draggable
          onDragStart={e=>{drag.current=id;e.dataTransfer.setData('text/plain',String(i))}}
          onDragEnd={()=>{drag.current=null}}>
          {layer.name}
          <small>{selected!.toLocaleString('en-US')}/{layer.rows.toLocaleString('en-US')} {t('selected')}</small>
        </button>
        <div className="reorder">
          <button aria-label={t('Move up')+' · '+layer.name} disabled={i===layers.length-1} onClick={()=>edit(i,'up')}>↑</button>
          <button aria-label={t('Move down')+' · '+layer.name} disabled={i===0} onClick={()=>edit(i,'down')}>↓</button>
        </div>
      </div>;
    }).reverse()}
  </section>;
}
