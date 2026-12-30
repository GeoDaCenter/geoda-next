import {isList,isRecord,isStringList,finite} from './guards.ts';
import type {Bounds,Placement} from './screen-rect.ts';
type Project = {
  viewIds?: (string|number)[];
  layers: {name: string;visible: boolean;active: boolean;opacity: number;appearance?: unknown;epsg: number;rows: number}[];
};
type Peer = {
  output?: Record<string,unknown>|undefined;outputs?: Record<string,unknown>|undefined;
  role?: string;version?: number;ready?: boolean;summary?: Record<string,unknown>|undefined;
  mapGraph?: Record<string,unknown>|undefined;outline?: Record<string,unknown>|undefined;
};
const pixel=(value: unknown): value is number=>finite(value)&&Math.abs(value)<=32768;
const numbers=(value: unknown): value is number[]=>isList(value)&&value.every(finite);
function rateData({keys,result}: Record<string,unknown>){
  if(!isStringList(keys)||!isRecord(result)||!isRecord(result.map)||!numbers(result.map.classes)||
      !isList(result.groups)||!numbers(result.values)||result.values.length!==keys.length)
    throw Error('Invalid rate map data.');
  return {keys,result:{map:{classes:result.map.classes},groups:result.groups,values:result.values}};
}
// Only window placement and presentation settings travel in a project. Rendered data and callbacks
// never enter the project format. One slot is one subordinate result map.
import {displayHint} from './screen-rect.ts';
import {scatterKinds,scatterStyle,moranOptions} from './moranViews.ts';
import {outlineOptions} from './map-frame.ts';
import {normalizeMapGraph} from './graph-display.ts';
import {cartClasses} from './cartogram.ts';
import {rateRows,saveRates} from './rateCalculations.ts';
const slots: Record<string,string[]>={
  validity22:['validationReport'],
  regression:['regressionReport'],
  averages:['averagesReport'],
  neighborMatch:['reference','attribute','spatial'],compare:['second'],movie:['second'],
  cartogram:['outline'],moranDiff:['period'],
  rate:['referenceRate'],risk:['referenceRate'],eb:['referenceRate'],spatialrate:['referenceRate'],spatialeb:['referenceRate']
};
import local from './lisa-methods.json' with {type:'json'};
function permitted(kind: string,role: string){
  if(role==='localParallel')return kind==='gearyMulti';
  return (local.includes(kind)&&kind!=='neighborMatch'?['paired','conditionalLisa','significance','box','continuous','localScatter']:slots[kind]||[]).includes(role);
}
function placements(kind: string,input: unknown){
  const out: Record<string,Placement>={};
  if(!isRecord(input))return out;
  for(const [role,entry] of Object.entries(input||{})){
    if(!permitted(kind,role)||!isRecord(entry))continue;
    const {x,y,width,height}=entry;
    if(pixel(x)&&pixel(y)&&pixel(width)&&pixel(height)&&width>=280&&height>=180)
      out[role]={x,y,width,height,...displayHint(entry),...(entry.closed===true?{closed:true}:{})};
    else if(entry.closed===true)out[role]={closed:true};
    if(out[role]&&role==='localScatter'&&Object.hasOwn(scatterKinds,kind)){
      const style=scatterStyle(entry.scatterStyle);
      if(style)out[role].scatterStyle=style;
    }
    if(out[role]&&role==='outline'&&entry.outline){
      const options=outlineOptions(entry.outline);
      if(options)out[role].outline=options;
    }
    const graph=role==='referenceRate'&&normalizeMapGraph(entry.mapGraph);
    if(out[role]&&graph)out[role].mapGraph=graph;
  }
  return out;
}
function position(area: {width: number;height: number},rect: Partial<Bounds>,role: string){
  if(role==='conditionalLisa'){
    const width=Math.min(area.width,900),height=Math.min(area.height,580);
    return {source:rect,map:{x:Math.floor((area.width-width)/2),y:Math.floor((area.height-height)/2),width,height}};
  }
  const gap=8, width=Math.min(1680,area.width-2*gap);
  const three=role==='attribute'||role==='spatial';
  const cols=three&&width>=1440?3:2;
  const first=Math.min(width,Math.max(680,Math.round(width*(cols===3?.44:.55))));
  const rest=Math.max(370,Math.floor((width-first)/(cols-1))-gap);
  const x=Math.round((area.width-width)/2),y=Math.max(0,Math.min(rect.y??0,area.height-540));
  const height=Math.min(Math.max(540,Math.round(rect.height??540)),area.height-y);
  const offset=['attribute','localScatter','localParallel'].includes(role)?1:0;
  const shift=offset&&cols===2?32:0;
  return {source:{x,y,width:first,height},map:{
    x:Math.min(area.width-rest,x+first+gap+offset*(cols===3?rest+gap:0))-shift,
    y:y+shift,width:rest,height:height-shift}};
}
export type LinkedModel = Record<string,unknown> & {title: string;renderer: string;keys: string[]};
function validModel(kind: string,role: string,model: unknown,n: number): model is LinkedModel|null|undefined{
  if(model==null)return permitted(kind,role);
  if(!isRecord(model))return false;
  if(model.moran){
    if(!isRecord(model.moran))return false;
    const {kind:method,fields,options}=model.moran;
    if(role!=='localScatter'||!Object.hasOwn(scatterKinds,kind)||typeof method!=='string'||method!==scatterKinds[kind as keyof typeof scatterKinds]||
      !isStringList(fields)||
      !moranOptions(method,fields,options||{}))return false;
  }
  const columns=model.columns;
  if(role==='localParallel'&&(!isStringList(model.fields)||model.fields.length<2||model.fields.length>32||
    !isRecord(columns)||!model.fields.every(f=>Array.isArray(columns[f])&&columns[f].length===n)))return false;
  if(model&&role==='averagesReport'&&(!isRecord(model.report)||!Array.isArray(model.report.coefficients)||!Array.isArray(model.periods)||model.periods.length!==2))return false;
  if(model&&['regressionReport','validationReport'].includes(role)&&typeof model.text!=='string')return false;
  const renderer=['validationReport','regressionReport','averagesReport','localScatter','localParallel'].includes(role)?role:role==='referenceRate'?'rate':kind==='neighborMatch'?'neighbor':local.includes(kind)?'lisa':'stat';
  return permitted(kind,role)&&model.renderer===renderer&&
    typeof model.title==='string'&&isStringList(model.keys)&&model.keys.length===n;
}
// Read from the acknowledged child. An old dialog must never save the
// replacement result or a different rate from its parent window.
function referenceEdit(peer: Peer,{version,category,field}: Record<string,unknown>){
  if(!peer?.ready||peer.role!=='referenceRate'||peer.output?.renderer!=='rate'||
    version!==(peer.version??0)||typeof category!=='boolean'||typeof field!=='string')
    throw Error('Map settings changed. Refresh geoda_workspace_state.');
  const {keys,result}=rateData(peer.output);
  const rows=rateRows(keys,result);
  return saveRates(field,keys,category?rows.categories:rows.values);
}
function analysisRows({output,outputs}: Peer){
  if(output&&isStringList(output.keys)&&output.keys.length<=1000){
    if(output.renderer==='stat'&&isRecord(output.style)&&output.style.cartogram){
      const {classes,legend,coOrder}=output.style;
      if(!numbers(classes)||!isList(legend)||coOrder!=null&&!numbers(coOrder))throw Error('Invalid cartogram classes.');
      return {keys:output.keys,...cartClasses({classes,legend,...(coOrder?{coOrder}:{})})};
    }
    if(output.renderer==='rate')return rateRows(output.keys,rateData(output).result);
  }
  return outputs;
}
// Keep field lists and geometries out of brush notifications to result windows.
function layerList(project: Project){
  return project?.layers?.map(({name,visible,active,opacity,appearance,epsg,rows},index)=>({
    name,visible,active,opacity,appearance,epsg,rows,id:project.viewIds?.[index]??index
  }));
}
function overlayShapes({project,extent,layers}: {project: Project;extent: number[];layers: unknown[]}){
  const overlays: Record<string|number,unknown>={};
  layerList(project).forEach(({id,epsg,active},index)=>{
    if(!active&&epsg)overlays[id]=layers[index];
  });
  return {overlays,extent};
}
function referenceGraph(peer: Peer,version: number,mapGraph: Record<string,unknown>|undefined){
  if(!peer?.ready||peer.role!=='referenceRate'||peer.output?.renderer!=='rate'||(peer.version??0)!==version)
    throw Error('Choose a ready reference rate map.');
  peer.version=version+1;
  peer.ready=false;
  peer.summary=undefined;
  peer.mapGraph=mapGraph;
  peer.output={...peer.output,mapGraph};
}

function updateOutline(peer: Peer,version: number,outline: Record<string,unknown>){
  if(!peer?.ready||peer.role!=='outline'||!isRecord(peer.output?.style)||!peer.output.style.cartogram||(peer.version??0)!==version)
    throw Error('Choose a ready cartogram companion map.');
  peer.version=version+1;
  peer.ready=false;
  peer.outline=outline;
  peer.output={...peer.output,outline};
}
export {updateOutline,referenceGraph,referenceEdit,layerList,overlayShapes,analysisRows,permitted,placements,position,validModel};
