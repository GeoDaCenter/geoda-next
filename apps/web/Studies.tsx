import type {WindowRecipe} from '../shared/layer-views.ts';
import type {InferenceAction, InferenceHandler} from '../shared/LisaMaps.tsx';
import type {LegacyRecord} from '../shared/types.ts';
import {details as projectDetails} from '../shared/project-files.ts';
import {timeWindowBounds} from '../shared/periods.ts';
import {usePlotText} from '../shared/locale.tsx';
import {scatterOutput,linkedDisplay,updateScatter} from '../shared/moranViews.ts';
import {updateOutline,referenceGraph,referenceEdit,position,placements,validModel,analysisRows} from '../shared/map-windows.ts';
import {centroidDraft} from '../shared/regionalViews.ts';
import {plotDraft,rateVariableMap,connectivityWindow} from '../shared/view-state.ts';
import {fitWindow,restoreLayout,studyWidth,weightsBounds} from '../shared/window-layout.ts';
import {geometry as windowGeometry,type Placement} from '../shared/screen-rect.ts';
import {describeWindow,recordWindow} from '../shared/workspaceCommands.ts';
import {FloatingControls} from '../shared/WindowFrame.tsx';
import {ProjectInfo} from '../shared/ProjectInfo.tsx';
import {ClassicTools} from '../shared/ClassicTools.tsx';
import menus from '../shared/toolbarMenus.json';
import * as lisaExample from '../shared/lisa-example.ts';
import lisaKinds from '../shared/lisa-methods.json';
import maps from '../shared/statistical-map-labels.json';
import geometry from '../shared/geometry-actions.json';
import * as classicMaps from '../shared/classicMaps.ts';

import {WindowList} from './WindowList.tsx';
import {OfflineDownload} from './OfflineDownload.tsx';
import {menuText,studyTitle} from '../shared/translations.ts';
function mapItem(open: (name: string, value?:unknown) => void,t: (label: string) => string,{id,label,children,kind,facet}: StudiesOptions){
  const caption=menuText(t,id,label);
  return children?<details key={id}><summary data-command={id}>{caption}</summary>
    {children.map((item)=>mapItem(open,t,item))}</details>:
    <button key={id} data-command={id} onClick={()=>open(kind!,facet)}>{caption}</button>;
}
import {classicSamples,practiceSamples} from '../shared/sample-menu.ts';
import { createPortal } from 'react-dom';
import React, { useState, useRef, useEffect, useMemo } from 'react';
import conditional from '../shared/conditional.json';
import groups from '../shared/commands.json';
import { Study, labels } from '../shared/Study.tsx';

// A map toolbar can sit above the title. Keep both rows within reach even
// when the only part of the toolbar left on screen is a group of buttons.
function positionWindow(el: HTMLElement, x: number, y: number) {
  const visibleHeight = el.dataset.minimized === 'true' ? 42 : 84;
  el.style.left = Math.max(0, Math.min(innerWidth - 180, x)) + 'px';
  el.style.top = Math.max(0, Math.min(innerHeight - visibleHeight, y)) + 'px';
}

function FloatingView({ item, focus, close, z, ...props }: {
  item: StudiesItem;
  focus: () => void;
  close: () => void;
  z: number;
  state: import('../shared/Study.tsx').StudyState;
  mapHost: LegacyRecord;
  openSource: (field:string) => void;
  mapReady: () => void;
  query: (spec:LegacyRecord) => Promise<unknown>;
  send: (brush:LegacyRecord) => void;
}) {
  const t=usePlotText();
  const drag = useRef<{id: number; dx: number; dy: number} | null>(null);
  const [hidden, hide] = useState(false);
  const pos = useRef<HTMLDivElement>(null);
  const [caption,describe]=useState<string|undefined>(item.savedView?.fields.join(' × '));
  const version=item.version??0;
  const map=item.kind==='mapView';
  const options=(item.settings??item.savedView)?.options;
  const geometryMap=map&&!!(options?.prim||options?.derived);
  const animation=item.kind==='movie'&&item.savedView?.fields.length!==2;
  const player=item.kind==='timePlayer';
  const weights=item.kind==='weights22';
  const minWidth=player?412:animation?385:item.output?350:weights||item.restoredRect||item.savedView?.rect?studyWidth(item.kind,660):map?360:660;
  const preset=item.initialRect??item.arranged??item.restoredRect??item.savedView?.rect;
  const rect=useMemo(()=>preset&&fitWindow(preset,
    {width:innerWidth,height:innerHeight},minWidth,player?210:animation?335:weights?360:440),[item,minWidth,preset,animation,player,weights]);
  React.useLayoutEffect(()=>{
    const el=pos.current!;
    item.getBounds=()=>{
      const {x,y,width,height}=el.getBoundingClientRect();
      if(!hidden)item.bounds={x,y,width,height};
      const bounds=item.bounds??rect;
      if(item.outline)return {...bounds,outline:item.outline};
      if(item.output?.moran)return {...bounds,...linkedDisplay(item)};
      return item.role==='referenceRate'?{...bounds,mapGraph:item.mapGraph}:bounds!;
    };
    item.snapshot=()=>{
      const view=item.settings??item.savedView;
      return view?{...view,rect:item.getBounds!()}:null;
    };
    item.minimized=hidden;
    item.minimize=()=>{item.getBounds!();hide(true)};
    item.reveal=()=>hide(false);
    return ()=>{delete item.snapshot;delete item.getBounds;delete item.minimize;delete item.reveal};
  },[item,hidden,rect]);
  React.useLayoutEffect(() => {
    const el = pos.current!;
    const fit = () => positionWindow(el, el.offsetLeft, el.offsetTop);
    // Restoring a minimized window may reveal a second header row.
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [hidden]);
  function down(e: React.PointerEvent<HTMLDivElement>) {
    const el = e.currentTarget;
    const target = e.target;
    if (drag.current || e.button !== 0 || !(target instanceof Element) ||
        !el.contains(target.closest('[data-window-header]')) ||
        target.closest('button,input,label,select,textarea,a,summary,[contenteditable],[role=button],[role=menu],[role=dialog],dialog')) return;
    // Native text/image drags cancel pointer capture during fast moves.
    e.preventDefault();
    // Capture on the stable frame, even if the study replaces its toolbar.
    if (e.isTrusted) el.setPointerCapture(e.pointerId);
    drag.current = {id: e.pointerId, dx: e.clientX - el.offsetLeft, dy: e.clientY - el.offsetTop};
    el.dataset.dragging = 'true';
  }
  function move(e: React.PointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (start?.id !== e.pointerId) return;
    positionWindow(e.currentTarget, e.clientX - start.dx, e.clientY - start.dy);
  }
  function end(e: React.PointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    delete e.currentTarget.dataset.dragging;
  }
  return (
    <div
      className="floating"
      role="region"
      aria-label={studyTitle(item,labels,t)}
      ref={pos}
      data-minimized={hidden}
      onPointerDownCapture={focus}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      style={{
        zIndex: z,
        ...(minWidth<660&&!hidden?{minWidth:'min('+minWidth+'px,94vw)'}:{}),
        ...(player&&!hidden?{minHeight:'min(210px,74vh)'}:{}),
        ...(weights&&!hidden?{minHeight:'min(360px,74vh)'}:{}),
        ...(animation&&!hidden?{width:'min(546px,96vw)',height:'min(396px,80vh)',minHeight:'min(335px,74vh)'}:{}),
        ...(item.kind==='preferences'&&!hidden?{width:'min(510px,96vw)',height:'min(584px,78vh)',minWidth:'min(395px,94vw)'}:{}),
        top: rect?rect.y:Math.min(146, 82 + (item.id % 4) * 16),
        left: rect?rect.x:Math.max(5, Math.min(120, innerWidth - 1000) + (item.id % 4) * 16),
        ...(rect?{width:rect.width,height:rect.height}:{}),
      }}
    >
      <div className="handle" data-window-header="">
        <strong>{weights||geometryMap?studyTitle(item,labels,t):animation?t('Animation'):map?t('Map'):item.output?.renderer==='lisa'?t('Linked Map'):item.output?.title??t(labels[item.kind])}</strong>{' '}
        <span>
          {!geometryMap&&caption&&caption+' · '}{props.state.name} · {props.state.selectedSlots.length} {t('selected')}
        </span>
        <button type="button" title={t(hidden?'Restore':'Minimize')} aria-label={t(hidden?'Restore':'Minimize')} onClick={()=>hidden?item.reveal!():item.minimize!()}>
          {hidden ? '□' : '−'}
        </button>
        <button type="button" title={t('Close window')} aria-label={t('Close window')} onClick={close}>
          ×
        </button>
      </div>
      <div className="study-body">
        <FloatingControls.Provider value={{close,minimize:()=>item.minimize!()}}>
        <Study
          {...props}
          version={version}
          state={{ ...props.state, output:item.output, facet: item.facet,draftFields:item.draftFields,savedView:item.savedView,movieRevision:item.movieRevision,moviePlay:item.moviePlay,lisaResult:item.lisaRun?.result,allowTiles:item.allowTiles }}
          record={(...[fields,options,summary])=>{
            // A pending calculation can invalidate savedView before its child opens.
            // Keep the independent window positions and display settings through that gap.
            if(item.savedView?.rect)item.restoredRect??=item.savedView.rect;
            if(item.savedView?.outlets&&!item.outlets)item.outlets=placements(item.kind,item.savedView.outlets);
            if(recordWindow(item,version,fields,options,summary,props.state.activeWeights)&&!item.output)describe((['mds','tsne'].includes(item.kind)&&item.summary?.axisLabels||fields)?.join(' × '));
          }}
          onClose={close}
          owner={item.id}
          kind={item.kind}
        />
        </FloatingControls.Provider>
      </div>
    </div>
  );
}

const fileTools = {'table-export':'Save As…', 'table-export-selected':'Save Selected As…'};
import tableMenu from '../shared/tableMenu.json';

type StudiesOptions = {
  children?: {id: string; label: string}[];
  id: string;
  label: string;
  kind?: string;
  facet?: unknown;
  entry?: string;
};

type Outlets = Record<string, Placement>;
type SavedStudy = WindowRecipe & {
  rect?: Placement;
  outlets?: Outlets | null;
  resumeWeights?: boolean;
};
type StudiesItem = LegacyRecord & {
  id: number;
  kind: string;
  version?: number;
  facet?: unknown;
  allowTiles?: boolean;
  sourceId?: number | null;
  role?: string;
  ready?: boolean;
  draftFields?: string[];
  savedView?: SavedStudy;
  settings?: SavedStudy;
  initialRect?: Placement;
  restoredRect?: Placement;
  arranged?: Placement;
  bounds?: Placement;
  minimized?: boolean;
  minimize?: () => void;
  reveal?: () => void;
  getBounds?: () => Placement;
  snapshot?: () => SavedStudy | null;
  outlets?: Outlets;
  outline?: LegacyRecord;
  mapGraph?: LegacyRecord;
  output?: import('../shared/Study.tsx').StudyState['output'];
  summary?: {axisLabels?: string[]};
  lisaRun?: {result: LegacyRecord};
  members?: LegacyRecord;
  onInference?: InferenceHandler;
};
type StudiesState = Omit<import('../shared/Study.tsx').StudyState, 'selectedSlots'> & {
  selectedSlots: Uint32Array;
};
type StudiesSnapshot = React.RefObject<((owner?: number) => WindowRecipe[]) | null | undefined>;
type StudyWindow = import('../shared/workspace-windows.ts').WindowDescription;
type UpdateDisplay = (id: string, version: number, options: LegacyRecord) => void;

export type StudyAutomation = {
  windows: (layout?: boolean) => StudyWindow[];
  close: (id: string) => void;
  outlineDisplay: UpdateDisplay;
  scatterDisplay: UpdateDisplay;
  referenceGraph: UpdateDisplay;
  analysisRows: (id: string) => LegacyRecord | undefined;
  clusterMembers: (id: string) => StudiesItem['members'];
  lisaRun: (id: string) => StudiesItem['lisaRun'];
  infer: (id: string, version: number, action: InferenceAction) => ReturnType<InferenceHandler> | false | undefined;
  windowAction: (id: string, action: string) => void;
  showPlayer: () => boolean;
  timeExport: () => boolean;
  show: (
    view: StudiesView, id?: string, allowTiles?: boolean, lisaRun?: StudiesItem['lisaRun'],
    movieRevision?: string, moviePlay?: boolean
  ) => StudyWindow;
};

type StudiesAutomation = React.RefObject<StudyAutomation | null | undefined>;

type StudiesView = SavedStudy;
type StudiesPopup = {
  button: HTMLElement;
  only: string[] | null;
  id: string;
  position: React.CSSProperties;
};
type StudiesButton = HTMLButtonElement;



const tableTools = {
  ...Object.fromEntries(Object.entries(tableMenu).filter(([id])=>id!=='rename').map(([id,label])=>['table-'+id,label])),
  'table-format':'Format Variable…', 'table-data':'Data Manager', 'table-columns':'Columns…',
  'table-subset':'Save Selected As Layer…', 'table-join':'Spatial Join', 'table-spatial':'Spatial Tools',
  'table-sql':'SQL Editor',
};
const menuSamples={...classicSamples,...practiceSamples,...Object.fromEntries(lisaExample.examples.map(item=>[item.id,item.label]))};
const commands = { File:fileTools, 'Sample Data': menuSamples, Edit:{}, Tools:{}, Table:tableTools, Map:{}, ...groups, Window:{} };
export function Studies({ files,snapshot,automation,restored=[],state, query, send, disabled, onSample, onOpen, onTable, onShowMap, onSave, onSaveProject, saving, onEncode, onCloseProject, demo }: {
  files: () => ReturnType<ReturnType<typeof import('../shared/project-files.ts').projectFiles>['describe']>;
  snapshot: StudiesSnapshot;
  automation: StudiesAutomation;
  restored?: WindowRecipe[];
  state: StudiesState;
  query: (spec:LegacyRecord)=>Promise<unknown>;
  send: (brush: LegacyRecord) => void;
  disabled: boolean;
  onSample: (name: string) => void;
  onOpen: (entry?: string) => void;
  onTable: () => void;
  onShowMap: (() => void) | null;
  onSave: () => void;
  onSaveProject: () => void;
  saving: boolean;
  onEncode: () => void;
  onCloseProject: () => void;
  demo: boolean;
}) {
  const t=usePlotText();
  const selectedSlots = useMemo(() => Array.from(state.selectedSlots), [state.selectedSlots]);
  const [info,information]=useState(false);
  const serial = useRef(restored.length),
    bar = useRef<HTMLElement>(null);
  const [menu, setMenu] = useState<string | null>(null),
    [views, update] = useState<StudiesItem[]>(()=>restoreLayout(restored,{width:innerWidth,height:innerHeight,top:88},660).map((savedView: StudiesView,i: number)=>({kind:savedView.kind,id:i+1,savedView})));
  function activate(item?: StudiesItem){
    if(!item)return;
    item.reveal?.();
    update((all: StudiesItem[])=>all.includes(item)?[...all.filter((v: StudiesItem)=>v!==item),item]:all);
  }
  function snapshotView(item: StudiesItem){
    const view=item.snapshot?.();
    if(!view)return null;
    const outlets:Outlets=placements(item.kind,item.outlets??view.outlets);
    for(const peer of views)if(peer.sourceId===item.id && peer.role && peer.getBounds)outlets[peer.role]=peer.getBounds();
    return {...view,...(Object.keys(outlets).length?{outlets}:{})};
  }
  function closeItem(item: StudiesItem){
    const source=views.find((v: StudiesItem)=>v.id===item.sourceId);
    if(source)source.outlets![item.role!]={...item.getBounds?.(),closed:true};
    for(const peer of views)if(peer.sourceId===item.id)peer.sourceId=null;
    update((all: StudiesItem[])=>all.filter((v: StudiesItem)=>v!==item));
  }
  function publish(source: StudiesItem,role: string,model: LegacyRecord,reopen: boolean){
    if(!validModel(source.kind,role,model,state.rows))return;
    const output=model;
    update((all: StudiesItem[])=>{
      if(!all.includes(source))return all;
      const peer=all.find((v: StudiesItem)=>v.sourceId===source.id&&v.role===role);
      source.outlets??=placements(source.kind,source.savedView?.outlets);
      if(!output){
        if(!peer)return all;
        if(peer.getBounds)source.outlets[role]=peer.getBounds();
        else delete source.outlets[role];
        return all.filter((v: StudiesItem)=>v!==peer);
      }
      if(peer){
        peer.output=role==='outline'?{...output,outline:peer.outline}:role==='referenceRate'?{...output,mapGraph:peer.mapGraph}:scatterOutput(output,linkedDisplay(peer).scatterStyle);
        peer.version=(peer.version??0)+1;
        peer.ready=false;
        return all.slice();
      }
      const saved=source.outlets[role];
      if(saved?.closed&&!reopen)return all;
      const plan=position({width:innerWidth,height:innerHeight},source.getBounds?.()??
        source.savedView?.rect??{y:95,height:innerHeight-116},role);
      if(!saved?.width&&!source.arranged)source.arranged=plan.source;
      const initialRect:Placement=saved?.width?saved:plan.map;
      source.outlets[role]=initialRect.closed?{...initialRect,closed:false}:initialRect;
      return [...all,{id:++serial.current,kind:'mapOutput',sourceId:source.id,role,initialRect,
        outline:saved?.outline,
        output:role==='outline'?{...output,outline:saved?.outline}:role==='referenceRate'?{...output,mapGraph:saved?.mapGraph}:scatterOutput(output,saved?.scatterStyle),mapGraph:saved?.mapGraph}];
    });
  }
  function infer(peer: StudiesItem,version:number,action: InferenceAction){
    const source=views.find((v: StudiesItem)=>v.id===peer.sourceId);
    return peer.ready&&(peer.role==='significance'||peer.role==='conditionalLisa'&&action?.conditional?.conditionalWindow===true)&&peer.output?.renderer==='lisa'&&!!peer.output.colors&&
      (peer.version??0)===version&&(source?.onInference?.(action)??false);
  }
  React.useLayoutEffect(()=>{
    snapshot.current=(owner?: number)=>views.map((item: StudiesItem)=>{
      const saved=snapshotView(item);
      if(!saved)return null;
      const {resumeWeights,...view}=saved;
      return item.id===owner?{...view,resumeTarget:true}:view;
    }).filter(item=>item!==null);
    return ()=>{snapshot.current=null};
  },[views,snapshot]);
  React.useLayoutEffect(()=>{
    if(!automation)return;
    const describe=(item: StudiesItem)=>describeWindow(item,state.epoch);
    function lookup(id: string){
      const found=views.find((v: StudiesItem)=>describe(v).id===id);
      if(!found)throw Error('Window closed');
      return found;
    }
    automation.current={
      showPlayer(){open('timePlayer');return true},
      timeExport(){open('timeEditor','postgis');return true},
      windows:(layout?: boolean)=>views.map((item: StudiesItem)=>({...describe(item),...(layout&&{rect:windowGeometry(item.getBounds?.()),minimized:!!item.minimized,windowTitle:studyTitle(item,labels,t)})})),
      windowAction(id: string,action: string){
        const item=lookup(id);
        if(action==='minimize')item.minimize!();
        else activate(item);
      },
      close(id: string){
        closeItem(lookup(id));
      },
      outlineDisplay(id: string,version:number,outline: LegacyRecord){
        updateOutline(lookup(id),version,outline);
        update((all:StudiesItem[])=>all.slice());
      },
      scatterDisplay(id: string,version:number,style: LegacyRecord){
        updateScatter(lookup(id),version,style);
        update((all:StudiesItem[])=>all.slice());
      },
      referenceGraph(id: string,version:number,graph: LegacyRecord){
        referenceGraph(lookup(id),version,graph);
        update((all:StudiesItem[])=>all.slice());
      },
      analysisRows:(id: string)=>analysisRows(lookup(id)),
      clusterMembers:(id: string)=>lookup(id).members,
      lisaRun:(id: string)=>lookup(id).lisaRun,
      infer:(id: string,version:number,action: InferenceAction)=>infer(lookup(id),version,action),
      show(view: StudiesView,id?:string,allowTiles?:boolean,lisaRun?:StudiesItem['lisaRun'],movieRevision?:string,moviePlay?:boolean){
        const prior=id?lookup(id):null;
        const item={kind:view.kind,connectivityView:prior?prior.connectivityView:view.kind==='weights22',lisaRun,movieRevision,moviePlay,allowTiles,id:prior?.id??++serial.current,
          version:prior?(prior.version??0)+1:0,
          savedView:{...view,rect:prior?.snapshot?.()?.rect,outlets:prior&&snapshotView(prior)?.outlets}};
        update((all: StudiesItem[])=>prior?all.filter((v: StudiesItem)=>v.sourceId!==prior.id).map((v:StudiesItem)=>v===prior?item:v):[...all,item]);
        return describe(item);
      }
    };
    return ()=>{automation.current=null};
  },[automation,views,state.epoch,t]);
  useEffect(() => {
    const cancel = (e: KeyboardEvent | PointerEvent) => {
      if((e.target as HTMLElement)?.closest?.('[data-classic]') && ('key' in e && e.key)!=='Escape')return;
      if ('key' in e && e.key === 'Escape' || !bar.current?.contains(e.target as Node)) setMenu(null);
    };
    const hide=()=>setMenu(null);
    window.addEventListener('resize',hide);
    window.addEventListener('pointerdown', cancel);
    window.addEventListener('keydown', cancel);
    return () => {
      window.removeEventListener('resize',hide);
      window.removeEventListener('pointerdown', cancel);
      window.removeEventListener('keydown', cancel);
    };
  }, []);
  useEffect(()=>{
    const launch=(event:Event)=>{
      const e=event as CustomEvent<string>;
      if(!disabled && e.detail==='heat30')open('heat30');
      if(!disabled && e.detail==='weights22')open('weights22');
      if(!disabled && e.detail==='connectivity')open('weights22','connectivity');
      if(!disabled && e.detail==='mapType') open('categories',{method:'geoquantile',k:5});
      if(!disabled && e.detail==='newCategories')open('categories','newHere');
      if(!disabled && typeof e.detail==='string'&&e.detail.startsWith('custom:'))open('categories',e.detail);
      if(!disabled && ['editCategories','saveCategories'].includes(e.detail)) open('categories',e.detail==='saveCategories'?'save':'edit');
      if(!disabled && Object.hasOwn(groups.Rates,e.detail)) open(e.detail);
      if(!disabled && Object.hasOwn(geometry,e.detail)) open(e.detail,e.detail==='centers'?'mean':'display');
    };
    window.addEventListener('geoda-map-options',launch);
    return ()=>window.removeEventListener('geoda-map-options',launch);
  },[disabled,state.activeWeights,state.weightNames]);
  function open(kind: string, facet?: unknown, savedView?: SavedStudy):void {
    const map=classicMaps.geometryMap(kind,facet);
    if(map)return open('mapView',map);
    setMenu(null);
    if (Object.hasOwn(commands['Sample Data'], kind)) return onSample(kind);
    if(kind==='table-encode')return onEncode();
    if (Object.hasOwn(tableTools,kind) || Object.hasOwn(fileTools,kind) || ['table-points','table-grid'].includes(kind)) {
      document.querySelector('.table-host')?.scrollIntoView({block:'nearest'});
      window.dispatchEvent(new CustomEvent('geoda-selection',{detail:kind.slice(6)}));
      return;
    }
    if (kind === 'spatial-open') {
      document.getElementById(kind)?.click();
      return;
    }
    if(!savedView&&!facet&&(kind==='timePlayer'||kind==='timeEditor')){
      const pair=kind==='timePlayer';
      if(pair&&!state.theme?.time?.groups?.length)return;
      const frames=timeWindowBounds(innerWidth,innerHeight);
      const kinds=pair?['timeEditor','timePlayer']:['timeEditor'];
      const targets=kinds.map(kind=>({kind,id:++serial.current,initialRect:pair?frames[kind as keyof typeof frames]:undefined}));
      const match=(all: StudiesItem[],kind: string)=>all.find((v: StudiesItem)=>v.kind===kind&&!v.facet);
      for(const kind of kinds)match(views,kind)?.reveal?.();
      update((all: StudiesItem[])=>{
        const front=targets.map(v=>match(all,v.kind)??v);
        return [...all.filter((v: StudiesItem)=>!front.includes(v)),...front];
      });
      return;
    }
    if(kind==='weights22'&&facet==='connectivity'&&!savedView&&state.activeWeights)
      savedView=connectivityWindow({weightsName:state.activeWeights,connectivity:'map'},state.weightNames);
    const initialRect=kind==='weights22'&&!savedView?.rect
      ?weightsBounds({width:innerWidth,height:innerHeight},savedView?.options):undefined;
    const item = { kind, facet, savedView, initialRect, id: ++serial.current };
    update((prev: StudiesItem[])=>[...prev,{...item,draftFields:!savedView?plotDraft(kind,prev):undefined}]);
  }
  // Use the same command definitions as the main menus. The icon may
  // narrow the list (e.g. local statistics), but never creates a second view.
  const [popup,place]=useState<StudiesPopup | null>(null);
  function shortcut(id: string,button: StudiesButton){
    const key=id==='MAP'?'map-menu':id;
    const section=Object.hasOwn(menus.section,key)&&menus.section[key as keyof typeof menus.section];
    const subset=key==='lisa-menu'?lisaKinds:Object.hasOwn(menus.space,key)&&menus.space[key as keyof typeof menus.space];
    if(section||subset||id==='conditional'){
      const title=section||(subset?'Space':'Explore');
      if(popup?.id===id&&menu===title){setMenu(null);return;}
      const b=button.getBoundingClientRect();
      place({id,button,only:subset||(id==='conditional'?['conditional']:null),
        position:{position:'fixed',left:Math.max(4,Math.min(innerWidth-270,b.left)),
          width:Math.min(innerWidth-8,260),top:b.bottom+4,maxHeight:Math.max(88,innerHeight-b.bottom-18)}});
      setMenu(title);
      if(button.matches(':focus-visible'))requestAnimationFrame(()=>{
        bar.current?.querySelector<HTMLElement>('.gda-dropdown [data-command]')?.focus();
      });
      return;
    }
    setMenu(null);
    if(id==='OPEN')return onOpen();
    if(id==='SAVE')return onSave();
    if(id==='TABLE')return onTable();
    if(id==='categories')return open('categories','edit');
    open(id);
  }
  useEffect(()=>{
    if(!menu)place(null);
  },[menu]);
  function navigation(e: React.KeyboardEvent) {
    const target = e.target;
    const toggle = (target as HTMLElement).closest('.gda-menu')?.querySelector<HTMLElement>('[data-menu]');
    if (!toggle) return;
    const active = toggle.dataset.menu;
    const next = (selector: string, step: number) => {
      const controls = [...bar.current!.querySelectorAll<HTMLElement>(selector)].filter((el) => el.getClientRects().length);
      if (!controls.length) return;
      const i = controls.indexOf(target as HTMLElement);
      controls[
        i < 0 ? (step > 0 ? 0 : controls.length - 1) : (i + step + controls.length) % controls.length
      ].focus();
    };
    if ('key' in e && e.key === 'Escape') {
      setMenu(null);
      (popup?.button||toggle).focus();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      next('[data-menu]', e.key === 'ArrowLeft' ? -1 : 1);
      place(null);
      if (menu) setMenu((document.activeElement as HTMLElement).dataset.menu ?? null);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      setMenu(active??null);
      requestAnimationFrame(() => next('[data-command]', e.key === 'ArrowDown' ? 1 : -1));
    } else return;
    e.preventDefault();
  }
  return (
    <>
      <nav onKeyDown={navigation} ref={bar} className="gda-menubar" aria-label={t('Analysis tools')}>
        {Object.entries(commands).map(([title, items]) => (
          <div className="gda-menu" key={title}>
            <button
              type="button"
              disabled={disabled||(!demo&&title==='Sample Data')||(title==='Window'&&!views.length)}
              data-menu={title}
              aria-expanded={menu === title}
              onClick={() => {place(null);setMenu(menu === title && !popup ? null : title);}}
            >
              {t(title)} <span>▾</span>
            </button>
            {menu === title && (
              <div className="gda-dropdown" style={popup?.position}>
                {title==='Window'&&<WindowList t={t}
                  entries={views.map((v: StudiesItem)=>({id:v.id,title:studyTitle(v,labels,t),minimized:!!v.minimized}))}
                  activate={id=>{setMenu(null);activate(views.find((v: StudiesItem)=>v.id===id))}}/>}
                {title!=='Map'&&menus.legacy[title as keyof typeof menus.legacy]?.map(({id,label,kind,facet,entry}: StudiesOptions)=>
                  <button key={id} data-command={id} disabled={!!entry&&!demo} onClick={()=>{
                    if(entry){setMenu(null);onOpen(entry)}
                    else open(kind!,facet);
                  }}>{menuText(t,id,label)}</button>)}
                {title==='File' && <>
                  <button disabled={!demo} data-command="file-open" onClick={()=>{setMenu(null);onOpen()}}>{t('Open…')}</button>
                  {demo&&<details><summary data-command="file-samples">{t('Sample Data')}</summary>
                    {Object.entries(menuSamples).map(([id,label])=>
                      <button key={id} data-command={'sample-'+id.toLowerCase()} onClick={()=>open(id)}>{label}</button>)}
                  </details>}
                  <button data-command="preferences" onClick={()=>open('preferences')}>{t('Preferences…')}</button>
                  <button disabled={saving} data-command="file-quick-save" onClick={()=>{setMenu(null);onSave()}}>{t('Save')}</button>
                  <button disabled={saving} data-command="file-save" onClick={()=>{setMenu(null);onSaveProject()}}>{t('Save Project')}…</button>
                  <button data-command="file-info" onClick={()=>{setMenu(null);information(true)}}>{t('Project Information')}</button>
                  <button data-command="file-close" disabled={saving} onClick={()=>{setMenu(null);document.querySelector<HTMLElement>('[data-tool=CLOSE]')?.click()}}>{t('Close')}</button>
                  <button data-command="map-project118" onClick={()=>open('categories','classic')}>{t('Export Legacy GeoDa XML (.gda)…')}</button>
                  <OfflineDownload t={t} />
                </>}
                {title==='Tools' && <>
                  <button data-command="weights22" onClick={()=>open('weights22')}>{t('Weights Manager')}</button>
                  <details><summary data-command="shape">{t('Shape')}</summary>
                    <button data-command="table-points" onClick={()=>open('table-points')}>{t('Points from Table')}</button>
                    <button data-command="table-grid" onClick={()=>open('table-grid')}>{t('Create Grid')}</button>
                  </details>
                  <button data-command="tools-join" onClick={()=>open('table-join')}>{t('Spatial Join')}</button>
                  <button data-command="tools-dissolve" onClick={()=>open('table-spatial')}>{t('Dissolve')}</button>
                </>}
                {title==='Map'&&onShowMap&&<button data-command="show-map" onClick={()=>{setMenu(null);onShowMap()}}>{t('Show Map')}</button>}
                {title==='Map' && classicMaps.menuFor(state.theme?.profiles).map(item=>mapItem(open,t,item))}
                {title==='Map' && <button data-command="mapView" onClick={()=>open('mapView')}>{t(maps.mapView)}</button>}
                {title==='Map' && Object.entries(geometry).map(([kind,{label,actions}])=>(
                  <details key={kind}>
                    <summary data-command={'map-'+kind}>{t(label)}</summary>
                    {Object.entries(actions).map(([action,text])=>(
                      <button type="button" key={action} data-command={'map-'+kind+'-'+action}
                        onClick={()=>open(kind,action)}>{t(text)}</button>
                    ))}
                  </details>
                ))}
                {title === 'Sample Data' && (
                  <a className="gda-classroom" href="./classroom.html" target="_blank" rel="noopener noreferrer"
                    onClick={() => setMenu(null)}>{t('Classroom Exercises')} ↗</a>
                )}
                {(popup?.only?popup.only.map((id: string)=>[id,items[id as keyof typeof items]]):Object.entries(items)).map(([kind, label]) =>
                  kind === 'conditional' ? (
                    <details key={kind} open={popup?.id==='conditional'||undefined}>
                      <summary data-command={kind}>{t(label)}</summary>
                      {Object.entries(conditional).map(([facet, title]) => (
                        <button
                          key={facet}
                          type="button"
                          data-command={'conditional-' + facet}
                          onClick={() => open(kind, facet)}
                        >
                          {t(title)}
                        </button>
                      ))}
                    </details>
                  ) : (
                    <button type="button" key={kind} disabled={kind==='timePlayer'&&!state.theme?.time?.groups?.length} data-command={kind} onClick={()=>open(kind)}>
                      {title==='Sample Data'?label:t(label)}
                    </button>
                  )
                )}
              </div>
            )}
          </div>
        ))}
      </nav>
      {info&&<ProjectInfo read={async()=>projectDetails(await query({model:'project_info',sourceBounds:true}),files())} close={()=>information(false)}/>}
      <ClassicTools web timeReady={!!state.theme?.time?.groups?.length} demo={demo} onCloseProject={onCloseProject} saving={saving} name={state.name} disabled={disabled} run={shortcut} popup={menu?popup?.id:undefined}/>
      {views.map((v: StudiesItem, i: number) =>
        createPortal(
          <FloatingView
            key={v.id}
            item={v}
            mapHost={{onInference:(fn: InferenceHandler)=>{v.onInference=fn;return ()=>{if(v.onInference===fn)delete v.onInference}},
              infer:(action: InferenceAction)=>infer(v,v.version??0,action),closed:Object.entries<{closed?:boolean}>(v.outlets??v.savedView?.outlets??{}).filter(([,o])=>o?.closed).map(([role])=>role),
              publish:(role: string,model: LegacyRecord,reopen: boolean)=>publish(v,role,model,reopen)}}
            openSource={(field: string)=>{
              if(v.kind==='colocation'&&v.settings?.fields.includes(field))
                open('mapView',undefined,{kind:'mapView',fields:[field],options:{style:'unique'}});
            }}
            mapReady={()=>{v.ready=true}}
            state={{...state,selectedSlots}}
            query={async (spec: LegacyRecord)=>{
              if(spec.model==='save_reference_rate'){
                if(!views.includes(v))throw Error('Window closed');
                return query(referenceEdit(v,spec));
              }
              if(spec.model==='open_centroids'){
                if(views.filter((item: StudiesItem)=>item.kind!=='mapOutput').length>=16)throw Error('A project can restore up to 16 windows');
                open('scmeans',centroidDraft(v.kind,spec,state as Parameters<typeof centroidDraft>[2]));
                return true;
              }
              if(spec.model==='open_rate_variable_map'){
                if(views.filter((item: StudiesItem)=>item.kind!=='mapOutput').length>=16)throw Error('A project can restore up to 16 windows');
                const view=rateVariableMap(v.kind,spec as Parameters<typeof rateVariableMap>[1],state.theme);
                if(view)open(view.kind,undefined,view);
                return true;
              }
              if(v.kind==='weights22'&&spec.model==='open_connectivity'){
                if(views.filter((item: StudiesItem)=>item.kind!=='mapOutput').length>=16)throw Error('A project can restore up to 16 windows');
                open('weights22',undefined,connectivityWindow(spec,state.weightNames));
                return true;
              }
              return spec.model==='weights_removal'?query({...spec,owner:state.epoch+'/'+v.id}):query(spec);
            }}
            send={send}
            z={20 + i}
            focus={() => {
              if (i !== views.length - 1) update((a: StudiesItem[]) => [...a.filter((o) => o !== v), v]);
            }}
            close={() => closeItem(v)}
          />,
          document.body,
          v.id
        )
      )}
    </>
  );
}
