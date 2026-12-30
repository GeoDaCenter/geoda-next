import {normalizeMapGraph} from './graph-display.ts';
import {methods,rateKinds} from './analysisViews.ts';
import {clusterKinds} from './clusterViews.ts';
import {lisaPeriods,moranPeriods} from './periods.ts';
import {localMaps,viewState} from './view-state.ts';
import {rateLegend} from './rateCalculations.ts';
import {outlineOptions} from './map-frame.ts';
import {groupOf,parallelPeriods,plotPeriods,scatterPeriods,missingAxes} from './periods.ts';
import {moranKinds,scatterKinds} from './moranViews.ts';
import {pairKinds} from './pairViews.ts';
import type {WindowRecipe} from './layer-views.ts';
import type {ViewOptions} from './build-view.ts';
import {isRecord} from './guards.ts';

type Row=Record<string,unknown>;
type LiveWindow={
  id:string|number;kind:string;version?:number;role?:string;sourceId?:string|number|null;
  settings?:WindowRecipe|undefined;savedView?:WindowRecipe|undefined;confirmed?:number|undefined;
  boundWeights?:string|undefined;summary?:Row|undefined;mapGraph?:Row|undefined;plotOptions?:Row|undefined;
  output?:unknown;ready?:boolean;facet?:unknown;connectivityView?:boolean;outline?:Row|undefined;
  members?:unknown;lisaRun?:unknown;outputs?:unknown;
};
type WindowOutput=Row&{
  title:string;moran?:WindowRecipe;periodIssue?:Row;fields?:string[];view:Row;
  split:Row;result:Row&Parameters<typeof rateLegend>[0]&{fields?:string[]};
  style:{cartogram?:boolean;method?:string;breaks?:number[];coOrder?:number[];legend:{label:string;count:number}[]};
};
export type WindowSummary=Row&{missingPeriods?:Row[];syncFields?:boolean[];legend?:unknown[];recipe?:Row;mapGraph?:{ready:boolean;error?:string}};
export type WindowDescription=Row&{
  id:string;kind:string;version:number;sourceId?:string|null;role?:string|undefined;plotKind?:string;
  fields?:string[];options?:Row|undefined;summary?:WindowSummary|undefined;ready:boolean;
  weightSources?:string[];
};
// Each renderer reports the actual state of its controls after mounting.
// Keep that acknowledgement separate from the serializable view. Version
// changes invalidate late notifications from the previous set of controls.
export function describeWindow(item:LiveWindow,epoch:string|number):WindowDescription{
  const output=item.output as WindowOutput;
  if(item.kind==='mapOutput'&&!output)throw Error('Missing map output.');
  if(item.kind==='mapOutput')return {id:epoch+'/'+item.id,kind:item.kind,version:item.version??0,
    sourceId:item.sourceId==null?null:epoch+'/'+item.sourceId,role:item.role,title:output.title,
    ...(item.role==='localScatter'&&output.moran?{plotKind:output.moran.kind,
      ...(item.ready?{options:item.plotOptions,summary:item.summary}:{})}:{}),
    ...(item.role==='conditionalLisa'?{summary:{...output.periodIssue,recipe:output.split.recipe,axes:output.split.axes,rows:output.split.rows,cols:output.split.cols}}:{}),
    ...(item.role==='significance'&&output.renderer==='lisa'&&output.colors?{summary:{...output.periodIssue,
      ...(typeof output.sync==='boolean'?{sync:output.sync}:{}),
      ...(typeof output.syncSecond==='boolean'?{syncSecond:output.syncSecond}:{}),
      ...(output.syncFields?{syncFields:output.syncFields}:{}),
      cuts:output.view.cuts,neighborless:output.view.neighborless,cutoff:output.view.cutoff,permutationFloor:output.view.floor,correction:output.correction,
      inference:output.result.inference,permutations:output.result.permutations,
      seed:output.result.seed,ranges:output.result.ranges}}:{}),
    ...(item.role==='outline'&&output.style?.cartogram?{options:item.outline,summary:{
      method:output.style.method,breaks:output.style.breaks,
      legend:(output.style.coOrder??output.style.legend.map((_,i)=>i)).map(id=>{
        const {label,count}=output.style.legend[id]!;return {id,label,count};
      })
    }}:{}),
    ...(item.role==='referenceRate'&&output.result?.map?{
      options:{mapGraph:item.mapGraph},...(typeof item.mapGraph?.matrix==='string'?{weightSources:[item.mapGraph.matrix]}:{}),
      summary:{legend:rateLegend(output.result),mapGraph:item.summary}}:{}),
    fields:output.moran?.fields??output.fields??output.result?.fields??[],map:output.renderer==='neighbor'?'matches':output.type,ready:item.ready===true};
  const view=item.settings??item.savedView;
  const {kind,id,version=0,confirmed,summary}=item;
  const options:ViewOptions|undefined=view?.options;
  const named=localMaps.includes(kind)||moranKinds.includes(kind);
  const sources=[
    named&&!['@rook','@queen','@knn'].includes(options?.weights??'')&&options?.weights,
    options?.weightsName,
    options?.mapGraph?.matrix,
    options?.referenceRate?.startsWith('weights:')&&options.referenceRate.slice(8),
    !named&&options?.weights==='active'&&item.boundWeights,
    kind==='weights22'&&(item.facet==='connectivity'||item.connectivityView)&&summary?.matrix
  ].filter((name):name is string=>typeof name==='string'&&!!name);
  return {id:epoch+'/'+id,kind:view?.kind??kind,...(sources.length?{weightSources:[...new Set(sources)]}:{}),version,ready:confirmed===version,
    ...(view?{fields:view.fields,options:view.options,summary}:{})};
}
export function recordWindow(item:LiveWindow,version:number,fields:unknown,options:unknown,summary?:Row|null,activeWeights?:string){
  const output=item.output as WindowOutput|undefined;
  const settings=isRecord(options)?options:undefined;
  if(version!==(item.version??0))return false;
  if(item.kind==='mapOutput'&&item.role==='outline'&&output?.style?.cartogram){
    const frame=outlineOptions(options);
    if(!frame)return false;
    item.outline=frame;
    return false;
  }
  if(item.kind==='mapOutput'&&item.role==='referenceRate'&&output?.renderer==='rate'){
    const graph=normalizeMapGraph(settings?.mapGraph);
    if(settings?.mapGraph&&!graph)return false;
    item.mapGraph=graph??undefined;
    item.summary=graph&&summary?{ready:summary.ready===true,edges:summary.edges,
      neighbors:summary.neighbors,error:summary.error}:undefined;
    return false;
  }
  if(item.kind==='mapOutput'&&item.role==='localScatter'&&output?.moran){
    // A plot is ready only after the Rust fit for this exact parent recipe.
    // Keep it out of settings, otherwise it becomes a second project view.
    const recipe=output.moran;
    const view=summary&&Array.isArray(fields)&&viewState(recipe.kind,fields,options);
    if(!view||!summary||JSON.stringify(fields)!==JSON.stringify(recipe.fields)||view.options.weights!==recipe.options.weights){
      item.ready=false;
      item.summary=item.members=item.plotOptions=undefined;
      return false;
    }
    const {members,...stats}=summary;
    item.summary=stats;
    item.members=members;
    item.plotOptions=view.options;
    item.ready=true;
    return true;
  }
  if((['regression','HISTOGRAM','box','SCATTER','matrix','movie','bubble','pcp','3d','conditional'].includes(item.kind)||item.kind==='cartogram'||item.kind==='colocation'||localMaps.includes(item.kind)||item.kind==='neighborMatch'||pairKinds.includes(item.kind)||moranKinds.includes(item.kind)||clusterKinds.includes(item.kind)||item.kind==='weights22'||methods.includes(item.kind))&&fields===null&&options===null){
    // Editing the source controls removes the old result from both the UI
    // and the list of restorable windows until the next successful run.
    item.boundWeights=undefined;
    item.settings=item.savedView=item.confirmed=item.summary=item.lisaRun=item.members=item.outputs=undefined;
    return true;
  }
  // The method menu can change a result without replacing its host window.
  const kind=settings?.resultKind??item.kind;
  if(typeof kind!=='string')return false;
  if(kind!==item.kind&&scatterKinds[item.kind as keyof typeof scatterKinds]!==kind&&![rateKinds,['ward','kmeans']].some(f=>f.includes(item.kind)&&f.includes(kind)))return false;
  const v=viewState(kind,fields,options);
  if(!v)return false;
  if(item.confirmed!==version||!item.settings)item.boundWeights=activeWeights;
  item.confirmed=version;
  item.settings=v;
  if((['regression','neighborMatch','HISTOGRAM','box','SCATTER','matrix','mapView','bubble','pcp','conditional'].includes(item.kind)||item.kind==='cartogram'||item.kind==='colocation'||localMaps.includes(item.kind)||pairKinds.includes(item.kind)||moranKinds.includes(item.kind)||clusterKinds.includes(item.kind)||methods.includes(item.kind))&&summary){
    const {members,outputs,...stats}=summary;
    item.outputs=outputs;
    item.members=members;
    item.summary=stats;
  }else item.summary=summary??undefined;
  return true;
}
export function synced(window:WindowDescription,time:{index:number}){
  const {kind,fields}=window;
  const options:ViewOptions|undefined=window.options;
  if(!fields||!options)return true;
  if(localMaps.includes(kind)){
    const next=lisaPeriods(time,kind,fields,options);
    return next.fields.every((f,i)=>f===fields[i])&&next.horizontalField===options.horizontalField&&next.verticalField===options.verticalField&&
      JSON.stringify(next.missingPeriods)===JSON.stringify((window.summary?.missingPeriods??[]).map(({field,name,...gap})=>gap))&&
      JSON.stringify(next.conflicts)===JSON.stringify(window.summary?.conflicts??[]);
  }
  if(kind==='spatialCorrelogram'){
    const group=groupOf(time,fields[0]);
    if(!group||window.summary?.failedPeriod===time.index)return true;
    const next=group.fields[time.index];
    return !next?window.summary?.missingPeriod===time.index:fields[0]===next&&window.summary?.missingPeriod===undefined;
  }
  if(rateKinds.includes(kind)){
    if(!fields.some(f=>groupOf(time,f)))return true;
    if(window.summary?.failedPeriod===time.index)return true;
    const next=parallelPeriods(time,fields,options.syncFields);
    return next.fields.every((f,i)=>f===fields[i])&&
      JSON.stringify(next.missingPeriods)===JSON.stringify(window.summary?.missingPeriods??[])&&
      JSON.stringify(next.conflicts??[])===JSON.stringify(window.summary?.conflicts??[])&&
      window.summary?.failedPeriod===undefined;
  }
  if(kind==='pcp'||moranKinds.includes(kind)){
    const next=kind==='pcp'?parallelPeriods(time,fields,options.syncFields):moranPeriods(time,kind,fields,options);
    if(!next)return true;
    return next.fields.every((f,i)=>f===fields[i])&&
      JSON.stringify(next.missingPeriods)===JSON.stringify(window.summary?.missingPeriods??[])&&
      JSON.stringify(next.conflicts??[])===JSON.stringify(window.summary?.conflicts??[]);
  }
  if(kind==='bubble'||kind==='3d'||kind==='conditional'||kind==='cartogram'){
    if(window.summary?.failedPeriod!==undefined)return window.summary.failedPeriod===time.index;
    const slots=kind!=='bubble'?fields:[fields[0]!,fields[1]!,fields[2]??'',options.colorField??''];
    const next=plotPeriods(time,slots,options.syncFields);
    return next.fields.every((f,i)=>f===slots[i])&&JSON.stringify(next.missingPeriods)===JSON.stringify(window.summary?.missingPeriods??[]);
  }
  if(kind==='SCATTER'){
    const axes=scatterPeriods(time,fields,options);
    const gaps=missingAxes(axes);
    return axes.every((a,i)=>a.field===fields[i])&&JSON.stringify(gaps)===JSON.stringify(window.summary?.missingPeriods??[]);
  }
  return fields.every((name,i)=>{
    const flag=i?'syncSecond':'sync';
    const group=groupOf(time,name);
    if((kind==='HISTOGRAM'||kind==='box')&&options.sync&&group){
      if(!group.fields[time.index])return window.summary?.missingPeriod===time.index;
      if(window.summary?.missingPeriod!==undefined)return false;
    }
    return !options[flag]||!group||name===group.fields[time.index];
  });
}
