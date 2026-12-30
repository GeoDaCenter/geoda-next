import type {MapTheme} from './Theme.tsx';
import type {NeighborSelectionProject} from './NeighborSelection.tsx';
import type {LegacyRecord} from './types.ts';
import React, { useRef, useState } from 'react';
import {LayerSettings,Opacity} from './LayerSettings.tsx';
import {NeighborControls} from './NeighborSelection.tsx';
import {ThemeControls} from './Theme.tsx';
import {MapTools} from './MapToolbar.tsx';

export type LayersProject = NeighborSelectionProject &
  import('./LayerSettings.tsx').LayerSettingsProject &
  React.ComponentProps<typeof MapTools>['project'] &
  LegacyRecord & {
    layers: LayersLayerItem[];
    baseMap: LegacyRecord & {source: string};
    coverage: boolean;
    background: boolean;
    camera: number[];
    activeWeights: string;
    mapExtent: number[];
  };

type LayerEvent = CustomEvent<string>;

type LayersLayerItem = LegacyRecord & {
  appearance: LegacyRecord & {radius: number; boundary: boolean};
  active: boolean;
  epsg: number;
  name: string;
  visible: boolean;
  rows: number;
  opacity: number;
};


// Project order is bottom to top. List the frontmost layer first, but keep
// option values in project order. Only the active layer drives plots/table.
export function Layers({ autoSettings=false, settingsShown, standalone=false, children, project, theme, onTheme, onEdit, counts, neighborCount, onChange, onAdd, onInvert, mapStatus, selectionCount = mapStatus }: {
  autoSettings?: boolean;
  settingsShown?: () => void;
  standalone?: boolean;
  children?: React.ReactNode;
  project: LayersProject;
  theme: LegacyRecord;
  onTheme: (settings: LegacyRecord) => void;
  onEdit: (facet: string) => void;
  counts:React.ComponentProps<typeof LayerSettings>["counts"];
  neighborCount: number;
  onChange: (edit: LegacyRecord & {action:string}) => void;
  onAdd: () => void;
  onInvert: () => void;
  mapStatus: number | null;
  selectionCount?: number | null;
}) {
  const [settings,setSettings]=useState(false);
  React.useLayoutEffect(()=>{
    if(autoSettings){setSettings(true);settingsShown?.()}
  },[autoSettings]);
  const drawer=useRef<HTMLDivElement>(null);
  const desktop=!!window.geo;
  const open=()=>{if(!standalone)drawer.current?.showPopover()};
  React.useEffect(()=>{
    const node=drawer.current;
    if(!node)return;
    const show=(e: LayerEvent)=>{if(e.detail==='layers')open()};
    window.addEventListener('geoda-map-options',show);
    return ()=>window.removeEventListener('geoda-map-options',show);
  },[standalone]);
  if (!project?.layers.length) return null;
  const { layers, coverage, background, camera } = project;
  const index = layers.findIndex((l: LayersLayerItem) => l.active);
  const current = layers[index];
  if (!current) return null;
  const spatial = layers.some((l: LayersLayerItem) => l.epsg);
  const change = (action: string, value: unknown = null, at = index) => onChange({ action, index: at, value });
  const [cx, cy, z] = camera;
  const zoom = (factor: number) => {
    const next = Math.min(24, Math.max(1, z * factor));
    change('camera', [cx, cy, next]);
  };
  const button = (id: string, text: string, label: string, disabled: boolean, click?: React.MouseEventHandler<HTMLButtonElement>) => (
    <button
      type="button"
      id={'layer-' + id}
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={click || (() => change(id))}
    >
      {text}
    </button>
  );
  const toolbar=<MapTools {...{project,counts,onAdd,onInvert,change,open}} settings={()=>setSettings(true)}/>;
  return (
    <div className="gda-layers" role="group" aria-label="Map layers and camera">
      <style>{`
        .gda-layers {box-sizing:border-box;display:flex;align-items:center;gap:10px;min-width:0;
          width:100%;color:#304e66;font:500 12px system-ui;white-space:nowrap;
          -webkit-app-region:no-drag;font-variant-numeric:tabular-nums}
        .gda-layers label,.gda-layers .gda-layer-actions {display:flex;align-items:center;gap:5px}
        .gda-layers input {accent-color:#007873;cursor:pointer;margin:0}
        .gda-layers output {width:42px;text-align:right}
        .gda-layers button,.gda-layers select {box-sizing:border-box;display:flex;flex-direction:row;
          align-items:center;justify-content:center;cursor:pointer;font:550 12px system-ui;
          color:#214462;background:white;border:1px solid #bdcdda;border-radius:5px;height:27px;
          padding:0 7px;width:auto;min-width:27px}
        .gda-layers button:enabled:hover,.gda-layers select:hover {background:#ecf7fa;border-color:#418693}
        .gda-layers button:disabled,.gda-layers input:disabled {cursor:default;opacity:.42}
        .gda-layers button:focus-visible,.gda-layers select:focus-visible,.gda-layers input:focus-visible {
          outline:2px solid #007a78;outline-offset:1px}
        .gda-layers #layer-add {color:#096965;border-color:#8cbdb8;background:#f1faf9}
        .gda-layers #layer-active {flex:1 1 170px;min-width:95px;text-overflow:ellipsis;display:block;
          font-weight:550}
        .gda-layers #layer-opacity {width:76px}
        .gda-layers #layer-remove:enabled:hover {background:#ffefe7;border-color:#cd8f70;color:#a13500}
        .gda-layers .gda-source {font:11px system-ui;color:#586f81}
        .gda-layers .gda-layer-actions {gap:3px}
        .gda-layers .map-panel{width:min(620px,94vw);border:1px solid #abc4d3;color:#284557;background:white;
          box-sizing:border-box;border-radius:12px;box-shadow:0 12px 48px #16364c33;padding:16px;white-space:normal;max-height:90vh;overflow:auto}
        .map-panel:popover-open,.map-panel[data-standalone=true]{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
        .map-panel .gda-controls{width:100%;padding-bottom:12px;border-bottom:1px solid #d8e2ea}
        .map-panel .gda-picker select{min-width:0}
        .map-panel .map-head{width:100%;display:flex;justify-content:space-between;align-items:center;font:650 15px system-ui}
      `}</style>
      {!desktop&&toolbar}
      {settings&&<LayerSettings onStyle={open} {...{project,counts,selectionCount,onChange}} close={()=>setSettings(false)}/>}
      <div ref={drawer} className="map-panel" data-standalone={standalone} popover={standalone?undefined:"auto"} id="map-panel" aria-label="Layers and style">
      <div className="map-head">Layers &amp; style<button type="button" onClick={()=>standalone?window.geo.close():drawer.current!.hidePopover()}>Done</button></div>
      {desktop&&toolbar}
      <ThemeControls part="map" theme={theme as MapTheme} onChange={onTheme} onEdit={onEdit}/>
      {children}
      {current.epsg>0&&project.activeWeights&&<NeighborControls key={index+':'+project.activeWeights}
        project={project} count={neighborCount} change={change}/>}

      <select
        onContextMenu={e=>{e.preventDefault();setSettings(true)}}
        id="layer-active"
        aria-label="Active layer for brushing, plots and table"
        title={current.name + ' · ' + current.rows.toLocaleString() + ' observations'}
        value={index}
        onChange={(e) => change('activate', null, Number(e.target.value))}
      >
        {layers
          .map((layer: LayersLayerItem, i: number) => (
            <option key={i} value={i} data-radius={layer.appearance?.radius} data-boundary={layer.appearance?.boundary}>
              {i + 1} · {layer.name} {layer.epsg ? '(EPSG:' + layer.epsg + ')' : '(table)'}
              {layer.visible ? '' : ' · hidden'}
            </option>
          ))
          .reverse()}
      </select>
      <label>
        <input
          type="checkbox"
          id="layer-visible"
          checked={current.visible}
          disabled={!current.epsg}
          onChange={(e) => change('visible', e.target.checked)}
        />
        Show
      </label>
      <Opacity
        key={index + ':' + current.name}
        value={current.opacity}
        disabled={!current.epsg}
        commit={(opacity) => change('opacity', opacity)}
      />
      <div className="gda-layer-actions">
        {button('up', '↑', 'Raise layer', index === layers.length - 1)}
        {button('down', '↓', 'Lower layer', index === 0)}
        {button('remove', '×', 'Remove active layer', layers.length === 1)}
      </div>
      {coverage && background && <span className="gda-source">{project.mapExtent?'OpenFreeMap / Natural Earth':['earth','atlas'].includes(project.baseMap?.source)?'Natural Earth':'MapLibre · Natural Earth'}</span>}
      <div className="gda-layer-actions">
        {button('out', '−', 'Zoom out', !spatial || z <= 1, () => zoom(0.5))}
        {button('in', '+', 'Zoom in', !spatial || z >= 24, () => zoom(2))}
        {mapStatus!=null&&<output id="map-status" title="Selected / observations" style={{fontVariantNumeric:'tabular-nums'}}>
          {mapStatus.toLocaleString('en-US')} / {current.rows.toLocaleString('en-US')}
        </output>}
      </div>
      </div>
    </div>
  );
}
