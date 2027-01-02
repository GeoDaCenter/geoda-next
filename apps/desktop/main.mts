import assert from 'node:assert/strict';
import { spawn, execFile } from 'node:child_process';
import type {ChildProcessByStdio} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline';
import type {Readable,Writable} from 'node:stream';
import {promisify} from 'node:util';
import { app, BrowserWindow, ipcMain, screen, dialog, session, nativeTheme, Menu, nativeImage, clipboard } from 'electron';
import type {IpcMainEvent,IpcMainInvokeEvent} from 'electron';
import {baseMenu,baseChoice} from '../shared/baseMenu.ts';
import baseStyles from '../shared/baseStyles.json' with {type:'json'};
import {shapes,mapTools,rateTools,popupTemplate} from '../shared/brush-menu.ts';
import categoryMethods from '../shared/category-labels.json' with {type:'json'};
import {readDatabase} from '../shared/database-reader.mts';
import {createTable as createDatabaseTable} from '../shared/database-writer.mts';
import {errorMessage} from '../shared/errorMessage.ts';
import * as fileTypes from '../shared/file-formats.ts';
import {isRecord,isInteger,safeInteger,oneOf} from '../shared/guards.ts';
import {layerViews} from '../shared/layer-views.ts';
import type {ViewArchive,WindowRecipe} from '../shared/layer-views.ts';
import {companions} from '../shared/legacy-files.ts';
import {pairKinds} from '../shared/pairViews.ts';
import {isLanguage} from '../shared/languages.ts';
import {plotText} from '../shared/translations.ts';
import practiceFiles from '../shared/practice.json' with {type:'json'};
import {projectFiles,details as projectDetails,projectName} from '../shared/project-files.ts';
import type {calculatorSpec} from '../shared/rateCalculations.ts';
import {recentFiles} from '../shared/recent-files.ts';
import samples from '../shared/samples.json' with {type:'json'};
import {otherAreas} from '../shared/screen-rect.ts';
import type {SqlRequest} from '../shared/sql-client.ts';
import {resultViews,localMaps,editViews,viewFields,restoreLayout} from '../shared/view-state.ts';
import {cycles as lessonCycles} from '../shared/visit.ts';
import type {Row} from '../shared/workspace-host.ts';
import * as csvTranscoding from './csv-transcoding.mts';
import {database} from './database.mts';
import {selectedProject} from './legacy-files.mts';
import {serve,type DesktopState} from './mapMcp.mts';
import * as projectTarget from './project-target.mts';
import {localSource,checkSource} from './recent-sources.mts';
import {rendererQuery} from './renderer-query.mts';
import {smokeSteps} from './smoke-steps.mts';
import {derivedMethod} from '../shared/classicMaps.ts';
import {studies as createStudies} from './studies.mts';
import { createTable } from './table-window.mts';

type Sender=IpcMainEvent|IpcMainInvokeEvent;
export type Active=DesktopState&{
  theme:{x:string;y:string;legend:Array<{color:string;count:number;ranks?:{first:number;last:number}}>};
  project:{pointLayer?:boolean;neighbors?:boolean};
  name:string;x:string;y:string;legendCounts?:number[];selected:number;rev:string|number;
  seq:number;calls:number;slope?:number;pageFlags?:unknown;undo?:boolean;
};
type Empty={empty:true;epoch:string;showLayers:true;rows:0;selected:0}&{
  [K in Exclude<keyof Active,'empty'|'epoch'|'rows'|'selected'>]?:never
};
type Snapshot=Active|Empty;
type Mode=boolean|'overlay';
type Source=Awaited<ReturnType<typeof localSource>>|null|undefined;
type Response<T=void>={resolve:(value:T)=>void;reject:(error:Error)=>void};
type Staged=ReturnType<typeof sql.stageProject>;
type Study={kind:string;win:BrowserWindow;epoch:string;role?:string};
function connectEntry(entry:Entry|string|boolean|undefined){
  return typeof entry==='object'?entry:undefined;
}
type Entry=Row&{overlay?:boolean;database?:Row&{add?:Mode;name:string};layer?:string};
type PanelArgs=Row&{index?:number;theme?:Active['theme'];entry?:Entry|string|boolean;state?:Snapshot};
type ExportRequest={bytes:unknown;name:string;extension:string;epoch:string;rev?:number|string};
type Csv={file:string;add:Mode;source:Source;stamp?:string;bytes?:Uint8Array<ArrayBuffer>;
  book?:Awaited<ReturnType<typeof sql.tableFile>>;busy?:boolean;converted?:string|null;dbf?:unknown};
function active(){
  if(!latest||latest.empty)throw Error('Open a dataset first.');
  return latest;
}
const sustained = !app.isPackaged && process.argv.includes('--sustained');
if (sustained) console.log('ROOTPID', process.pid);
const link = !app.isPackaged && process.argv.includes('--link-test');
const bench = !app.isPackaged && process.argv.includes('--benchmark'),
  smoke = process.argv.includes('--smoke');
if ((bench || (sustained && process.env.GEODA_MULTI === '1')) && process.env.GEODA_ALLOW_24_WINDOWS !== '1') {
  console.error('Multi-window run deferred. Requires GEODA_ALLOW_24_WINDOWS=1.');
  app.exit(2);
}
// Keep the benchmark's 24-window geometry independent of the interactive controls.
const fullToolbar=!bench&&!smoke&&!sustained;
const panelHeight = sustained ? 92 : 0;
function drawingArea() {
  const { x, y, width, height } = screen.getPrimaryDisplay().workArea;
  return { x, y: y + panelHeight, width, height: height - panelHeight };
}
const out =
  ((bench || smoke || link || sustained) && process.env.GEODA_TRIAL) ||
  (bench || smoke || link || sustained
    ? fs.mkdtempSync(path.join(tmpdir(), 'geoda-next-'))
    : app.getPath('userData'));
app.setPath('userData', path.join(out, 'profile'));
let win:BrowserWindow,
  child:ChildProcessByStdio<Writable,Readable,null>|undefined,
  closing = false,
  tested = false,
  opened = 0;
const states: Array<{rev:number;selectionRev:string|number;selected:number;calls:number;rows:number}> = [],
  commits: [number,number][] = [];
function fail(e:unknown) {
  console.error('FAIL', e);
  if (child?.stdin.writable) child.stdin.end('EXIT\n');
  app.exit(1);
}
process.on('unhandledRejection', fail);
process.on('uncaughtException', fail);
app.on('child-process-gone', (_, info) => fail(info.reason));
let mapMcp:ReturnType<typeof serve>|undefined;
let emptyEpoch=0;
let sampleRequest:Response<string>|null;
const demoSession=link||process.argv.includes('--demo');
function showEmpty(){
  for(const kind of panels.keys())dismissPanel(kind);
  latest={empty:true,epoch:String(emptyEpoch),showLayers:true,rows:0,selected:0};
  studies.menu(true);
  win.webContents.send('stats',latest);
}
function closeProject(){
  if(latest?.empty||closing||loading||pendingCsv||projectSave||pendingEdit||pendingAnalysis||savingExport)return;
  emptyEpoch=Number(latest.epoch)+1;
  const previous=child;
  child=undefined;
  previous?.stdin.end('EXIT\n');
  sql.close();
  studies.reset();
  if(table&&!table.isDestroyed())table.destroy();
  finishImport();
  layerWindows.open(latest.project,[]);
  showEmpty();
}
function addMapLayer(name?:string,entry?:Entry){
  if(!latest?.project||latest.project.layers.length>=20||closing||loading||pendingCsv||pendingEdit||pendingAnalysis||sampleRequest)
    throw Error('Cannot add a layer right now.');
  if(!name){
    panel('connect',{entry:{...entry,overlay:true}});
    return;
  }
  if(!Object.hasOwn(samples,name))throw Error('Unknown sample');
  return new Promise<string>((resolve,reject)=>{
    sampleRequest={resolve,reject};
    openFile(path.resolve(__dirname,'../../assets/demo',name+'.geojson'),undefined,'overlay');
  });
}
function openSampleFromTool(name:string){
  if(!latest.empty||loading||pendingCsv||sampleRequest||!Object.hasOwn(samples,name))
    throw Error('Choose a bundled sample in an empty workspace');
  return new Promise<string>((resolve,reject)=>{
    sampleRequest={resolve,reject};
    openFile(path.resolve(__dirname,'../../assets/demo',name+'.geojson'));
  });
}
let table:BrowserWindow|undefined,
  latest:Snapshot,
  loading = false;
const send = (cmd:Row) => {
  if (!closing && child?.stdin.writable) child?.stdin.write(JSON.stringify(cmd) + '\n');
};
// Only the main renderer owns native chrome. The other windows subscribe
// to profile changes and use the same resolved color scheme.
let profileAlpha:number[]|undefined;
ipcMain.on('map-alpha',(event,value:unknown)=>{
  if(!fullToolbar||event.sender!==win?.webContents||event.senderFrame!==event.sender.mainFrame||
    !Array.isArray(value)||value.length!==2||!Array.from(value).every(n=>Number.isInteger(n)&&n>=0&&n<=255))return;
  profileAlpha=value;
  send({op:'mapalpha',value});
});
let profileDigits:number|null|undefined;
ipcMain.on('table-digits',(event,value:unknown)=>{
  if(event.sender===win?.webContents&&event.senderFrame===event.sender.mainFrame&&
    (value===null||isInteger(value)&&value>=0&&value<=15))profileDigits=value;
});
let menuLanguage='en';
const ui=(label:string)=>plotText(menuLanguage)(label);
function nativeMapLabels(){
  if(menuLanguage==='en'||menuLanguage==='zh')return null;
  return {layers:ui('Layers'),selected:ui('Selected'),undo:ui('Undo'),invert:ui('Invert'),clear:ui('Clear'),
    command:ui('Command + drag to pan'),ctrl:ui('Ctrl + drag to pan')};
}
ipcMain.on('map-language',(event,language:unknown)=>{
  if(fullToolbar&&event.sender===win?.webContents&&event.senderFrame===event.sender.mainFrame&&
    isLanguage(language)&&menuLanguage!==language){
    menuLanguage=language;
    studies.refreshLanguage();
    for(const p of panels.values())if(!p.window.isDestroyed())p.window.setTitle(ui(p.title));
    send({op:'maplanguage',zh:language==='zh',labels:nativeMapLabels()});
  }
});
ipcMain.on('appearance',(event,choice:unknown)=>{
  if(!fullToolbar||event.sender!==win?.webContents||event.senderFrame!==event.sender.mainFrame||
     !oneOf(choice,['system','dark','light']))return;
  if(nativeTheme.themeSource!==choice)nativeTheme.themeSource=choice;
});
nativeTheme.on('updated',()=>{
  if(fullToolbar)send({op:'appearance',dark:nativeTheme.shouldUseDarkColors});
});
const sql = database(send, () => latest);
function fromTable(event:Sender, epoch:unknown) {
  return !closing && latest?.epoch === epoch && event.sender === table?.webContents &&
    event.senderFrame === event.sender.mainFrame;
}
function fromGrid(event:Sender,epoch:unknown){
  return latest?.empty&&epoch===latest.epoch&&!loading&&fromPanel(event,'grid');
}
async function gridOutput(spec:Row){
  const input=JSON.stringify({shape:spec.shape,epsg:spec.epsg,name:spec.name});
  if(Buffer.byteLength(input)>4096)throw Error('Invalid grid definition.');
  const executable=path.resolve(__dirname,'../../target/release/geoda-winit');
  const run=promisify(execFile);
  const {stdout}=await run(executable,['--grid-output',input],{maxBuffer:128*1024*1024,timeout:60000});
  const output:unknown=JSON.parse(stdout);
  if(isRecord(output)&&typeof output.error==='string')throw Error(output.error);
  return output;
}
let savingExport=false;
ipcMain.on('map-frame',(event,epoch:string,source:unknown,camera:unknown,bounds:unknown,bytes:unknown)=>{
  if(!fromToolbar(event)||loading||epoch!==latest.epoch||!latest.project?.background||
      !latest.project.mapExtent||latest.project.baseMap?.source!==source||
      JSON.stringify(camera)!==JSON.stringify(latest.project.camera)||
      !Array.isArray(bounds)||bounds.length!==4||!bounds.every(Number.isFinite)||
      !(bytes instanceof Uint8Array)||bytes.length<32||bytes.length>8*1024*1024)return;
  const png=Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(png.readUInt32BE(16)>3072||png.readUInt32BE(20)>3072)return;
  send({op:'mapframe',epoch,source,camera,bounds,png:png.toString('hex')});
});
const pngPlots=new Set(['categories','cartogram','mapView',...localMaps,...Object.keys(rateTools),...pairKinds,'HISTOGRAM','box','SCATTER','matrix','bubble','3d','pcp','conditional','mds','tsne','kmeans','kmedians','ward','pam','spectral','dbscan30','hdbscan30','scmeans','makespatial','schc','skater','redcap','azp','maxp','match22','validity22','moran','moranBi','moranDiff','moranEB']);
ipcMain.handle('copy-map-image',(event,bytes:unknown)=>{
  const view=studies.views.get(event.sender.id);
  const active=view&&(view.kind==='mapView'||view?.kind==='weights22'||pngPlots.has(view?.kind??'')||view?.kind==='cartogram'||localMaps.includes(view?.kind??'')||view?.kind==='neighborMatch'||['lisa','neighbor'].includes(view?.output?.renderer??''))&&view.epoch===latest?.epoch&&!view.win.isDestroyed()&&
    view.win.isFocused()&&event.senderFrame===event.sender.mainFrame;
  if(!(active||fromToolbar(event)&&win.isFocused()||fromPanel(event,'legend'))||!(bytes instanceof Uint8Array)||bytes.length<33||bytes.length>96*1024*1024)
    throw Error('Activate the map window to copy an image.');
  const png=Buffer.from(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(png.readUInt32BE(0)!==0x89504e47||png.readUInt32BE(16)*png.readUInt32BE(20)>25000000)
    throw Error('Expected a PNG of at most 25 megapixels.');
  const image=nativeImage.createFromBuffer(png);
  if(image.isEmpty())throw Error('The PNG cannot be copied.');
  clipboard.writeImage(image);
});
ipcMain.handle('map-image', (event,epoch:string)=>{
  if(!fromToolbar(event) || epoch!==latest?.epoch || loading)throw Error('The map has changed.');
  return studies.mapImage(epoch,win);
});
ipcMain.handle('map-export',(event,options:ExportRequest)=>saveExport(event,options,true));
ipcMain.handle('table-project-copy',async(event,{epoch,rev,spec}:{epoch:string;rev:string;spec:Row})=>{
  const standalone=fromGrid(event,epoch);
  const valid=()=>(standalone?fromGrid(event,epoch):fromTable(event,epoch))&&!loading&&!closing&&(!spec.selectedOnly||rev===latest.rev);
  if(spec?.model!=='export_project'||!valid())throw Error('Selection or dataset changed. Try again.');
  const text=standalone?await gridOutput(spec):await studies.automation.query(epoch,spec);
  if(!valid())throw Error('Selection or dataset changed. Try again.');
  const tmp=sql.stageProject();
  try{
    const target=tmp.target+'.gda';
    if(typeof text!=='string')throw Error('Invalid project response.');
    await fs.promises.writeFile(tmp.target,text,{flag:'wx',mode:0o600});
    await sql.project(tmp.target,target,true,[]);
    if(!valid())throw Error('Selection or dataset changed. Try again.');
    if((await fs.promises.stat(target)).size>96*1024*1024)throw Error('Export exceeds 96 MiB.');
    return await fs.promises.readFile(target);
  }finally{await tmp.cleanup()}
});
ipcMain.handle('table-export',(event,options:ExportRequest)=>{
  if(fromGrid(event,options.epoch)){
    const {window:win,epoch}=panels.get('grid')!;
    return saveExport(event,options,false,{win,epoch,kind:'grid'});
  }
  return saveExport(event,options,false);
});
ipcMain.handle('classification-export',(event,options:ExportRequest)=>{
  const view=studies.views.get(event.sender.id);
  if(view?.kind!=='categories'||options?.extension!=='gda'||!(options.bytes instanceof Uint8Array)||
     options.bytes.byteLength>2*1024*1024)throw Error('Save a classification from the Category Editor.');
  return saveExport(event,options,false,view);
});
const textReport=(view?:Study|null)=>['averagesReport','regressionReport','validationReport'].includes(view?.role??'')||['validity22','regression','pca','tsne','kmeans','kmedians','pam','spectral','ward','dbscan30','hdbscan30','scmeans','makespatial','schc','skater','redcap','azp','maxp'].includes(view?.kind??'');
ipcMain.handle('study-report',(event,options:ExportRequest)=>{
  const view=studies.views.get(event.sender.id);
  if(!textReport(view)||options?.extension!=='txt')
    throw Error('Save text from a report window.');
  return saveExport(event,options,false,view);
});
const timeExtensions=['csv','gal','dbf','ods','arrow','parquet','sqlite','zip'];
const encodeTime=(epoch:string,params:Row)=>sql.invoke({epoch,op:'tools',request:{...params,op:'timeFile'}});
ipcMain.handle('time-encode',(event,{epoch,params}:{epoch:string;params:Row})=>{
  const view=studies.views.get(event.sender.id);
  if(!view||!['timeEditor','averages'].includes(view?.kind??'')||view.epoch!==epoch||event.senderFrame!==event.sender.mainFrame||loading)
    throw Error('Inactive Time Editor.');
  return encodeTime(epoch,params);
});
ipcMain.handle('time-export',(event,options:ExportRequest)=>{
  const view=studies.views.get(event.sender.id);
  if(!view||!['timeEditor','averages'].includes(view?.kind??'')||!timeExtensions.includes(options?.extension))
    throw Error('Save space-time tables from the Time Editor.');
  return saveExport(event,options,false,view);
});
ipcMain.handle('pair-export',(event,options:ExportRequest)=>{
  const view=studies.views.get(event.sender.id);
  if(!pairKinds.includes(view?.kind??'')||options?.extension!=='csv')
    throw Error('Save CSV from a distance plot.');
  return saveExport(event,options,false,view);
});
ipcMain.handle('plot-export',(event,options:ExportRequest)=>{
  const view=studies.views.get(event.sender.id);
  if(view?.kind==='weights22'&&view.savedView?.options?.connectivity==='histogram'&&
     ['png','svg','bmp'].includes(options?.extension))return saveExport(event,options,true,view);
  if(['mapView','cartogram'].includes(view?.kind??'')&&['bmp','svg'].includes(options?.extension))return saveExport(event,options,true,view);
  if(['matrix','bubble','pcp','conditional'].includes(view?.kind??'')&&options?.extension==='bmp')return saveExport(event,options,true,view);
  if(!pngPlots.has(view?.kind??'')||options?.extension!=='png')
    throw Error('Save a PNG from a plot window.');
  return saveExport(event,options,true,view);
});
ipcMain.handle('lisa-export',(event,options:ExportRequest)=>{
  const view=studies.views.get(event.sender.id);
  if(!(localMaps.includes(view?.kind??'')||view?.kind==='neighborMatch'||['lisa','neighbor'].includes(view?.output?.renderer??''))||!['png','bmp','svg'].includes(options?.extension))throw Error('Choose a LISA image format.');
  return saveExport(event,options,true,view);
});
ipcMain.handle('shape-export',(event,options:ExportRequest)=>{
  const view=studies.views.get(event.sender.id);
  if(!view||!derivedMethod(view)||options?.extension!=='zip')
    throw Error('Save a Shapefile from Shape Centers or Thiessen Polygons.');
  return saveExport(event,options,false,view);
});
async function saveExport(event:Sender,{bytes,name,extension,epoch,rev}:ExportRequest,image:boolean,shape:Study|null=null){
  const valid=()=>!loading && (!['timeEditor','averages'].includes(shape?.kind??'')||latest?.rev===rev) && (shape ?
    !closing && latest?.epoch===epoch && shape.epoch===epoch && !shape.win.isDestroyed() &&
      shape.win.webContents===event.sender && event.senderFrame===event.sender.mainFrame :
    image ? (fromToolbar(event)||fromPanel(event,'image'))&&latest?.epoch===epoch :
    fromTable(event,epoch) && (rev==null || latest.rev===rev));
  if (!valid() || savingExport) throw Error('Refresh the selection or finish the active export.');
  const types=!image&&textReport(shape)?['txt']:['timeEditor','averages'].includes(shape?.kind??'')?timeExtensions:image?['png','svg','bmp']:shape?.kind==='categories'?['gda']:['geojson','csv','zip','gpkg','dbf','gml','gda','parquet','arrow','kml','ods','sqlite'];
  if (!types.includes(extension) ||
      typeof name!=='string' || !name.trim() || name.startsWith('.') ||
      Buffer.byteLength(name)>200 || /[\x00-\x1f\x7f/\\:]/.test(name) ||
      !(bytes instanceof Uint8Array) || bytes.length<1 || bytes.length>96*1024*1024)
    throw Error('Invalid export request.');
  savingExport=true;
  try {
    // Paths come exclusively from the native dialog. Exclusive creation also
    // protects the source dataset, existing exports and symbolic links.
    const {canceled,filePath}=await dialog.showSaveDialog(shape?shape.win:image?win:table!,{
      title:ui('Save a new file'),defaultPath:name+'.'+extension,
      filters:[{name:extension.toUpperCase(),extensions:[extension]}],
    });
    if(canceled || !filePath) return 'Canceled';
    if(!valid()) throw Error('Selection or dataset changed. Try again.');
    if(path.extname(filePath).toLowerCase()!=='.'+extension) throw Error('Choose a .'+extension+' file.');
    try {
      await fs.promises.writeFile(filePath,bytes,{flag:'wx',mode:0o600});
    } catch(e) {
      if (isRecord(e)&&e.code==='EEXIST') throw Error('File exists. Choose a new name to keep the original.');
      throw e;
    }
    return 'Saved '+path.basename(filePath);
  } finally {savingExport=false;}
}
ipcMain.handle('table-selection-filter',(event,{epoch,base,options}:{epoch:string;base:string;options:Row})=>{
  if(!fromTable(event,epoch)||loading)throw Error('The active layer changed.');
  return studies.automation.selectionFilter({epoch,base,options});
});
ipcMain.handle('table-calculator',(event,{epoch,options}:{epoch:string;options:Row})=>{
  if(!fromTable(event,epoch)||loading)throw Error('The active layer changed.');
  return studies.automation.query(epoch,{model:'calculator',options});
});
ipcMain.handle('table-shape-output',(event,{epoch,shape,epsg}:{epoch:string;shape:unknown;epsg:number})=>{
  if(fromGrid(event,epoch))return gridOutput({shape,epsg});
  if(!fromTable(event,epoch)||loading)throw Error('The active layer changed.');
  return studies.automation.query(epoch,{model:'shape_output',shape,epsg});
});
ipcMain.handle('table-text-column',(event,{epoch,field}:{epoch:string;field:string})=>{
  if(!fromTable(event,epoch)||loading)throw Error('The active layer changed.');
  return studies.automation.query(epoch,{model:'text_column',x:[field]});
});
ipcMain.handle('table-conversion',(event,{epoch,options}:{epoch:string;options:Row})=>{
  if(!fromTable(event,epoch)||loading)throw Error('The active layer changed.');
  return studies.automation.query(epoch,{model:'conversion_preview',options});
});
ipcMain.handle('table-dependencies',(event,epoch:string)=>{
  if(!fromTable(event,epoch))throw Error('The active layer changed.');
  return studies.snapshot().map(v=>({kind:v.kind,fields:viewFields(v)}));
});
const layerWindows=layerViews();
let openingLayer:Mode=false;
let pendingEdit:(Partial<Response>&{views?:WindowRecipe[]|null;epoch?:string})|null;
ipcMain.handle('table-apply', (event,{epoch, ...edit}:Row&{epoch:string}) =>
  applyEdit(epoch, edit, () => fromTable(event,epoch)));
async function applyEdit(epoch:string, edit:Row, valid:()=>boolean, resultView?:Row, resumeWeights?:Row) {
  if (!valid() || loading || pendingAnalysis || pendingEdit)
    throw Error('Wait for the active operation and refresh the preview.');
  let staged:Staged|undefined;
  pendingEdit = {};
  try {
    if (edit.geojson && typeof edit.geojson === 'object') {
      if(!isRecord(edit.geojson))throw Error('Invalid layer reference.');
      const {id,size,chunks}=edit.geojson;
      if(typeof id!=='string'||typeof size!=='number'||typeof chunks!=='number')throw Error('Invalid layer reference.');
      staged = await sql.stageLayer(epoch,{id,size,chunks});
      edit.geojson = '';
    }
    if (!valid() || loading || pendingAnalysis)
      throw Error('The active layer changed.');
    // Only the main process can supply a path to the native host.
    const views=resultView?resultViews(studies.snapshot(typeof resultView.owner==='number'?resultView.owner:undefined),resultView,edit.fields):edit.variable||edit.history?editViews(studies.snapshot(typeof resumeWeights?.owner==='number'?resumeWeights.owner:undefined),edit,active().project,resumeWeights):
      edit.action?studies.snapshot():null;
    await new Promise<void>((resolve, reject) => {
      pendingEdit = {resolve, reject, views, epoch};
      send({op: 'applydata', epoch, edit, source:staged?.target});
    });
  } finally {
    pendingEdit = null;
    await staged?.cleanup();
  }
}
ipcMain.on('table-open-weights',(event,epoch:string)=>{
  if(fromTable(event,epoch)&&!loading)studies.open('weights22');
});
ipcMain.handle('table-weights22', (event,{epoch, options}:{epoch:string;options:Row}) => {
  if (!fromTable(event, epoch) || loading) throw Error('Inactive table.');
  return studies.tableWeights(epoch, options, table!);
});
ipcMain.handle('table-rates', (event,{epoch, settings}:{epoch:string;settings:Parameters<typeof calculatorSpec>[0]}) => {
  if (!fromTable(event, epoch) || loading) throw Error('Inactive table.');
  return studies.tableRates(epoch, settings, table!);
});
ipcMain.handle('table-sql', (event,message:SqlRequest) => {
  // Remounting after a commit unmounts the old editor after its session
  // has already been closed. Never let that cleanup close the new session.
  if (message?.op === 'close' && message.epoch !== latest?.epoch) return;
  if(fromGrid(event,message?.epoch))return sql.gridFile(message);
  if (!fromTable(event, message?.epoch) || loading) throw Error('Inactive table.');
  return sql.invoke(message);
});
ipcMain.on('table-sql-select', (event,{epoch, base, mode, slots}:{epoch:string;base:string;mode:string;slots:unknown}) => {
  if (!fromTable(event, epoch) || loading || latest.rev !== base ||
      !['replace','add','subtract','toggle'].includes(mode) || !Array.isArray(slots) ||
      slots.length > latest.rows || !slots.every(i => Number.isSafeInteger(i) && i >= 0 && i < latest.rows)) return;
  send({op:'brush', epoch, brush:{slots,mode,phase:'select',base,owner:event.sender.id}});
});
function publish(channel:string, value:unknown) {
  if (table && !table.isDestroyed()) table.webContents.send(channel, value);
}
function showTable() {
  if (table && !table.isDestroyed()) {
    if (table.isMinimized()) table.restore();
    table.show();
    table.focus();
    return;
  }
  const { x, y, width, height } = drawingArea();
  const w = Math.floor(width / 2),
    h = Math.floor((height - 90) / 2);
  table = createTable({ send(cmd){
    // A page or flags request can be in flight while an external client
    // edits the data. The newly mounted table requests its own current page.
    if(cmd.epoch!==latest?.epoch||cmd.epoch===pendingEdit?.epoch||loading){
      if(link)console.log('Discarded outdated table request',cmd.op,cmd.epoch);
      return;
    }
    send(cmd);
  }, sustained, bounds: { x: x + w, y: y + 90 + h, width: w - 6, height: h - 8 } });
  if (sustained) table.setContentSize(584, 328);
  if (sustained && process.env.GEODA_MULTI === '1') {
    table.setPosition(x + width - 584, y + height - 360);
    table.setAlwaysOnTop(true);
  }
  if (sustained)
    table.webContents.ipc.on('dom', (event, seq, flags) => {
      assert(table&&child);
      assert(event.senderFrame === table.webContents.mainFrame);
      assert(/^\d+$/.test(seq) && /^[01]{100}$/.test(flags), 'invalid table acknowledgement');
      assert.deepEqual(table.getContentSize(), [584, 328]);
      assert([win, table].every((w) => w.isVisible() && !w.isMinimized() && !w.webContents.isCrashed()));
      child?.stdin.write('DOM ' + seq + ' ' + flags + '\n');
    });
  table.webContents.on('did-finish-load', () => {
    if (latest) publish('stats', latest);
  });
  const owner=table;
  table.on('closed', () => {
    if(owner!==table)return;
    sql.close();
    table = undefined;
  });
  table.webContents.on('render-process-gone', (_, info) => fail(info.reason));
}
const saved:Row[] = [],
  reports:Row[] = [];
// Each dialog owns its renderer and is tied to the originating project.
const panels=new Map<string,{window:BrowserWindow;epoch:string;args:PanelArgs;title:string}>();
let currentAnalysis:Row|null;
function showBaseMenu(epoch:string){
  const items=baseMenu(active().project,id=>{
    if(closing||loading||epoch!==latest?.epoch)return;
    if(id==='config'||id==='transparency')return mapPanel(id==='config'?'baseOptions':id);
    const edit=baseChoice(active().project,id);
    if(Object.hasOwn(baseStyles,id))win.webContents.send('enable-tiles',epoch);
    send({op:'layer',epoch,edit});
  },ui);
  Menu.buildFromTemplate(items).popup({window:win});
}
function mapPanel(id:string){
  if(!latest?.project)return;
  if(id==='layerSettings')panel('layerSettings',{state:latest});
  if(id==='baseOptions'||id==='transparency'){
    const live=id==='transparency';
    if(live&&!(latest.project.background&&latest.project.coverage))return;
    panel('basemap',{project:latest.project,live});
  }
  if(id==='overviewVariables')panel('overview',{state:latest});
  if(id==='layers'||id==='neighborColors'){
    if(panels.has('layers')&&id==='neighborColors')panels.get('layers')!.window.webContents.send('neighbor-colors');
    panel('layers',{state:latest,neighbors:id==='neighborColors'});
  }
}
function fromPanel(event:Sender,kind:string){
  const host=panels.get(kind);
  return !!host&&!closing&&!bench&&host.epoch===latest?.epoch&&!host.window.isDestroyed()&&
    event.sender===host.window.webContents&&event.senderFrame===event.sender.mainFrame;
}
function sourceMode(e:Sender):Mode{
  if(!fromPanel(e,'connect'))return false;
  const entry=connectEntry(panels.get('connect')?.args.entry);
  return entry?.overlay?'overlay':entry?.database?.add||false;
}
const fromSource=(e:Sender)=>fromToolbar(e)||fromPanel(e,'connect');
// Each Connect window has a new renderer. Retain only a lesson index in memory.
let textbookLesson:number|undefined;
ipcMain.on('remember-lesson',(event,index:unknown)=>{
  if(fromPanel(event,'connect')&&safeInteger(index)&&index>=0)textbookLesson=index;
});
ipcMain.handle('resume-lesson',event=>fromPanel(event,'connect')?textbookLesson:undefined);
function dismissPanel(kind:string){
  const panel=panels.get(kind);
  if(panel&&!panel.window.isDestroyed())panel.window.destroy();
}
function panel(kind:string,args:PanelArgs={}){
  if(closing||bench||!latest||!win||win.isDestroyed())return;
  const previous=panels.get(kind);
  const retarget=kind==='layerSettings'&&previous?.args.layerId!==args.layerId;
  if(previous&&!retarget&&!['legend','image'].includes(kind)){previous.window.focus();return}
  if(previous)dismissPanel(kind);
  const layouts:Record<string,[string,number,number]>={
    preferences:['Preferences',510,584],
    layerSettings:['Map Layer Settings',884,560],
    connect:connectEntry(args.entry)?.overlay?['Add Map Layer',986,594]:connectEntry(args.entry)?.database?['Layer names',532,425]:['Connect to Data Source',986,594],
    grid:['Creating Grid',654,768],
    csv:['Import Table',1000,568],
    basemap:args.live?['Transparency Setup Dialog',450,258]:
      ['Basemap Configuration',470,560],
    saveProject:['Save Project',474,352],
    information:['Project Information',658,720],
    overview:['Overview variables',540,390],
    image:['Save Image As',900,670],
    layers:['Layers & style',670,540],
    spatial:['Spatial',975,680],
    legend:['Legend Options',522,536]
  };
  const layout=layouts[kind];
  if(!layout)throw Error("Unknown panel");
  const [caption,w,h]=layout;
  const title=ui(caption);
  const area=screen.getDisplayMatching(win.getBounds()).workArea;
  const width=Math.min(w,area.width),height=Math.min(h,area.height);
  const child=new BrowserWindow({
    title,parent:win,show:false,autoHideMenuBar:true,fullscreenable:false,
    x:area.x+Math.floor((area.width-width)/2),y:area.y+Math.floor((area.height-height)/2),
    width,height,minWidth:Math.min(width,kind==='legend'?370:520),minHeight:Math.min(height,345),
    webPreferences:{preload:path.join(__dirname,'../../dist/desktop',kind==='grid'?'table-preload.cjs':'dialog-preload.cjs'),sandbox:true,contextIsolation:true}
  });
  panels.set(kind,{window:child,epoch:latest.epoch,args,title:caption});
  child.on('page-title-updated',e=>e.preventDefault());
  child.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  child.webContents.on('will-navigate',e=>e.preventDefault());
  child.once('ready-to-show',()=>{if(!child.isDestroyed())child.show()});
  child.once('closed',()=>{
    if(panels.get(kind)?.window!==child)return;
    panels.delete(kind);
    if(kind==='csv')pendingCsv=null;
  });
  child.loadFile(path.join(__dirname,'../../apps/desktop',kind==='grid'?'table.html':'index.html'),{query:{dialog:kind}}).catch(error=>{
    if(!child.isDestroyed()){child.destroy();dialog.showErrorBox(title,errorMessage(error))}
  });
}
ipcMain.handle('dialog-init',event=>{
  for(const [kind,p] of panels)if(fromPanel(event,kind))return {kind,epoch:p.epoch,...p.args};
});
ipcMain.on('dialog-close',event=>{
  for(const kind of panels.keys())if(fromPanel(event,kind))dismissPanel(kind);
});
ipcMain.on('image-dialog',(event,epoch:string,view:Row)=>{
  if(fromToolbar(event)&&epoch===latest?.epoch&&!loading&&(view?.scene||view?.error))panel('image',{view});
});
ipcMain.on('connect-window',(event,entry:string|boolean)=>{
  if(!fromToolbar(event)||loading||pendingCsv)return;
  if(!latest.empty&&entry==='information')return panel(entry);
  if(!latest.empty&&entry==='spatial')return panel(entry,{state:latest,analysis:currentAnalysis});
  if([true,'sample','recent','project'].includes(entry))panel('connect',{entry});
});
let legendTimer:NodeJS.Timeout|undefined;
function configureLegend(index=0){
  clearTimeout(legendTimer);
  const theme=latest?.theme;
  if(!theme?.legend?.length)return;
  panel('legend',{theme,index:isInteger(index)&&theme.legend[index]?index:0,
    layer:latest.project.layers.findIndex(l=>l.active)});
}
ipcMain.on('legend-action',(event,id:string,rank:unknown)=>{
  if(!fromPanel(event,'legend')&&!(fromPanel(event,'layers')&&['categories','saveImage'].includes(id)))return;
  if(id==='inspect'){
    const index=panels.get('legend')?.args.index;
    if(index===undefined||!latest.theme)return;
    const {field,method,k,legend}=latest.theme;
    const span=active().theme.legend[index]?.ranks;
    if(!span||!isInteger(rank)||rank<span.first||rank>span.last)return;
    const {epoch,rev:base}=latest;
    send({op:'legend',epoch,base,field,method,k,index});
    tableTool({type:'map-rank',epoch,field,rank});
  }
  if(id==='categories')studies.open('categories','edit');
  if(id==='saveImage')win.webContents.send('map-options','saveImage');
});
let pendingCsv:Csv|null;
const recent=recentFiles<NonNullable<Source>>(randomUUID);
const origins=projectFiles();
let pendingRecent:Source,pendingFile:string|null|undefined;
ipcMain.handle('recent-file',async(event,epoch:string,action:string,id:string)=>{
  const current=()=>fromSource(event)&&epoch===latest.epoch&&!loading&&!pendingCsv&&!pendingAnalysis&&!pendingEdit;
  if(!current())throw Error('Workspace changed or busy.');
  return recent.act(action,id,async source=>{
    const file=await checkSource(source);
    if(!current())throw Error('Workspace changed or busy.');
    const add=sourceMode(event);
    try{await importFile(file.key,add,add?null:file);}
    catch{throw Error('Could not reopen the selected file. Choose it again from File.');}
  });
});
let pendingAnalysis:Response|null;
ipcMain.handle('run-analysis', (event,epoch:string,config:Row) => {
  if (!fromPanel(event,'spatial') || epoch !== latest.epoch || loading || pendingAnalysis)
    throw Error('Workspace changed or analysis is running');
  return new Promise<void>((resolve, reject) => {
    pendingAnalysis = { resolve, reject };
    send({ op: 'analyze', epoch, config });
  });
});
ipcMain.on('spatial', (event,epoch:string,op:string) => {
  if (!fromPanel(event,'spatial') || epoch !== latest.epoch || loading) return;
  if (op === 'cancel' && pendingAnalysis) child?.stdin.write('CANCEL_ANALYSIS\n');
  if (op === 'views' && latest.hasAnalysis) child?.stdin.write('SPATIAL_VIEWS\n');
  if (op === 'clear_analysis') send({ op, epoch });
});
let converted:(Staged&{options?:unknown;fields?:unknown;views?:ViewArchive;originalName?:string|undefined})|undefined, sampleViews:WindowRecipe[]|undefined;
async function openSpatial(file:string, add:Mode = false, source?:Source, layer?:string) {
  if (loading || pendingAnalysis || closing) throw Error('Wait for the active operation.');
  loading = true;
  try {
    const epoch=latest?.epoch;
    const result=await sql.convert(file,layer);
    if('layers' in result){
      const {layers,bytes}=result;
      loading=false;
      if(!closing&&epoch===latest?.epoch)panel('connect',{entry:{database:{name:path.basename(file),bytes,add,layer,layers}}});
      return;
    }
    converted=result;
    if (closing) return finishImport();
    openFile(converted.target, converted.options, add, converted.fields, source);
  } catch (e) {
    loading = false;
    throw e;
  }
}
ipcMain.handle('package45',async(event,epoch:string,bytes:unknown,layer:unknown,kind='gpkg')=>{
  if(!fromSource(event)||epoch!==latest.epoch||loading||pendingCsv||pendingAnalysis||pendingEdit)
    throw Error('Dataset changed or busy.');
  if(!['gpkg','sqlite','gdb.zip','kml'].includes(kind)||!(bytes instanceof Uint8Array)||bytes.byteLength>64*1024*1024||
      !(layer===null||typeof layer==='string'))throw Error('Select a GeoPackage or SQLite database up to 64 MiB.');
  if(layer===null)return sql.packageFile(Uint8Array.from(bytes),null,kind);
  const add=sourceMode(event);
  loading=true;
  try{
    const result=await sql.packageFile(Uint8Array.from(bytes),layer,kind);
    if(typeof result.target!=='string'||typeof result.cleanup!=='function')throw Error('Invalid package output.');
    converted=result as Staged;
    converted.originalName=connectEntry(panels.get('connect')?.args.entry)?.database?.name;
    if(closing||epoch!==latest?.epoch)return finishImport();
    openFile(converted.target,converted.options,add);
  }catch(error){
    loading=false;
    finishImport();
    throw error;
  }
});
ipcMain.handle('database-create',async(event,{epoch,rev,input}:{epoch:string;rev:string|number|null;input:unknown})=>{
  const source=studies.views.get(event.sender.id);
  const batch=isRecord(input)&&isRecord(input.batch)?input.batch:undefined;
  const fromTime=source&&['timeEditor','averages'].includes(source.kind)&&source.epoch===epoch&&latest?.epoch===epoch&&
    event.senderFrame===event.sender.mainFrame&&!closing&&rev!=null&&latest.rev===rev&&
    Array.isArray(batch?.columns)&&batch.columns[0]?.name==='STID'&&!batch.geometry;
  if(!(fromTable(event,epoch)||fromGrid(event,epoch)||fromTime)||loading||savingExport||(rev!=null&&latest.rev!==rev))
    throw Error('Selection or dataset changed. Try again.');
  savingExport=true;
  try{return await createDatabaseTable(input)}
  finally{savingExport=false}
});
ipcMain.handle('database-read',async(event,epoch:string,input:unknown)=>{
  const active=()=>(fromPanel(event,'connect')||fromTable(event,epoch))&&latest.epoch===epoch&&!loading&&!pendingCsv&&!pendingAnalysis&&!pendingEdit;
  if(!active())throw Error('Inactive database dialog.');
  const result=await readDatabase(input);
  if(!active())throw Error('Inactive database dialog.');
  return result;
});
// The renderer fetched bytes with ordinary browser CORS. No URLs or
// renderer-selected paths are accepted. PostGIS metadata is a table, with no CRS.
ipcMain.handle('web53',async(event,epoch:string,bytes:unknown,classic:unknown,format:string)=>{
  const table=format==='postgisTable';
  if(table&&(!fromPanel(event,'connect')||classic||sourceMode(event)==='overlay'))
    throw Error('Open metadata as a table.');
  const add=sourceMode(event);
  if(add&&classic)throw Error('Open projects separately.');
  if(classic&&Buffer.byteLength(JSON.stringify(classic))>256*1024)throw Error('Project settings and weights exceed 256 KiB.');
  if(!fromSource(event)||epoch!==latest.epoch||loading||pendingCsv||pendingAnalysis||pendingEdit)
    throw Error('Dataset changed or busy.');
  if(!(bytes instanceof Uint8Array)||!bytes.byteLength||bytes.byteLength>64*1024*1024)
    throw Error('Choose a GeoJSON file up to 64 MiB.');
  loading=true;
  try{
    converted=table?await sql.stageTable('PostGIS.csv',Uint8Array.from(bytes)):await sql.webFile(Uint8Array.from(bytes));
    if(closing||epoch!==latest?.epoch)return finishImport();
    openFile(converted.target,table?{delimiter:','}:undefined,add,undefined,undefined,classic);
  }catch(error){
    loading=false;
    finishImport();
    throw error;
  }
});
function finishImport() {
  sampleViews=undefined;
  if (converted) {
    converted.cleanup().catch(e => console.warn('Temporary file cleanup',errorMessage(e)));
    converted = undefined;
  }
}
function openFile(filename:string, options?:unknown, add:Mode = false, fields?:unknown, source?:Source, classic?:unknown) {
  if(!child)startNative(true);
  pendingRecent=source;
  pendingFile=source?.key??(converted?converted.originalName:path.basename(filename));
  openingLayer=add;
  loading = true;
  send({ op: 'open', path:filename, options, add:!!add, overlay:add==='overlay', fields, classic });
}
let projectSave:(Staged&{file:string;expected:string|null;epoch:string;views:ViewArchive;closeAfter?:boolean})|null,openedProject:Source;
function saveFile(file:string) {
  if(projectSave)throw Error('Wait for the project to finish saving.');
  if(/\.gda$/i.test(file)){
    const expected=projectTarget.destination(file,openedProject);
    projectSave={...sql.stageProject(),file,expected,epoch:latest.epoch,views:layerWindows.archive(active().project,studies.snapshot())};
    file=projectSave.target;
    win.webContents.send('saving',true);
  }
  send({op:'save',epoch:latest.epoch,path:file});
}
async function completeProject(message:Row){
  const job=projectSave;
  try{
    if(job){
      await sql.project(job.target,job.file,true,job.views,job.expected);
      if(job.epoch===latest?.epoch){
        openedProject=await localSource(job.file);
        origins.saved(job.file);
      }
    }
    if(link)saved.push(message);
    if(!win.isDestroyed()&&(!job||job.epoch===latest?.epoch))win.webContents.send('saved');
  }catch(e){
    if(job)job.closeAfter=false;
    if(link)errors.push({op:'save',error:errorMessage(e)});
    else if(!closing)dialog.showErrorBox(ui('Could not save project'),projectTarget.explain(errorMessage(e),menuLanguage));
  }finally{
    projectSave=null;
    if(!win.isDestroyed())win.webContents.send('saving',false);
    await job?.cleanup();
    if(job?.closeAfter&&!win.isDestroyed())win.close();
  }
}
function fromToolbar(event:Sender) {
  return (
    !bench &&
    !closing &&
    latest &&
    event.sender === win.webContents &&
    event.senderFrame === win.webContents.mainFrame
  );
}
// Keep filesystem paths in main. A renderer can only accept or cancel the
// current native file pick, and only sees a small prefix for CSV preview.
async function previewCsv(file:string, add:Mode = false, source?:Source) {
  const handle = await fs.promises.open(file, 'r');
  try {
    const info = await handle.stat();
    if (!info.isFile() || info.size > 64 * 1024 * 1024) throw Error('Choose a regular file up to 64 MiB.');
    if(fileTypes.tabular.test(file)){
      loading=true;
      try{
        const bytes=await handle.readFile();
        const book=await sql.tableFile(file,bytes);
        if(closing)return;
        pendingCsv={file,add,book,bytes,source};
        panel('csv',{preview:{name:path.basename(file),book}});
      }finally{loading=false;}
      return;
    }
    const buffer = Buffer.alloc(64 * 1024);
    const { bytesRead } = await handle.read(buffer);
    if (closing) return;
    const stamp=csvTranscoding.stamp(await handle.stat({bigint:true}));
    pendingCsv = { file, add, source, stamp };
    panel('csv',{preview:{name:path.basename(file),prefix:buffer.subarray(0,bytesRead),
      truncated:info.size>bytesRead,adding:add}});
  } finally {
    await handle.close();
  }
}
ipcMain.handle('csv-sheet',async(event,sheet:string)=>{
  const pending=pendingCsv;
  if(!fromPanel(event,'csv')||!pending?.book||pending.busy||
      typeof sheet!=='string'||!pending.bytes||!Array.isArray(pending.book.sheets)||!pending.book.sheets.some(s=>isRecord(s)&&s.name===sheet))
    throw Error('Choose a worksheet in the active file.');
  pending.busy=true;
  pending.converted=null;
  try{
    const result=await sql.tableFile(pending.file,pending.bytes,sheet);
    if(pending!==pendingCsv||closing)throw Error('The selected workbook changed.');
    if(typeof result.csv!=='string')throw Error('Invalid worksheet.');
    pending.converted=result.csv;
    pending.dbf=result.dbf;
    return {sheet:result.sheet,types:result.types,text:result.csv.slice(0,65536)};
  }finally{pending.busy=false;}
});
ipcMain.on('csv-confirm', async (event,options:Row|null) => {
  if(!fromPanel(event,'csv')||!pendingCsv)return;
  const {file,add,book,converted:csv,source,stamp,dbf}=pendingCsv;
  pendingCsv=null;
  dismissPanel('csv');
  if (!options) return;
  const { delimiter, x, y, id, epsg, missing = null, types={} } = options;
  if(!types||typeof types!=='object'||Array.isArray(types)||Object.keys(types).length>512||
      Object.entries(types).some(([k,t])=>k.length>128||typeof t!=='string'||
        !['string','integer','real','bool','date','datetime','usdate','usdatetime'].includes(t)))return;
  if (
    typeof delimiter!=='string'||![',', '\t', ';', '|'].includes(delimiter) ||
    ![x, y, id].every((v) => v === null || typeof v === 'string') ||
    !(missing === null || (typeof missing === "string" && missing.length <= 128)) ||
    !(epsg === null || Number.isInteger(epsg))
  )
    return;
  const config={delimiter,x,y,id,epsg,missing,types,...(dbf?{dbf}:{})};
  const encoding=options.encoding??'utf-8';
  if(typeof encoding!=='string')return;
  if(!book&&encoding==='utf-8')return openFile(file,config,add,undefined,source);
  if(loading||(book&&(!csv||delimiter!==',')))return;
  loading=true;
  try{
    if(!book&&!stamp)throw Error('Missing source file revision.');
    const data=book?csv!:await csvTranscoding.transcode(file,encoding,stamp!);
    if(closing)return;
    converted=await sql.stageTable(file,data);
    if(closing)return finishImport();
    openFile(converted.target,config,add,undefined,source);
  }catch(error){
    loading=false;finishImport();
    if(!closing)dialog.showErrorBox(ui('Table import failed'),errorMessage(error));
  }
});
ipcMain.on('layer', (event,epoch:string,edit:Row) => {
  if (!(fromToolbar(event)||fromPanel(event,'layers')||fromPanel(event,'layerSettings')||
    fromPanel(event,'basemap')&&['basemap','background','transparency'].includes(String(edit?.action))||
    fromPanel(event,'legend')&&edit?.action==='mapstyle') || loading || pendingCsv || epoch !== latest.epoch || !edit) return;
  const { action, index, value } = edit;
  if (
    typeof action!=='string'||!isInteger(index) ||
    !latest.project?.layers[index] ||
    !['activate', 'visible', 'opacity', 'up', 'down', 'remove', 'camera', 'background', 'basemap', 'transparency', 'refresh', 'move', 'appearance', 'mapstyle', 'maptool',
      'fitlayer', 'fitselection', 'neighbors', 'associate', 'clear_association', 'select_associated', 'select_unmatched'].includes(action)
  )
    return;
  if (
    !(
      value === null ||
      typeof value === 'boolean' ||
      Number.isFinite(value) ||
      (Array.isArray(value) && value.length === 3 && value.every(Number.isFinite)) ||
      (action==='maptool' && oneOf(value,['select','zoomIn','zoomOut','pan'])) ||
      (['appearance','associate','mapstyle','neighbors','basemap'].includes(action) && typeof value==='object' &&
        !Array.isArray(value) && JSON.stringify(value).length<=4096)
    )
  )
    return;
  if(action==='basemap'&&!fromToolbar(event))win.webContents.send('enable-tiles',epoch);
  send({ op: 'layer', epoch, edit: { action, index, value } });
});
const dataExtensions=fileTypes.extensions(true);
async function importFile(file:string,add:Mode=false,source?:Source,layer?:string){
  if (/\.(csv|tsv)$/i.test(file)||fileTypes.tabular.test(file)) await previewCsv(file,add,source);
  else if (/\.sqlite$/i.test(file)){
    const epoch=latest?.epoch;
    const handle=await fs.promises.open(file,'r');
    try{
      const stat=await handle.stat();
      if(!stat.isFile()||stat.size>64*1024*1024)throw Error('Select a GeoPackage or SQLite database up to 64 MiB.');
      const bytes=await handle.readFile();
      if(!closing&&!loading&&epoch===latest?.epoch)
        panel('connect',{entry:{database:{bytes,name:path.basename(file),add,layer}}});
    }finally{await handle.close()}
  }
  else if (/\.(gpkg|parquet|fgb|gml|kml|tab|mif|mid|zip)$/i.test(file)) await openSpatial(file,add,source,layer);
  else if(/\.gda$/i.test(file)){
    if(add)throw Error('Open projects separately.');
    if(loading||closing||pendingAnalysis||pendingEdit)throw Error('Wait for the active operation.');
    loading=true;
    try{
      converted=sql.stageProject();
      const views=await sql.project(file,converted.target);
      if(!Array.isArray(views)&&!(isRecord(views)&&Array.isArray(views.active)&&Array.isArray(views.inactive)))
        throw Error('Invalid project views.');
      converted.views=views as ViewArchive;
      if(closing)return finishImport();
      openFile(converted.target,undefined,false,undefined,source);
    }catch(e){loading=false;finishImport();throw e}
  }else openFile(file,undefined,add,undefined,source);
}
ipcMain.on('open-drop', async (event,file:unknown,epoch:string)=>{
  if(!fromSource(event))return;
  const add=sourceMode(event);
  const layer=fromPanel(event,'connect')?connectEntry(panels.get('connect')?.args.entry)?.layer:undefined;
  const current=()=>!closing&&epoch===latest?.epoch&&!loading&&!pendingCsv&&!pendingAnalysis&&!pendingEdit;
  if(!current()||typeof file!=='string'||!path.isAbsolute(file)||
    !fileTypes.extensions().includes(path.extname(file).slice(1).toLowerCase()))return;
  try{
    if(!(await fs.promises.stat(file)).isFile())throw Error('Drop a regular data file.');
    const source=add?null:await localSource(file);
    if(current())await importFile(file,add,source,layer);
  }catch(e){dialog.showErrorBox(ui('File error'),errorMessage(e))}
});
function promptProject(filename?:string){
  if(projectSave||loading||closing||latest?.empty||panels.has('saveProject'))throw Error('Finish the current dialog first.');
  const name=projectName(filename??origins.describe(latest.project).projectFile)||'Project.gda';
  panel('saveProject',{entry:name});
}
ipcMain.handle('connect-browse',(event,epoch:string,filter:string,pending:boolean)=>{
  if(!fromPanel(event,'connect')||sourceMode(event)||epoch!==latest.epoch||loading||pendingCsv||
     !['','project'].includes(filter))throw Error('Inactive file dialog.');
  return fileDialog('OPEN',filter,undefined,{event,pending});
});
async function fileDialog(action:string,filter?:string,layer?:string,connect?:{event:Sender;pending:boolean}) {
  const extras=connect?companions:[];
  const project = { name: 'GeoDa Next project', extensions: ['gda','gdan',...extras] };
  try {
    if (action === 'SAVE') {
      if(projectSave)return;
      const version=latest.epoch;
      const result=await dialog.showSaveDialog(win,{
        title: ui('Save project'),
        filters: [{name:'GeoDa Next DuckDB project',extensions:['gda']}],
        defaultPath: projectTarget.suggested(filter,origins.describe(active().project,true).projectFile),
      });
      if (!closing&&!result.canceled&&latest.epoch===version&&!loading){
        if(!/\.gda$/i.test(result.filePath))throw Error('Choose a .gda file.');
        saveFile(result.filePath);
      }
      return;
    }
    const add = action==='OVERLAY'?'overlay':action==='ADD';
    const epoch=latest?.epoch;
    const extensions = dataExtensions;
    const chosen = fileTypes.filter(filter);
    const result = await dialog.showOpenDialog(connect?panels.get('connect')!.window:win, {
      title: ui(add ? 'Add layer' : filter==='project'?'Open Project':'Open project or data'),
      filters: filter==='project'?[project]:[
        ...(chosen?[{name:chosen[1],extensions:chosen[2]}]:[]),
        {
          name: 'Spatial data, CSV, TSV, DBF, XLS, XLSX or ODS' + (add ? '' : ' or project'),
          extensions: add ? extensions : [...new Set([...extensions, ...project.extensions])],
        },
      ],
      properties: connect?['openFile','multiSelections']:['openFile'],
    });
    if (closing || result.canceled || epoch!==latest?.epoch) return;
    const file=result.filePaths[0];
    if(!file)return;
    if(connect){
      if(!fromPanel(connect.event,'connect'))return;
      const selected=await selectedProject(result.filePaths,connect.pending);
      if(selected)return selected;
      if(result.filePaths.length!==1||/\.(gal|gwt)$/i.test(file))
        throw Error('Choose one dataset or a project with its companion files.');
      if(!fromPanel(connect.event,'connect')||loading||pendingCsv||pendingAnalysis||pendingEdit)return;
    }
    if(filter==='project'&&!/\.gdan?$/i.test(file))throw Error('Choose a GeoDa project (.gda or .gdan).');
    if(connect)dismissPanel('connect');
    if(add===true&&filter==='csv'&&!/\.[ct]sv$/i.test(file))throw Error('Choose a CSV or TSV source.');
    const source=add?null:await localSource(file);
    if(!closing&&!loading&&!pendingCsv&&!pendingAnalysis&&!pendingEdit)await importFile(file,add,source,layer);
  } catch (error) {
    if(connect&&fromPanel(connect.event,'connect'))throw error;
    dialog.showErrorBox(ui('File error'), projectTarget.explain(errorMessage(error),menuLanguage));
  }
}
ipcMain.on('theme', (event,epoch:string,settings:Row) => {
  if (
    bench ||
    closing ||
    !(fromToolbar(event)||fromPanel(event,'overview')||fromPanel(event,'layers')) ||
    !latest?.theme ||
    latest.epoch !== epoch ||
    !settings
  )
    return;
  const { x, y, field, method, k } = settings;
  if (
    typeof method!=='string' ||
    ![x, y, field].every((name) => typeof name==='string'&&latest.theme?.columns.includes(name)) ||
    !(Object.hasOwn(categoryMethods,method) ||
      ['quantile', 'equal', 'jenks', 'box15', 'box30'].includes(method) ||
      latest.theme.profiles?.some(p=>'custom:'+p.title===method)) ||
    (['box15','box30','stddev','percentile'].includes(method) && k !== 6) ||
    !isInteger(k) ||
    k < 2 ||
    k > (method.startsWith('geo')||method.startsWith('custom:')?10:9)
  )
    return;
  if (settings.legend !== undefined) {
    const {legend,base,rank}=settings;
    if(isInteger(legend)&&legend>=0&&legend<latest.theme.legend.length&&base===latest.rev&&
       latest.theme.field===field&&latest.theme.method===method&&latest.theme.k===k){
      send({op:'legend',epoch,base,field,method,k,index:legend});
      const span=active().theme.legend[legend]?.ranks;
      if(span&&isInteger(rank)&&rank>=span.first&&rank<=span.last)
        tableTool({type:'map-rank',epoch,field,rank});
    }
    return;
  }
  send({ op: 'theme', epoch, x, y, field, method, k });
});
ipcMain.on('action', async (event,action:string,epoch:string,base:string|number|undefined,fileType:string|undefined) => {
  if(action==='SAVE_PROJECT'&&fromPanel(event,'saveProject')&&epoch===latest?.epoch&&!latest.empty&&!loading&&typeof base==='string'&&projectName(base))
    return fileDialog('SAVE',base);
  if(fromPanel(event,'layerSettings')&&action==='LAYER_STYLE'&&epoch===latest.epoch)return mapPanel('layers');
  if (!(fromToolbar(event)||fromPanel(event,'layers')&&['INVERT','ADD'].includes(action)||action==='OPEN'&&fromPanel(event,'connect')) || pendingCsv) return;
  if(epoch!==latest?.epoch||latest.empty&&action!=='OPEN')return;
  if(action==='CLOSE')return closeProject();
  if (action === 'TABLE') return showTable();
  if(action==='ADD'&&fullToolbar){
    if(!loading&&!pendingAnalysis&&!pendingEdit&&latest.project&&latest.project.layers.length<20)addMapLayer();
    return;
  }
  if (['OPEN', 'ADD', 'SAVE'].includes(action) && !loading) {
    const mode=action==='OPEN'&&sourceMode(event)==='overlay'?'OVERLAY':action;
    const layer=oneOf(fileType,['kml','sqlite','gpkg'])&&typeof base==='string'?base:undefined;
    return fileDialog(mode,fileType,layer);
  }
  if (['CLEAR', 'INVERT', 'UNDO'].includes(action))return selectRows(action,epoch,base);
  if (['MAP', 'SCATTER', 'HISTOGRAM'].includes(action)) child?.stdin.write(action + '\n');
});
let visible = false;
const brushReports:Row[] = [];
const evidence:Row[] = [],
  errors:Row[] = [];
function selectRows(action:string,epoch=latest?.epoch,base=latest?.rev){
  if(loading||closing||!latest||latest.empty||epoch!==latest.epoch||base!==latest.rev)return;
  if(['UNDO','INVERT','CLEAR'].includes(action))send({op:'action',epoch,action,base});
}
const click = (id:string) => {
  if(id==='file-save'){
    if(panels.has('saveProject'))return panels.get('saveProject')!.window.focus();
    if(!loading&&!closing&&!projectSave&&!latest?.empty)promptProject();
    return;
  }
  if(fullToolbar&&id==='spatial-open')return win.webContents.send('connect-source','spatial');
  if(fullToolbar&&['UNDO','INVERT','CLEAR'].includes(id))return selectRows(id);
  return win.webContents.executeJavaScript('document.getElementById(' + JSON.stringify(id) + ').click()');
};
ipcMain.handle('project-information',(event,epoch:string)=>{
  if(!(fromToolbar(event)||fromPanel(event,'information'))||latest.empty||loading||latest.epoch!==epoch)throw Error('Project unavailable.');
  const files=origins.describe(latest.project,fromPanel(event,'information'));
  return studies.automation.query(epoch,{model:'project_info',sourceBounds:true}).then(data=>projectDetails(data,files));
});
ipcMain.on('table-encode',event=>{
  if(table&&!table.isDestroyed()&&event.sender===table.webContents)tableTool('encode');
});
function emptyGrid(preset?:Row){
  if(!latest?.empty||panels.has('connect')||pendingCsv||loading)throw Error('Finish the current data source first');
  if(preset&&panels.has('grid'))throw Error('Close the current grid dialog first.');
  panel('grid',{preset});
}
function tableTool(id:string|Row) {
  if(latest?.empty&&id==='grid'){
    if(!pendingCsv&&!loading&&!panels.has('connect'))emptyGrid();
    return;
  }
  if(!latest||latest.empty)return;
  if(id==='encode'){
    if(!closing&&!loading&&!pendingCsv&&!pendingAnalysis&&!pendingEdit)fileDialog('ADD','csv');
    return;
  }
  showTable();
  if(!table)return;
  const target=table.webContents;
  const open=()=>{if (!target.isDestroyed()) target.send('table-tool',id);};
  if (target.isLoadingMainFrame()) target.once('did-finish-load',open);
  else open();
}
function selectionMenu(context:Row) {
  const {epoch,window} = context;
  if (closing || loading || !latest || epoch !== latest.epoch) return;
  const choose=(id:string)=>{
    if (closing || loading || epoch!==latest?.epoch) return;
    if (Object.hasOwn(shapes,id)) send({op:'selectionshape',epoch,window,shape:id});
    else if (id==='indicator') tableTool(id);
    else if (['undo','invert','clear'].includes(id))selectRows(id.toUpperCase(),epoch);
    else if (id==='background') send({op:'layer',epoch,edit:{action:id,index:0,value:!context.background}});
    else if (id==='connectivity') studies.open('weights22','connectivity');
    else if (id==='heat30') studies.open(id);
    else if (id==='mapType') studies.open('categories',{method:'geoquantile',k:5});
    else if(id==='legendOptions')configureLegend();
    else if(['baseOptions','overviewVariables','neighborColors','layers'].includes(id))mapPanel(id);
    else if (['statusBar','outlineVisible','mapBoundary','saveImage','copyImage','neighbors'].includes(id)) {
      win.focus();
      win.webContents.send('map-options',id);
    }
    else if (id==='saveCategories') studies.open('categories','save');
    else if (id==='newCategories'||id.startsWith('custom:')) studies.open('categories',id==='newCategories'?'newHere':id);
    else if (id==='editCategories') studies.open('categories','edit');
    else if (Object.hasOwn(rateTools,id)) studies.open(id);
    else if (Object.hasOwn(mapTools,id)) studies.open(id,mapTools[id]![1]);
  };
  Menu.buildFromTemplate(popupTemplate({...context,canUndo:!!latest.undo,profiles:latest.theme?.profiles??[],mapStyle:latest.theme?.mapStyle??{},pointLayer:!!latest.project?.pointLayer,
    activeWeights:latest.project?.activeWeights,neighbors:!!latest.project?.neighbors},choose,menuLanguage)).popup({window:win});
}
const studies = createStudies({
  language:()=>menuLanguage,
  openEmptyPreferences:()=>panel('preferences'),
  layerTool(action){
    if(panels.has('connect')||panels.has('layerSettings'))throw Error('Finish the current layer dialog first');
    if(action==='add')return addMapLayer();
    mapPanel('layerSettings');
  },
  openProject(){
    if(!closing&&!loading&&!pendingCsv&&!pendingEdit&&!pendingAnalysis)return fileDialog('OPEN','project');
  },
  send,
  saveCategories(epoch,categories) {
    return applyEdit(epoch,{categories},()=> !closing && latest?.epoch===epoch);
  },
  saveShape(epoch, {name,method,epsg}) {
    return applyEdit(epoch,{name,shape:{kind:'derived',method,epsg}},()=> !closing && latest?.epoch===epoch);
  },
  saveConnectivity(epoch,variable,resumeWeights){
    return applyEdit(epoch,{variable},()=>!closing&&latest?.epoch===epoch,undefined,resumeWeights);
  },
  saveMds(epoch, {keys,fields}, resultView) {
    return applyEdit(epoch,{keys,fields},()=> !closing && latest?.epoch===epoch,resultView);
  },
  savePca(epoch, {components,x,options}) {
    return applyEdit(epoch,{components,x,options},()=> !closing && latest?.epoch===epoch);
  },
  tableTool,
  newMap:()=>{if(!closing && !loading && child?.stdin.writable)child?.stdin.write('MAP\n');},
  sample: (name,views) => {
    if (!loading && !pendingCsv && !pendingAnalysis && !pendingEdit){
      sampleViews=views;
      openFile(path.resolve(__dirname, '../../assets/demo', name + '.geojson'));
    }
  },
  toolbar: () => win,
  state: () => latest,
  click,
});
ipcMain.handle('practice-database',async(event,name:string,epoch:string)=>{
  const item=practiceFiles.find(([file])=>file===name);
  if(!fromSource(event)||epoch!==latest.epoch||!item||!/\.(?:gpkg|gda)$/.test(name))throw Error('Unavailable classroom file');
  const bytes=await fs.promises.readFile(path.join(__dirname,'../../dist/practice',name));
  // Match the web loader's ArrayBuffer contract without exposing pooled bytes.
  if(name.endsWith('.gpkg'))return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
  const source=item[5];
  if(typeof source!=='string'||!Object.hasOwn(samples,source))throw Error('Missing example layer.');
  const geo=await fs.promises.readFile(path.resolve(__dirname,'../../assets/demo',source+'.geojson'));
  return {source,geo,bytes};
});
ipcMain.on('open-practice',async(event,name:string,epoch:string)=>{
  if(!fromSource(event)||sourceMode(event)||epoch!==latest?.epoch||loading||pendingCsv||pendingAnalysis||pendingEdit||
    !practiceFiles.some(([file])=>file===name))return;
  try{await importFile(path.join(__dirname,'../../dist/practice',name));}
  catch(error){dialog.showErrorBox(ui('Exercise data'),errorMessage(error))}
});
ipcMain.on('open-sample', (event,name:string,epoch:string) => {
  if (!fromSource(event) || epoch !== latest?.epoch || loading || pendingCsv || pendingAnalysis ||
      typeof name !== 'string' || !Object.hasOwn(samples, name)) return;
  openFile(path.resolve(__dirname, '../../assets/demo', name + '.geojson'),undefined,sourceMode(event));
});
const studyResults:Row[] = [];
const smokeStep = smokeSteps();
ipcMain.on('commit', (event,rev:number,n:number) => {
  if (!win || win.isDestroyed() || event.sender !== win.webContents) return;
  if (bench || smoke) commits.push([rev, n]);
  if (!smoke) return;
  const state = states.find(s => s.rev === rev);
  assert(state);
  const command = smokeStep(state, n);
  console.log('React', rev, state.selectionRev, n, state.calls, command || 'no selection change');
  if (!command) return;
  if (command.startsWith('TEST_')) child?.stdin.write(command+'\n');
  else click(command);
});
ipcMain.once('ready', (event) => {
  assert(event.sender === win.webContents);
  if(fullToolbar&&!demoSession)showEmpty();
  else startNative(false);
});
function startNative(empty:boolean){
  const { x, y, width, height } = drawingArea();
  child = spawn(
    path.resolve(__dirname, '../../target/release/geoda-winit'),
    [path.resolve(__dirname, '../../assets/demo')],
    {
      stdio: ['pipe', 'pipe', 'inherit'],
      env: {
        ...process.env,
        GEODA_ZH:menuLanguage==='zh'?'1':'0',
        GEODA_MAP_LABELS:JSON.stringify(nativeMapLabels()),
        GEODA_DARK:fullToolbar&&nativeTheme.shouldUseDarkColors?'1':'0',
        GEODA_START_EMPTY:empty?'1':'0',
        GEODA_INITIAL_EPOCH:empty?String(emptyEpoch):'1',
        GEODA_MAP_BAR: bench || smoke || sustained ? '0' : '1',
        GEODA_TRIAL: out,
        GEODA_SUSTAINED: sustained ? '1' : '0',
        GEODA_AREA: JSON.stringify([x, y, width, height]),
        GEODA_RUST_BENCH: bench ? '1' : '0',
        GEODA_SMOKE: smoke || link ? '1' : '0',
        GEODA_LINK_TEST: link ? '1' : '0',
        GEODA_TEST_OCCLUDED: (link || smoke) && process.argv.includes('--occluded') ? '1' : '0',
      },
    }
  );
  const owner=child;
  if(profileAlpha)send({op:'mapalpha',value:profileAlpha});
  child.on('error', fail);
  child.stdin.on('error', (err) => {
    if (!('code' in err)||err.code !== 'EPIPE') fail(err);
  });
  createInterface({ input: child.stdout }).on('line', (line) => {
    if(owner!==child)return;
    if (sustained && line.startsWith('PHASE ')) return console.log(line);
    if (line.startsWith('GEODA_OPEN ') && smoke) {
      if (++opened === 1) {
        assert.equal(line, 'GEODA_OPEN SCATTER 4');
        click('MAP');
      } else {
        assert.equal(line, 'GEODA_OPEN MAP 5');
        tested = true;
        setTimeout(() => owner.stdin.end('EXIT\n'), 700);
      }
      return;
    }
    if (link && line === 'GEODA_VISIBLE') {
      visible = true;
      return;
    }
    if (line === 'GEODA_APPLIED') {
      pendingEdit?.resolve?.();
      pendingEdit = null;
      return;
    }
    if (line.startsWith('GEODA_MAP_REPLY '))return mapMcp?.reply(JSON.parse(line.slice('GEODA_MAP_REPLY '.length)));
    if (line.startsWith('GEODA_MAP_TOOL ')) {
      const {id,epoch,index,base}=JSON.parse(line.slice('GEODA_MAP_TOOL '.length));
      if(closing||loading||pendingCsv||epoch!==latest?.epoch||latest.empty)return;
      if(id==='add'&&!pendingAnalysis&&!pendingEdit&&latest.project&&latest.project.layers.length<20)return addMapLayer();
      if(['undo','invert','clear'].includes(id))return selectRows(id.toUpperCase(),epoch,base);
      if(id==='legendOptions')return configureLegend(index);
      if(id==='legendClick'){
        clearTimeout(legendTimer);
        const {field,method,k}=latest.theme,base=latest.rev;
        legendTimer=setTimeout(()=>{
          if(!closing&&!loading&&epoch===latest?.epoch&&base===latest.rev&&latest.theme?.legend[index]?.count)
            send({op:'legend',epoch,base,field,method,k,index});
        },430);
        return;
      }
      if(id==='layerOptions'&&latest.project.layers[index])
        return panel('layerSettings',{state:latest,layerId:latest.project.viewIds?.[index]??index});
      if(id==='layers')return mapPanel('layerSettings');
      if(id==='baseOptions')return showBaseMenu(epoch);
      if(['select','pan','zoomIn','zoomOut','fit','refresh'].includes(id)){
        if(id==='refresh'){
          win.webContents.send('map-options','refresh');
          return send({op:'layer',epoch,edit:{action:'refresh',index:0,value:null}});
        }
        const camera=id==='fit'?[.5,.5,1]:null;
        send({op:'layer',epoch,edit:{action:camera?'camera':'maptool',index:0,value:camera||id}});
      }
      return;
    }
    if (line.startsWith('GEODA_SELECTION_MENU '))
      return selectionMenu(JSON.parse(line.slice('GEODA_SELECTION_MENU '.length)));
    if (line.startsWith('GEODA_ARROW ')) return sql.complete(JSON.parse(line.slice(12)));
    if (line.startsWith('GEODA_STUDY ')) {
      const message = JSON.parse(line.slice('GEODA_STUDY '.length));
      if (link && !message.result?.columns) studyResults.push(message);
      studies.result(message);
      return;
    }
    if (line.startsWith('GEODA_PROGRESS ')) {
      panels.get('spatial')?.window.webContents.send('analysis-progress', Number(line.split(' ')[1]));
      return;
    }
    if (line === 'GEODA_SPATIAL_READY') {
      pendingAnalysis?.resolve();
      pendingAnalysis = null;
      visible = false;
      child?.stdin.write('SPATIAL_REPORT\nSPATIAL_VIEWS\n');
      return;
    }
    const [tag=""] = line.split(' ', 1);
    if (
      !['GEODA_STATS', 'GEODA_PAGE', 'GEODA_ERROR', 'GEODA_LINK', 'GEODA_SAVED', 'GEODA_ANALYSIS','GEODA_BRUSH'].includes(
        tag
      )
    )
      return;
    const payload:unknown=JSON.parse(line.slice(tag.length + 1));
    if(!isRecord(payload))throw Error('Expected a native response object.');
    const message=payload;
    if (tag === 'GEODA_BRUSH' && link) return brushReports.push(message);
    if (tag === 'GEODA_ANALYSIS') {
      if (link) reports.push(message);
      currentAnalysis=message;
      panels.get('spatial')?.window.webContents.send('analysis',message);
      return;
    }
    if (tag === 'GEODA_SAVED') {
      completeProject(message).catch(fail);
      return;
    }
    if (tag === 'GEODA_PAGE') return publish('page', message);
    if (tag === 'GEODA_LINK') return evidence.push(message);
    if (tag === 'GEODA_ERROR') {
      if(typeof message.error!=='string'||typeof message.op!=='string')throw Error('Invalid native error.');
      if(message.op==='save'&&projectSave){
        projectSave.cleanup().catch(e=>console.warn(errorMessage(e)));
        projectSave=null;
        if(!win.isDestroyed())win.webContents.send('saving',false);
      }
      if (message.op === 'applydata') {
        pendingEdit?.reject?.(Error(message.error));
        pendingEdit = null;
        return;
      }
      if (message.op === 'open') finishImport();
      if (message.op === 'analyze' && pendingAnalysis) {
        pendingAnalysis.reject(Error(message.error));
        pendingAnalysis = null;
        return;
      }
      if (message.op === 'open') {
        loading = false; pendingFile=null; pendingRecent=null; openingLayer=false;
        if(sampleRequest){sampleRequest.reject(Error(message.error));sampleRequest=null;return}
      }
      if (sustained) return fail(message);
      if (link) errors.push(message);
      else if (message.op === 'analyze' || message.op === 'clear_analysis')
        dialog.showErrorBox(ui('Spatial analysis failed'), message.error);
      else if (['open', 'save', 'layer'].includes(message.op))
        dialog.showErrorBox(
          ui(message.op === 'layer' ? 'Could not edit layer' : 'Could not ' + message.op + ' file'),
          message.error
        );
      else console.warn('Selection or page rejected', message.error);
      return;
    }
    // A final statistics frame can arrive while the native child exits.
    // Never inspect display bounds or recreate studies after the toolbar closes.
    if(closing||!win||win.isDestroyed())return;
    if(tag!=='GEODA_STATS'||typeof payload.epoch!=='string'||typeof payload.rows!=='number')
      throw Error('Invalid statistics frame.');
    const stats=payload as Active;
    const wasEmpty=!!latest?.empty;
    const first = !latest||wasEmpty;
    let restore:WindowRecipe[]|undefined;
    const addedMap=openingLayer==='overlay'&&!sampleRequest&&stats.epoch!==latest?.epoch;
    const replacing=!first && loading && !openingLayer && stats.epoch!==latest?.epoch;
    const tableOnly=stats.project?.layers?.every(layer=>!layer.epsg);
    // A table-only replacement can reuse the open grid. Link tests keep
    // their explicitly opened observer grid across sample changes.
    if(replacing && table && !tableOnly && !link)table.close();
    if(stats.epoch!==latest?.epoch){
      if(stats.project&&(first||loading)&&!openingLayer)
        openedProject=/\.gda$/i.test(pendingRecent?.key??'')?pendingRecent:null;
      if(stats.project&&(first||loading))origins.opened(stats.project,pendingFile,openingLayer?latest.project:null);
      pendingFile=null;
      restore=first||loading&&!openingLayer?layerWindows.open(stats.project,converted?.views??sampleViews):
        layerWindows.switchTo(active().project,stats.project,studies.snapshot,pendingEdit?.views);
      openingLayer=false;
    }else if(stats.project)layerWindows.prune(stats.project);
    if (stats.epoch !== latest?.epoch) {
      if(pendingRecent)recent.remember(pendingRecent,stats.project);
      pendingRecent=null;
      loading = false;
      finishImport();
    }
    for(const [kind,p] of panels){
      const old=p.args.theme;
      if(p.epoch!==stats.epoch||old&&(old.field!==stats.theme?.field||old.method!==stats.theme?.method||old.k!==stats.theme?.k))
        dismissPanel(kind);
    }
    if(!stats.hasAnalysis)currentAnalysis=null;
    const profileTitles=(s:Snapshot)=>JSON.stringify(s?.theme?.profiles?.map(p=>p.title)??[]);
    const oldTitles=profileTitles(latest);
    latest = stats;
    if(addedMap)panel('layerSettings',{state:latest});
    for(const kind of ['layers','layerSettings','spatial','overview']){
      const host=panels.get(kind);
      if(host){host.args.state=stats;host.window.webContents.send('stats',stats)}
    }
    if(wasEmpty){dismissPanel('grid');dismissPanel('preferences')}
    if(wasEmpty||fullToolbar&&oldTitles!==profileTitles(stats))studies.menu(false,demoSession&&!emptyEpoch);
    if(fullToolbar)studies.updateTime(!!latest.theme?.time?.groups?.length);
    if(sampleRequest&&!loading){sampleRequest.resolve(stats.epoch);sampleRequest=null}
    sql.refresh();
    studies.publish(stats);
    if(restore?.length){
      const home=screen.getDisplayMatching(win.getBounds());
      const others=otherAreas(home,screen.getAllDisplays());
      for(const view of restoreLayout(restore,home.workArea,680,others))studies.open(view.kind,undefined,view);
    }
    publish('stats', stats);
    // Table is a user-opened view. Data without a mappable layer needs it
    // immediately. Selection tests explicitly exercise the grid on startup.
    if (first && sustained) showTable();
    else if (fullToolbar && (first||replacing) && tableOnly && !table) showTable();
    const { seq: rev, rows, selected, slope, calls } = stats;
    if (bench || smoke) assert.equal(rows, 100000);
    if (bench && rev === 1) {
      assert(win.isVisible() && !win.isMinimized());
      console.log(
        'ROLES',
        JSON.stringify([...app.getAppMetrics().map(({ pid, type }) => [pid, type]), [child.pid, 'Rust']])
      );
    }
    const { pageFlags, ...summary } = stats;
    const state = {
      ...summary,
      selectionRev: stats.rev,
      rev,
      bench,
      showTheme: fullToolbar || panelHeight > 0,
      showLayers: fullToolbar,
      demo:demoSession&&!emptyEpoch,
    };
    if (bench || smoke) states.push(state);
    if (!win.isDestroyed()) win.webContents.send('stats', state);
    if (first && link&&!wasEmpty)
      void import('../../tools/link.mts').then(({link})=>link({
        studies,
        studyResults,
        getTable: () => table,
        getToolbar: () => win,
        mapPanel,
        getState: active,
        click,
        send,
        openSpatial, openFile,
        previewCsv,
        saveFile,
        saved,
        evidence,
        errors,
        cancelAnalysis: () => owner.stdin.write('CANCEL_ANALYSIS\n'),
        reports,
        spatialVisible: () => {
          if (!visible) owner.stdin.write('TEST_VISIBLE\n');
          return visible;
        },
        allVisible: () => {
          if (!visible) owner.stdin.write('TEST_VISIBLE\n');
          return visible;
        },
        brushReports,
        brush: (kind:string) => owner.stdin.write('TEST_' + kind + '\n'),
        demo: (name:string) => path.resolve(__dirname, '../../assets/demo', name),
      }))
        .then(() => {
          tested = true;
          owner.stdin.end('EXIT\n');
        })
        .catch(fail);
  });
  child.on('close', (code) => {
    if(owner!==child)return;
    mapMcp?.close();
    finishImport();
    sql.close();
    pendingEdit?.reject?.(Error('The workspace closed.'));
    pendingEdit = null;
    assert.equal(code, 0);
    if (bench) {
      const count = process.env.GEODA_LONG_BRUSH === '1' ? 360 : 60;
      assert.equal(states.length, count + 7);
      assert.equal(states.at(-1)!.calls, count + 6);
      assert.deepEqual(commits.at(-1), [count + 7, states.at(-1)!.selected]);
      assert(win.isVisible() && !win.webContents.isCrashed());
      fs.writeFileSync(path.join(out, 'toolbar.json'), JSON.stringify({ states, commits }));
      assert.deepEqual(
        commits,
        states.map((s) => [s.rev, s.selected])
      );
      console.log('WINIT_OK', count, commits.length);
    }
    if (link) assert(tested);
    if (smoke) {
      assert(tested);
      console.log('PASS winit histogram, invert, clear, linked map and scatter drags, new windows');
    }
    sql.shutdown().finally(() => app.exit(0));
  });
}
app.whenReady().then(async () => {
  // File import and export use the native picker in main. No renderer
  // needs access to location, devices, notifications or other site grants.
  session.defaultSession.setPermissionRequestHandler((_view, _name, reply) => reply(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  const { x, y, width } = screen.getPrimaryDisplay().workArea;
  const mac=process.platform==='darwin';
  const toolbarWidth=fullToolbar?Math.min(width,process.platform==='win32'?1200:1100):1050;
  win = new BrowserWindow({
    ...(fullToolbar?{title:'GeoDa Next',maximizable:false}:{
      titleBarStyle:'hiddenInset',trafficLightPosition:{x:14,y:30}
    }),
    x: x + Math.floor((width - toolbarWidth) / 2),
    y: y + 4,
    width: toolbarWidth,
    height: fullToolbar?(mac?80:120)+(toolbarWidth<760?36:0):76+panelHeight,
    resizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    webPreferences: {
      preload: path.join(__dirname, '../../dist/desktop/preload.cjs'),
      sandbox: true,
      contextIsolation: true,
      backgroundThrottling: false,
    },
  });
  if (fullToolbar) studies.menu(!demoSession,demoSession);
  if(fullToolbar&&process.argv.includes('--map-mcp')){
    mapMcp=serve({
      send,getState:()=>!closing&&!loading&&!pendingCsv&&!pendingAnalysis&&!pendingEdit&&latest,
      redraw:()=>win.webContents.send('map-options','refresh'),
      allowTiles:epoch=>win.webContents.send('enable-tiles',epoch),
      workspace:{
        ...studies.automation,
        tableDigits:()=>profileDigits??null,
        projectFiles:()=>origins.describe(active().project),promptProject,
        dissolve:(epoch,params)=>sql.invoke({epoch,op:'tools',request:{...params,op:'spatial',method:'dissolve'}}),
        join:(epoch,params)=>sql.invoke({epoch,op:'tools',request:{...params,op:'join'}}),
        merge:(epoch,params)=>sql.invoke({epoch,op:'tools',request:params?{...params,op:'merge'}:{op:'catalog'}}),
        encodeTime,
        aggregate:(epoch,params)=>sql.invoke({epoch,op:'tools',request:{...params,op:'aggregateRows'}}),
        emptyGrid,
        connectSource(entry){
          if(!latest?.empty||panels.has('connect')||pendingCsv||loading)throw Error('Finish the current data source first');
          panel('connect',{entry});
          if(!panels.has('connect'))throw Error('Cannot open source window');
        },
        basemapSettings(live){
          if(panels.has('basemap'))throw Error('Finish the current basemap dialog first');
          mapPanel(live?'transparency':'baseOptions');
        },
        layerSettings(){
          if(panels.has('connect'))throw Error('Finish the current layer dialog first');
          mapPanel('layerSettings');
        },
        async addMapLayer(name,entry){
          if(panels.has('connect')||panels.has('layerSettings'))throw Error('Finish the current layer dialog first');
          return addMapLayer(name,entry);
        },
        openSample:openSampleFromTool,
        tableTool,
        showTable(){
          showTable();
          return !!table?.isVisible();
        },
        preview:args=>{
          if(!table||table.isDestroyed())throw Error('Open a Calculator, Merge or Join preview first.');
          return rendererQuery(table,'preview-query',args);
        },
        async edit(epoch,edit,resultView){
          await applyEdit(epoch,edit,()=>!closing&&!loading&&latest?.epoch===epoch,resultView);
          return latest.epoch;
        }
      }
    });
  }
  win.webContents.on('render-process-gone', (_, info) => fail(info.reason));
  win.on('close', (event) => {
    if (!child || child.exitCode !== null) {
      mapMcp?.close();
      sql.shutdown().finally(()=>app.exit(0));
      return;
    }
    event.preventDefault();
    if(projectSave){projectSave.closeAfter=true;return;}
    if (!closing) {
      sql.close();
      closing = true;
      child.stdin.end('EXIT\n');
    }
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event) => event.preventDefault());
  await win.loadFile(path.join(__dirname, '../../apps/desktop/index.html'));
  if (smoke && app.isPackaged) {
    const permission = await win.webContents.executeJavaScript(
      "navigator.permissions.query({name:'geolocation'}).then(p=>p.state)");
    assert.equal(permission, 'denied');
    console.log('PASS denied geolocation');
  }
  if (bench || smoke || link || sustained) {
    const cycles=link&&process.env.GEODA_BOOK141==='1'?
      lessonCycles(process.env.GEODA_LESSON_CYCLES):0;
    const limit=process.env.GEODA_BOOK87 === '1' ? 240000 : sustained || process.env.GEODA_SQL13 === '1' ? 120000 : bench ? 90000 : 30000;
    setTimeout(() => fail('toolbar timeout'), limit+cycles*40000);
  }
});
