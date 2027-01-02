import {oneOf,finite,safeInteger,isInteger,isRecord,isList,isStringList} from './guards.ts';
import type {WindowRecipe} from './layer-views.ts';
import type {Placement} from './screen-rect.ts';
import {geometryProjection} from './geometry-outputs.ts';
import * as classicMaps from './classicMaps.ts';
type Options = Record<string,unknown>;
const pixel=(v: unknown): v is number=>finite(v)&&Math.abs(v)<=32768;
import {localFields,localMaps,timedLisaKinds,lisaComparisons,lisaMethods,lisaBins,lisaBinsByMethod,lisaDefaults,localMoranKinds,quantileKinds,joinKinds,quantileOptions,lisaStyle,matchDisplay,heatKeys,mapHeatStyle,mapShapeStyle,matchDefaults,matchPanels,matchOperators,matchOptions,matchPlan,lisaOptions} from './local-options.ts';
import {conditionalAxes,conditionalFields,conditionalNames,conditionalRoles,conditionalOptions,pcpLimit,axisPages,axisRange,multiOptions} from './multiview-options.ts';
import {multiKinds,fitWindow,fitComparisonRow,restoreLayout,studyWidth} from './window-layout.ts';
import {analysisOptions} from './density-options.ts';
// Data-only allowlist for a portable set of independently linked windows.
// Never replay commands or external resources from a project file.
import {classicOptions} from './classicRegression.ts';
import {checkedRegression} from './regression-view.ts';
import {methods as studies,rateKinds,analysisOptions as studyOptions,autoAnalysis} from './analysisViews.ts';
import {validMatchIds,densityMaps,clusterSwatch,clusterMapKinds,partitions,automaticPartition} from './clusterViews.ts';
import {connectivityDisplay,normalizeMapGraph} from './graph-display.ts';
import {mapCamera,legendLayout,mapAppearance} from './map-frame.ts';
import {displayHint} from './screen-rect.ts';
import {placements} from './map-windows.ts';
import onlineThemes from './baseStyles.json' with {type:'json'};
const baseSources=['none','earth','atlas','maplibre',...Object.keys(onlineThemes)];
import {cartOptions} from './cartogram.ts';
import {coOptions,coLimit} from './colocation.ts';
import {regionKinds,regionAuto} from './regionalViews.ts';
import {moranKinds,moranOptions} from './moranViews.ts';
import {pairKinds,pairOptions} from './pairViews.ts';
const counts: Record<string,number|null>={...Object.fromEntries(pairKinds.map(k=>[k,-1])),...Object.fromEntries(moranKinds.map(k=>[k,-1])),...Object.fromEntries(regionKinds.map(k=>[k,null])),...Object.fromEntries(studies.map(k=>[k,-1])),regression:-1,neighborMatch:-1,bubble:-1,pcp:-1,'3d':3,matrix:-1,conditional:-1,SCATTER:2,HISTOGRAM:1,box:-1,averages:-1,compare:2,cartogram:2,colocation:-1,movie:-1,mapView:1,weights22:-1,kmeans:null,kmedians:null,ward:null,dbscan30:null,hdbscan30:null,heat30:null,...localFields};
const styles=['','unique','box15','box30','quartiles','geoquantile','sextiles','octiles','geoequal','geojenks','stddev','percentile'];
import {indicatorFields,mapIndicator} from './indicatorViews.ts';
const relatedFields=['initialField','upperField','indicator','boundField','colorField','group','coreField','reference','secondReference','horizontalField','verticalField','compareField','compareSecond'];
function isRecipe(v: unknown): v is WindowRecipe{
  return isRecord(v)&&typeof v.kind==='string'&&isStringList(v.fields)&&isRecord(v.options);
}
function viewFields({fields,kind,options}: WindowRecipe){
  const xy=pairKinds.includes(kind)&&isStringList(options.coordinates)?options.coordinates:[];
  const {originIndicator,targetIndicator,additional}=options;
  const indicators=oneOf(kind,['validity22','match22'])&&typeof originIndicator==='string'&&typeof targetIndicator==='string'?
    indicatorFields({originIndicator,targetIndicator,additional:isStringList(additional)?additional:[]}):[];
  const related=relatedFields.map(k=>options[k]).filter((field): field is string=>typeof field==='string'&&!!field);
  return [...new Set([...fields,...xy,...indicators,...related])];
}
function canRestoreFields(view: WindowRecipe,data: {columns: object;textConditions?: object}){
  const axes=view.kind==='conditional'?conditionalAxes(view.options):[];
  if(view.kind==='HISTOGRAM'&&view.options.method==='unique')return view.fields.every(f=>
    Object.hasOwn(data.columns,f)||Object.hasOwn(data.textConditions??{},f));
  return view.fields.every((f,i)=>Object.hasOwn(data.columns,f)||
    i<axes.length&&view.options[axes[i]!]==='unique'&&Object.hasOwn(data.textConditions??{},f));
}
// Cap replay by both features and links. Permutation comparisons keep their original ceiling.
function matchBudget(o: Options,n: number){
  return isInteger(o.neighborCount)&&n<=4096&&o.neighborCount<n&&n*o.neighborCount<=1000000&&(n<=1000||!o.matchPermutations);
}
// Single-field Animation loads one Rust permutation and values, without a pair of maps.
const movieLimit=50000;
function autoRestore(view: unknown,data: {keys: string[];columns: object;fields?: string[];textConditions?: object}){
  if(!isRecipe(view))return false;
  const rowLimit=view?.kind==='colocation'?coLimit:view?.kind==='movie'&&view.fields.length===1?movieLimit:1000;
  return !!view&&regionAuto(view,data.keys.length)&&automaticPartition(view,data.keys.length)&&(!studies.includes(view.kind)||autoAnalysis(view.kind,view.options,data.keys.length))&&(view.kind==='neighborMatch'?matchBudget(view.options,data.keys.length):data.keys.length<=rowLimit)&&view.fields.length<=(view.kind==='pcp'?pcpLimit:32)&&
    canRestoreFields(view,data)&&viewFields(view).every(f=>view.fields.includes(f)||Object.hasOwn(data.columns,f)||
      localMaps.includes(view.kind)&&Object.hasOwn(data.textConditions??{},f)&&
        (view.options.horizontalField===f&&view.options.hm==='unique'||view.options.verticalField===f&&view.options.vm==='unique')||
      view.kind==='validity22'&&data.fields?.includes(f));
}
// Carry only a validated recipe across the indicator edit, never a write instruction.
function cubeFields(indices: number[],fields: string[]){
  return [1,2,3].map(axis=>{
    const name=fields[indices.indexOf(axis)];
    if(!name)throw Error('Save all three MDS coordinates to open a 3D plot.');
    return name;
  });
}

function resultViews(snapshot: WindowRecipe[],view: Options,fields: unknown){
  if(!isList(fields)||!fields.every((f): f is Options & {field: string}=>isRecord(f)&&typeof f.field==='string'))
    throw Error('Expected saved output fields.');
  // The host marks the source window, even for identical side-by-side fits.
  // Derive captions from the actual write, never a second set of field names.
  if(view.kind==='mds'||view.kind==='tsne'){
    const {indices,reverse=[]}=view;
    if(!isList(indices)||!indices.every(isInteger)||!indices.length||indices.length!==fields?.length||
      new Set(indices).size!==indices.length||!Array.isArray(reverse)||
      reverse.some(i=>!indices.includes(i)))throw Error('Invalid embedding outputs');
    const saved: WindowRecipe[]=snapshot.map(v=>{
      if(!v.resumeTarget)return v;
      const sne=view.kind==='tsne';
      const count=sne?2:v.options.dimensions;
      const frame=sne?v.options.captureIteration:undefined;
      if(v.kind!==view.kind||!isInteger(count)||indices.some(i=>!isInteger(i)||i<1||i>count)||
        sne&&(!frame||view.iteration!==frame))throw Error('Embedding window changed');
      const prior=sne&&frame!==v.options.axisIteration?null:v.options.axisNames;
      const axisNames=isStringList(prior)?prior.slice():new Array<string>(count).fill('');
      indices.forEach((k,i)=>{axisNames[k-1]=(reverse.includes(k)?'−':'')+fields[i]!.field});
      return {...v,options:{...v.options,axisNames,...(sne?{axisIteration:frame}:{})}};
    });
    if(view.open3d){
      if(view.kind!=='mds'||indices.length!==3||!snapshot.some(v=>v.resumeTarget))
        throw Error('Save all three MDS coordinates to open a 3D plot.');
      // The column write can be reordered or sign-flipped. The linked cube
      // uses the actual saved columns in V1, V2, V3 order, with no second flip.
      saved.push({kind:'3d',fields:cubeFields(indices,fields.map(f=>f.field)),options:{}});
    }
    return checkedViews(saved);
  }
  if(view.kind==='clusterMap'){
    if(typeof view.method!=='string')throw Error('Invalid cluster map output');
    const density=densityMaps.includes(view.method);
    const limit=oneOf(view.method,['skater','redcap','azp','maxp','makespatial','validity22'])?64:20;
    const values=fields?.find(f=>f.field===view.field)?.values;
    if(view.method==='match22'){
      const ids=view.matchIds;
      if(fields?.length!==1||!view.field||!validMatchIds(ids)||!Array.isArray(values)||
          !values.some(v=>v!==null)||values.some(v=>v!==null&&!ids.includes(v)))throw Error('Invalid cluster match output');
      return checkedViews([...snapshot,{kind:'mapView',fields:[view.field],
        options:{style:'unique',clusterSource:view.method,matchIds:ids}}]);
    }
    if(!clusterMapKinds.includes(view.method)||!view.field||fields?.length>(view.method==='hdbscan30'?6:1)||
        !isList(values)||!values.length||!values.every(isInteger)||values.some(v=>(density?v<0:v<1||v>limit)))
      throw Error('Invalid cluster map output');
    const labels=[...new Set(values)].sort((a,b)=>a-b);
    if(density){
      if(labels.at(-1)===0)throw Error('No clusters found. Adjust the parameters and run again.');
      if(labels.length>64)throw Error('Unique Values supports up to 64 categories including noise.');
    }
    if(view.method==='ward'&&(!isInteger(view.k)||view.k<2||labels.length!==view.k||
        labels.some((value,i)=>value!==i+1)))throw Error('Saved labels do not match the dendrogram cut.');
    const colors=Object.fromEntries(labels.flatMap((v,i)=>{
      const color=clusterSwatch(density?i:v-1);
      return color?[[i,color]]:[];
    }));
    return checkedViews([...snapshot,{kind:'mapView',fields:[view.field],
      options:{style:'unique',colors,clusterSource:view.method,star:view.star}}]);
  }
  if(view.kind==='neighborMatch')return checkedViews([...snapshot,view]);
  if(!oneOf(view.kind,quantileKinds))throw Error('Expected a local result window');
  const [next]=checkedViews([view]);
  const bins=next?.options.quantiles;
  if(!next||!isList(bins)||fields.length!==bins.length||bins.some((bin,i)=>!isRecord(bin)||fields[i]?.field!==bin.field))
    throw Error('Indicator fields do not match the selected quantiles');
  return checkedViews([...snapshot,next]);
}
function viewState(kind: unknown,fields: unknown,options: unknown={},rect?: unknown): WindowRecipe|null{
  if(typeof kind!=='string'||!Object.hasOwn(counts,kind)||!isStringList(fields)||((counts[kind]??0)>0&&fields.length!==counts[kind])||
     fields.some(f=>typeof f!=='string'||!f||f.length>1024)||!isRecord(options))return null;
  const view: {kind: string;fields: string[];options: Options|null;rect?: Placement}={kind,fields,options:counts[kind]===null?analysisOptions(kind,fields,options):{}};
  if(kind==='cartogram')view.options=cartOptions(options);
  if(kind==='colocation')view.options=coOptions(fields,options);
  if(kind==='averages'){
    const {meanGroups=['selected','unselected'],periods=[0,0],seriesName='',fixed=true,
      valueRange=[],axisDigits=2,axisFixed=false,showSettings=true}=options;
    if(!fields.length||fields.length>4096||new Set(fields).size!==fields.length||
       typeof seriesName!=='string'||seriesName.length>1024||(fields.length>2&&!seriesName)||
       !Array.isArray(meanGroups)||meanGroups.length!==2||
       !meanGroups.every(g=>oneOf(g,['selected','unselected','all']))||
       (meanGroups.includes('all')&&!meanGroups.every(g=>g==='all'))||
       !Array.isArray(periods)||periods.length!==2||!periods.every(i=>isInteger(i)&&i>=0&&i<fields.length)||
       typeof fixed!=='boolean'||typeof axisFixed!=='boolean'||typeof showSettings!=='boolean'||!isInteger(axisDigits)||axisDigits<0||axisDigits>6||
       !Array.isArray(valueRange)||valueRange.length!==0&&
          (valueRange.length!==2||!valueRange.every(Number.isFinite)||valueRange[0]>=valueRange[1]))return null;
    view.options={meanGroups,periods,seriesName,fixed,valueRange,axisDigits,axisFixed,showSettings};
  }
  if(kind==='movie'){
    if(fields.length!==1&&fields.length!==2)return null;
    const {frame=0,speed,movieSpeed,cumulative=true,descending=false,loop=true,reverse=false,showSettings=true}=options;
    if(!safeInteger(frame)||frame<0||(speed!==undefined&&(movieSpeed!==undefined||!isInteger(speed)||speed<1||speed>10))||
        (movieSpeed!==undefined&&(!isInteger(movieSpeed)||movieSpeed<0||movieSpeed>100))||
        [cumulative,descending,loop,reverse,showSettings].some(v=>typeof v!=='boolean'))return null;
    // Save a paused cursor. Never serialize a pending selection or playback.
    view.options={frame,...(speed===undefined?{movieSpeed:movieSpeed??33}:{speed}),cumulative,descending,loop,reverse,showSettings};
  }
  if(kind==='regression')view.options=options.classic===true?classicOptions(fields,options):checkedRegression(fields,options);
  if(studies.includes(kind))view.options=studyOptions(kind,fields,options);
  if(kind==='weights22'){
    const {connectivity='histogram',axes=true,statistics=false,intervals=0,barColor,weightsName}=options;
    if(weightsName!==undefined&&(typeof weightsName!=='string'||!weightsName.trim()||weightsName.length>256))return null;
    if(fields.length||!oneOf(connectivity,['histogram','map','graph'])||typeof axes!=='boolean'||
      typeof statistics!=='boolean'||barColor!==undefined&&(typeof barColor!=='string'||!/^#[0-9a-f]{6}$/i.test(barColor))||
      !isInteger(intervals)||intervals<0||intervals>120)return null;
    const display=weightsName&&connectivity!=='histogram'?connectivityDisplay(connectivity,options.display):undefined;
    if(display===null||options.display!==undefined&&!display)return null;
    const paper=weightsName&&connectivity==='histogram';
    if(options.status!=null&&(!paper||typeof options.status!=='boolean')||
       options.background!=null&&(!paper||typeof options.background!=='string'||!/^#[0-9a-f]{6}$/i.test(options.background)))return null;
    view.options={connectivity,axes,statistics,intervals,
      ...(paper&&{status:options.status??true,background:options.background??'#ffffff'}),...(barColor&&{barColor}),...(weightsName&&{weightsName}),...(display&&{display})};
  }
  if(pairKinds.includes(kind))view.options=pairOptions(kind,fields,options);
  if(moranKinds.includes(kind))view.options=moranOptions(kind,fields,options);
  if(kind==='neighborMatch')view.options=matchOptions(fields,options);
  if(kind==='joinCo'&&(fields.length<2||fields.length>32))return null;
  if(oneOf(kind,['matrix','gearyMulti','box'])&&
     (fields.length<(kind==='box'?1:2)||fields.length>32||new Set(fields).size!==fields.length))return null;
  if(localMaps.includes(kind)){
    if(kind!=='quantileMulti'&&new Set(fields).size!==fields.length)return null;
    view.options=lisaOptions(options,kind,fields[0]);
    if('syncFields' in options){
      const flags=options.syncFields;
      if(!view.options||kind!=='gearyMulti'||!Array.isArray(flags)||flags.length!==fields.length||
          flags.some(value=>typeof value!=='boolean'))return null;
      view.options.syncFields=flags.slice();
    }
    if(quantileKinds.includes(kind)){
      const bins=quantileOptions(kind,fields,options);
      if(!view.options||!bins)return null;
      Object.assign(view.options,bins);
    }
  }
  if(multiKinds.includes(kind))view.options=multiOptions(kind,fields,options);
  if(kind==='conditional')view.options=conditionalOptions(fields,options);
  if(!view.options)return null;
  if(options.mapGraph!==undefined){
    const g=normalizeMapGraph(options.mapGraph);
    if(!['mapView','colocation',...rateKinds].includes(kind)||!g)return null;
    view.options.mapGraph=g;
  }
  const flags=kind==='matrix'?['axisFixed','standard','regimes','linear','lowess','slopes','details']:
    kind==='conditional'?['regression','status','legendFixed','showAxes','slopes','axisFixed','displayFixed','outlines','scientific','boundary']:kind==='SCATTER'?['axisFixed','displayFixed','syncX','syncY','timeScale','timeScaleX','timeScaleY','fixed','regimes','statistics','origin','status','linear','lowess','standard']:
    kind==='mapView'?['showSettings']:kind==='compare'?['bars','descending']:kind==='box'||kind==='HISTOGRAM'?['axisFixed','displayFixed','sync','fixed','showStats','status','showAxes']:[];
  if(kind==='box'||kind==='HISTOGRAM'){
    for(const key of ['displayDigits','axisDigits'])if(isInteger(options[key])&&options[key]>=0&&options[key]<=9)view.options[key]=options[key];
    for(const key of ['markColor','background'])if(typeof options[key]==='string'&&/^#[0-9a-f]{6}$/i.test(options[key]))view.options[key]=options[key];
    for(const key of ['manual','count'])if(isInteger(options[key])&&options[key]>=0&&options[key]<4096)view.options[key]=options[key];
  }
  for(const k of flags)if(typeof options[k]==='boolean')view.options[k]=options[k];
  // Comparisons pin physical columns, even when two belong to the same time group.
  if(kind==='box'&&fields.length>1){
    for(const key of ['manual','count','sync','fixed'])delete view.options[key];
  }
  if(kind==='SCATTER'&&options.unselectedAlpha!=null){
    if(!isInteger(options.unselectedAlpha)||options.unselectedAlpha<0||options.unselectedAlpha>255)return null;
    view.options.unselectedAlpha=options.unselectedAlpha;
  }
  if(kind==='SCATTER'||kind==='matrix'||kind==='conditional'){
    for(const k of ['point','line','background'])if(typeof options[k]==='string'&&/^#[0-9a-f]{6}$/i.test(options[k]))view.options[k]=options[k];
    if(oneOf(options.shape,['rectangle','circle','line']))view.options.shape=options.shape;
    for(const [k,min,max] of [['span',.01,1],['delta',kind==='matrix'?.01:0,1],['digits',0,10],['axisDigits',0,10],['iterations',0,10]] as const){
      const v=options[k];
      if(finite(v)&&v>=min&&v<=max&&(oneOf(k,['span','delta'])||isInteger(v)))view.options[k]=v;
    }
  }
  const connectionMap=kind==='weights22'&&!!view.options.display;
  if(connectionMap||kind==='mapView'){
    const frame=mapCamera(options);
    if(!frame)return null;
    Object.assign(view.options,frame);
  }
  if((kind==='mapView'||connectionMap)&&options.basemap!=null){
    if(!oneOf(options.basemap,baseSources))return null;
    view.options.basemap=options.basemap;
    if(options.transparency!=null){
      if(!isInteger(options.transparency)||options.transparency<0||options.transparency>100)return null;
      view.options.transparency=options.transparency;
    }
    for(const k of ['labels','rivers','monochrome'])if(typeof options[k]==='boolean')view.options[k]=options[k];
    // The current session's permission to fetch tiles is deliberately absent.
  }
  if(connectionMap||kind==='mapView'||kind==='cartogram'||kind==='conditional'){
    const frame=legendLayout(options);
    if(!frame)return null;
    Object.assign(view.options,frame);
  }
  if(kind==='mapView'||kind==='cartogram'){
    const order=options.legendOrder;
    if(kind==='mapView'&&Array.isArray(order)&&order.length<=66&&new Set(order).size===order.length&&
       order.every(i=>isInteger(i)&&i>=0&&i<order.length))view.options.legendOrder=order.slice();
    const frame=mapAppearance(options,kind);
    if(!frame)return null;
    Object.assign(view.options,frame);
  }
  if(kind==='mapView'){
    const shapes=mapShapeStyle(options);
    const heat=mapHeatStyle(options);
    if(!shapes||!heat)return null;
    Object.assign(view.options,shapes,heat);
    const geometry=options.derived??options.prim;
    if(geometry!=null&&(!isRecord(geometry)||!geometryProjection(geometry.epsg)))return null;
    if(options.derived!=null){
      if(options.prim!=null||!isRecord(options.derived))return null;
      const {method,action,epsg,showLayers}=options.derived;
      if(!oneOf(method,['mean','centroid','thiessen'])||typeof showLayers!=='boolean'||
          !(action==='layer'||action===(method==='thiessen'?'duplicates':'fields')))return null;
      view.options.derived={method,action,epsg,showLayers};
    }
    if(options.prim!=null){
      if(!isRecord(options.prim))return null;
      const {epsg,root,center}=options.prim;
      if(!isInteger(root)||root<0||root>=50000||!oneOf(center,['mean','centroid']))return null;
      view.options.prim={epsg,root,center};
    }
    if(options.shape!=null&&!oneOf(options.shape,['rectangle','circle','line']))return null;
    view.options.shape=options.shape??'rectangle';
    if(options.status!=null&&typeof options.status!=='boolean')return null;
    view.options.status=options.status??true;
    if(options.style==='unique'&&oneOf(options.clusterSource,clusterMapKinds)){
      if(options.clusterSource==='match22'){
        if(!validMatchIds(options.matchIds))return null;
        view.options.matchIds=options.matchIds.slice();
      }
      view.options.clusterSource=options.clusterSource;
      if(options.clusterSource==='dbscan30'&&options.star===true)view.options.star=true;
    }
    if(options.style==='geojenks'&&options.naturalBreaks!=null){
      if(!oneOf(options.naturalBreaks,['classic','exact']))return null;
      view.options.naturalBreaks=options.naturalBreaks;
    }
    if(options.style==='themeless')view.options.style=options.style;
    if(oneOf(options.style,classicMaps.variableClasses)&&isInteger(options.k)&&options.k>=2&&options.k<=10)
      view.options.k=options.k;
  }
  if(kind==='mapView'&&options.colors){
    view.options.colors=Object.fromEntries(Object.entries(options.colors).filter(([k,v])=>/^(?:[0-9]|[1-5][0-9]|6[0-3])$/.test(k)&&typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v)));
  }
  if(kind==='compare'||kind==='mapView'){
    for(const k of ['style','secondary']){
      const v=options[k];
      if((oneOf(v,styles)&&(k==='secondary'||v))||typeof v==='string'&&/^custom:.{1,128}$/.test(v))view.options[k]=v;
    }
    for(const [sync,reference] of ([['sync','reference'],['syncSecond','secondReference']] as const).slice(0,fields.length)){
      if(typeof options[sync]==='boolean')view.options[sync]=options[sync];
      const source=options[reference];
      if(typeof source==='string'&&source.length&&source.length<=1024)view.options[reference]=source;
    }
  }
  if((kind==='box'||kind==='conditional')&&oneOf(options.hinge,[1.5,3]))view.options.hinge=options.hinge;
  if(kind==='matrix'){
    if(typeof options.multicolor==='boolean')view.options.multicolor=options.multicolor;
    if(isInteger(options.intervals)&&options.intervals>0&&options.intervals<=200)view.options.intervals=options.intervals;
  }
  if(kind==='HISTOGRAM'){
    for(const key of ['binColumns','multicolor'])if(typeof options[key]==='boolean')view.options[key]=options[key];
    if(oneOf(options.method,['histogram','unique'])||typeof options.method==='string'&&/^custom:.{1,128}$/.test(options.method))
      view.options.method=options.method;
    if(isInteger(options.intervals)&&options.intervals>=1&&options.intervals<=200)view.options.intervals=options.intervals;
  }
  if(isRecord(rect)&&pixel(rect.x)&&pixel(rect.y)&&pixel(rect.width)&&pixel(rect.height)
    &&rect.width>=280&&rect.height>=180){
    const {x,y,width,height}=rect;
    view.rect={x,y,width,height,...displayHint(rect)};
  }
  return {...view,options:view.options};
}
function checkedViews(list: unknown): WindowRecipe[]{
  if(!isList(list)||list.length>16)throw Error('A project can restore up to 16 comparison windows.');
  return list.map(v=>{
    const valid=isRecord(v)&&viewState(v.kind,v.fields,v.options,v.rect);
    if(!valid||!isRecord(v))throw Error('Invalid comparison window in project.');
    const outlets=placements(valid.kind,v.outlets);
    if(Object.keys(outlets).length)valid.outlets=outlets;
    return valid;
  });
}
// Only the already-open, independently linked windows participate. Resolve
// dependencies against a fresh snapshot before sending a mutation to Rust.
type Impact = {rename?: [string,string]|null;unavailable?: string[]};
function editImpact(edit: Options,project: Options): Impact{
  if(edit.history){
    const impact=project[edit.history==='undo'?'tableUndo':'tableRedo'];
    if(!isRecord(impact))return {};
    const {rename,unavailable}=impact;
    return {...(isStringList(rename)&&rename.length===2?{rename:[rename[0]!,rename[1]!] as [string,string]}:{}),
      ...(isStringList(unavailable)?{unavailable}:{})};
  }
  const v=edit.variable;
  if(!isRecord(v))return {};
  if(v.action==='set'&&typeof v.field==='string'&&typeof v.name==='string')return {
    rename:v.field!==v.name?[v.field,v.name]:null,
    unavailable:isRecord(v.format)&&oneOf(v.format.kind,['number','integer'])?[]:[v.field]
  };
  if(v.action==='drop'||v.action==='dropmany')return {unavailable:isStringList(v.fields)?v.fields:typeof v.field==='string'?[v.field]:[]};
  return {};
}
function affectedViews(views: unknown[],fields: string[]){
  return views.filter(isRecipe).filter(v=>viewFields(v).some(f=>fields.includes(f)));
}
function editViews(views: WindowRecipe[],edit: Options,project: Options,resumeWeights?: Options|null){
  // Only the initiating dialog resumes after this edit. This is transient
  // state, never part of the saved weights matrix or project options.
  if(resumeWeights&&isRecord(edit.variable)&&isRecord(edit.variable.initial)&&edit.variable.initial.sequence==='recordIds'){
    const at=views.findIndex(v=>v.resumeTarget&&v.kind==='weights22'&&!v.options.weightsName);
    views=views.slice();
    const initial=at<0?viewState('weights22',[],{}):views[at];
    if(!initial)throw Error('Missing weights manager.');
    const {resumeTarget,...manager}=initial;
    views[at<0?views.length:at]={...manager,resumeWeights:{kind:resumeWeights.kind,name:resumeWeights.name,params:resumeWeights.params,id:edit.variable.name}};
  }
  const {rename,unavailable=[]}=editImpact(edit,project);
  const conflicts=affectedViews(views,unavailable);
  if(conflicts.length)throw Error('Change the variable or close the linked windows first · '+
    conflicts.map(v=>viewFields(v).join(' × ')).join(', '));
  if(!rename)return views;
  const mapped=(f: string)=>f===rename[0]?rename[1]:f;
  return views.map(v=>{
    const options={...v.options};
    if(pairKinds.includes(v.kind)&&isStringList(options.coordinates))options.coordinates=options.coordinates.map(mapped);
    if(v.kind==='validity22'&&isStringList(options.additional))options.additional=options.additional.map(v=>mapIndicator(v,mapped));
    if(oneOf(v.kind,['validity22','match22']))for(const key of ['originIndicator','targetIndicator'])if(typeof options[key]==='string')options[key]=mapIndicator(options[key],mapped);
    for(const key of relatedFields)if(typeof options[key]==='string'&&options[key])options[key]=mapped(options[key]);
    return {...v,fields:v.fields.map(mapped),options};
  });
}
// Standalone graph and map windows start in different modes. Normalize
// saved projects and tool updates before passing settings to a renderer.
// Resolve one command from the same menu as the independent map.
function rateVariableMap(kind: string,{field,id,fields,options}: Options,theme?: {columns?: string[]}){
  if(!rateKinds.includes(kind))throw Error('Choose an active rate map.');
  if(id==='colocation'){
    const view=viewState('colocation',fields,options);
    if(!view||!view.fields.every(f=>theme?.columns?.includes(f)))throw Error('Choose two or more integer fields.');
    return view;
  }
  const command=classicMaps.types.flatMap<{id: string;facet: {method: string;k?: number}}>(item=>'children' in item?item.children:[item]).find(c=>c.id===id);
  if(!command||typeof field!=='string'||!theme?.columns?.includes(field))
    throw Error('Choose an available map and numeric field.');
  const {method:style,k}=command.facet;
  return viewState('mapView',[field],{style,k,...(style==='geojenks'?{naturalBreaks:'classic'}:{})});
}

function connectivityWindow(spec: Options,names?: string[]){
  const {connectivity,weightsName}=spec;
  const view=viewState('weights22',[],{connectivity,weightsName});
  if(!view||typeof weightsName!=='string'||!weightsName||!names?.includes(weightsName))throw Error('Choose an available weights matrix.');
  return view;
}

// Offer the most recently opened compatible plot as a draft. Never
// auto-run it or substitute its fields for an explicit project recipe.
function plotDraft(kind: string,views: Iterable<{settings?: WindowRecipe|undefined;savedView?: WindowRecipe|undefined}>){
  if(kind!=='3d'&&kind!=='bubble')return;
  for(const view of Array.from(views).reverse()){
    const plot=view.settings??view.savedView;
    if((plot?.kind==='bubble'||plot?.kind==='3d')&&plot.fields.length===3)return plot.fields.slice();
  }
}
export {mapHeatStyle,heatKeys,mapShapeStyle,cubeFields,conditionalRoles,plotDraft,movieLimit,pcpLimit,axisPages,axisRange,rateVariableMap,connectivityDisplay,connectivityWindow,timedLisaKinds,conditionalAxes,canRestoreFields,resultViews,matchBudget,matchDisplay,quantileKinds,quantileOptions,joinKinds,localMoranKinds,matchPanels,matchOperators,lisaStyle,matchDefaults,matchPlan,localMaps,lisaDefaults,lisaMethods,lisaBins,lisaBinsByMethod,lisaComparisons,restoreLayout,fitComparisonRow,studyWidth,multiKinds,onlineThemes,baseSources,fitWindow,conditionalFields,conditionalNames,styles,viewFields,autoRestore,viewState,checkedViews,editViews,affectedViews};
