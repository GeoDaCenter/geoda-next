import type {LayersProject} from '../shared/Layers.tsx';
import type {OnlineMapProject} from '../shared/onlineMap.tsx';
import type {BasemapSettingsProject} from '../shared/BasemapSettings.tsx';
import type {LegacyRecord} from '../shared/types.ts';
import '../shared/displayPreference.ts';
import {OnlineMap,enableTiles} from '../shared/onlineMap.tsx';
import {SaveProject} from '../shared/SaveProject.tsx';
import {Preferences} from '../shared/Preferences.tsx';
import {ProjectInfo} from '../shared/ProjectInfo.tsx';
import { Connect } from '../shared/Connect.tsx';
import { ClassicTools } from '../shared/ClassicTools.tsx';
import { Spatial } from '../shared/Spatial.tsx';
import React, { useLayoutEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ThemeControls, Legend, OverviewVariables, compactLegend } from '../shared/Theme.tsx';
import { CsvDialog } from '../shared/Csv.tsx';
import {LayerSettings} from '../shared/LayerSettings.tsx';
import { Layers } from '../shared/Layers.tsx';
import open from '../../assets/icons/32x32/open.png';
import {mapEdit,LegendOptions} from '../shared/MapLegend.tsx';
import {BasemapSettings} from '../shared/BasemapSettings.tsx';
import {MapImageExport,ImageDialog} from '../shared/MapImageExport.tsx';
import table from '../../assets/icons/32x32/table.png';
import hist from '../../assets/icons/32x32/histogram.png';
import map from '../../assets/icons/32x32/maps.png';
import scatter from '../../assets/icons/32x32/scatter-plot.png';
import invert from '../../assets/icons/24x24/invert-selection.png';
import save from '../../assets/icons/32x32/save.png';

import {observeMapAlpha,mapAlphaProfile} from '../shared/map-palette.ts';
import {useTableDigits} from '../shared/DataPreferences.tsx';
import {useLanguage} from '../shared/locale.tsx';

export type ToolbarSnapshot = ToolbarState &
  LegacyRecord & {
    selected: number;
    rows: number;
    slope: number;
    empty: boolean;
    showLayers: boolean;
    name: string;
    rev: number;
    bench: boolean;
    undo: boolean;
    epoch: number;
    selectionRev: number;
    demo: boolean;
    showTheme: boolean;
    project: OnlineMapProject;
    associationCounts: React.ComponentProps<typeof LayerSettings>['counts'];
    neighborCount: number;
    legendCounts: number[];
    mapViewport: number[];
    hasAnalysis: boolean;
  };

type ToolbarEntry = import('../shared/Connect.tsx').ConnectEntry;

type ToolbarTheme = import('../shared/Theme.tsx').MapTheme;

type ToolbarState = LegacyRecord & {
  theme: ToolbarTheme;
  epoch: number;
  selectedSlots: number[];
  project: LayersProject;
  associationCounts: React.ComponentProps<typeof LayerSettings>['counts'];
  selected: number;
  neighborCount: number;
  rev: number;
  legendCounts: number[];
};

type ToolbarProject = BasemapSettingsProject &
  LegacyRecord & {
    layers: ToolbarLayerItem[];
  };

type ToolbarLayerItem = LegacyRecord & {
  active: boolean;
};


function Toolbar() {
  const language=useLanguage(),digits=useTableDigits();
  const alpha=React.useSyncExternalStore(observeMapAlpha,mapAlphaProfile);
  useLayoutEffect(()=>window.geo.mapAlpha(alpha),[alpha]);
  useLayoutEffect(()=>window.geo.tableDigits(digits),[digits]);
  useLayoutEffect(()=>window.geo.mapLanguage(language),[language]);
  const [s, set] = useState<ToolbarSnapshot | null>(null);
  function showConnect(entry: boolean) {
    if(entry)window.geo.connect(entry);
  }
  const [saving,setSaving]=useState(false);
  const [saved, setSaved] = useState(false);
  useLayoutEffect(() => {
    window.geo.onTiles(enableTiles);
    window.geo.onConnect(showConnect);
    window.geo.onSelection((next: ToolbarSnapshot) => {
      if(next.empty)setSaved(false);
      if(next.showLayers)document.title=next.empty?'GeoDa Next':next.name||'GeoDa Next';
      set(next);
    });
    let timeout: ReturnType<typeof setTimeout>;
    window.geo.onSaving((value: boolean)=>{setSaving(value);if(value)setSaved(false)});
    window.geo.onSaved(() => {
      setSaved(true);
      clearTimeout(timeout);
      timeout = setTimeout(() => setSaved(false), 1800);
    });
    window.geo.ready();
  }, []);
  useLayoutEffect(() => {
    if (s&&!s.empty) window.geo.committed(s.rev, s.selected);
  }, [s]);
  const selection=([['UNDO','Undo',null],['INVERT','Invert',invert],['CLEAR','Clear',null]] as const).map(([id,name,icon])=>
    <button key={id} id={id} title={name} aria-label={name} disabled={!s||s.bench||(id==='UNDO'&&!s.undo)}
      onClick={()=>s && window.geo.action(id,s.epoch,s.selectionRev)}>
      {icon?<img src={icon} alt=""/>:<span aria-hidden="true">{id==='CLEAR'?'∅':'↶'}</span>}{name}
    </button>);
  return (
    <>
      <header>
        <strong>GeoDa</strong>
        {!s?.showLayers&&<small title={s?.name}>{s?.name ?? 'WebGPU'}</small>}
      </header>
      {s?.showLayers?<ClassicTools timeReady={!!s.theme?.time?.groups?.length} demo={s.demo} empty={s.empty} onCloseProject={()=>window.geo.action('CLOSE',s.epoch)} name={s.name} disabled={s.bench} saved={saved} saving={saving} run={id=>{
        if(id==='OPEN')showConnect(true);
        else if(['TABLE','SAVE'].includes(id))window.geo.action(id,s.epoch,s.selectionRev);
        else window.geo.openStudy(id==='MAP'?'map-menu':id);
      }}/>:<nav>
        {[['OPEN','Open',open],['SAVE',saving?'Saving…':saved?'Saved':'Save',save],['TABLE','Table',table],
          ['MAP','Map',map],['HISTOGRAM','Histogram',hist],['SCATTER','Scatter',scatter]].map(([id,name,icon])=>
          <button key={id} title={name} id={id} disabled={!s||s.bench}
            onClick={()=>id==='OPEN'?showConnect(true):s && window.geo.action(id,s.epoch,s.selectionRev)}>
            <img src={icon} alt=""/>{name}
          </button>)}
        {selection}
      </nav>}
      {!s?.showLayers&&!s?.empty&&<section title="Selected observations">
        <small>Selected observations</small>
        <b>
          {s ? s.selected.toLocaleString('en-US') : 'Loading…'} <em>/ {s?.rows.toLocaleString('en-US')}</em>
        </b>
        <div>
          <i style={{ width: (s ? (100 * s.selected) / s.rows : 0) + '%' }} />
        </div>
      </section>}
      {!s?.showLayers && <aside>
        <small>OLS slope · selected</small>
        <b>{s && Number.isFinite(s.slope) ? s.slope.toFixed(4) : '—'}</b>
      </aside>}
      {s?.showTheme && s.theme && (
        <footer id="theme-panel">
          {s.showLayers && (
            <Layers
              project={s.project} theme={s.theme} onTheme={settings=>window.geo.theme(s.epoch,settings)}
              onEdit={facet=>window.geo.openStudy('categories',facet)}
              counts={s.associationCounts}
              neighborCount={s.neighborCount} selectionCount={s.selected} mapStatus={s.theme.mapStyle?.hide_status?null:s.selected}
              onInvert={() => window.geo.action('INVERT', s.epoch, s.selectionRev)}
              onAdd={() => window.geo.action('ADD', s.epoch, s.selectionRev)}
              onChange={edit=>{
                if(edit.action==='basemap')enableTiles(s.epoch);
                window.geo.layer(s.epoch,edit);
              }}
            >
              <Legend onStyle={style=>window.geo.layer(s.epoch,mapEdit(s.project,s.theme,style))} theme={s.theme} selected={s.legendCounts} onEdit={facet=>window.geo.openStudy('categories',facet)}
                onSelect={(legend,rank) => window.geo.theme(s.epoch, {...s.theme, legend, rank, base: s.selectionRev})} />
            </Layers>
          )}
          <OnlineMap producerOnly={s.showLayers} viewport={s.mapViewport} project={s.project} epoch={s.epoch}/>
          {!s.showLayers && <ThemeControls theme={s.theme} onChange={settings=>window.geo.theme(s.epoch, settings)}/>}
          <MapImageExport key={s.epoch} epoch={s.epoch} request={()=>window.geo.mapImage(s.epoch)}/>
          {!s.showLayers && <Legend theme={s.theme} selected={s.legendCounts}
            onSelect={(legend,rank)=>window.geo.theme(s.epoch,{...s.theme,legend,rank,base:s.selectionRev})}/>}
        </footer>
      )}
    </>
  );
}
function DialogWindow({kind,epoch,live,entry,preview,theme,index,layer,layerId,state,project,view,neighbors,analysis:prior}: {
  kind: string;
  epoch: number;
  live: boolean;
  entry: string | ToolbarEntry;
  preview: Pick<React.ComponentProps<typeof CsvDialog>,'name'|'truncated'|'book'|'adding'|'text'|'prefix'>;
  theme: ToolbarTheme;
  index: number;
  layerId?: string | number;
  layer: number;
  state: ToolbarState;
  project: ToolbarProject;
  view: LegacyRecord;
  neighbors: LegacyRecord;
  analysis: React.ComponentProps<typeof Spatial>["analysis"];
}){
  const [s,set]=useState(state);
  const [progress,setProgress]=useState(0);
  const [analysis,setAnalysis]=useState(prior);
  const api=window.geo;
  // Connect closes before invoking the selected source callback. Send that
  // action before releasing the window that owns the IPC capability.
  const close=()=>queueMicrotask(api.close);
  React.useEffect(()=>{
    if(!state)return;
    api.onSelection((rawNext: LegacyRecord)=>{
    const next = rawNext as ToolbarSnapshot;set(next);if(!next.hasAnalysis)setAnalysis(null)});
    if(kind==='spatial'){
      api.onAnalysis(value=>setAnalysis(value as typeof prior));
      api.onProgress(setProgress);
    }
    if(kind==='layers'){
      const colors=()=>window.dispatchEvent(new CustomEvent('geoda-map-options',{detail:'neighborColors'}));
      api.onColors(colors);
      if(neighbors)colors();
    }
  },[]);
  if(kind==='basemap')return <BasemapSettings live={live} project={project} close={close}
    change={(action,value)=>api.layer(epoch,{action,index:project.layers.findIndex((l: ToolbarLayerItem)=>l.active),value})}/>;
  if(kind==='saveProject')return <SaveProject filename={entry as string} close={close} save={name=>api.action('SAVE_PROJECT',epoch,name)}/>;
  if(kind==='preferences')return <Preferences onClose={close}/>;
  if(kind==='information')return <ProjectInfo read={()=>api.projectInfo(epoch)} close={close}/>;
  if(kind==='overview')return <OverviewVariables standalone close={close} theme={s.theme} onChange={settings=>api.theme(epoch,settings)}/>;
  if(kind==='image')return <ImageDialog {...view} epoch={epoch} close={close}/>;
  if(kind==='spatial')return <Spatial
            key={s.epoch}
            progress={progress}
            theme={s.theme}
            analysis={analysis}
            selected={s.selectedSlots}
            standalone onExpand={open=>{if(!open)close()}}
            onRun={async (config, signal) => {
              setProgress(0);
              const cancel = () => window.geo.spatial(s.epoch, 'cancel');
              signal?.addEventListener('abort', cancel, { once: true });
              try {
                await window.geo.runAnalysis(s.epoch, config);
              } finally {
                signal?.removeEventListener('abort', cancel);
              }
            }}
            onClear={() => window.geo.spatial(s.epoch, 'clear_analysis')}
            onViews={() => window.geo.spatial(s.epoch, 'views')}
          />;
  if(kind==='layerSettings')return <div className="gda-layers">
    <LayerSettings layerId={layerId} theme={s.theme} project={s.project} counts={s.associationCounts} selectionCount={s.selected}
      onStyle={()=>api.action('LAYER_STYLE',epoch)} onChange={edit=>api.layer(epoch,edit)} close={close}/>
  </div>;
  if(kind==='layers')return <Layers standalone
              project={s.project} theme={s.theme} onTheme={settings=>window.geo.theme(s.epoch,settings)}
              onEdit={facet=>window.geo.openStudy('categories',facet)}
              counts={s.associationCounts}
              neighborCount={s.neighborCount} selectionCount={s.selected} mapStatus={s.theme.mapStyle?.hide_status?null:s.selected}
              onInvert={() => window.geo.action('INVERT', s.epoch, s.rev)}
              onAdd={() => window.geo.action('ADD', s.epoch, s.rev)}
              onChange={edit=>{
                window.geo.layer(s.epoch,edit);
              }}
            >
              <Legend onStyle={style=>window.geo.layer(s.epoch,mapEdit(s.project,s.theme,style))} theme={s.theme} selected={s.legendCounts} onEdit={facet=>window.geo.openStudy('categories',facet)}
                onSelect={(legend,rank) => window.geo.theme(s.epoch, {...s.theme, legend, rank, base: s.rev})} />
            </Layers>;
  if(kind==='csv')return <CsvDialog {...preview} onRead={api.readSheet} onImport={api.confirmCsv} onCancel={()=>api.confirmCsv(null)}/>;
  if(kind==='legend'){
    return <LegendOptions theme={theme} index={index} compact={compactLegend(theme.legend)}
      edit={()=>api.legendAction('categories')} inspect={rank=>api.legendAction('inspect',rank)} close={close}
      apply={style=>api.layer(epoch,{action:'mapstyle',index:layer,value:{field:theme.field,method:theme.method,k:theme.k,style}})}/>;
  }
  return <Connect entry={entry} queryDatabase={(input: LegacyRecord)=>api.readDatabase(epoch,input)} onRecent={(op,id)=>api.recent(epoch,op,id)} onPractice={(entry as LegacyRecord)?.overlay?undefined:name=>api.practice(name,epoch)}
    onTable={bytes=>api.postgisTable(epoch,bytes)}
    onWeb={(bytes,classic)=>api.webFile(epoch,bytes,classic)} onPackage={(bytes,layer,kind)=>api.packageFile(epoch,bytes,layer,kind)}
    onBrowse={async(type,receive,pending)=>{
      const selected=await api.browse(epoch,type,pending);
      if(selected)await receive(selected.map(({name,bytes})=>new File([bytes],name)));
    }}
    onClose={close} onFiles={files=>api.drop!(files[0],epoch)}
    onSample={name=>api.sample(name,epoch)} onFile={type=>api.file(epoch,type,typeof entry==='string'?undefined:entry.layer)}/>;
}

const root=createRoot(document.querySelector('main')!);
if(new URLSearchParams(location.search).has('dialog')){
  document.body.classList.add('dialog-window');
  window.addEventListener('geoda-map-options',e=>{if(e.detail==='saveImage')window.geo.legendAction('saveImage')});
  window.geo.init().then(args=>args?root.render(<DialogWindow {...args as React.ComponentProps<typeof DialogWindow>}/>):window.geo.close());
}else root.render(<Toolbar />);
