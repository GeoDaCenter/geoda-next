const {classicSamples,practiceSamples}=require('../shared/sample-menu.cjs');
const { BrowserWindow, Menu, MenuItem, ipcMain, screen, shell, dialog } = require('electron');
const path = require('node:path');
const {localRect,resolveScreen,geometry:windowGeometry}=require('../shared/screen-rect.cjs');
const {centroidDraft,regionKinds}=require('../shared/regionalViews.cjs');
const {plotDraft,rateVariableMap,connectivityWindow,fitWindow,studyWidth}=require('../shared/view-state.cjs');
const {scatterOutput,linkedDisplay,updateScatter}=require('../shared/moranViews.cjs');
const {updateOutline,referenceGraph,referenceEdit,layerList,overlayShapes,position,placements,validModel,analysisRows}=require('../shared/map-windows.cjs');
const {timeWindowBounds}=require('../shared/time20.mjs');
const menus = require('../shared/toolbarMenus.json');
const lisaExample = require('../shared/lisa-example.cjs');
const lisaKinds = require('../shared/lisa26.json');
const groups = require('../shared/commands.json');
const {calculatorSpec,rateTools}=require('../shared/rates19.cjs');
const conditional = require('../shared/conditional.json');
const maps = require('../shared/statmaps19.json');
const geometry = require('../shared/geometry18.json');
const classicMaps = require('../shared/classicMaps.cjs');
const labels = Object.assign({mapOutput:'Map',preferences:'Preferences',heat30:'Heat Map',weights22:'Weights Manager',categories:'Category Editor'},maps, ...Object.values(groups),Object.fromEntries(Object.entries(geometry).map(([k,v])=>[k,v.label])));
const {plotZh,menuText,studyTitle}=require('../shared/translations.cjs');
module.exports = function studies({ language, layerTool, openProject, send, sample, toolbar, state, click, newMap, tableTool, saveConnectivity, savePca, saveMds, saveShape, saveCategories }) {
  const views = new Map(),
    pending = new Map();
  let serial = 0;
  const find = (e) => (e.senderFrame === e.sender.mainFrame ? views.get(e.sender.id) : undefined);
  function update(v, s, includeOutput=false) {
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
        mapLayers:v.kind==='mapView'||v.kind==='weights22'||lisaKinds.includes(v.kind)||['lisa','neighbor'].includes(v.output?.renderer)?layerList(s.project):undefined,
        closedMaps:Object.keys(v.outlets).filter(k=>v.outlets[k].closed),
        facet: v.facet,
        draftFields:v.draftFields,savedView:v.savedView,movieRevision:v.movieRevision,moviePlay:v.moviePlay,allowTiles:v.allowTiles,version:v.version??0,
        lisaResult:v.confirmed!==(v.version??0)?v.lisaRun?.result:undefined,
        ...(v.role==='conditionalLisa'||Object.hasOwn(rateTools,v.kind)||lisaKinds.includes(v.kind)||['weights22','categories','HISTOGRAM','timeEditor','timePlayer','pcp','bubble','conditional','mapView','compare','cartogram'].includes(v.kind)?{theme:s.theme}:
          s.theme.time?{theme:{time:s.theme.time}}:{}),
        ...(v.kind==='HISTOGRAM'?{legendCounts:s.legendCounts}:{}),
        probe: require('../shared/visit.cjs').nativeVisit(process.env)>=20 || process.env.GEODA_M5 === '1',
      });
  }
  function cancel(v) {
    if (!v.active) return;
    v.active = false;
    send({
      op: 'brush',
      epoch: v.epoch,
      brush: { base: '0', mode: 'replace', phase: 'cancel', slots: [], owner: v.id },
    });
  }
  const {weightsRemoval,connectivityEdit,studySelectionEdit,weightsId}=require('../shared/weightsCommand.mjs');
  const matrixHost={
    windows:layout=>[...views.values()].filter(v=>!v.win.isDestroyed()).map(v=>({
      ...describeWindow(v,v.epoch),...(layout&&{rect:windowGeometry(bounds(v)),minimized:v.win.isMinimized(),windowTitle:v.win.getTitle()})
    })),
    close:id=>activeWindow(id).win.close(),
    weights:(epoch,edit)=>requestWorkspace(epoch,{op:'weights22',edit}),
    check:activeWindow,state
  };
  const {describeWindow,recordWindow}=require('../shared/workspaceCommands.mjs');
  ipcMain.on('co-source-map',(e,epoch,version,field)=>{
    const v=find(e);
    if(v?.kind!=='colocation'||v.epoch!==epoch||state()?.epoch!==epoch||
       v.confirmed!==version||!v.settings?.fields.includes(field))return;
    open('mapView',undefined,{kind:'mapView',fields:[field],options:{style:'unique'}});
  });
  ipcMain.on('study-settings',(e,epoch,version,fields,options,summary)=>{
    const v=find(e);
    if(!v||v.epoch!==epoch||state()?.epoch!==epoch)return;
    if(!recordWindow(v,version,fields,options,summary,state()?.project?.activeWeights))return;
    v.savedView=v.settings;
    updateTitle(v);
  });
  function updateTitle(v){
    v.win.setTitle(studyTitle(v,labels,text())+' · '+state().name);
  }
  const homeScreen=()=>screen.getDisplayMatching(toolbar().getBounds());
  function areaFor(rect){
    return resolveScreen(rect,homeScreen(),rect?.screenOffset?screen.getAllDisplays():[]).workArea;
  }
  function bounds(v){
    const normal=v.win.getNormalBounds();
    const rect=localRect(normal,screen.getDisplayMatching(normal),homeScreen());
    return {...rect,...linkedDisplay(v),...(v.outline&&{outline:v.outline}),...(v.mapGraph?{mapGraph:v.mapGraph}:{})};
  }
  function snapshot(owner){
    return [...views.values()].filter(v=>v.savedView&&!v.win.isDestroyed()).map(v=>{
      const outlets={...v.outlets};
      for(const peer of views.values())if(peer.sourceId===v.id&&!peer.win.isDestroyed())outlets[peer.role]=bounds(peer);
      const {resumeWeights,...view}=v.savedView;
      return {...view,...(v.id===owner&&{resumeTarget:true}),rect:bounds(v),...(Object.keys(outlets).length?{outlets}:{})};
    });
  }
  function open(kind, facet, savedView, allowTiles=false, initialBounds) {
    if(kind==='conditional'&&savedView)facet=savedView.options.facet;
    if (kind === 'conditional' && !Object.hasOwn(conditional, facet)) return;
    if(kind==='timePlayer'&&!state()?.theme?.time?.groups?.length)return;
    if (!state() || state().empty || !Object.hasOwn(labels, kind) || !toolbar()) return;
    if (kind === 'spatial-open') return click(kind);
    const area = areaFor(savedView?.rect);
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
    const minWidth=Math.min(area.width,animation?385:player?412:kind==='mapOutput'?350:savedView?.rect?studyWidth(kind,680):kind==='mapView'?360:680);
    const minHeight=Math.min(area.height,animation?335:kind==='timePlayer'?210:player?350:420);
    const width = Math.min(area.width, animation?546:kind==='timePlayer'?540:player ? 500 : 1090),
      height = Math.min(area.height - 210, animation?396:kind==='preferences'?584:player?235:716);
    const win = new BrowserWindow({
      title: text()(animation?'Animation':labels[kind]) + ' · ' + state().name,
      width,
      height,
      x: area.x + Math.max(0, Math.round((area.width - width) / 2) + ((views.size % 4) - 2) * 20),
      y: area.y + 206,
      minWidth,minHeight,
      webPreferences: {
        preload: path.join(__dirname, 'study-preload.cjs'),
        contextIsolation: true,
        sandbox: true,
      },
    });
    if(initialBounds)win.setBounds({...initialBounds,x:area.x+initialBounds.x,y:area.y+initialBounds.y});
    if(savedView?.rect){
      const r=fitWindow(savedView.rect,area,minWidth,minHeight);
      win.setBounds({...r,x:area.x+r.x,y:area.y+r.y});
    }
    const v = { id: win.webContents.id, win, kind, facet, savedView, allowTiles,
      draftFields:!savedView?plotDraft(kind,[...views.values()].filter(w=>w.epoch===state().epoch)):undefined, outlets:placements(kind,savedView?.outlets), epoch: state().epoch };
    views.set(v.id, v);
    if (views.size === 1) send({ op: 'subscribe', enabled: true });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.on('close',()=>{
      const source=views.get(v.sourceId);
      if(source&&!source.win.isDestroyed()&&source.epoch===state()?.epoch){
        source.outlets[v.role]={...bounds(v),closed:true};
        update(source,state());
      }
    });
    win.on('closed', () => {
      for(const peer of views.values())if(peer.sourceId===v.id)peer.sourceId=null;
      cancel(v);
      if(v.tsneJob&&state()?.epoch===v.epoch){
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
    win.loadFile(path.join(__dirname, 'study.html'));
    return v;
  }
  function activeWindow(id){
    const v=[...views.values()].find(w=>w.epoch===state().epoch&&w.epoch+'/'+w.id===id);
    if(!v||v.win.isDestroyed()||v.busy||v.active)throw Error('The window is closed or busy');
    return v;
  }
  function requestWorkspace(epoch,message){
    if(state()?.epoch!==epoch)throw Error('Workspace changed before request from '+epoch+' to '+state()?.epoch);
    return new Promise((resolve,reject)=>{
      const request=++serial;
      pending.set(request,{v:{win:toolbar()},resolve,reject});
      send({...message,request,epoch});
    });
  }
  ipcMain.on('open-study', (e, kind, facet) => {
    if (e.sender === toolbar()?.webContents && e.senderFrame === e.sender.mainFrame) {
      const section=Object.hasOwn(menus.section,kind) && menus.section[kind];
      if(section){
        const item=Menu.getApplicationMenu()?.getMenuItemById('section-'+section);
        item?.submenu?.popup({window:toolbar()});
      }else if(Object.hasOwn(menus.space,kind)||kind==='lisa-menu'){
        const ids=kind==='lisa-menu'?lisaKinds:menus.space[kind];
        Menu.buildFromTemplate(ids.map(id=>({label:text()(labels[id]),click:()=>open(id)}))).popup({window:toolbar()});
      }else if(kind==='conditional'){
        Menu.buildFromTemplate(localize(facets())).popup({window:toolbar()});
      }
      else if (kind==='categories') open(kind,facet==='save'?'save':'edit');
      else open(kind);
    }
  });
  function infer(peer,version,action){
    const source=views.get(peer?.sourceId);
    if(!peer?.ready||!(peer.role==='significance'||peer.role==='conditionalLisa'&&action?.conditional?.conditionalWindow===true)||peer.output?.renderer!=='lisa'||!peer.output.colors||
      (peer.version??0)!==version||!source||source.epoch!==state()?.epoch||source.busy||source.active)return false;
    return require('./renderer-query.cjs')(source.win,'lisa-parent',action,120000);
  }
  ipcMain.handle('lisa-infer',(event,epoch,version,action)=>state()?.epoch===epoch&&infer(find(event),version,action));
  ipcMain.on('study-map-ready',(event,epoch,version)=>{
    const v=find(event);
    if(v?.output&&v.epoch===epoch&&(v.version??0)===version)v.ready=true;
  });
  ipcMain.on('study-map-window',(event,epoch,version,role,model,reopen)=>{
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
      const place=(v,r,min,target=area)=>{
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
  ipcMain.handle('study-query', (e, epoch, spec) => {
    const v = find(e);
    if(spec?.model==='lisa_layers'&&v&&v.epoch===epoch&&state()?.epoch===epoch&&
        (v.kind==='mapView'||v.kind==='weights22'||lisaKinds.includes(v.kind)||['lisa','neighbor'].includes(v.output?.renderer))){
      if(spec.action==='snapshot')return requestWorkspace(epoch,{op:'study',spec:{model:'map_image'}}).then(overlayShapes);
      if(spec.action==='add'||spec.action==='settings')return layerTool(spec.action);
    }
    const weights=v?.kind==='weights22' && v.epoch===epoch && state()?.epoch===epoch;
    if(spec?.model==='open_centroids'&&v&&!v.busy&&v.epoch===epoch&&state()?.epoch===epoch){
      if([...views.values()].filter(item=>item.kind!=='mapOutput').length>=16)
        throw Error('A project can restore up to 16 windows');
      const {project,theme,rows}=state();
      const draft=centroidDraft(v.kind,spec,{theme,rows,activeWeights:project?.activeWeights,
        activeEpsg:project?.layers.find(layer=>layer.active)?.epsg});
      return !!open('scmeans',draft);
    }
    if(spec?.model==='open_rate_variable_map'&&v&&!v.busy&&v.epoch===epoch&&state()?.epoch===epoch){
      if([...views.values()].filter(item=>item.kind!=='mapOutput').length>=16)
        throw Error('A project can restore up to 16 windows');
      const view=rateVariableMap(v.kind,spec,state().theme);
      return !!open(view.kind,undefined,view);
    }
    if(weights&&!v.busy&&spec?.model==='open_connectivity'){
      if([...views.values()].filter(item=>item.kind!=='mapOutput').length>=16)
        throw Error('A project can restore up to 16 windows');
      const view=connectivityWindow(spec,state().project?.weightNames);
      return !!open('weights22',undefined,view);
    }
    if(weights&&!v.busy&&spec?.model==='weights_removal'){
      v.busy=true;
      return weightsRemoval({...spec,epoch},{...matrixHost,owner:epoch+'/'+v.id}).finally(()=>{v.busy=false});
    }
    if(spec?.model==='weights_edit'&&spec.edit?.action==='remove')throw Error('Review weights removal first.');
    if(spec?.model==='save_study_selection'&&v&&!v.busy&&v.epoch===epoch&&state()?.epoch===epoch&&
       (['matrix','bubble','3d','pcp','conditional','cartogram','neighborMatch','categories','mapView','HISTOGRAM'].includes(v.kind)||
        v.role==='conditionalLisa'||Object.hasOwn(rateTools,v.kind)||
        (v.kind==='mapOutput'&&v.ready&&(v.role==='outline'||v.output?.renderer==='neighbor')))){
      return studySelectionEdit(spec,state().project?.activeWeights).then(variable=>saveConnectivity(epoch,variable));
    }
    if(weights&&!v.busy&&spec?.model==='save_connectivity'&&spec.name&&spec.name===v.savedView?.options?.weightsName){
      return connectivityEdit(spec.name,spec.options,options=>requestWorkspace(epoch,{op:'study',spec:{model:'weights22',options}}))
        .then(variable=>saveConnectivity(epoch,variable));
    }
    if(weights&&!v.busy&&spec?.model==='weights_id'&&!v.savedView?.options?.weightsName)
      return saveConnectivity(epoch,weightsId(spec.field),{...spec.draft,owner:v.id});
    if(weights && !v.busy && spec?.model==='weights_field') return saveMds(epoch,spec);
    const category=v?.kind==='categories' && v.epoch===epoch && state()?.epoch===epoch;
    if (spec?.model==='open_weights' && ['regression','quantileLocal','quantileMulti','azp','maxp','validity22',...regionKinds].includes(v?.kind) && !v.busy &&
        v.epoch===epoch && state()?.epoch===epoch) return !!open('weights22');
    if (spec?.model==='save_regression' && v?.kind==='regression' && v.settings?.options?.classic &&
        !v.busy && v.epoch===epoch && state()?.epoch===epoch) return saveMds(epoch,spec);
    if (spec?.model==='save_lisa' && lisaKinds.includes(v?.kind) &&
        (!spec.resultView||spec.resultView.kind===v.kind)&&
        !v.busy && v.epoch===epoch && state()?.epoch===epoch) return saveMds(epoch,spec,spec.resultView);
    if (v?.role==='localScatter' && v.output?.moran && v.ready && !v.busy && v.epoch===epoch && state()?.epoch===epoch) {
      if(spec?.model==='save_moran')return saveMds(epoch,spec);
      if(spec?.model==='plot_selection')return tableTool('indicator');
    }
    if (spec?.model==='save_moran' && ['moran','moranDiff','moranBi','moranEB'].includes(v?.settings?.kind??v?.kind) &&
        !v.busy && v.epoch===epoch && state()?.epoch===epoch) return saveMds(epoch,spec);
    if (spec?.model==='plot_selection' && v?.role==='significance' && v.output?.renderer==='lisa' &&
        v.ready && !v.busy && v.epoch===epoch && state()?.epoch===epoch) return tableTool('indicator');
    if (spec?.model==='plot_selection' && [...lisaKinds,'weights22','mds','tsne','cartogram','HISTOGRAM','box','SCATTER','bubble','pcp','3d','conditional','moran','moranBi','moranDiff','moranEB'].includes(v?.kind) &&
        !v.busy && v.epoch===epoch && state()?.epoch===epoch) return tableTool('indicator');
    if (category && !v.busy && spec?.model==='save_category_preview') return saveMds(epoch,spec);
    if (category && !v.busy && spec?.model==='save_categories') return saveCategories(epoch,spec.categories);
    if (['neighborMatch','mapView'].includes(v?.kind)&&!v.busy&&v.epoch===epoch&&state()?.epoch===epoch){
      if(spec?.model==='shape_dialog')return tableTool(require('../shared/geometry-outputs.cjs').shapePreset(epoch,spec));
      if(spec?.model==='shape_fields')return saveMds(epoch,spec);
    }
    if (v && Object.hasOwn(geometry,v.kind) && !v.busy && v.epoch===epoch && state()?.epoch===epoch) {
      if(spec?.model==='save_shape' && (v.kind==='centers' ? ['mean','centroid'].includes(spec.method) :
          v.kind==='thiessen' && spec.method==='thiessen')) return saveShape(epoch,spec);
      if(spec?.model==='shape_fields' && v.kind!=='tree') return saveMds(epoch,spec);
    }
    if (spec?.model==='save_multivariate' && ['bubble','pcp','conditional'].includes(v?.kind) && !v.busy &&
        v.epoch===epoch && state()?.epoch===epoch) return saveMds(epoch,spec);
    if(spec?.model==='save_reference_rate'&&v&&!v.busy&&v.epoch===epoch&&state()?.epoch===epoch)
      return saveMds(epoch,referenceEdit(v,spec));
    if (spec?.model==='save_rates' && v && Object.hasOwn(rateTools,v.kind) && !v.busy &&
        v.epoch===epoch && state()?.epoch===epoch) return saveMds(epoch,spec);
    if (spec?.model==='save_mds' && ['match22','validity22','heat30','dbscan30','hdbscan30','mds','tsne','ward','kmeans','kmedians','pam','spectral','scmeans','makespatial','schc','skater','redcap','azp','maxp'].includes(v?.kind) && !v.busy &&
        v.epoch===epoch && state()?.epoch===epoch){
      if(['mds','tsne'].includes(v.kind)&&spec.resultView?.kind===v.kind)
        return saveMds(epoch,spec,{...spec.resultView,owner:v.id});
      if(spec.resultView&&(spec.resultView.kind!=='clusterMap'||spec.resultView.method!==v.kind))throw Error('Invalid cluster map');
      return saveMds(epoch,spec,spec.resultView);
    }
    if (((spec?.model==='save_map_classes' && v?.kind==='mapView') ||
         (spec?.model==='save_colocation' && v?.kind==='colocation') ||
         (spec?.model==='save_cartogram' && v?.kind==='cartogram')) && !v.busy &&
        v.epoch===epoch && state()?.epoch===epoch) return saveMds(epoch,spec);
    if (spec?.model==='save_pca' && v?.kind==='pca' && !v.busy &&
        v.epoch===epoch && state()?.epoch===epoch)
      return savePca(epoch,spec);
    if (
      !v ||
      state()?.epoch !== epoch ||
      (!(['timeEditor','timePlayer'].includes(v.kind) && ['time_edit','time_table','time_page'].includes(spec?.model)) &&
        !(weights && spec?.model==='weights_edit') &&
        !(['mds','tsne'].includes(v.kind)&&v.epoch===epoch&&spec?.model==='weights_edit'&&
          spec.edit?.action==='create'&&['distance','advanced'].includes(spec.edit.kind)&&spec.edit.params?.embedding) &&
        !(['neighborMatch','mds','tsne'].includes(v.kind) && spec?.model==='weights_edit' && spec.edit?.action==='create' && spec.edit?.kind==='gal') &&
        !(lisaKinds.includes(v.kind)&&spec?.model==='lisa_text_axis') &&
        !((lisaKinds.includes(v.kind)||['mds','pca'].includes(v.kind)) && spec?.model==='category_preview') &&
        !((v.role==='conditionalLisa'||Object.hasOwn(rateTools,v.kind)||['cartogram','mapView','HISTOGRAM'].includes(v.kind)) && (spec?.model==='category_preview'||(spec?.model==='category_edit'&&spec.edit?.action==='store'))) &&
        !(category && ['category_preview','category_edit','category_sources'].includes(spec?.model)) &&
        !['pairs','weights22','ols', 'lag', 'error', 'slx', 'tsls', 'gm_lag', ...Object.keys(require('../shared/gmm.json')), ...Object.keys(require('../shared/advanced-regression.json')), 'kmeans', 'kmedians', 'ward', 'lowess', 'averages', 'scatter', 'matrix', 'data', 'distribution', 'multivariate', 'geometry', 'statmap', 'spatial_tool', 'cluster_tool'].includes(spec?.model))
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
      if(spec.job&&!result?.iteration)v.tsneJob=null;
      return result;
    }).finally(() => {
      v[task] = false;
    });
  });
  ipcMain.on('study-brush', (e, epoch, b) => {
    const v = find(e);
    if (
      !v ||
      epoch !== state()?.epoch ||
      !b ||
      !Array.isArray(b.slots) ||
      b.slots.length > state().rows ||
      !['start', 'preview', 'finish', 'cancel', 'select'].includes(b.phase)
    )
      return;
    v.active = ['start', 'preview'].includes(b.phase);
    send({ op: 'brush', epoch, brush: { ...b, owner: v.id } });
  });
  const identity=s=>s;
  const text=()=>language()==='zh'?plotZh:identity;
  function localize(items){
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
  function items(cmds) {
    return Object.entries(cmds).map(([id, label]) =>
      id === 'conditional' ? { id, label, submenu: facets() } : { id, label, click: () => open(id) }
    );
  }
  let menuState;
  function menu(empty=false,demo=false) {
    menuState={empty,demo};
    const tool = (label, id) => ({label, id:'table-'+id, click:()=>tableTool(id)});
    const preferences={id:'preferences',label:'Preferences…',accelerator:'CmdOrCtrl+,',click:()=>open('preferences')};
    const sep=()=>({type:'separator'});
    const legacy=section=>menus.legacy[section].map(({id,label,entry,accelerator,kind,facet})=>({
      id,label,accelerator,click:()=>entry==='project'?openProject():entry?toolbar()?.webContents.send('connect-source',entry):open(kind,facet)
    }));
    const mapItem=({id,label,children,kind,facet})=>children?
      {id,label,submenu:children.map(mapItem)}:{id,label,click:()=>open(kind,facet)};
    const template = [
      ...(process.platform === 'darwin' ? [{ role: 'appMenu',submenu:[
        {role:'about'},sep(),preferences,sep(),{role:'services'},sep(),
        {role:'hide'},{role:'hideOthers'},{role:'unhide'},sep(),{role:'quit'}
      ] }] : []),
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
        ...Object.entries(require('../shared/tableMenu.json')).filter(([id])=>id!=='rename')
          .map(([id,label])=>tool(label,id)),
        {type:'separator'}, tool('Format Variable…','format'), tool('Save Selected As Layer…','subset'),
        tool('Columns…','columns'), tool('SQL Editor','sql'),
      ] },
      { label: 'Map', submenu: [
        ...classicMaps.menuFor(state()?.theme?.profiles).map(mapItem),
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
            const error = await shell.openPath(path.resolve(__dirname, '../../dist/classroom.html'));
            if (error) dialog.showErrorBox('Cannot open classroom exercises',error);
          },
        }],
      },
    ];
    if(!empty&&!demo){
      const file=template.find(item=>item.label==='File');
      for(const item of file.submenu)if(['New From Recent','New','Open Project','Open','Sample Data'].includes(item.label))item.enabled=false;
    }
    if(empty){
      for(const item of template){
        if(item.label==='File'){
          for(const entry of item.submenu)if(!['New From Recent','New','Open Project','Open','Sample Data'].includes(entry.label))entry.enabled=false;
        }else if(item.label==='Tools'){
          for(const entry of item.submenu){
            if(entry.label==='Shape'){
              for(const action of entry.submenu)action.enabled=action.id==='table-grid';
            }else entry.enabled=false;
          }
        }else if(!item.role&&item.label!=='Help')item.enabled=false;
        if(item.role==='appMenu')preferences.enabled=false;
      }
    }
    // Resolve availability before translating labels. Toolbar popups use IDs.
    for(const item of template)if(item.label&&!item.id)item.id='section-'+item.label;
    const appMenu=Menu.buildFromTemplate(localize(template));
    const edit=appMenu.getMenuItemById('edit-menu').submenu;
    if(!empty)localize([...legacy('Edit'),sep()]).forEach((item,i)=>edit.insert(i,new MenuItem(item)));
    appMenu.getMenuItemById('timePlayer').enabled=!!state()?.theme?.time?.groups?.length;
    Menu.setApplicationMenu(appMenu);
  }
  return {
    views, snapshot,
    refreshLanguage(){
      if(menuState)menu(menuState.empty,menuState.demo);
      for(const v of views.values())if(!v.win.isDestroyed())updateTitle(v);
    },
    updateTime(ready){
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
      time:(epoch,edit)=>requestWorkspace(epoch,{op:'time',edit}),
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
      lisaMap:args=>require('./renderer-query.cjs')(activeWindow(args.id).win,'lisa-map',args),
      show(view,id,allowTiles,lisaRun,movieRevision,moviePlay){
        const v=id?activeWindow(id):open(view.kind,undefined,view,allowTiles);
        if(!v)throw Error('Could not open study');
        if(!id&&view.kind==='weights22')v.connectivityView=true;
        v.lisaRun=lisaRun;
        v.movieRevision=movieRevision;
        v.moviePlay=moviePlay;
        if(id){
          for(const peer of views.values())if(peer.sourceId===v.id){
            v.outlets[peer.role]=bounds(peer);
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
    },
    open,
    mapImage(epoch,win) {
      return new Promise((resolve,reject)=>{
        const request=++serial;
        pending.set(request,{v:{win},resolve,reject});
        send({op:'study',request,epoch,spec:{model:'map_image'}});
      });
    },
    tableWeights(epoch,options,win){
      return new Promise((resolve,reject)=>{
        const request=++serial;
        pending.set(request,{v:{win},resolve,reject});
        send({op:'study',request,epoch,spec:{model:'weights22',options}});
      });
    },
    tableRates(epoch,settings,win) {
      const spec=calculatorSpec(settings);
      return new Promise((resolve,reject)=>{
        const request=++serial;
        pending.set(request,{v:{win},resolve,reject});
        send({op:'study',request,epoch,spec});
      });
    },
    menu,
    publish(s) {
      for (const v of views.values()) {
        if (s.epoch !== v.epoch) {
          v.win.destroy();
          continue;
        }
        update(v, s);
      }
    },
    result(m) {
      const job = pending.get(m.request);
      if (!job) return;
      pending.delete(m.request);
      if(m.error)job.reject(Error(m.error));
      else if(m.epoch!==state()?.epoch)job.reject(Error('Workspace changed before reply '+m.request+' from '+m.epoch+' to '+state()?.epoch));
      else if(job.v.win.isDestroyed())job.reject(Error('Window closed before reply '+m.request));
      else job.resolve(m.result);
    },
  };
};
