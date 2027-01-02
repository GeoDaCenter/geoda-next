import {classicSamples,practiceSamples} from '../shared/sample-menu.ts';
import { BrowserWindow, Menu, MenuItem, ipcMain, screen, shell, dialog } from 'electron';
import path from 'node:path';
import {localRect,resolveScreen,geometry as windowGeometry} from '../shared/screen-rect.ts';
import {centroidDraft,regionKinds} from '../shared/regionalViews.ts';
import {plotDraft,rateVariableMap,connectivityWindow,fitWindow,studyWidth} from '../shared/view-state.ts';
import {scatterOutput,linkedDisplay,updateScatter} from '../shared/moranViews.ts';
import {updateOutline,referenceGraph,referenceEdit,layerList,overlayShapes,position,placements,validModel,analysisRows} from '../shared/map-windows.ts';
import {timeWindowBounds} from '../shared/periods.ts';
import {weightsBounds} from '../shared/window-layout.ts';
import menus from '../shared/toolbarMenus.json' with {type:'json'};
import * as lisaExample from '../shared/lisa-example.ts';
import lisaKinds from '../shared/lisa-methods.json' with {type:'json'};
import groups from '../shared/commands.json' with {type:'json'};
import {calculatorSpec,rateTools} from '../shared/rateCalculations.ts';
import conditional from '../shared/conditional.json' with {type:'json'};
import maps from '../shared/statistical-map-labels.json' with {type:'json'};
import geometry from '../shared/geometry-actions.json' with {type:'json'};
import * as classicMaps from '../shared/classicMaps.ts';
import {plotText,menuText,studyTitle} from '../shared/translations.ts';
import {weightsRemoval,connectivityEdit,studySelectionEdit,weightsId} from '../shared/weightsCommand.ts';
import {describeWindow,recordWindow} from '../shared/workspaceCommands.ts';
import {nativeVisit} from '../shared/visit.ts';
import {rendererQuery} from './renderer-query.mts';
import {shapePreset} from '../shared/geometry-outputs.ts';
import gmm from '../shared/gmm.json' with {type:'json'};
import AdvancedRegressionMenu from '../shared/advanced-regression.json' with {type:'json'};
import tableMenu from '../shared/tableMenu.json' with {type:'json'};
import type {IpcMainEvent,IpcMainInvokeEvent,MenuItemConstructorOptions} from 'electron';
import type {Bounds,Placement} from '../shared/screen-rect.ts';
import type {Row,WorkspaceHost,Run} from '../shared/workspace-host.ts';
import type {WindowRecipe} from '../shared/layer-views.ts';
import type {DesktopState} from './mapMcp.mts';
import {isRecord,isInteger,isList} from '../shared/guards.ts';
type Snapshot=DesktopState&{name:string;x:string;y:string;legendCounts?:number[]};
type Saved=WindowRecipe&{resumeWeights?:boolean};
type Study={
  id:number;win:BrowserWindow;kind:string;epoch:string;version?:number;facet:unknown;
  allowTiles:boolean|undefined;draftFields?:string[]|undefined;outlets:Record<string,Placement>;
  active?:boolean;busy?:boolean;backgroundBusy?:boolean;graphBusy?:boolean;overlayBusy?:boolean;
  sourceId?:number|null;role?:string;loaded?:boolean;arranged?:boolean;ready?:boolean;
  output?:Row&{title?:string;renderer?:string;moran?:Row};mapGraph?:Row|undefined;outline?:Row|undefined;
  tsneJob?:Row|null;settings?:Saved|undefined;savedView?:Saved|undefined;confirmed?:number|undefined;
  summary?:(Row&{axisLabels?:string[]})|undefined;members?:Row|undefined;outputs?:Row|undefined;
  connectivityView?:boolean;lisaRun?:Run|undefined;movieRevision?:string|undefined;moviePlay?:boolean|undefined;
};
type StudyHost={
  language():string;layerTool(action:string):unknown;openProject():unknown;openEmptyPreferences():void;send(message:Row):void;
  sample(name:string,views?:WindowRecipe[]):void;toolbar():BrowserWindow;state():Snapshot|{empty:true;epoch:string;theme?:never;project?:never}|undefined;
  click(id:string):void;newMap():void;tableTool(value:string|Row):unknown;
  saveConnectivity(epoch:string,variable:Row,resumeWeights?:Row):unknown;
  savePca(epoch:string,spec:Row):unknown;saveMds(epoch:string,spec:Row,resultView?:Row):unknown;
  saveShape(epoch:string,spec:Row):unknown;saveCategories(epoch:string,categories:Row):unknown;
};
type Job={v:{win:BrowserWindow};resolve(value:unknown):void;reject(reason:Error):void};
type MenuEntry=Omit<MenuItemConstructorOptions,'submenu'>&{submenu?:MenuEntry[]};
type LegacyItem={id:string;label:string;entry?:string;accelerator?:string;kind?:string;facet?:unknown;children?:LegacyItem[]};
type Automation=Pick<WorkspaceHost,'query'|'categories'|'showPlayer'|'timeExport'|'time'|'selectionFilter'|'select'|
  'windows'|'close'|'windowAction'|'outlineDisplay'|'scatterDisplay'|'referenceGraph'|'analysisRows'|'clusterMembers'|
  'weights'|'lisaRun'|'infer'|'lisaMap'|'show'>&{check(id:string):Study};
type StudyRequest=Row&{
  model:string;method?:string;edit?:Row&{params?:Row};options?:Row;draft?:Row;job?:Row;resultView?:Row;
};
function studyRequest(input:unknown):StudyRequest{
  if(!isRecord(input)||typeof input.model!=='string'||(input.method!=null&&typeof input.method!=='string')||
    ['edit','draft','job','resultView'].some(key=>input[key]!=null&&!isRecord(input[key])))
    throw Error('Invalid study request.');
  return input as StudyRequest;
}

const labels:Record<string,string> = Object.assign({mapOutput:'Map',preferences:'Preferences',heat30:'Heat Map',weights22:'Weights Manager',categories:'Category Editor'},maps, ...Object.values(groups),Object.fromEntries(Object.entries(geometry).map(([k,v])=>[k,v.label])));
export function studies({ language, layerTool, openProject, openEmptyPreferences, send, sample, toolbar, state:readState, click, newMap, tableTool, saveConnectivity, savePca, saveMds, saveShape, saveCategories }:StudyHost) {
  function state(){
    const snapshot=readState();
    if(!snapshot||snapshot.empty)throw Error('Open a dataset first.');
    return snapshot;
  }
  const views = new Map<number,Study>(),
    pending = new Map<number,Job>();
  let serial = 0;
  const find = (e:IpcMainEvent|IpcMainInvokeEvent) => (e.senderFrame === e.sender.mainFrame ? views.get(e.sender.id) : undefined);
  function update(v:Study, s:Snapshot, includeOutput=false) {
    const { name, x, y, epoch, rev, selectedSlots, hasAnalysis } = s;
    if (!v.win.isDestroyed())
      v.win.webContents.send('study-state', {
        name,
        x,
        y,
        epoch,
        rev,
        selectedSlots,
        hasAnalysis,
        activeEpsg:s.project?.layers.find(layer=>layer.active)?.epsg,
        activeWeights:s.project?.activeWeights, weightNames:s.project?.weightNames,
        rows: s.rows,
        owner: v.id,
        kind: v.kind,
        output:includeOutput?v.output:undefined,
        mapLayers:v.kind==='mapView'||v.kind==='weights22'||lisaKinds.includes(v.kind)||['lisa','neighbor'].includes(v.output?.renderer??'')?layerList(s.project):undefined,
        closedMaps:Object.keys(v.outlets).filter(k=>v.outlets[k]?.closed),
        facet: v.facet,
        draftFields:v.draftFields,savedView:v.savedView,movieRevision:v.movieRevision,moviePlay:v.moviePlay,allowTiles:v.allowTiles,version:v.version??0,
        lisaResult:v.confirmed!==(v.version??0)?v.lisaRun?.result:undefined,
        ...(v.role==='conditionalLisa'||Object.hasOwn(rateTools,v.kind)||lisaKinds.includes(v.kind)||['weights22','categories','HISTOGRAM','timeEditor','timePlayer','pcp','bubble','conditional','mapView','compare','cartogram'].includes(v.kind)?{theme:s.theme}:
          s.theme.time?{theme:{time:s.theme.time}}:{}),
        ...(v.kind==='HISTOGRAM'?{legendCounts:s.legendCounts}:{}),
        probe: (nativeVisit(process.env)??0)>=20 || process.env.GEODA_M5 === '1',
      });
  }
  function cancel(v:Study) {
    if (!v.active) return;
    v.active = false;
    send({
      op: 'brush',
      epoch: v.epoch,
      brush: { base: '0', mode: 'replace', phase: 'cancel', slots: [], owner: v.id },
    });
  }
  const matrixHost={
    windows:(layout?:boolean)=>[...views.values()].filter(v=>!v.win.isDestroyed()).map(v=>({
      ...describeWindow(v,v.epoch),...(layout&&{rect:windowGeometry(bounds(v)),minimized:v.win.isMinimized(),windowTitle:v.win.getTitle()})
    })),
    close:(id:string)=>activeWindow(id).win.close(),
    weights:(epoch:string,edit:Row)=>requestWorkspace(epoch,{op:'weights22',edit}),
    check:activeWindow,state
  };
  ipcMain.on('co-source-map',(e,epoch:string,version:number,field:string)=>{
    const v=find(e);
    if(v?.kind!=='colocation'||v.epoch!==epoch||readState()?.epoch!==epoch||
       v.confirmed!==version||!v.settings?.fields.includes(field))return;
    open('mapView',undefined,{kind:'mapView',fields:[field],options:{style:'unique'}});
  });
  ipcMain.on('study-settings',(e,epoch:string,version:number,fields:unknown,options:unknown,summary?:Row)=>{
    const v=find(e);
    if(!v||v.epoch!==epoch||readState()?.epoch!==epoch)return;
    if(!recordWindow(v,version,fields,options,summary,readState()?.project?.activeWeights))return;
    v.savedView=v.settings;
    updateTitle(v);
  });
  function updateTitle(v:Study){
    v.win.setTitle(studyTitle(v,labels,text())+' · '+state().name);
  }
  const homeScreen=()=>screen.getDisplayMatching(toolbar().getBounds());
  function areaFor(rect?:Placement){
    return resolveScreen(rect,homeScreen(),rect?.screenOffset?screen.getAllDisplays():[]).workArea;
  }
  function bounds(v:Study){
    const normal=v.win.getNormalBounds();
    const rect=localRect(normal,screen.getDisplayMatching(normal),homeScreen());
    return {...rect,...linkedDisplay(v),...(v.outline&&{outline:v.outline}),...(v.mapGraph?{mapGraph:v.mapGraph}:{})};
  }
  function snapshot(owner?:number){
    return [...views.values()].filter(v=>v.savedView&&!v.win.isDestroyed()).map(v=>{
      const outlets={...v.outlets};
      for(const peer of views.values())if(peer.sourceId===v.id&&!peer.win.isDestroyed())outlets[peer.role!]=bounds(peer);
      const {resumeWeights,...view}=v.savedView!;
      return {...view,...(v.id===owner&&{resumeTarget:true}),rect:bounds(v),...(Object.keys(outlets).length?{outlets}:{})};
    });
  }
  function open(kind:string, facet?:unknown, savedView?:Saved, allowTiles=false, initialBounds?:Bounds):Study|undefined {
    const map=classicMaps.geometryMap(kind,facet);
    if(map)return open('mapView',map);
    if(kind==='conditional'&&savedView)facet=savedView.options.facet;
    if (kind === 'conditional' && (typeof facet!=='string'||!Object.hasOwn(conditional,facet))) return;
    if(kind==='timePlayer'&&!readState()?.theme?.time?.groups?.length)return;
    if (!readState() || readState()?.empty || !Object.hasOwn(labels, kind) || !toolbar()) return;
    if (kind === 'spatial-open') {click(kind);return}
    if(kind==='weights22'&&facet==='connectivity'&&!savedView){
      const project=state().project;
      if(project?.activeWeights)savedView=connectivityWindow({weightsName:project.activeWeights,connectivity:'map'},project.weightNames);
    }
    const area = areaFor(savedView?.rect);
    const weights=kind==='weights22';
    if(weights&&!savedView?.rect)initialBounds??=weightsBounds(area,savedView?.options);
    if(!savedView&&!facet&&(kind==='timePlayer'||kind==='timeEditor')){
      if(kind==='timePlayer'){
        const frames=timeWindowBounds(area.width,area.height,130);
        open('timeEditor',undefined,undefined,false,frames.timeEditor);
        initialBounds=frames.timePlayer;
      }
      const previous=[...views.values()].find(v=>v.kind===kind&&!v.facet&&v.epoch===state().epoch&&!v.win.isDestroyed());
      if(previous){
        if(previous.win.isMinimized())previous.win.restore();
        previous.win.show();
        previous.win.focus();
        return previous;
      }
    }
    const animation=kind==='movie'&&savedView?.fields.length!==2;
    const player = kind === 'timePlayer' || kind === 'preferences';
    const minWidth=Math.min(area.width,animation?385:player?412:kind==='mapOutput'?350:weights||savedView?.rect?studyWidth(kind,680):kind==='mapView'?360:680);
    const minHeight=Math.min(area.height,animation?335:kind==='timePlayer'?210:player?350:weights?360:420);
    const width = Math.min(area.width, animation?546:kind==='timePlayer'?540:player ? 500 : 1090),
      height = Math.min(area.height - 210, animation?396:kind==='preferences'?584:player?235:716);
    const win = new BrowserWindow({
      title: text()(animation?'Animation':labels[kind]??kind) + ' · ' + state().name,
      width,
      height,
      x: area.x + Math.max(0, Math.round((area.width - width) / 2) + ((views.size % 4) - 2) * 20),
      y: area.y + 206,
      minWidth,minHeight,
      webPreferences: {
        preload: path.join(import.meta.dirname, '../../dist/desktop/study-preload.cjs'),
        contextIsolation: true,
        sandbox: true,
      },
    });
    if(initialBounds)win.setBounds({...initialBounds,x:area.x+initialBounds.x,y:area.y+initialBounds.y});
    if(savedView?.rect){
      const r=fitWindow(savedView.rect,area,minWidth,minHeight);
      win.setBounds({...r,x:area.x+r.x,y:area.y+r.y});
    }
    const v:Study = { id: win.webContents.id, win, kind, facet, savedView, allowTiles,
      draftFields:!savedView?plotDraft(kind,[...views.values()].filter(w=>w.epoch===state().epoch)):undefined, outlets:placements(kind,savedView?.outlets), epoch: state().epoch };
    views.set(v.id, v);
    if (views.size === 1) send({ op: 'subscribe', enabled: true });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.on('close',()=>{
      const source=views.get(v.sourceId!);
      if(source&&!source.win.isDestroyed()&&source.epoch===readState()?.epoch){
        source.outlets[v.role!]={...bounds(v),closed:true};
        update(source,state());
      }
    });
    win.on('closed', () => {
      for(const peer of views.values())if(peer.sourceId===v.id)peer.sourceId=null;
      cancel(v);
      if(v.tsneJob&&readState()?.epoch===v.epoch){
        requestWorkspace(v.epoch,{op:'study',spec:{model:'cluster_tool',method:'tsne',
          job:{...v.tsneJob,action:'discard'}}}).catch(()=>{});
      }
      // A closed study has no renderer to receive a late IPC rejection.
      // Only detach its own requests. Keep table operations and other views.
      for (const [request,job] of pending) {
        if (job.v!==v)continue;
        pending.delete(request);
        job.resolve(null);
      }
      views.delete(v.id);
      if (!views.size) send({ op: 'subscribe', enabled: false });
    });
    win.webContents.on('render-process-gone', () => {
      if (!win.isDestroyed()) win.destroy();
    });
    win.loadFile(path.join(import.meta.dirname, 'study.html'));
    return v;
  }
  function activeWindow(id:unknown){
    const v=[...views.values()].find(w=>w.epoch===state().epoch&&w.epoch+'/'+w.id===id);
    if(!v||v.win.isDestroyed()||v.busy||v.active)throw Error('The window is closed or busy');
    return v;
  }
  function requestWorkspace<T=unknown>(epoch:string,message:Row):Promise<T>{
    if(readState()?.epoch!==epoch)throw Error('Workspace changed before request from '+epoch+' to '+readState()?.epoch);
    return new Promise<T>((resolve,reject)=>{
      const request=++serial;
      pending.set(request,{v:{win:toolbar()},resolve,reject});
      send({...message,request,epoch});
    });
  }
  ipcMain.on('open-study', (e, kind:string, facet:unknown) => {
    if (e.sender === toolbar()?.webContents && e.senderFrame === e.sender.mainFrame) {
      const section=Object.hasOwn(menus.section,kind) && menus.section[kind as keyof typeof menus.section];
      if(section){
        const item=Menu.getApplicationMenu()?.getMenuItemById('section-'+section);
        item?.submenu?.popup({window:toolbar()});
      }else if(Object.hasOwn(menus.space,kind)||kind==='lisa-menu'){
        const ids=kind==='lisa-menu'?lisaKinds:menus.space[kind as keyof typeof menus.space];
        Menu.buildFromTemplate(ids.map(id=>({label:text()(labels[id]??id),click:()=>open(id)}))).popup({window:toolbar()});
      }else if(kind==='conditional'){
        Menu.buildFromTemplate(localize(facets())).popup({window:toolbar()});
      }
      else if (kind==='categories') open(kind,facet==='save'?'save':'edit');
      else open(kind);
    }
  });
  function infer(peer:Study|undefined,version:number,action:Row){
    const source=views.get(peer?.sourceId!);
    if(!peer?.ready||!(peer.role==='significance'||peer.role==='conditionalLisa'&&isRecord(action?.conditional)&&action.conditional.conditionalWindow===true)||peer.output?.renderer!=='lisa'||!peer.output.colors||
      (peer.version??0)!==version||!source||source.epoch!==readState()?.epoch||source.busy||source.active)return false;
    return rendererQuery(source.win,'lisa-parent',action,120000);
  }
  ipcMain.handle('lisa-infer',(event,epoch:string,version:number,action:Row)=>readState()?.epoch===epoch&&infer(find(event),version,action));
  ipcMain.on('study-map-ready',(event,epoch:string,version:number)=>{
    const v=find(event);
    if(v?.output&&v.epoch===epoch&&(v.version??0)===version)v.ready=true;
  });
  ipcMain.on('study-map-window',(event,epoch:string,version:number,role:string,model:unknown,reopen:boolean)=>{
    const source=find(event),s=state();
    if(!source||source.epoch!==epoch||s?.epoch!==epoch||(source.version??0)!==version||
       !validModel(source.kind,role,model,s.rows))return;
    let peer=[...views.values()].find(v=>v.sourceId===source.id&&v.role===role&&!v.win.isDestroyed());
    if(!model){
      if(peer){
        source.outlets[role]=bounds(peer);
        peer.win.destroy();
      }
      return;
    }
    const style=peer?linkedDisplay(peer).scatterStyle:source.outlets[role]?.scatterStyle;
    if(!peer){
      const saved=source.outlets[role];
      if(saved?.closed&&!reopen)return;
      const area=screen.getDisplayMatching(source.win.getBounds()).workArea;
      const plan=position(area,bounds(source),role);
      const place=(v:Study,r:Placement,min:number,target=area)=>{
        const p=fitWindow(r,target,min,420);
        v.win.setBounds({...p,x:p.x+target.x,y:p.y+target.y});
      };
      if(!saved?.width&&!source.arranged&&!source.win.isMaximized()){
        place(source,plan.source,680);
        source.arranged=true;
      }
      peer=open('mapOutput');
      if(!peer)return;
      peer.sourceId=source.id;peer.role=role;
      peer.mapGraph=saved?.mapGraph;
      peer.outline=saved?.outline;
      place(peer,saved?.width?saved:plan.map,350,saved?.width?areaFor(saved):area);
      source.outlets[role]=bounds(peer);
      if(saved?.closed)update(source,s);
    }else peer.version=(peer.version??0)+1;
    peer.ready=false;
    peer.output=role==='referenceRate'?{...model,mapGraph:peer.mapGraph}:scatterOutput(model,style);
    if(role==='outline')peer.output={...model,outline:peer.outline};
    peer.win.setTitle(model.title+' · '+s.name);
    if(peer.loaded)update(peer,s,true);
  });
  ipcMain.on('study-ready', (e) => {
    const v = find(e);
    if(v){v.loaded=true;update(v,state(),true)}
  });
  ipcMain.handle('study-query', (e, epoch:string, input:unknown) => {
    const spec=studyRequest(input);
    const v = find(e);
    if(!v)throw Error('Missing study window.');
    if(spec?.model==='lisa_layers'&&v&&v.epoch===epoch&&readState()?.epoch===epoch&&
        (v.kind==='mapView'||v.kind==='weights22'||lisaKinds.includes(v.kind)||['lisa','neighbor'].includes(v.output?.renderer??''))){
      if(spec.action==='snapshot')return requestWorkspace<Parameters<typeof overlayShapes>[0]>(epoch,{op:'study',spec:{model:'map_image'}}).then(overlayShapes);
      if(spec.action==='add'||spec.action==='settings')return layerTool(spec.action);
    }
    const weights=v?.kind==='weights22' && v.epoch===epoch && readState()?.epoch===epoch;
    if(spec?.model==='open_centroids'&&v&&!v.busy&&v.epoch===epoch&&readState()?.epoch===epoch){
      if([...views.values()].filter(item=>item.kind!=='mapOutput').length>=16)
        throw Error('A project can restore up to 16 windows');
      const {project,theme,rows}=state();
      const draft=centroidDraft(v.kind,spec,{theme,rows,activeWeights:project?.activeWeights,
        activeEpsg:project?.layers.find(layer=>layer.active)?.epsg??0});
      return !!open('scmeans',draft);
    }
    if(spec?.model==='open_rate_variable_map'&&v&&!v.busy&&v.epoch===epoch&&readState()?.epoch===epoch){
      if([...views.values()].filter(item=>item.kind!=='mapOutput').length>=16)
        throw Error('A project can restore up to 16 windows');
      const view=rateVariableMap(v.kind,spec,state().theme);
      return !!view&&!!open(view.kind,undefined,view);
    }
    if(weights&&!v.busy&&spec?.model==='open_connectivity'){
      if([...views.values()].filter(item=>item.kind!=='mapOutput').length>=16)
        throw Error('A project can restore up to 16 windows');
      const view=connectivityWindow(spec,state().project?.weightNames);
      return !!open('weights22',undefined,view);
    }
    if(weights&&!v.busy&&spec?.model==='weights_removal'){
      v.busy=true;
      return weightsRemoval({...spec,name:spec.name,epoch},{...matrixHost,owner:epoch+'/'+v.id}).finally(()=>{v.busy=false});
    }
    if(spec?.model==='weights_edit'&&spec.edit?.action==='remove')throw Error('Review weights removal first.');
    if(spec?.model==='save_study_selection'&&v&&!v.busy&&v.epoch===epoch&&readState()?.epoch===epoch&&
       (['matrix','bubble','3d','pcp','conditional','cartogram','neighborMatch','categories','mapView','HISTOGRAM'].includes(v.kind)||
        v.role==='conditionalLisa'||Object.hasOwn(rateTools,v.kind)||
        (v.kind==='mapOutput'&&v.ready&&(v.role==='outline'||v.output?.renderer==='neighbor')))){
      return studySelectionEdit({name:spec.name,options:spec.options},state().project?.activeWeights).then(variable=>saveConnectivity(epoch,variable));
    }
    if(weights&&!v.busy&&spec?.model==='save_connectivity'&&spec.name&&spec.name===v.savedView?.options?.weightsName){
      return connectivityEdit(spec.name,spec.options,options=>requestWorkspace(epoch,{op:'study',spec:{model:'weights22',options}}))
        .then(variable=>saveConnectivity(epoch,variable));
    }
    if(weights&&!v.busy&&spec?.model==='weights_id'&&!v.savedView?.options?.weightsName)
      return saveConnectivity(epoch,weightsId(spec.field),{...spec.draft,owner:v.id});
    if(weights && !v.busy && spec?.model==='weights_field') return saveMds(epoch,spec);
    const category=v?.kind==='categories' && v.epoch===epoch && readState()?.epoch===epoch;
    if (spec?.model==='open_weights' && ['regression','quantileLocal','quantileMulti','azp','maxp','validity22',...regionKinds].includes(v?.kind) && !v.busy &&
        v.epoch===epoch && readState()?.epoch===epoch) return !!open('weights22');
    if (spec?.model==='save_regression' && v?.kind==='regression' && v.settings &&
        (v.settings.options.classic || (isRecord(v.settings.options.spec) && v.summary?.spreg===true)) &&
        !v.busy && v.epoch===epoch && readState()?.epoch===epoch) return saveMds(epoch,spec);
    if (spec?.model==='save_lisa' && lisaKinds.includes(v?.kind) &&
        (!spec.resultView||spec.resultView.kind===v.kind)&&
        !v.busy && v.epoch===epoch && readState()?.epoch===epoch) return saveMds(epoch,spec,spec.resultView);
    if (v?.role==='localScatter' && v.output?.moran && v.ready && !v.busy && v.epoch===epoch && readState()?.epoch===epoch) {
      if(spec?.model==='save_moran')return saveMds(epoch,spec);
      if(spec?.model==='plot_selection')return tableTool('indicator');
    }
    if (spec?.model==='save_moran' && ['moran','moranDiff','moranBi','moranEB'].includes(v?.settings?.kind??v?.kind) &&
        !v.busy && v.epoch===epoch && readState()?.epoch===epoch) return saveMds(epoch,spec);
    if (spec?.model==='plot_selection' && v?.role==='significance' && v.output?.renderer==='lisa' &&
        v.ready && !v.busy && v.epoch===epoch && readState()?.epoch===epoch) return tableTool('indicator');
    if (spec?.model==='plot_selection' && [...lisaKinds,'weights22','mds','tsne','cartogram','HISTOGRAM','box','SCATTER','bubble','pcp','3d','conditional','moran','moranBi','moranDiff','moranEB'].includes(v?.kind) &&
        !v.busy && v.epoch===epoch && readState()?.epoch===epoch) return tableTool('indicator');
    if (category && !v.busy && spec?.model==='save_category_preview') return saveMds(epoch,spec);
    if (category && !v.busy && spec?.model==='save_categories') return saveCategories(epoch,spec.categories as Row);
    if (['neighborMatch','mapView'].includes(v?.kind)&&!v.busy&&v.epoch===epoch&&readState()?.epoch===epoch){
      if(spec?.model==='shape_dialog')return tableTool(shapePreset(epoch,spec));
      if(spec?.model==='shape_fields')return saveMds(epoch,spec);
    }
    if(spec.model==='save_shape'&&v&&!v.busy&&v.epoch===epoch&&readState()?.epoch===epoch){
      const method=classicMaps.derivedMethod(v);
      if(method&&(method==='thiessen'?spec.method==='thiessen':['mean','centroid'].includes(spec.method??'')))
        return saveShape(epoch,spec);
    }
    if (spec?.model==='save_multivariate' && ['bubble','pcp','conditional'].includes(v?.kind) && !v.busy &&
        v.epoch===epoch && readState()?.epoch===epoch) return saveMds(epoch,spec);
    if(spec?.model==='save_reference_rate'&&v&&!v.busy&&v.epoch===epoch&&readState()?.epoch===epoch)
      return saveMds(epoch,referenceEdit(v,spec));
    if (spec?.model==='save_rates' && v && Object.hasOwn(rateTools,v.kind) && !v.busy &&
        v.epoch===epoch && readState()?.epoch===epoch) return saveMds(epoch,spec);
    if (spec?.model==='save_mds' && ['match22','validity22','heat30','dbscan30','hdbscan30','mds','tsne','ward','kmeans','kmedians','pam','spectral','scmeans','makespatial','schc','skater','redcap','azp','maxp'].includes(v?.kind) && !v.busy &&
        v.epoch===epoch && readState()?.epoch===epoch){
      if(['mds','tsne'].includes(v.kind)&&spec.resultView?.kind===v.kind)
        return saveMds(epoch,spec,{...spec.resultView,owner:v.id});
      if(spec.resultView&&(spec.resultView.kind!=='clusterMap'||spec.resultView.method!==v.kind))throw Error('Invalid cluster map');
      return saveMds(epoch,spec,spec.resultView);
    }
    if (((spec?.model==='save_map_classes' && v?.kind==='mapView') ||
         (spec?.model==='save_colocation' && v?.kind==='colocation') ||
         (spec?.model==='save_cartogram' && v?.kind==='cartogram')) && !v.busy &&
        v.epoch===epoch && readState()?.epoch===epoch) return saveMds(epoch,spec);
    if (spec?.model==='save_pca' && v?.kind==='pca' && !v.busy &&
        v.epoch===epoch && readState()?.epoch===epoch)
      return savePca(epoch,spec);
    if (
      !v ||
      readState()?.epoch !== epoch ||
      (!(['timeEditor','timePlayer'].includes(v.kind) && ['time_edit','time_table','time_page'].includes(spec?.model)) &&
        !(weights && spec?.model==='weights_edit') &&
        !(['mds','tsne'].includes(v.kind)&&v.epoch===epoch&&spec?.model==='weights_edit'&&
          spec.edit?.action==='create'&&['distance','advanced'].includes(String(spec.edit.kind))&&spec.edit.params?.embedding) &&
        !(['neighborMatch','mds','tsne'].includes(v.kind) && spec?.model==='weights_edit' && spec.edit?.action==='create' && spec.edit?.kind==='gal') &&
        !(lisaKinds.includes(v.kind)&&spec?.model==='lisa_text_axis') &&
        !((lisaKinds.includes(v.kind)||['mds','pca'].includes(v.kind)) && spec?.model==='category_preview') &&
        !((v.role==='conditionalLisa'||Object.hasOwn(rateTools,v.kind)||['cartogram','mapView','HISTOGRAM'].includes(v.kind)) && (spec?.model==='category_preview'||(spec?.model==='category_edit'&&spec.edit?.action==='store'))) &&
        !(category && ['category_preview','category_edit','category_sources'].includes(spec?.model)) &&
        !['pairs','weights22','ols', 'lag', 'error', 'slx', 'tsls', 'gm_lag', ...Object.keys(gmm), ...Object.keys(AdvancedRegressionMenu), 'kmeans', 'kmedians', 'ward', 'lowess', 'averages', 'scatter', 'matrix', 'data', 'distribution', 'multivariate', 'geometry', 'statmap', 'spatial_tool', 'cluster_tool'].includes(spec?.model))
    )
      throw Error('Unavailable study');
    // Tile reads do not modify the study. Keep the camera responsive while
    // Rust draws the offline fallback, with at most one tile read per window.
    // Reading adjacency for a graph overlay can overlap a navigation
    // acknowledgement or a time change without altering the analysis.
    const task=spec.model==='statmap'&&spec.method==='basemap'?'backgroundBusy':
      spec.model==='weights22'&&spec.options?.action==='lisaGraph'?'graphBusy':
      spec.model==='geometry'&&['neighborMatch','mapView'].includes(v.kind)?'overlayBusy':'busy';
    if (v[task]) throw Error('Please wait for the current calculation.');
    if(spec.job){
      if(v.kind!=='tsne'||spec.model!=='cluster_tool'||spec.method!=='tsne'||spec.job.id!==epoch+'/'+v.id)
        throw Error('Expired t-SNE window');
      v.tsneJob=spec.job;
    }
    v[task] = true;
    return new Promise((resolve, reject) => {
      const request = ++serial;
      pending.set(request, { v, resolve, reject });
      if(spec.model==='weights_edit') send({op:'weights22',epoch,request,edit:spec.edit});
      else if(spec.model==='time_edit') send({op:'time',epoch,request,edit:spec.edit??null});
      else if(spec.model==='category_edit') send({op:'categories',epoch,request,edit:spec.edit??null});
      else send({ op: 'study', request, epoch, spec });
    }).then(result=>{
      if(spec.job&&(!isRecord(result)||!result.iteration))v.tsneJob=null;
      return result;
    }).finally(() => {
      v[task] = false;
    });
  });
  ipcMain.on('study-brush', (e, epoch:string, b:unknown) => {
    const v = find(e);
    if (
      !v ||
      epoch !== readState()?.epoch ||
      !isRecord(b) || typeof b.phase!=='string' || !isList(b.slots) ||
      b.slots.length > state().rows || !b.slots.every(i=>isInteger(i)&&i>=0&&i<state().rows) ||
      !['start', 'preview', 'finish', 'cancel', 'select'].includes(b.phase)
    )
      return;
    v.active = ['start', 'preview'].includes(b.phase);
    send({ op: 'brush', epoch, brush: { ...b, owner: v.id } });
  });
  const text=()=>plotText(language());
  function localize(items:MenuEntry[]):MenuEntry[]{
    return items.map(item=>{
      const next={...item};
      if(item.label)next.label=menuText(text(),item.id,item.label);
      if(item.submenu)next.submenu=localize(item.submenu);
      return next;
    });
  }
  function facets() {
    return Object.entries(conditional).map(([facet, label]) => ({
      id: 'conditional-' + facet,
      label,
      click: () => open('conditional', facet),
    }));
  }
  function items(cmds:Record<string,string>):MenuEntry[] {
    return Object.entries(cmds).map(([id, label]) =>
      id === 'conditional' ? { id, label, submenu: facets() } : { id, label, click: () => open(id) }
    );
  }
  let menuState:{empty:boolean;demo:boolean}|undefined;
  function menu(empty=false,demo=false) {
    menuState={empty,demo};
    const tool = (label:string, id:string) => ({label, id:'table-'+id, click:()=>tableTool(id)});
    const preferences:MenuEntry={id:'preferences',label:'Preferences…',accelerator:'CmdOrCtrl+,',
      click:()=>empty?openEmptyPreferences():open('preferences')};
    const sep=():MenuEntry=>({type:'separator'});
    const legacy=(section:keyof typeof menus.legacy)=>(menus.legacy[section] as LegacyItem[]).map(({id,label,entry,accelerator,kind,facet})=>({
      id,label,...(accelerator&&{accelerator}),click:()=>entry==='project'?openProject():entry?toolbar()?.webContents.send('connect-source',entry):open(kind!,facet)
    }));
    const mapItem=({id,label,children,kind,facet}:LegacyItem):MenuEntry=>children?
      {id,label,submenu:children.map(mapItem)}:{id,label,click:()=>open(kind!,facet)};
    const template:MenuEntry[] = [
      ...(process.platform === 'darwin' ? [{ role: 'appMenu',submenu:[
        {role:'about'},sep(),preferences,sep(),{role:'services'},sep(),
        {role:'hide'},{role:'hideOthers'},{role:'unhide'},sep(),{role:'quit'}
      ] } satisfies MenuEntry] : []),
      {
        label: 'File',
        submenu: [
          ...legacy('File'),
          { label: 'Open', click: () => click('OPEN') },
          {
            label: 'Sample Data',
            submenu: [
              ...Object.entries(classicSamples).map(([name, label]) => ({
                id: 'sample-' + name.toLowerCase(), label, click: () => sample(name),
              })),
              sep(),
              ...Object.entries(practiceSamples)
                .map(([name,label])=>({id:'sample-'+name.toLowerCase(),label,click:()=>sample(name)})),
              ...lisaExample.examples.map(item=>({id:'sample-'+item.id,label:item.label,
                click:()=>sample(lisaExample.sample(item),lisaExample.views(item))})),
            ],
          },
          { label:'Save',id:'file-quick-save',accelerator:'CmdOrCtrl+S',click:()=>click('SAVE') },
          tool('Save As…','export'), tool('Save Selected As…','export-selected'),
          { label: 'Save Project…',id:'file-save',click:()=>click('file-save') },
          { label: 'Export Legacy GeoDa XML (.gda)…',id:'map-project118',click:()=>open('categories','classic') },
          ...(process.platform==='darwin'?[]:[preferences]),
          { label:'Project Information', id:'file-info',click:()=>toolbar()?.webContents.send('connect-source','information') },
          { label: 'Close', click: () => click('CLOSE') },
          { role: 'close',label:'Close Window' },
        ],
      },
      { role:'editMenu',id:'edit-menu',label:'Edit' },
      { label: 'Tools', submenu: [
        { label:'Weights Manager', id:'weights22', click: () => open('weights22') },
        {label:'Shape', submenu:[tool('Points from Table','points'), tool('Create Grid','grid')]},
        tool('Spatial Join','join'), tool('Dissolve','spatial'),
      ] },
      { label: 'Table', submenu: [
        { label: 'Table', click: () => click('TABLE') },
        tool('Data Manager','data'), {label:'Spatial Tools',id:'open-spatial-tools',click:()=>tableTool('spatial')},
        { type:'separator' },
        ...Object.entries(tableMenu).filter(([id])=>id!=='rename')
          .map(([id,label])=>tool(label,id)),
        {type:'separator'}, tool('Format Variable…','format'), tool('Save Selected As Layer…','subset'),
        tool('Columns…','columns'), tool('SQL Editor','sql'),
      ] },
      { label: 'Map', submenu: [
        ...classicMaps.menuFor(readState()?.theme?.profiles).map(mapItem),
        {label:'New Map…',id:'new-map',click:()=>open('mapView')},
        {label:'Duplicate overview map',id:'duplicate-map',click:newMap},
        ...Object.entries(geometry).map(([kind,{label,actions}])=>({label,submenu:Object.entries(actions).map(
          ([action,text])=>({label:text,id:'map-'+kind+'-'+action,click:()=>open(kind,action)})
        )})),
      ] },
      ...Object.entries(groups).map(([label, cmds]) => ({
        label,
        submenu: items(cmds),
      })),
      { role: 'windowMenu',label:'Window' },
      {
        label: 'Help',
        submenu: [{
          id: 'classroom', label: 'Classroom Exercises',
          async click() {
            const error = await shell.openPath(path.resolve(import.meta.dirname, '../../dist/classroom.html'));
            if (error) dialog.showErrorBox('Cannot open classroom exercises',error);
          },
        }],
      },
    ];
    if(!empty&&!demo){
      const file=template.find(item=>item.label==='File');
      for(const item of file!.submenu!)if(['New From Recent','New','Open Project','Open','Sample Data'].includes(item.label??''))item.enabled=false;
    }
    if(empty){
      for(const item of template){
        if(item.label==='File'){
          for(const entry of item.submenu!)if(entry!==preferences&&!['New From Recent','New','Open Project','Open','Sample Data'].includes(entry.label??''))entry.enabled=false;
        }else if(item.label==='Tools'){
          for(const entry of item.submenu!){
            if(entry.label==='Shape'){
              for(const action of entry.submenu!)action.enabled=action.id==='table-grid';
            }else entry.enabled=false;
          }
        }else if(!item.role&&item.label!=='Help')item.enabled=false;
      }
    }
    // Resolve availability before translating labels. Toolbar popups use IDs.
    for(const item of template)if(item.label&&!item.id)item.id='section-'+item.label;
    const appMenu=Menu.buildFromTemplate(localize(template));
    const edit=appMenu.getMenuItemById('edit-menu')!.submenu!;
    if(!empty)localize([...legacy('Edit'),sep()]).forEach((item,i)=>edit.insert(i,new MenuItem(item)));
    appMenu.getMenuItemById('timePlayer')!.enabled=!!readState()?.theme?.time?.groups?.length;
    Menu.setApplicationMenu(appMenu);
  }
  return {
    views, snapshot,
    refreshLanguage(){
      if(menuState)menu(menuState.empty,menuState.demo);
      for(const v of views.values())if(!v.win.isDestroyed())updateTitle(v);
    },
    updateTime(ready:boolean){
      const item=Menu.getApplicationMenu()?.getMenuItemById('timePlayer');
      if(item&&item.enabled!==ready)item.enabled=ready;
    },
    reset(){
      for(const v of [...views.values()])if(!v.win.isDestroyed())v.win.destroy();
      for(const job of pending.values())job.reject(Error('Project closed.'));
      pending.clear();
    },
    automation:{
      query:(epoch,spec)=>requestWorkspace(epoch,{op:'study',spec}),
      categories:(epoch,edit)=>requestWorkspace(epoch,{op:'categories',edit}),
      showPlayer:()=>!!open('timePlayer'),
      timeExport:()=>!!open('timeEditor','postgis'),
      time:(epoch,edit)=>requestWorkspace<Awaited<ReturnType<WorkspaceHost['time']>>>(epoch,{op:'time',edit}),
      selectionFilter:({epoch,base,options})=>requestWorkspace(epoch,{op:'selectionfilter',base,options}),
      select:(epoch,changes)=>requestWorkspace(epoch,{op:'rows',...changes}),
      windows:matrixHost.windows,close:matrixHost.close,check:matrixHost.check,
      windowAction(id,action){
        const {win}=activeWindow(id);
        if(action==='minimize')win.minimize();
        else{
          if(win.isMinimized())win.restore();
          win.show();
          win.focus();
        }
      },
      outlineDisplay(id,version,outline){
        const peer=activeWindow(id);
        updateOutline(peer,version,outline);
        update(peer,state(),true);
      },
      scatterDisplay(id,version,style){
        const peer=activeWindow(id);
        updateScatter(peer,version,style);
        update(peer,state(),true);
      },
      referenceGraph(id,version,graph){
        const peer=activeWindow(id);
        referenceGraph(peer,version,graph);
        update(peer,state(),true);
      },
      analysisRows:id=>analysisRows(activeWindow(id)),
      clusterMembers:id=>activeWindow(id).members,
      weights:matrixHost.weights,
      lisaRun:id=>activeWindow(id).lisaRun,
      infer:(id,version,action)=>infer(activeWindow(id),version,action),
      lisaMap:args=>rendererQuery(activeWindow(args.id).win,'lisa-map',args),
      show(view,id,allowTiles,lisaRun,movieRevision,moviePlay){
        const v=id?activeWindow(id):open(view.kind,undefined,view,allowTiles);
        if(!v)throw Error('Could not open study');
        if(!id&&view.kind==='weights22')v.connectivityView=true;
        v.lisaRun=lisaRun;
        v.movieRevision=movieRevision;
        v.moviePlay=moviePlay;
        if(id){
          for(const peer of views.values())if(peer.sourceId===v.id){
            v.outlets[peer.role!]=bounds(peer);
            peer.win.destroy();
          }
          v.version=(v.version??0)+1;
          v.settings=v.summary=v.members=v.outputs=undefined;
          v.kind=view.kind;
          v.savedView=view;
          v.allowTiles=allowTiles;
          update(v,state());
        }
        return describeWindow(v,v.epoch);
      }
    } satisfies Automation,
    open,
    mapImage(epoch:string,win:BrowserWindow) {
      return new Promise((resolve,reject)=>{
        const request=++serial;
        pending.set(request,{v:{win},resolve,reject});
        send({op:'study',request,epoch,spec:{model:'map_image'}});
      });
    },
    tableWeights(epoch:string,options:Row,win:BrowserWindow){
      return new Promise((resolve,reject)=>{
        const request=++serial;
        pending.set(request,{v:{win},resolve,reject});
        send({op:'study',request,epoch,spec:{model:'weights22',options}});
      });
    },
    tableRates(epoch:string,settings:Parameters<typeof calculatorSpec>[0],win:BrowserWindow) {
      const spec=calculatorSpec(settings);
      return new Promise((resolve,reject)=>{
        const request=++serial;
        pending.set(request,{v:{win},resolve,reject});
        send({op:'study',request,epoch,spec});
      });
    },
    menu,
    publish(s:Snapshot) {
      for (const v of views.values()) {
        if (s.epoch !== v.epoch) {
          v.win.destroy();
          continue;
        }
        update(v, s);
      }
    },
    result(m:{request:number;error?:string;epoch:string;result:unknown}) {
      const job = pending.get(m.request);
      if (!job) return;
      pending.delete(m.request);
      if(m.error)job.reject(Error(m.error));
      else if(m.epoch!==readState()?.epoch)job.reject(Error('Workspace changed before reply '+m.request+' from '+m.epoch+' to '+readState()?.epoch));
      else if(job.v.win.isDestroyed())job.reject(Error('Window closed before reply '+m.request));
      else job.resolve(m.result);
    },
  };
};
