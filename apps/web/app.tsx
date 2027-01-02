import type {TableWeightsResult} from '../shared/tableTypes.ts';
import type {ShapeToolsPreset} from '../shared/ShapeTools.tsx';
import {errorMessage} from '../shared/errorMessage.ts';
import type {LegacyRecord} from '../shared/types.ts';
import {shapePreset} from '../shared/geometry-outputs.ts';
import {weightsRemoval,connectivityEdit,studySelectionEdit,weightsId} from '../shared/weightsCommand.ts';
import {observeMapAlpha} from '../shared/map-palette.ts';
import {observeAppearance} from '../shared/displayPreference.ts';
import {flushSync} from 'react-dom';
import * as lisaExample from '../shared/lisa-example.ts';
import {layerList,overlayShapes} from '../shared/map-windows.ts';
import {LayerSettings} from '../shared/LayerSettings.tsx';
import {LayerTree} from '../shared/LayerTree.tsx';
import {openLayerViews,type ViewArchive,type WindowRecipe} from '../shared/layer-views.ts';
import {resultViews,editViews} from '../shared/view-state.ts';
import {OnlineMap,enableTiles,currentFrame} from '../shared/onlineMap.tsx';
import {readLisaMap} from '../shared/lisa-image.ts';
import {readTablePreview} from '../shared/table-preview.ts';
import {SaveProject} from '../shared/SaveProject.tsx';
import {projectFiles,projectName} from '../shared/project-files.ts';
import {workspaceCommand} from '../shared/workspaceCommands.ts';
import {mapPan} from '../shared/panShortcut.ts';
import {clampCenter,mapCommand,mapState,registerWebMaps,MIN_ZOOM,MAX_ZOOM} from '../shared/mapCommands.ts';
import mapInfo from '../shared/mapinfo.ts';
import {companions} from '../shared/legacy-files.ts';
import fileTypes from '../shared/file-formats.ts';
import { arm, advance, inside, outline } from '../shared/rectangle.ts';
import { calculatorSpec } from '../shared/rateCalculations.ts';
import { shapes, mapTools, rateTools } from '../shared/brush-menu.ts';
import { BrushMenu } from './BrushMenu.tsx';
import {recentFiles,browserSource} from '../shared/recent-files.ts';
import {ClassicTools} from '../shared/ClassicTools.tsx';
import menus from '../shared/toolbarMenus.json';
import {Preferences} from '../shared/Preferences.tsx';
import {readTableDigits} from '../shared/DataPreferences.tsx';
import {menuText} from '../shared/translations.ts';
import { Connect } from '../shared/Connect.tsx';
import { Studies, type StudyAutomation } from './Studies.tsx';
import { OfflineDownload } from './OfflineDownload.tsx';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CsvDialog } from '../shared/Csv.tsx';
import { Layers } from '../shared/Layers.tsx';
import { Spatial } from '../shared/Spatial.tsx';
import { Grid, type GridClient, type GridMessage, type GridNext } from '../shared/Grid.tsx';
import { Legend, OverviewVariables } from '../shared/Theme.tsx';
import {mapEdit} from '../shared/MapLegend.tsx';
import {MapImageExport} from '../shared/MapImageExport.tsx';
import {StandaloneGrid} from '../shared/ShapeTools.tsx';
import { database, gridFile, convertSpatial, packageFile, readTable, projectFile } from './database.ts';
import { connect } from './client.ts';
import { createRenderer } from './renderer.ts';

const names = ['Map', 'Scatter plot', 'Histogram'];
const spatialNames = [...names, 'Moran scatter plot', 'LISA cluster map', 'Significance map'];
const isMap = (i: number) => i === 0 || i === 4 || i === 5;
const format = (v: number) => v.toLocaleString('en-US', { maximumSignificantDigits: 5 });
async function sample(name = 'Guerry') {
  const response = await fetch('./' + name + '.geojson');
  if (!response.ok) throw Error(name + ' sample unavailable.');
  return [new File([await response.blob()], name + '.geojson')];
}
function axes(lo: number, hi: number, axis: string) {
  return [0, 0.25, 0.5, 0.75, 1].map((p) => (
    <span
      key={p}
      className={'tick ' + axis}
      style={axis === 'x' ? { left: 100 * p + '%' } : { top: 100 * (1 - p) + '%' }}
    >
      {format(lo + p * (hi - lo))}
    </span>
  ));
}
function openCategories(){
  window.dispatchEvent(new CustomEvent('geoda-map-options',{detail:'editCategories'}));
}
function useSources({core,opening,setLoading,setError,report,apply,cancel,showTable,canOpen}: { core: AppCore; opening: AppOpening; setLoading: (enabled: boolean) => void; setError: (name: string) => void; report: (value: unknown) => void; apply: (result: WebSnapshot, inputSeq?: number, views?: ViewArchive, file?: string) => void; cancel: () => void; showTable: (value: boolean) => void; canOpen: boolean }){
  const input=useRef<HTMLInputElement>(null),adding=useRef<boolean | 'overlay'>(false),preferred=useRef<string>(undefined);
  const [csv,setCsv]=useState<AppCsv | null>(null);
  type SourceEntry = {overlay?:boolean; layer?:string; database?: {file:File; add:boolean | 'overlay'; layer?:string; layers?:unknown[]}};
  const [picker,setPicker]=useState<false | string | SourceEntry>(false);
  const sourceOptions=typeof picker==='object'?picker:undefined;
  const overlay=sourceOptions?.overlay?'overlay':false;
  const [settingsEpoch,setSettingsEpoch]=useState<string|null>(null);
  function openSource(entry: string | SourceEntry='sample'){
    if(!canOpen&&!(typeof entry==='object' && entry?.overlay))return;
    if(entry==='project')choose(false,'project');
    else setPicker(entry);
  }
  useEffect(()=>{
    function shortcut(e: KeyboardEvent){
      if(!(e.metaKey||e.ctrlKey)||e.altKey||e.shiftKey||e.key.toLowerCase()!=='o')return;
      if(document.querySelector('dialog[open]')||opening.current)return;
      e.preventDefault();
      openSource('project');
    }
    window.addEventListener('keydown',shortcut);
    return ()=>window.removeEventListener('keydown',shortcut);
  },[canOpen]);
  const [recent]=useState(()=>recentFiles());
  function recentAction(action: string,id?: string){
    return recent.act(action,id,async({files}: { files: File[] })=>{
      if(opening.current)throw Error('Wait for the active operation.');
      try{
        await Promise.all(files.map(f=>f.slice(0,1).arrayBuffer()));
      }catch{throw Error('File unavailable or changed. Choose it again from File.');}
      if(overlay&&files.some(f=>/\.gdan?$/i.test(f.name)))throw Error('Open projects separately.');
      await pick(files,overlay);
    });
  }
  async function openPractice(name: string){
    try{
      const response=await fetch('./practice/'+encodeURIComponent(name));
      if(!response.ok)throw Error('Exercise data unavailable: '+name);
      if(name.endsWith('.gpkg'))return await response.arrayBuffer();
      if(name.endsWith('.gda')){
        const source=require('../shared/practice.json').find(([file]: string[])=>file===name)?.[5];
        if(!source)throw Error('Missing example layer.');
        const [geo]=await sample(source);
        return {source,geo,bytes:await response.arrayBuffer()};
      }
      await pick([new File([await response.blob()],name)],false,null);
    }catch(e){if(/\.(?:gpkg|gda)$/.test(name))throw e;report(e)}
  }
  function openSample(name: string) {
    const example=lisaExample.find(name);
    if(example){
      sample(lisaExample.sample(example)).then(files=>load(files,undefined,false,null,null,lisaExample.views(example))).catch(report);
    }else sample(name).then(files=>load(files)).catch(report);
  }
  type Receiver=(files: File[])=>Promise<void>;
  const receiveFiles=useRef<Receiver | undefined>(undefined);
  function choose(add: boolean | 'overlay',type: string,receive?: Receiver) {
    if(!input.current)return;
    adding.current = add;
    preferred.current=['kml','sqlite','gpkg'].includes(type)&&picker&&typeof picker==='object'?picker.layer:undefined;
    receiveFiles.current=receive;
    input.current.multiple=!!receive||type!=='project';
    input.current.accept=fileTypes.accept(type).split(',').filter(x=>!add||!/^\.gdan?$/i.test(x)).join(',');
    if(receive)input.current.accept+=companions.map(ext=>',.'+ext).join('');
    input.current.click();
  }
  async function pick(files: File[], add: boolean | 'overlay', source=add?null:browserSource(files),layer=sourceOptions?.layer) {
    if(files.length===1&&/\.sqlite$/i.test(files[0].name)){
      if(!opening.current)setPicker({database:{file:files[0],add,layer}});
      return;
    }
    if(files.length===1&&fileTypes.tabular.test(files[0].name)){
      if(opening.current)return;
      opening.current=true;
      setLoading(true);
      try{
        const book=await readTable(files[0]);
        setCsv({files,book,add,source});
        setError('');
      }catch(e){report(e);}
      finally{opening.current=false;setLoading(false);}
      return;
    }
    if (files.length !== 1 || !/\.(csv|tsv)$/i.test(files[0].name)) return load(files, undefined, add, source,undefined,[],false,layer);
    try {
      const prefix=new Uint8Array(await files[0].slice(0,65536).arrayBuffer());
      setCsv({ files, prefix, add, source });
    } catch (e) {
      report(e);
    }
  }
  async function load(files: File[], options?: object, add: boolean | 'overlay' = false, source?: AppSource | null, classic?: object|null, sampleViews: WindowRecipe[]=[],dialogImport=false,layer?: string) {
    const original=source?.name??sourceOptions?.database?.file?.name??browserSource(files??[])?.name;
    if (opening.current || !files?.length) {
      if(classic)throw Error('Finish opening the active file first.');
      return;
    }
    cancel();
    opening.current = true;
    setLoading(true);
    try {
      if(add&&files.some((f)=>/\.gdan?$/i.test(f.name)))throw Error('Open projects separately.');
      if(files.some((f)=>mapInfo.match(f.name))){
        const converted=await convertSpatial(mapInfo.group(files));
        if (!(converted instanceof File)) throw Error('Expected a converted MapInfo file.');
        files=[converted];
      }
      else if (files.length === 1 && /\.(gpkg|parquet|fgb|gml|kml)$/i.test(files[0].name))
      {
        const result=await convertSpatial(files[0],layer);
        if('layers' in result && result.layers){
          setPicker({database:{file:files[0],add,layer,layers:result.layers}});
          return;
        }
        const converted=result instanceof File ? result : result.file;
        if (!converted) throw Error('Missing converted spatial file.');
        files=[converted];
        if('options' in result && result.options)options=result.options;
      }
      let views: ViewArchive=sampleViews;
      if(files.length===1&&/\.gda$/i.test(files[0].name)){
        if(add)throw Error('Open projects separately.');
        const workspace=await projectFile({file:files[0]});
        files=[workspace.file];views=workspace.views;
      }
      const opened=await core.open(files, options, add, classic??undefined);
      if(!add)showTable(opened.scene.project.layers.every((l: AppLayerItem)=>!l.epsg));
      apply(opened,undefined,add?undefined:views,original);
      if(add==='overlay'&&!dialogImport)setSettingsEpoch(opened.epoch);
      if(source)recent.remember(source,opened.scene.project);
      setError('');
      return opened.epoch;
    } catch (e) {
      if(classic||dialogImport)throw e;
      report(e);
    } finally {
      opening.current = false;
      setLoading(false);
    }
  }

  const dialogs=<>
      {csv && (
        <CsvDialog
          book={csv.book}
          onRead={(sheet:string)=>readTable(csv.files[0],sheet)}
          prefix={csv.prefix}
          truncated={csv.files[0].size>65536}
          adding={csv.add}
          name={csv.files[0].name}
          onCancel={() => setCsv(null)}
          onImport={(options,preview) => {
            setCsv(null);
            load(preview?[preview.file]:csv.files, preview?.dbf?{...options,dbf:preview.dbf}:options, csv.add, csv.source);
          }}
        />
      )}
      {picker && <Connect key={String(picker)} entry={picker} onTable={bytes=>load([new File([bytes],'PostGIS.csv')],{delimiter:','},overlay,null,undefined,[],true)} onRecent={recentAction} onPractice={overlay?undefined:openPractice} onWeb={async(bytes,classic)=>{
        const version=await load([new File([bytes],'Web Features.geojson')],undefined,overlay,null,classic,[],true);
        if(!version)throw Error('Could not open these features.');
        if(overlay)setSettingsEpoch(version);
      }} onPackage={async(bytes,layer,kind)=>{
        const result=await packageFile(bytes,layer,kind);
        if('layers' in result)return result;
        const add=overlay||sourceOptions?.database?.add;
        const version=await load([result instanceof File?result:result.file],result instanceof File?undefined:result.options,add,undefined,undefined,[],true);
        if(add==='overlay'&&version)setSettingsEpoch(version);
      }} onBrowse={(type,receive)=>choose(false,type,receive)}
        onClose={()=>setPicker(false)} onFiles={files=>pick(files,overlay)} onFile={type=>choose(overlay,type)}
        onSample={overlay?name=>sample(name).then(files=>load(files,undefined,overlay)).catch(report):openSample} />}
    </>;
  const fileInput=(
        <input
          ref={input}
          hidden
          multiple
          type="file"
          accept={fileTypes.accept()}
          onCancel={()=>{receiveFiles.current=undefined}}
          onChange={(e) => {
            const files=[...(e.target.files??[])];
            const receive=receiveFiles.current;
            receiveFiles.current=undefined;
            if(receive)void receive(files);
            else if(!e.target.multiple&&files.length&&!/\.gdan?$/i.test(files[0].name))report(Error('Choose a GeoDa project (.gda or .gdan).'));
            else pick(files, adding.current,undefined,preferred.current);
            adding.current = false;
            e.target.value = '';
          }}
        />
  );
  return {dialogs,fileInput,choose,openSource,openSample,csv,pick,load,settingsEpoch,setSettingsEpoch};
}

function PreferencesDialog({close}:{close:()=>void}){
  const ref=useRef<HTMLDialogElement>(null);
  const t=usePlotText();
  useLayoutEffect(()=>{
    const dialog=ref.current!;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  return <dialog ref={ref} className="preferences-dialog" aria-labelledby="preferences-title" onCancel={close}>
    <h2 id="preferences-title">{t('Preferences')}</h2>
    <Preferences onClose={close}/>
  </dialog>;
}

function EmptyWorkspace({core,activate}: { core: AppCore; activate: (initial: WebSnapshot, views?: ViewArchive, file?: string) => void }){
  const [loading,setLoading]=useState(false),[error,setError]=useState('');
  const [menu,toggle]=useState<false | 'file' | 'tools'>(false);
  const t=usePlotText();
  const [preferences,setPreferences]=useState(false);
  const openPreferences=()=>{toggle(false);setPreferences(true)};
  const [grid,showGrid]=useState<LegacyRecord | null>(null);
  const generate=async({shape,epsg,name}: { shape?: LegacyRecord; epsg: number; name?: string })=>(await core.command({op:'study',spec:{model:'standalone_grid',shape,epsg,name}})).result;
  const gridClient={
    sql:gridFile,shapeOutput:generate,
    exportProject:async({spec}: { spec: Parameters<typeof generate>[0] })=>projectFile({text:await generate(spec),views:[]})
  };
  const opening=useRef(false),nav=useRef<HTMLElement>(null),request=useRef(false);
  const {dialogs,fileInput,openSource,csv,load}=useSources({
    core,opening,setLoading,setError,report:e=>setError((e as Error).message||String(e)),
    apply:(data,_,views,file)=>activate(data,views,file),cancel:()=>{},showTable:()=>{},canOpen:true
  });
  useLayoutEffect(()=>registerWebMaps((name: string,args: AppArgs)=>workspaceCommand(name,args,{
    state:()=>({empty:true}),
    emptyGrid(preset: LegacyRecord){
      if(opening.current||request.current||document.querySelector('dialog[open]'))throw Error('Finish the current dialog first.');
      toggle(false);
      showGrid(preset);
    },
    connectSource(entry: LegacyRecord){
      if(opening.current||request.current||document.querySelector('dialog[open]'))throw Error('Finish the current data source first');
      openSource(entry);
    },
    async openSample(id: string){
      if(opening.current||request.current||document.querySelector('dialog[open]'))throw Error('Finish opening the current data first');
      request.current=true;
      try{
        const version=await load(await sample(id));
        if(!version)throw Error('Unable to open sample');
        return version;
      }finally{request.current=false}
    }
  })),[core]);
  useEffect(()=>{
    const hide=(e: KeyboardEvent | PointerEvent)=>{if("key" in e && e.key==='Escape'||e.type==='pointerdown'&&!nav.current?.contains(e.target as Node))toggle(false)};
    window.addEventListener('keydown',hide);
    window.addEventListener('pointerdown',hide);
    return ()=>{window.removeEventListener('keydown',hide);window.removeEventListener('pointerdown',hide)};
  },[]);
  const open=(entry: string)=>{toggle(false);openSource(entry)};
  return <>
    {dialogs}
    {preferences&&<PreferencesDialog close={()=>setPreferences(false)}/>}
    {grid&&<StandaloneGrid preset={grid as ShapeToolsPreset} client={gridClient} close={()=>showGrid(null)}/>}
    <div className="bar" data-empty-project="" inert={!!csv}>
      <h1>GeoDa <span>Next</span></h1>
      {fileInput}
      <nav className="gda-menubar" ref={nav}><div className="gda-menu">
        <button data-menu="File" disabled={loading} aria-expanded={menu==='file'} onClick={()=>toggle(menu==='file'?false:'file')}>{t('File')} ▾</button>
        {menu==='file'&&<div className="gda-dropdown">
          {menus.legacy.File.map(({id,label,entry})=><button key={id} data-command={id} onClick={()=>open(entry)}>{menuText(t,id,label)}</button>)}
          <button data-command="preferences" onClick={openPreferences}>{t('Preferences…')}</button>
          <OfflineDownload t={t} />
        </div>}
      </div><div className="gda-menu">
        <button data-menu="Tools" disabled={loading} aria-expanded={menu==='tools'}
          onClick={()=>toggle(menu==='tools'?false:'tools')}>{t('Tools')} ▾</button>
        {menu==='tools'&&<div className="gda-dropdown">
          <details><summary data-command="shape">{t('Shape')}</summary>
            <button disabled data-command="table-points">{t('Points from Table')}</button>
            <button data-command="table-grid" onClick={()=>{toggle(false);showGrid({})}}>{t('Create Grid')}</button>
          </details>
        </div>}
      </div></nav>
      <ClassicTools empty web disabled={loading} run={()=>open('sample')}/>
    </div>
    <main className="empty-project">
      {error&&<p role="alert">{error}</p>}
      <h2>{t(loading?'Opening data…':'No project open')}</h2>
      <button disabled={loading} onClick={()=>open('sample')}>{t('Connect to Data Source')}…</button>
      <button disabled={loading} onClick={()=>open('project')}>{t('Open Project')}…</button>
      <button disabled={loading} onClick={openPreferences}>{t('Preferences…')}</button>
      <div className="offline-download"><OfflineDownload t={t} /></div>
    </main>
  </>;
}

import {usePlotText} from '../shared/locale.tsx';

type AppCore = Awaited<ReturnType<typeof connect<WebSnapshot>>>;
type AppOpening = React.RefObject<boolean>;
type AppCsv = {
  files: File[];
  book?: React.ComponentProps<typeof CsvDialog>['book'];
  prefix?: Uint8Array;
  add: boolean | 'overlay';
  source?: AppSource | null;
};
type AppSource = NonNullable<ReturnType<typeof browserSource>>;
type TableReply<K extends 'calculator' | 'rates' | 'textColumn' | 'conversion' | 'selectionFilter'> =
  Awaited<ReturnType<GridClient[K]>>;

type AppLayerItem = LegacyRecord &
  import('./renderer.ts').RendererLayerItem & {rows: number; name: string; active: boolean};

export type BrowserContext = {
  state(): WebSnapshot;
  drawn(): WebSnapshot | null | undefined;
  canvas: HTMLCanvasElement;
  boxes: PlotBox[];
  renderer: Awaited<ReturnType<typeof createRenderer>>;
  workerInfo(): {dedicated: boolean; wasm: boolean; restarts: number; maxDepth: number};
  read(): Promise<{pixels: Uint8Array; width: number; height: number}>;
  settled(): Promise<void>;
  saveProject(): Promise<string>;
  terminateWorker(): void;
  load(files: File[], options?: unknown, add?: boolean | 'overlay'): Promise<unknown>;
  pick(files: File[], add: boolean): Promise<unknown>;
  editLayer(edit: LegacyRecord & {action: string}): Promise<unknown>;
  analyze(config: LegacyRecord, signal?: AbortSignal): Promise<unknown>;
  clearAnalysis(): Promise<unknown>;
  observeStudy(fn: (spec: LegacyRecord, result: LegacyRecord) => void): void;
  observe(fn: (frame: DrawFrame) => void): () => void;
};

type DrawFrame = {tag: number; state: WebSnapshot; completed: Promise<unknown>; depth: number};
type LegendEntry = LegacyRecord & {code: number; color: string; label: string; count: number};
type SpatialAnalysis = LegacyRecord & {
  summary: import('../shared/Spatial.tsx').SpatialAnalysis & {
    config: LegacyRecord & {field: string; alpha: number};
    stats: LegacyRecord & {
      moran: number;
      global_p: number;
      cluster: number[];
      local: number[];
      p: number[];
      significance: number[];
      z: number[];
      lag: number[];
    };
    id: string;
    keys: string[];
    weights: LegacyRecord & {gal: string; links: number};
    range: number;
    cluster_legend: LegendEntry[];
    significance_legend: LegendEntry[];
  };
  moran_rows: number[][];
  cluster_colors: number[][];
  significance_colors: number[][];
};

export type WebSnapshot = {
  epoch: string;
  rev: string;
  scene: {
    analysis: SpatialAnalysis;
    project: {
      layers: AppLayerItem[];
      mapSelectable: boolean;
      pointLayer: boolean;
      activeWeights: string;
      mapTool: string;
      minZoom: number;
      weightNames: string[];
      legendPosition: number[];
      legendWidth: number;
    } & import('../shared/Layers.tsx').LayersProject;
    keys: string[];
    theme: import('../shared/Theme.tsx').MapTheme & {mapStyle: {hide_status: boolean}};
    name: string;
    extent: [number, number, number, number];
  } & import('./renderer.ts').RendererScene;
  selected: Uint32Array;
  statistics: number[];
  bins: number[];
  neighbors: Uint32Array;
  association: Uint32Array<ArrayBuffer>;
  associationCounts: React.ComponentProps<typeof LayerSettings>['counts'];
  inputSeq?: number;
  undo: boolean;
  legendCounts: number[];
};

type AppArgs = LegacyRecord;

type PlotElement = (HTMLElement | SVGElement) & {fit?: number[]};
type AppGesture = ReturnType<typeof arm> & {
  el: PlotElement;
  r: DOMRect;
  size: number[];
  tool?: string;
  shortcut: boolean;
  view: number;
  camera: number[];
};

type ProjectExportSpec = Parameters<GridClient['exportProject']>[0]['spec'];

type AppEdit = LegacyRecord & {
  action: string;
};

type AppCached = {epoch: string; slots: Map<string, number>};

type StudyOwner = LegacyRecord & {owner: number};

type AppSavePrompt = LegacyRecord & {
  epoch: string;
  filename: string;
};

type AppBrushMenu = LegacyRecord & {el: PlotElement; map: boolean; x: number; y: number};

type PlotBox = HTMLDivElement & {fit?: number[]};
function Workspace({ core, initial, ready, initialViews, initialFile, close, demo }: {
  core: AppCore;
  initial: WebSnapshot;
  ready?: (context: BrowserContext) => void;
  initialViews: ViewArchive;
  initialFile?: string;
  close: (epoch: string) => void;
  demo: boolean;
}) {
  const [origins]=useState(()=>{
    const session=projectFiles();
    session.opened(initial.scene.project,initialFile);
    return session;
  });
  const mapText=usePlotText();
  const [data, setData] = useState(initial),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(false);
  const { scene, statistics: s, selected, rev, epoch } = data;
  const { name, theme, rowCount, total, project } = scene;
  const analysis = scene.analysis?.summary;
  const hasSpatial = Boolean(analysis);
  const panels=hasSpatial?spatialNames:demo?names:names.slice(0,1);
  const [mapVisible,showMap]=useState(true);
  const mapPanel=useRef<HTMLDivElement>(null);
  const noPlots=!mapVisible&&panels.length===1;
  function setMapWindow(visible: boolean){
    if(!visible){
      if(gesture.current?.el===boxes.current[0])cancel();
      setBrushMenu(null);
    }
    showMap(visible);
    requestAnimationFrame(()=>{
      const target=visible?boxes.current[0]:document.querySelector<HTMLElement>('.show-map')||document.querySelector<HTMLElement>('[data-menu="Map"]');
      target?.focus({preventScroll:true});
      if(visible)mapPanel.current?.scrollIntoView({block:'nearest'});
    });
  }
  const [running, setRunning] = useState(false);
  const active = project.layers.find((layer: AppLayerItem) => layer.active)!;
  const mapDisabled =
    !active.epsg || (!scene.hasMapPoints && !scene.polygons.length)
      ? 'No geometry on active layer'
      : !(project.mapSelectable??(active.visible&&(project.mapOpacity??active.opacity)))
      ? 'Active layer hidden'
      : '';
  const canvas = useRef<HTMLCanvasElement>(null),
    gpu = useRef<Awaited<ReturnType<typeof createRenderer>>>(undefined),
    boxes = useRef<(PlotBox | null)[]>([]),
    gesture = useRef<AppGesture | null>(undefined),
    panCamera = useRef<number[] | null>(undefined),
    panFrame = useRef(0),
    space = useRef(false),
    viewportKey = useRef<string>(undefined),
    latest = useRef(data);
  const [online, setOnline] = useState(false);
  const [attempt, retry] = useState(0);
  const [gpuError, setGpuError] = useState('');
  const [workerError, setWorkerError] = useState('');
  const opening = useRef(false),
    notified = useRef(false),
    observer = useRef<(frame:DrawFrame)=>void>(undefined);
  const recoveries = useRef(0);
  const drawn = useRef<WebSnapshot | null>(undefined);
  const studyProbe = useRef<((spec: LegacyRecord,result: LegacyRecord)=>void) | null>(undefined);
  const studyWindows=useRef<((owner?: number)=>WindowRecipe[]) | null>(undefined),automation=useRef<StudyAutomation | null>(undefined),toolBusy=useRef(false);
  const report = (e: unknown) => setError(errorMessage(e));
  const [{layerWindows,initialRecipes}]=useState(()=>openLayerViews(initial.scene.project,initialViews));
  const restore=useRef({epoch:initial.epoch,views:initialRecipes});
  async function changeWeights(epoch: string,edit: AppEdit){
    const next=await core.command({op:'weights22',epoch,edit});
    if(epoch!==latest.current.epoch)throw Error('Workspace changed during weights edit');
    apply(next);
  }
  const matrixHost={
    state:()=>({epoch:latest.current.epoch,project:latest.current.scene.project}),
    windows:()=>automation.current!.windows(),
    close:(id: string)=>automation.current!.close(id),
    weights:changeWeights
  };
  function apply(result:Partial<WebSnapshot>|null, inputSeq?: number, archive?: ViewArchive, file?: string) {
    if (!result) return;
    const next = { ...result, inputSeq, scene: result.scene || latest.current.scene } as WebSnapshot;
    const before=latest.current;
    if(file||archive!==undefined)origins.opened(next.scene.project,file,archive===undefined?before.scene.project:null);
    if(archive!==undefined)showMap(true);
    if(next.epoch!==before.epoch){
      const views=archive!==undefined?layerWindows.open(next.scene.project,archive):
        layerWindows.switchTo(before.scene.project,next.scene.project,()=>studyWindows.current?.()||[],
          restore.current?.epoch===next.epoch?restore.current.views:null);
      restore.current={epoch:next.epoch,views};
    }else if(result.scene?.project)layerWindows.prune(result.scene.project);
    latest.current = next;
    // A subsequent WebMCP call must see the Studies host for the new layer.
    // Finish mounting that keyed subtree before returning the new epoch.
    if(toolBusy.current&&next.epoch!==before.epoch)flushSync(()=>setData(next));
    else setData(next);
  }
  async function command(message: LegacyRecord & {op:string}, inputSeq?: number) {
    if (opening.current) return;
    try {
      apply(await core.command({ epoch: latest.current.epoch, ...message }), inputSeq);
    } catch (e) {
      report(e);
    }
  }
  const sql = React.useMemo(() => database(core, latest), [core]);
  useLayoutEffect(() => { sql.refresh(); }, [sql, epoch, project.layers]);
  useEffect(() => () => sql.close(), [sql]);
  const table = React.useMemo(() => {
    const listeners = new Set<(event: GridNext) => void>();
    // Keep only a page worth of key-to-slot mappings. Worker selection
    // buffers are sorted, so flags never need a full scan or a second RPC.
    let cached: AppCached;
    const contains = (selected:Uint32Array, slot: number) => {
      let lo = 0,
        hi = selected.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (selected[mid] < slot) lo = mid + 1;
        else hi = mid;
      }
      return selected[lo] === slot;
    };
    return {
      encode:()=>choose(true,'csv'),
      sql: async (request: Parameters<typeof sql.invoke>[0])=>await sql.invoke(request)??{},
      openWeights(epoch: string|number){
        if(epoch===latest.current.epoch)window.dispatchEvent(new CustomEvent('geoda-map-options',{detail:'weights22'}));
      },
      async queryWeights<A extends keyof TableWeightsResult>({epoch,options}: { epoch: string|number; options: LegacyRecord & {action:A} }) {
        return (await core.command({op:'study',epoch:String(epoch),spec:{model:'weights22',options}})).result as TableWeightsResult[A];
      },
      async rates({epoch,settings}: { epoch: string|number; settings: LegacyRecord }) {
        return (await core.command({op:'study',epoch:String(epoch),spec:calculatorSpec(settings as Parameters<typeof calculatorSpec>[0])})).result as TableReply<'rates'>;
      },
      async shapeOutput({epoch,shape,epsg}: { epoch: string|number; shape: LegacyRecord; epsg: number }){
        return (await core.command({op:'study',epoch:String(epoch),spec:{model:'shape_output',shape,epsg}})).result;
      },
      async exportProject({epoch,rev,spec}: { epoch: string|number; rev: string|number|null; spec: ProjectExportSpec }){
        const valid=()=>latest.current.epoch===epoch&&(!spec.selectedOnly||rev===latest.current.rev);
        if(!valid())throw Error('Selection or dataset changed. Try again.');
        const {result:text}=await core.command({op:'study',epoch:String(epoch),spec});
        const bytes=await projectFile({text,views:[]});
        if(!valid())throw Error('Selection or dataset changed. Try again.');
        return bytes;
      },
      async selectionFilter({epoch,base,options}: { epoch: string|number; base: string; options: LegacyRecord }){
        const reply=await core.command({op:'selectionfilter',epoch:String(epoch),base,options});
        if(epoch!==latest.current.epoch)throw Error('Workspace changed');
        apply(reply);
        return reply.result as TableReply<'selectionFilter'>;
      },
      async calculator({epoch,options}: { epoch: string|number; options: LegacyRecord }){
        return (await core.command({op:'study',epoch:String(epoch),spec:{model:'calculator',options}})).result as TableReply<'calculator'>;
      },
      async textColumn({epoch,field}: { epoch: string|number; field: string }){
        return (await core.command({op:'study',epoch:String(epoch),spec:{model:'text_column',x:[field]}})).result as TableReply<'textColumn'>;
      },
      async conversion({epoch,options}: { epoch: string|number; options: LegacyRecord }){
        return (await core.command({op:'study',epoch:String(epoch),spec:{model:'conversion_preview',options}})).result as TableReply<'conversion'>;
      },
      async dependencies(){return studyWindows.current?.()||[];},
      async apply({epoch, ...edit}: { epoch: string|number; [attribute: string]: unknown },resultView?: StudyOwner,resumeWeights?: StudyOwner) {
        if (opening.current || latest.current.epoch !== epoch) throw Error('The active layer changed.');
        let layer;
        if (edit.geojson && typeof edit.geojson === 'object') {
          const parts: BlobPart[] = [];
          await sql.readLayer(epoch, edit.geojson as Parameters<typeof sql.readLayer>[1], (bytes: BlobPart) => parts.push(new Blob([bytes])));
          layer = new Blob(parts);
          edit.geojson = '';
        }
        if (opening.current || latest.current.epoch !== epoch) throw Error('The active layer changed.');
        const views=resultView?resultViews(studyWindows.current?.(resultView.owner)||[],resultView,edit.fields):edit.variable||edit.history?
          editViews(studyWindows.current?.(resumeWeights?.owner)||[],edit,latest.current.scene.project,resumeWeights):
          edit.action?studyWindows.current?.()||[]:null;
        const result=await core.command({op:'applydata',epoch,edit,layer});
        if(views)restore.current={epoch:result.epoch,views};
        apply(result);
        return result.epoch;
      },
      selectSlots({epoch, base, mode, slots}: { epoch: string|number; base:string|number; mode: string; slots: number[] }) {
        if (latest.current.epoch !== epoch || latest.current.rev !== base) return;
        return command({op:'brush', epoch, brush:{owner:0,phase:'select',slots,base,mode}});
      },
      onPage(fn: (page:GridNext) => void) {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
      async send(m: GridMessage) {
        if (m.op === 'rows') return command(m);
        try {
          const { epoch, selected, rev } = latest.current;
          if (m.epoch !== epoch) return;
          if (m.op === 'flags' && cached?.epoch === epoch && m.keys.every((k: string) => cached.slots.has(k))) {
            const flags = m.keys.map((k: string) => contains(selected, cached.slots.get(k)!));
            listeners.forEach((f) => f({ ...m, rev, flags }));
            return;
          }
          const result = await core.command({...m,epoch}) as GridNext & {epoch:string;items?:{key:string}[];slots:number[]};
          if(m.op==='tableview')return;
          if (result.epoch !== latest.current.epoch) return;
          if (result.items)
            cached = { epoch, slots: new Map(result.items.map(({ key }: { key: string }, i: number) => [key, result.slots[i]])) };
          listeners.forEach((f) => f(result));
        } catch (e) {
          if (m.epoch === latest.current.epoch) report(e);
        }
      },
    };
  }, [core]);
  async function analyze(config: LegacyRecord, signal?: AbortSignal) {
    if (opening.current) throw Error('Wait for the current file to load.');
    cancel();
    signal?.throwIfAborted();
    const abort = () => {
      if (core.canRestore?.() !== false) core.terminate();
    };
    signal?.addEventListener('abort', abort, { once: true });
    setRunning(true);
    try {
      const result = await core.command({ op: 'analyze', config, epoch: latest.current.epoch });
      apply(result);
      setError('');
    } finally {
      signal?.removeEventListener('abort', abort);
      setRunning(false);
    }
  }
  const clearAnalysis = () => command({ op: 'clear_analysis' });
  useLayoutEffect(()=>registerWebMaps(async(name: string,args: AppArgs)=>{
    if(opening.current||gesture.current||toolBusy.current)throw Error('Finish the current map operation first');
    if(name==='geoda_map_window'){
      const {visible}=args;
      if(typeof visible==='boolean')flushSync(()=>setMapWindow(visible));
      return {visible:!mapPanel.current!.hidden,epoch:latest.current.epoch};
    }
    if(!name.startsWith('geoda_map_')){
      toolBusy.current=true;
      try{
        return await workspaceCommand(name,args,{
          tableDigits:readTableDigits,
          projectFiles:()=>origins.describe(latest.current.scene.project),
          promptProject(filename: string){
            if(document.querySelector('dialog[open]'))throw Error('Finish the current dialog first.');
            flushSync(()=>setSavePrompt({filename,epoch:latest.current.epoch}));
          },
          basemapSettings(live: boolean){
            if(document.querySelector('dialog[open]'))throw Error('Finish the current dialog first');
            flushSync(()=>showMap(true));
            flushSync(()=>window.dispatchEvent(new CustomEvent('geoda-map-options',{detail:live?'transparency':'baseOptions'})));
            if(!document.querySelector('#base36[open]'))throw Error('Open the map first.');
          },
          layerSettings(){
            if(document.querySelector('dialog[open]'))throw Error('Finish the current dialog first');
            flushSync(()=>{showMap(true);setSettingsEpoch(latest.current.epoch)});
          },
          async addMapLayer(id: string,entry: LegacyRecord){
            if(document.querySelector('dialog[open]'))throw Error('Finish the current dialog first');
            if(!id){flushSync(()=>openSource({...entry,overlay:true}));return}
            const version=latest.current.epoch, files=await sample(id);
            if(version!==latest.current.epoch)throw Error('Layer changed while loading the sample.');
            return load(files,undefined,'overlay',null,null,[],true);
          },
          showTable(){
            // WebMCP must observe the committed table even after a pending brush.
            flushSync(revealTable);
            return !!tablePanel.current&&!tablePanel.current.hidden;
          },
          tableTool(detail: LegacyRecord){
            flushSync(()=>window.dispatchEvent(new CustomEvent('geoda-selection',{detail})));
          },
          dissolve:(epoch: string,params: LegacyRecord)=>sql.invoke({epoch,op:'tools',request:{...params,op:'spatial',method:'dissolve'}}),
          join:(epoch: string,params: LegacyRecord)=>sql.invoke({epoch,op:'tools',request:{...params,op:'join'}}),
          merge:(epoch: string,params: LegacyRecord)=>sql.invoke({epoch,op:'tools',request:params?{...params,op:'merge'}:{op:'catalog'}}),
          encodeTime:(epoch: string,params: LegacyRecord)=>sql.invoke({epoch,op:'tools',request:{...params,op:'timeFile'}}),
          aggregate:(epoch: string,params: LegacyRecord)=>sql.invoke({epoch,op:'tools',request:{...params,op:'aggregateRows'}}),
          preview:readTablePreview,
          lisaMap:readLisaMap,
          outlineDisplay:(...args: Parameters<StudyAutomation["outlineDisplay"]>)=>automation.current!.outlineDisplay(...args),
          scatterDisplay:(...args: Parameters<StudyAutomation["scatterDisplay"]>)=>automation.current!.scatterDisplay(...args),
          referenceGraph:(...args: Parameters<StudyAutomation["referenceGraph"]>)=>automation.current!.referenceGraph(...args),
          analysisRows:(id: string)=>automation.current!.analysisRows(id),
          clusterMembers:(id: string)=>automation.current!.clusterMembers(id),
          async categories(epoch: string,edit: AppEdit){
            const result=await core.command({op:'categories',epoch,edit});
            if(epoch!==latest.current.epoch)throw Error('Workspace changed during category edit');
            apply(result);
          },
          weights:changeWeights,
          lisaRun:(id: string)=>automation.current!.lisaRun(id),
          infer:(...args: Parameters<StudyAutomation["infer"]>)=>automation.current!.infer(...args),
          state(){
            const {scene,epoch}=latest.current;
            return opening.current?null:{theme:scene.theme,project:scene.project,rows:scene.rowCount,epoch,rev:latest.current.rev,selectedSlots:latest.current.selected};
          },
          windows:(layout?: boolean)=>automation.current?.windows(layout)||[],
          windowAction:(id: string,action: string)=>automation.current!.windowAction(id,action),
          showPlayer:()=>automation.current!.showPlayer(),
          timeExport:()=>automation.current!.timeExport(),
          show:(...args: Parameters<StudyAutomation["show"]>)=>automation.current!.show(...args),
          close:(id: string)=>automation.current!.close(id),
          query:async(epoch: string,spec: LegacyRecord)=>(await core.command({op:'study',epoch,spec})).result,
          edit:(epoch: string,edit: AppEdit,resultView: StudyOwner)=>table.apply({epoch,...edit},resultView),
          selectionFilter:table.selectionFilter,
          async select(epoch: string,changes: LegacyRecord){
            const result=await core.command({op:'rows',epoch,...changes});
            if(epoch!==latest.current.epoch)throw Error('Workspace changed');
            apply(result);
          },
          async time(epoch: string,edit: AppEdit){
            const result=await core.command({op:'time',epoch,edit});
            if(epoch!==latest.current.epoch)throw Error('Workspace changed');
            apply(result);
            return result.scene.theme;
          }
        });
      }finally{toolBusy.current=false}
    }
    const {scene,epoch}=latest.current;
    const edit=mapCommand(name,args,{project:scene.project,theme:scene.theme,epoch});
    if(edit){
      if(edit.action==='basemap'&&args.online)enableTiles(epoch);
      if(edit.action==='refresh')window.dispatchEvent(new Event('geoda-refresh-map'));
      const result=await core.command({op:'layer',epoch,edit});
      if(epoch!==latest.current.epoch)throw Error('Map changed');
      apply(result);
    }
    const current=latest.current.scene;
    const tiles=currentFrame(current.project)?'ready':edit?'loading':document.querySelector<HTMLElement>('[data-online-map]')?.dataset.onlineMap;
    return mapState({...current,epoch,tiles,associationCounts:latest.current.associationCounts});
  }),[core]);
  function editLayer(edit: AppEdit) {
    if(edit.action==='basemap')enableTiles(latest.current.epoch);
    return command({ op: 'layer', edit });
  }
  async function saveProject() {
    const result = await core.command({ op: 'save', epoch: latest.current.epoch });
    return result.text;
  }
  const [saving,setSaving]=useState(false);
  const [savePrompt,setSavePrompt]=useState<AppSavePrompt | null>(null);
  const suggested=()=>projectName(origins.describe(project).projectFile||name)||'Project.gda';
  async function download(filename=suggested()) {
    if(saving||opening.current)return;
    setSaving(true);
    try {
      const views=layerWindows.archive(latest.current.scene.project,studyWindows.current?.()||[]);
      const bytes = await projectFile({text:await saveProject(),views});
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.click();
      origins.saved(link.download);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      report(e);
    } finally { setSaving(false); }
  }
  const [tableVisible,showTable]=useState(()=>!active?.epsg);
  const tablePanel=useRef<HTMLDivElement>(null);
  function revealTable(){
    showTable(true);
    requestAnimationFrame(()=>{
      const panel=tablePanel.current;
      if(!panel||panel.hidden)return;
      panel.scrollIntoView({block:'nearest'});
      if(!panel.contains(document.activeElement)&&!document.querySelector('dialog[open]'))panel.focus({preventScroll:true});
    });
  }
  useEffect(()=>{
    window.addEventListener('geoda-selection',revealTable);
    return ()=>window.removeEventListener('geoda-selection',revealTable);
  },[]);
  const [layerOptions,setLayerOptions]=useState<{id: string | number; epoch: typeof epoch} | null>(null);
  const {dialogs,fileInput,choose,openSource,openSample,csv,pick,load,settingsEpoch,setSettingsEpoch}=useSources({
    core,opening,setLoading,setError,report,apply,cancel,showTable,canOpen:demo
  });
  async function recoverWorker() {
    opening.current = true;
    cancel();
    setLoading(true);
    setWorkerError('');
    try {
      apply(await core.restore());
      setError('Worker restarted. Restored the last committed selection. Undo history was reset.');
    } catch (e) {
      setWorkerError(errorMessage(e));
    } finally {
      opening.current = false;
      setLoading(false);
    }
  }
  useLayoutEffect(() => {
    core.onFailure(recoverWorker);
    return () => core.onFailure(null);
  }, [core]);

  const [mapViewport,setMapViewport] = useState<number[] | null>(null);
  function draw() {
    const el = canvas.current;
    if (!el || !gpu.current || document.hidden) return;
    const outer = el.getBoundingClientRect(),
      dpi = window.devicePixelRatio || 1;
    const width = Math.round(outer.width * dpi),
      height = Math.round(outer.height * dpi);
    if (!width || !height) return;
    if (el.width !== width) el.width = width;
    if (el.height !== height) el.height = height;
    // Share the same projected dimensions across maps, even when legend
    // labels wrap differently. This lets all maps reuse one GPU row-ID raster.
    // A hidden panel keeps its DOM and brush, but must not set the projection
    // or change the renderer kind of the other linked plots.
    const visibleBoxes=boxes.current.map((box,kind)=>({box,kind}))
      .filter((panel): panel is {box:PlotBox;kind:number}=>!!(panel.box?.clientWidth&&panel.box.clientHeight));
    if(!visibleBoxes.length)return;
    const maps = visibleBoxes.filter(({kind})=>isMap(kind)).map(({box})=>box);
    const [, , dx, dy] = latest.current.scene.extent;
    const scale = maps.length ? Math.min(
      ...maps.map((map) => {
        const host=map.parentElement!;
        const dock=host.querySelector<HTMLElement>(':scope > .legend-dock');
        return Math.min((host.clientWidth - (dock?.offsetWidth||0) - 34) / dx, (map.clientHeight - 24) / dy);
      })
    ) : 1;
    const fit = [Math.max(1, dx * scale), Math.max(1, dy * scale)];
    const scene = latest.current.scene;
    for (const map of maps) {
      map.fit = fit;
      // A retained map brush follows the projected data, not the aspect
      // ratio of the surrounding panel. This also handles wrapping legends.
      const saved = retained.current.get(map);
      if (saved?.fit && !gesture.current) {
        const r = map.getBoundingClientRect(), size = [r.width,r.height];
        if (size.some((n,j)=>n!==saved.size[j] || fit[j]!==saved.fit[j])) {
          showBox(map,saved.box.map((value: number,i: number)=>{
            const j=i%2;
            return size[j]/2+(value-saved.size[j]/2)*fit[j]/saved.fit[j];
          }));
        }
      }
    }
    type ViewRect = {kind:number; x:number; y:number; width:number; height:number; clipWidth:number; clip?:ViewRect; fit?:number[]};
    const rects: ViewRect[] = visibleBoxes.map(({box,kind}) => {
      const r = box.getBoundingClientRect();
      return {
        kind,
        x: Math.round((r.left - outer.left) * dpi),
        y: Math.round((r.top - outer.top) * dpi),
        clipWidth: Math.round(Math.min(r.width,box.parentElement!.clientWidth)*dpi),
        width: Math.round(r.width * dpi),
        height: Math.round(r.height * dpi),
      };
    });
    try {
      if (maps.length) {
        const visible = rects.filter(({kind}) => isMap(kind));
        const w = Math.max(...visible.map(r=>r.width)), h = Math.max(...visible.map(r=>r.height));
        const viewport = [w/dpi,h/dpi,fit[0]];
        if (viewportKey.current !== viewport.join()) {
          viewportKey.current = viewport.join();
          setMapViewport(viewport);
        }
        for (const r of visible) {
          r.clip = {...r,width:r.clipWidth};
          r.x -= Math.round((w-r.width)/2);
          r.y -= Math.round((h-r.height)/2);
          r.width = w;
          r.height = h;
          r.fit = fit.map(n=>n*dpi);
        }
      }
      const camera = panCamera.current;
      gpu.current.draw(camera ? {...scene,project:{...scene.project,camera}} : scene, latest.current, rects);
      const state = latest.current;
      if (observer.current && drawn.current !== state && state.inputSeq !== undefined) {
        const notify = observer.current;
        const frame = {
          tag: state.inputSeq,
          state,
          completed: gpu.current.completed(),
          depth: core.workerInfo().maxDepth,
        };
        // Layout updates to the flags of the current table page run
        // synchronously in the same React commit.
        queueMicrotask(() => notify(frame));
      }
      drawn.current = state;
    } catch (e) {
      report(e);
    }
  }
  useLayoutEffect(() => {
    boxes.current.length = panels.length;
    draw();
  }, [data, online, mapVisible]);
  useEffect(() => {
    const unwatch=observeAppearance(draw);
    const unwatchAlpha=observeMapAlpha(draw);
    const watcher = new ResizeObserver(draw);
    for (const box of boxes.current) {
      if (box?.parentElement) watcher.observe(box.parentElement);
      // A resized sidebar changes the map projection inside a fixed-size panel.
      if(box?.classList.contains('map'))watcher.observe(box);
    }
    return () => {unwatchAlpha();unwatch();watcher.disconnect()};
  }, [hasSpatial]);
  useEffect(() => {
    let unmounted = false;
    let failed = false,
      stable: ReturnType<typeof setTimeout> | undefined;
    const loss = (e: Error) => {
      if (unmounted || failed) return;
      failed = true;
      cancel();
      setOnline(false);
      setGpuError(e.message);
      // Retain the Worker and the current CPU scene through device loss.
      // Give up on a repeatedly failing GPU, leaving the table usable.
      if (gpu.current && recoveries.current++ < 2) retry((n) => n + 1);
      gpu.current = undefined;
    };
    createRenderer(canvas.current, loss)
      .then((renderer) => {
        if (unmounted || failed) return renderer.destroy();
        gpu.current = renderer;
        stable = setTimeout(() => {
          recoveries.current = 0;
        }, 5000);
        setGpuError('');
        setOnline(true);
      })
      .catch(loss);
    const resized = () => {
      cancel();
      for (const [el, { box, size, fit }] of retained.current) {
        if (fit) continue;
        const { width, height } = el.getBoundingClientRect();
        if (width && height && size)
          showBox(
            el,
            box.map((v: number, i: number) => (v * (i % 2 ? height : width)) / size[i % 2])
          );
      }
      draw();
    };
    const observer = new ResizeObserver(resized);
    boxes.current.forEach((box) => {if(box)observer.observe(box)});
    if (canvas.current) observer.observe(canvas.current);
    if (boxes.current[0]?.parentElement) observer.observe(boxes.current[0].parentElement);
    window.addEventListener('resize', resized);
    window.addEventListener('blur', cancel);
    document.addEventListener('visibilitychange', resized);
    return () => {
      unmounted = true;
      clearTimeout(stable);
      observer.disconnect();
      window.removeEventListener('resize', resized);
      window.removeEventListener('blur', cancel);
      document.removeEventListener('visibilitychange', resized);
      gpu.current?.destroy();
      gpu.current = undefined;
    };
  }, [attempt]);
  useEffect(() => {
    if (online && ready && !notified.current) {
      notified.current = true;
      ready({
        get renderer() {
          return gpu.current!;
        },
        observeStudy(fn: (spec: LegacyRecord, result: LegacyRecord) => void) {
          studyProbe.current = fn;
        },
        workerInfo: core.workerInfo,
        terminateWorker: core.terminate,
        observe(fn: (frame: DrawFrame) => void) {
          observer.current = fn;
          return () => {
            observer.current = undefined;
          };
        },
        async settled() {
          // Includes asynchronous sort/page requests after a scene change.
          const start = performance.now();
          do {
            await Promise.resolve();
            const tbody = document.querySelector<HTMLElement>('.table-host tbody');
            const state = latest.current;
            if (
              gpu.current &&
              !core.depth() &&
              drawn.current === state &&
              tbody && tbody.dataset.rev === state.rev &&
              tbody.dataset.epoch === state.epoch &&
              tbody.closest('table')!.ariaBusy === 'false'
            ) {
              await gpu.current.completed();
              if (state === latest.current && !core.depth()) return;
            }
            await new Promise((resolve) => setTimeout(resolve, 0));
          } while (performance.now() - start < 10000);
          const body=document.querySelector<HTMLElement>('.table-host tbody');
          const current=latest.current;
          throw Error('Workspace failed to settle. '+JSON.stringify({
            visible:!document.hidden,depth:core.depth(),gpu:!!gpu.current,painted:drawn.current===current,
            epoch:current.epoch,revision:current.rev,tableEpoch:body?.dataset.epoch,
            tableRevision:body?.dataset.rev,tableBusy:body?.closest('table')?.ariaBusy,
            alert:document.querySelector('.alert')?.textContent.slice(0,220)
          }));
        },
        drawn: () => drawn.current,
        state: () => latest.current,
        read: () => gpu.current!.readback(),
        load,
        pick,
        editLayer,
        analyze,
        clearAnalysis,
        saveProject,
        boxes: boxes.current as HTMLDivElement[],
        canvas: canvas.current!,
      });
    }
  }, [online]);
  const [brushMenu,setBrushMenu]=useState<AppBrushMenu | null>(null);
  function options(e: React.MouseEvent<HTMLElement | SVGElement>,view: number) {
    e.preventDefault();
    const el=e.currentTarget;
    dismiss(el);
    if(view===2 || opening.current || gesture.current) return;
    const r=el.getBoundingClientRect();
    setBrushMenu({el,canUndo:data.undo,overview:view===1,shape:el.dataset.selectionShape || 'rectangle',map:isMap(view),
      profiles:theme.profiles,pointLayer:project.pointLayer,mapStyle:theme.mapStyle,
      activeWeights:project.activeWeights,neighbors:project.neighbors,x:e.clientX || r.left+8,y:e.clientY || r.top+8});
  }
  function changeSelection(action: string) {
    if(action==='clear')resetBoxes();
    return command({op:action});
  }
  function chooseBrush(id: string) {
    if (!brushMenu) return;
    const el=brushMenu.el;
    setBrushMenu(null);
    if(!el.isConnected || opening.current) return;
    if(Object.hasOwn(shapes,id)) {
      if(brushMenu.map&&project.mapTool)editLayer({action:'maptool',index:0,value:'select'});
      el.dataset.selectionShape=id;
      el.focus();
    } else if(id==='indicator') {
      document.querySelector('.table-host')?.scrollIntoView({block:'nearest'});
      window.dispatchEvent(new CustomEvent('geoda-selection',{detail:id}));
    } else if(['undo','invert','clear'].includes(id)) changeSelection(id);
    else if(id==='background') editLayer({action:id,index:0,value:!project.background});
    else if(id==='newCategories'||id.startsWith('custom:')||Object.hasOwn(rateTools,id)||Object.hasOwn(mapTools,id)||['overviewVariables','heat30','connectivity','neighbors','neighborColors','mapType','layers','saveCategories','editCategories','statusBar','outlineVisible','mapBoundary','baseOptions','legendOptions','saveImage','copyImage'].includes(id))
      window.dispatchEvent(new CustomEvent('geoda-map-options',{detail:id}));
  }
  const retained = useRef(new Map());
  function showBox(el:PlotElement,box:number[]|null|undefined) {
    let node = retained.current.get(el)?.node;
    if (!box) {
      node?.remove();
      retained.current.delete(el);
      el.style.cursor = '';
      return;
    }
    if (!node) {
      node = document.createElement('div');
      node.className = 'brush';
      el.appendChild(node);
    }
    Object.assign(node.style,outline([box[0],box[1],box[2],box[3]],gesture.current?.tool?gesture.current.shape:el.dataset.selectionShape));
    const r = gesture.current?.el === el ? gesture.current.r : el.getBoundingClientRect();
    retained.current.set(el, { node, box, size: [r.width, r.height], fit: el.fit });
  }
  function cancel(e?: Event | {pointerId?: number}) {
    const g = gesture.current;
    if (!g || (e && "pointerId" in e && e.pointerId != null && g.id !== e.pointerId)) return;
    gesture.current = null;
    delete g.el.dataset.brushing;
    if (g.tool==='pan') {
      delete g.el.dataset.panning;
      panCamera.current = null;
      cancelAnimationFrame(panFrame.current);
      draw();
    }
    showBox(g.el, g.prior);
    if(!g.tool&&!g.shortcut)command({ op: 'cancel' });
  }
  function dismiss(el: PlotElement) {
    if (gesture.current?.el === el) cancel();
    showBox(el, null);
  }
  function resetBoxes() {
    cancel();
    for (const el of retained.current.keys()) showBox(el, null);
  }
  useLayoutEffect(() => {
    if (gesture.current) {
      delete gesture.current.el.dataset.brushing;
      delete gesture.current.el.dataset.panning;
    }
    panCamera.current = null;
    // The old gesture belongs to the discarded worker session.
    setBrushMenu(null);
    for(const el of boxes.current) if(el) delete el.dataset.selectionShape;
    gesture.current = null;
    resetBoxes();
  }, [epoch]);
  useLayoutEffect(resetBoxes, [theme.x, theme.y, analysis?.id, active?.id, project.mapTool, ...project.camera]);
  useEffect(() => {
    const maps = boxes.current.filter((box, i): box is PlotBox => !!box && isMap(i));
    function hold(e: KeyboardEvent) {
      if (e.code !== 'Space' || e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.target !== document.body && !maps.some(map=>map===e.target) &&
          !((e.target as HTMLElement).closest?.('.map-tools') && maps.some(m=>m.matches(':hover')))) return;
      e.preventDefault();
      space.current = true;
      for (const map of maps) map.dataset.space = 'true';
    }
    function release(e: KeyboardEvent | FocusEvent) {
      if ('code' in e && e.type==='keyup' && e.code !== 'Space') return;
      space.current = false;
      for (const map of maps) delete map.dataset.space;
    }
    window.addEventListener('keydown',hold);
    window.addEventListener('keyup',release);
    window.addEventListener('blur',release);
    // Keep the geographic point under the pointer fixed as the scale changes.
    // React's delegated wheel listener is passive, so register on the map.
    let pending: number[] | null = null;
    const wheel = (e: WheelEvent) => {
      if (!(e.currentTarget instanceof HTMLDivElement)) return;
      const { project } = latest.current.scene;
      if (opening.current || !gpu.current || !project.layers.some((l: AppLayerItem) => l.epsg)) return;
      e.preventDefault();
      if (gesture.current || !e.deltaY) return;
      const r = e.currentTarget.getBoundingClientRect();
      const [x, y, z] = pending ?? project.camera;
      const unit = e.deltaMode === 1 ? 10 : e.deltaMode === 2 ? r.height : 1;
      const scale = Math.max(project.minZoom??MIN_ZOOM, Math.min(MAX_ZOOM, z * Math.exp(-0.006 * e.deltaY * unit)));
      if (scale === z) return;
      const [fw,fh] = (e.currentTarget as PlotBox).fit ?? [r.width,r.height];
      const delta = 1 / z - 1 / scale;
      const camera = [
        clampCenter(project,0,x + ((e.clientX - r.left - r.width/2) / fw) * delta),
        clampCenter(project,1,y + ((e.clientY - r.top - r.height/2) / fh) * delta),
        scale,
      ];
      pending = camera;
      editLayer({ action: 'camera', value: camera }).finally(() => {
        if (pending === camera) pending = null;
      });
    };
    for (const map of maps) map.addEventListener('wheel', wheel, { passive: false });
    return () => {
      maps.forEach((map) => map.removeEventListener('wheel', wheel));
      window.removeEventListener('keydown',hold);
      window.removeEventListener('keyup',release);
      window.removeEventListener('blur',release);
      space.current = false;
    };
  }, [hasSpatial]);
  function start(e: React.PointerEvent<HTMLElement | SVGElement>, view: number) {
    const el = e.currentTarget;
    if (e.button === 2) return dismiss(el);
    if (isMap(view) && mapDisabled) return;
    if (opening.current || !online || gesture.current || e.button !== 0) return;
    const r = el.getBoundingClientRect();
    const tool=isMap(view)?(space.current?'pan':project.mapTool):undefined;
    const shortcut=isMap(view)&&tool!=='pan'&&mapPan.matches(e);
    const g = arm(e, [e.clientX - r.left, e.clientY - r.top], tool||shortcut?undefined:retained.current.get(el)?.box,
      tool?(tool==='pan'?'line':'rectangle'):el.dataset.selectionShape);
    if (e.isTrusted) el.setPointerCapture(e.pointerId);
    el.dataset.brushing = 'true';
    gesture.current = { ...g, el, view, r, tool, shortcut, size: (el as PlotBox).fit ?? [r.width, r.height],
      camera: panCamera.current ?? project.camera };
    if (tool==='pan') el.dataset.panning='true';
    if(shortcut){
      gesture.current.prior=retained.current.get(el)?.box;
      return;
    }
    if (!g.moving) showBox(el, null);
    if(!tool)command({ op: 'begin', mode: g.mode });
  }
  function move(e: React.PointerEvent<HTMLElement | SVGElement>, final: boolean) {
    const el = e.currentTarget,
      g = gesture.current;
    if (!g) {
      if (!final) {
        const box = retained.current.get(el)?.box;
        if (box) {
          const r = el.getBoundingClientRect();
          el.style.cursor = inside(box, [e.clientX - r.left, e.clientY - r.top], el.dataset.selectionShape) ? 'move' : '';
        }
      }
      return;
    }
    if (g.id !== e.pointerId || g.el !== el) return;
    const { view, r, size } = g;
    const p = [e.clientX - r.left, e.clientY - r.top],
      box = advance(g, p);
    // A modifier release cannot turn an active pan into a selection or zoom.
    if(g.shortcut){
      if(g.moved){
        g.tool='pan';
        g.shortcut=false;
        showBox(el,null);
        el.dataset.panning='true';
      }else if(final&&!g.tool){
        showBox(el,null);
        command({op:'begin',mode:g.mode});
      }
    }
    if (!g.moved && g.moving) {
      if (final) cancel();
      return;
    }
    if (!g.moved && !final) return;
    const a = g.moved ? box.slice(0, 2) : p,
      b = g.moved ? box.slice(2) : p;
    if (g.tool==='pan') {
      const [x,y,z]=g.camera;
      const camera=[clampCenter(project,0,x-(p[0]-g.anchor[0])/size[0]/z),
                    clampCenter(project,1,y-(p[1]-g.anchor[1])/size[1]/z),z];
      panCamera.current=camera;
      cancelAnimationFrame(panFrame.current);
      if (!final) {
        panFrame.current=requestAnimationFrame(draw);
      } else {
        gesture.current=null;
        delete el.dataset.brushing;
        delete el.dataset.panning;
        draw();
        editLayer({action:'camera',value:camera}).finally(()=>{
          if (panCamera.current===camera) {
            panCamera.current=null;
            draw();
          }
        });
      }
      return;
    }
    if(g.tool){
      if(final){
        gesture.current=null;
        delete el.dataset.brushing;
        showBox(el,null);
        const [x,y,z]=project.camera;
        const world=([a,b]:number[])=>[x+(a-r.width/2)/size[0]/z,y+(b-r.height/2)/size[1]/z];
        const frame=[Math.max(1,r.width-34)/size[0],Math.max(1,r.height-24)/size[1]];
        const reverse=g.shortcut||e.shiftKey||e.metaKey||e.ctrlKey;
        editLayer({action:'navigate',value:{tool:g.tool,a:world(g.anchor),b:world(p),click:!g.moved,frame,reverse}});
      } else if(g.tool!=='zoomOut')showBox(el,box);
      return;
    }
    const tag = e.nativeEvent.geodaTag;
    if (g.moved) showBox(el, box);
    // The Rust hit tester expects points relative to the fitted data rectangle.
    // Keep the brush outline in viewport coordinates, even in the margins.
    const local=([x,y]: number[])=>[x-(r.width-size[0])/2,y-(r.height-size[1])/2];
    const hit={view,size,a:local(a),b:local(b),shape:g.shape};
    if (final) {
      delete el.dataset.brushing;
      gesture.current = null;
      command({ op: 'finish', ...hit, click: !g.moved }, tag);
    } else command({ op: 'preview', ...hit }, tag);
  }
  const stats = {
    analysisId: analysis?.id,
    selected: selected.length,
    selectedSlots: selected,
    project,
    rows: rowCount,
    numeric: theme.columns,
    time: theme.time,
    epoch,
    rev,
    name,
    x: theme.x,
    y: theme.y,
  };

  return (
    <>
      {dialogs}
      {savePrompt && savePrompt.epoch===epoch&&<SaveProject filename={savePrompt.filename} save={download} close={()=>setSavePrompt(null)}/>}
      <div className="bar" inert={!!csv}>
        <h1>
          GeoDa <span>Next</span>
        </h1>
        {fileInput}
        <Studies files={()=>origins.describe(latest.current.scene.project)}
          onOpen={openSource} onTable={revealTable} onShowMap={mapVisible?null:()=>setMapWindow(true)} demo={demo}
          onCloseProject={()=>{if(!opening.current&&!toolBusy.current&&!saving)close(latest.current.epoch)}}
          onEncode={()=>choose(true,'csv')}
          saving={saving} onSave={download} onSaveProject={()=>setSavePrompt({filename:suggested(),epoch})}
          key={'views-' + epoch} snapshot={studyWindows} automation={automation}
          restored={restore.current?.epoch===epoch?restore.current.views:[]}
          state={{
            probe: Boolean(ready),
            epoch,
            rev,
            x: theme.x,
            y: theme.y,
            theme,
            legendCounts:data.legendCounts,
            name,
            selectedSlots: selected,
            rows: rowCount,
            hasAnalysis: hasSpatial,
            mapLayers:layerList(project),
            activeEpsg:active?.epsg,
            activeWeights:project.activeWeights, weightNames:project.weightNames,
          }}
          onSample={openSample}
          disabled={loading || running}
          query={async (spec:LegacyRecord & {edit?:AppEdit;draft?:StudyOwner;params?:LegacyRecord;resultView?:StudyOwner & {kind:string}}) => {
            if(spec.model==='lisa_layers'){
              if(spec.action==='snapshot')return overlayShapes((await core.command({op:'study',epoch,spec:{model:'map_image'}})).result as Parameters<typeof overlayShapes>[0]);
              if(document.querySelector('dialog[open]'))throw Error('Finish the current dialog first');
              if(spec.action==='add')return openSource({overlay:true});
              if(spec.action==='settings')return setSettingsEpoch(epoch);
            }
            if (spec.model==='open_weights'){
              window.dispatchEvent(new CustomEvent('geoda-map-options',{detail:'weights22'}));
              return true;
            }
            if (spec.model==='plot_selection') {
              document.querySelector('.table-host')?.scrollIntoView({block:'nearest'});
              window.dispatchEvent(new CustomEvent('geoda-selection',{detail:'indicator'}));
              return;
            }
            if(spec.model==='weights_removal')return weightsRemoval({...spec,epoch,name:spec.name,closeWindows:spec.closeWindows},{...matrixHost,owner:spec.owner});
            if(spec.model==='weights_edit'){
              if(spec.edit?.action==='remove')throw Error('Review weights removal first.');
              await changeWeights(epoch,spec.edit!);
              return true;
            }
            if(spec.model==='save_study_selection'){
              const variable=await studySelectionEdit({name:spec.name,options:spec.options},project.activeWeights);
              return table.apply({epoch,variable});
            }
            if(spec.model==='save_connectivity'){
              const variable=await connectivityEdit(spec.name,spec.options,async (options: LegacyRecord)=>
                (await core.command({op:'study',epoch,spec:{model:'weights22',options}})).result);
              return table.apply({epoch,variable});
            }
            if(spec.model==='weights_id')return table.apply({epoch,variable:weightsId(spec.field)},undefined,spec.draft);
            if(spec.model==='weights_field')return table.apply({epoch,keys:spec.keys,fields:spec.fields});
            if (spec.model==='save_categories') return table.apply({epoch,categories:spec.categories});
            if(spec.model==='time_file')return sql.invoke({epoch,op:'tools',request:{...spec.params,op:'timeFile'}});
            if (spec.model==='time_edit') {
              const next=await core.command({op:'time',epoch,edit:spec.edit});
              apply(next);
              return next.scene.theme;
            }
            if (spec.model==='category_edit') {
              const next=await core.command({op:'categories',epoch,edit:spec.edit});
              // A linked editor can immediately ask its source to resolve the new profile by title.
              if(spec.edit?.action==='store')flushSync(()=>apply(next));
              else apply(next);
              return next.scene.theme;
            }
            if (spec.model==='shape_dialog'){
              window.dispatchEvent(new CustomEvent('geoda-selection',{detail:shapePreset(epoch,{...spec,method:spec.method,filename:spec.filename})}));
              return;
            }
            if (spec.model==='save_shape'){
              const {name,method,epsg}=spec;
              return table.apply({epoch,name,shape:{kind:'derived',method,epsg}});
            }
            if (spec.model==='save_mds'&&['clusterMap','mds','tsne'].includes(spec.resultView?.kind!))
              return table.apply({epoch,keys:spec.keys,fields:spec.fields},spec.resultView);
            if (spec.model==='save_lisa')return table.apply({epoch,keys:spec.keys,fields:spec.fields},spec.resultView);
            if (spec.model==='save_regression'||spec.model==='save_moran'||spec.model==='save_multivariate'||spec.model==='save_rates'||spec.model==='save_mds'||spec.model==='shape_fields'||spec.model==='save_map_classes'||spec.model==='save_colocation'||spec.model==='save_cartogram'||spec.model==='save_category_preview')
              return table.apply({epoch,keys:spec.keys,fields:spec.fields});
            if (spec.model==='save_pca') {
              const {components,x,options}=spec;
              return table.apply({epoch,components,x,options});
            }
            const { result } = await core.command({ op: 'study', epoch, spec });
            if (spec.model !== 'data') studyProbe.current?.(spec, result);
            return result;
          }}
          send={(brush) => command({ op: 'brush', epoch, brush })}
        />
        <Spatial
          key={epoch}
          theme={theme}
          analysis={analysis}
          selected={selected}
          canCancel={core.canRestore?.() !== false}
          onRun={analyze}
          disabled={loading || running}
          onClear={clearAnalysis}
        />
      </div>
      <div inert={loading || !!csv}>
        {mapVisible&&layerOptions&&layerOptions.epoch===epoch&&<LayerSettings selectionCount={selected.length} layerId={layerOptions.id} project={project}
          theme={theme} counts={data.associationCounts} onChange={editLayer} close={()=>setLayerOptions(null)}
          onStyle={()=>window.dispatchEvent(new CustomEvent('geoda-map-options',{detail:'layers'}))}/>}
        {!mapVisible&&settingsEpoch===epoch&&<LayerSettings project={project} counts={data.associationCounts}
          selectionCount={selected.length} onChange={editLayer} close={()=>setSettingsEpoch(null)}/>}
        <MapImageExport key={epoch} epoch={epoch} request={async()=>
          (await core.command({op:'study',epoch,spec:{model:'map_image'}})).result}/>
      </div>
      {error && (
        <div className="alert" role="alert">
          {error} <button onClick={() => setError('')}>Dismiss</button>
        </div>
      )}
      {workerError && (
        <div className="alert" role="alert">
          {workerError} <button onClick={recoverWorker}>Retry Worker</button>
        </div>
      )}
      {gpuError && (
        <div className="alert" role="alert">
          {gpuError} Table and statistics remain available.{' '}
          <button onClick={() => retry((n) => n + 1)}>Retry WebGPU</button>
        </div>
      )}
      <div className={hasSpatial ? 'board spatial-board' : 'board'} data-table-open={tableVisible} data-single-map={panels.length===1} data-map-open={mapVisible} inert={loading || !!csv || running}>
        <canvas ref={canvas} hidden={noPlots} aria-hidden="true" />
        {panels.map((title, i) => (
          <div className="panel" key={title} hidden={i===0&&!mapVisible} ref={i===0?mapPanel:null}>
            {i!==0&&<div className="panel-title">
              {title}
              <small>
                {
                  [
                    theme.y + ' × ' + theme.x + (Number.isFinite(s[6])?' · Selected OLS '+s[6].toFixed(4):''),
                    theme.x + ' · 8 bins',
                    analysis &&
                      analysis.config.field +
                        ' · I = ' +
                        format(analysis.stats.moran) +
                        ' · p = ' +
                        format(analysis.stats.global_p),
                    mapDisabled || 'α = ' + analysis?.config.alpha,
                    mapDisabled || analysis?.config.field,
                  ][i-1]
                }
              </small>
            </div>}
            {i===0&&<>
              {mapVisible&&<div className="map-toolbar-row">
                <Layers project={project} theme={theme} onTheme={settings=>command({op:'theme',...settings})} onEdit={openCategories}
                selectionCount={selected.length} mapStatus={theme.mapStyle?.hide_status?null:selected.length} neighborCount={data.neighbors?.length}
                counts={data.associationCounts} onChange={editLayer} onInvert={()=>command({op:'invert'})} onAdd={()=>openSource({overlay:true})}
                autoSettings={settingsEpoch===epoch} settingsShown={()=>setSettingsEpoch(null)}/>
                <button type="button" className="map-close" aria-label="Close map" title="Close map"
                  onClick={()=>setMapWindow(false)}>×</button>
              </div>}
              {(mapVisible||hasSpatial)&&<OnlineMap viewport={mapViewport} project={project} epoch={epoch} redraw={draw}/>}
            </>}
            <div className={isMap(i) ? 'map-window' : 'chart-window'}>
              {i === 0 && mapVisible && !mapDisabled && (
                <Legend dock layerTree={<LayerTree project={project} counts={data.associationCounts}
                  options={id=>setLayerOptions({id,epoch})} settings={()=>setSettingsEpoch(epoch)}
                  selectionCount={selected.length} onChange={editLayer}/>}
                  position={project.legendPosition} width={project.legendWidth}
                  onWidth={(width,position)=>editLayer({action:'legend',index:project.layers.findIndex((l: AppLayerItem)=>l.active),value:{width,position}})}
                  onPosition={position=>editLayer({action:'legend',index:project.layers.findIndex((l: AppLayerItem)=>l.active),value:{position}})}
                  theme={theme}
                  selected={data.legendCounts} onEdit={openCategories} onStyle={style=>editLayer(mapEdit(project,theme,style))}
                  onSelect={async(index,rank) => {
                    await command({
                      op: 'legend',
                      base: data.rev,
                      field: theme.field,
                      method: theme.method,
                      k: theme.k,
                      index,
                    });
                    if(rank!=null){
                      window.dispatchEvent(new CustomEvent('geoda-selection',{detail:{type:'map-rank',epoch,field:theme.field,rank}}));
                    }
                  }}
                />
              )}
              <div
                className={'plot ' + (isMap(i) ? 'map' : '')}
                ref={(el) => {boxes.current[i] = el}}
                role="application"
                aria-label={title}
                aria-disabled={isMap(i) && !!mapDisabled}
                data-map-tool={isMap(i)?project.mapTool:undefined}
                tabIndex={isMap(i) && mapDisabled ? -1 : 0}
                onPointerDown={(e) => start(e, i)}
                onPointerMove={(e) => move(e, false)}
                onPointerUp={(e) => move(e, true)}
                onLostPointerCapture={cancel}
                onPointerCancel={cancel}
                onContextMenu={e=>options(e,i)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    if (gesture.current) cancel();
                    else if(isMap(i)&&project.mapTool)editLayer({action:'maptool',index:0,value:'select'});
                    else {
                      dismiss(e.currentTarget);
                      command({ op: 'clear' });
                    }
                  }
                }}
              >
                {(i === 1 || i === 2) && axes(s[0], s[1], 'x')}
                {i === 3 && axes(-analysis.range, analysis.range, 'x')}
                {i === 3 && axes(-analysis.range, analysis.range, 'y')}
                {i === 3 && (
                  <>
                    <span className="sp-axis-x">z</span>
                    <span className="sp-axis-y">Lag z</span>
                  </>
                )}
                {(i === 1 || i === 2) && axes(i === 1 ? s[2] : 0, i === 1 ? s[3] : Math.max(...total), 'y')}
              </div>
            </div>
            {i===0&&mapVisible&&!theme.mapStyle?.hide_status&&(
              <footer className="map-selection" aria-label={mapText('Map selection')}>
                <b title={name}>{name}</b>
                <div role="group" aria-label={mapText('Linked selection')}>
                  {['Undo','Invert','Clear'].map(label=>
                    <button type="button" key={label} id={label.toUpperCase()} title={mapText(label+' Selection')}
                      disabled={loading||(label==='Undo'&&!data.undo)}
                      onClick={()=>changeSelection(label.toLowerCase())}>{mapText(label)}</button>)}
                </div>
                <span className="pan-tip">{mapText(mapPan.tip)}</span>
                <div className="metrics" role="status">
                  <strong>{selected.length.toLocaleString()} / {rowCount.toLocaleString()} {mapText('selected')}</strong>
                </div>
              </footer>
            )}
            {i >= 4 && !mapDisabled && (
              <Legend
                theme={{
                  field: analysis.config.field,
                  legend: i === 4 ? analysis.cluster_legend : analysis.significance_legend,
                }}
              />
            )}
          </div>
        ))}
        {noPlots&&!tableVisible&&<button type="button" className="show-map" onClick={()=>setMapWindow(true)}>Show Map</button>}
        <div className="panel table-host" ref={tablePanel} hidden={!tableVisible} tabIndex={-1} role="region" aria-label="Table">
          <button type="button" className="table-close" aria-label="Close table" title="Close table"
            onClick={()=>{showTable(false);document.querySelector<HTMLElement>('[data-tool=TABLE]')?.focus()}}>×</button>
          <Grid key={epoch} stats={stats} client={table} />
        </div>
      </div>
      <OverviewVariables theme={theme} onChange={settings=>command({op:'theme',...settings})}/>
      {brushMenu && <BrushMenu menu={brushMenu} close={()=>setBrushMenu(null)} choose={chooseBrush}/>}
      <div className="hintbar">
        {noPlots?<span>Map → Show Map</span>:<span>
          {mapText('Drag to brush · Drag inside to move · Right-click for Selection Shape · Shift-click to toggle on maps · Shift-drag to add · Alt/Option to subtract · Esc clear')}
        </span>}
        <b>{online ? 'WebGPU' : 'Table mode'} · Rust / Wasm</b>
      </div>
    </>
  );
}
export async function mount(ready?: (context: BrowserContext) => void) {
  const root=createRoot(document.getElementById('app')!);
  const params=new URLSearchParams(location.search);
  const example=lisaExample.find(params.get('example'));
  async function session(base=0,demo=false){
    const core=await connect<WebSnapshot>(base);
    function activate(initial: WebSnapshot | null,initialViews: ViewArchive=[],initialFile?: string){
      if (!initial) throw Error("The workspace did not load.");
      root.render(<Workspace {...{core,initial,initialViews,initialFile,ready,demo}} close={(epoch: string)=>{
        // Invalidate all clients of this worker before publishing the next project.
        core.onFailure(null);
        root.render(null);
        core.terminate();
        session(Number(epoch)).catch(e=>root.render(<p role="alert">{e.message}</p>));
      }}/>);
    }
    if(demo)activate(await core.open(await sample(example?lisaExample.sample(example):undefined)),
      example?lisaExample.views(example):[]);
    else root.render(<EmptyWorkspace {...{core,activate}}/>);
  }
  await session(0,Boolean(ready||example||params.has('demo')));
}
