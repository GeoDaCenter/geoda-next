import {normalizeMapGraph} from './graph-display.ts';
import {randomSeed} from './randomization.ts';
import {snePerplexity,methods,samplingDefaults,defaults as studyDefaults,rateKinds,autoAnalysis} from './analysisViews.ts';
import {partitions,partitionDefaults,automaticPartition} from './clusterViews.ts';
import {spectralDefaults} from './spectralOptions.ts';
import {variableClasses} from './classicMaps.ts';
import {defaults as matrixDefaults,matrixIntervals} from './matrix-layout.ts';
import {heatKeys,movieLimit,timedLisaKinds,conditionalRoles,conditionalAxes,quantileKinds,joinKinds,matchDefaults,matchBudget,lisaStyle,localMaps,lisaDefaults,viewState,styles,multiKinds,onlineThemes} from './view-state.ts';
import {palette} from './map-palette.ts';
import {defaultIterations,automaticLimit,automaticCartogram} from './cartogram.ts';
import {coLimit} from './colocation.ts';
import {availablePeriods,groupOf} from './periods.ts';
import {indicatorFields} from './indicatorViews.ts';
import {treeDefaults,treeKinds,spatialDefaults,regionAuto} from './regionalViews.ts';
import {moranKinds,moranArgs,validMoranTime} from './moranViews.ts';
import {pairKinds,pairArgs} from './pairViews.ts';
import {analyses} from './workspace-tools.ts';
import type {WorkspaceArgs} from './workspace-tools.ts';
import type {TimeGroups} from './time-groups.ts';
type Row=Record<string,unknown>;
type Open=WorkspaceArgs<'geoda_view_open'>;
type Optional<T>={-readonly [K in keyof T]?:T[K]|undefined};
export type ViewInput=Optional<Open>&{id?:string};
// Stored settings use internal names and defaults. Several input controls share a
// name but store a different representation after viewState validates the recipe.
export type ViewOptions=Row&Omit<ViewInput,'method'|'neighbors'|'radius'|'transform'>&{
  method?:string|undefined;neighbors?:boolean|number|undefined;radius?:number|string|undefined;transform?:string|undefined;
  smoother?:{span:number;iterations:number;delta:number}|null;appearance?:Row;
};
export type ViewPrior={kind:string;fields:string[];options:ViewOptions;rect?:unknown;ready?:boolean;summary?:Row|undefined};
export type ViewTheme={columns:string[];time?:TimeGroups;profiles?:{title:string;colors:string[];breaks:number[]}[]};
type ViewState={theme:ViewTheme;rows:number;project?:{activeWeights?:string}};
import {oneOf,isInteger,isRecord,isStringList} from './guards.ts';
const distributionStyle=['axisFixed','displayFixed','sync','fixed','showStats','status','showAxes','displayDigits','axisDigits','background','markColor'];
const plotStyle=['point','shape','status'];
const classStyle=[...plotStyle,'colorField','theme','k','colorCuts'];
const localArgs=[...Object.keys(lisaDefaults),'compareKind','compareField','compareSecond','compareMap','medianAxes','compareStandard','conditionalWindow','syncX','syncY','axisDigits','horizontalField','verticalField','hm','hk','vm','vk','neighborCount','metric','epsg'];
const perKind:Record<string,readonly string[]>={...pairArgs,
  regression:['estimator','weights','whiteTest','predictions','coefficientMatrix'],
  ...Object.fromEntries(moranKinds.map(k=>[k,moranArgs])),
  ...Object.fromEntries(rateKinds.map(k=>[k,['syncFields','mapGraph','classification','rateScale','classes',...(k==='risk'?[]:['naturalBreaks']),...(k==='rate'?[]:['referenceRate']),...(oneOf(k,['spatialrate','spatialeb'])?['weightsName']:[])]])),
  validity22:['originIndicator','targetIndicator','additional','inspectConnectivity','mapIndex','epsg','k','numberOfRegions','weights','shape','background'],
  match22:['originIndicator','targetIndicator','originIds','k','numberOfRegions','weights','shape','background'],
  pca:['solver','standardization','axes','reverse'],
  mds:['algorithm','distance','dimensions','standardization','power','maxIterations','epsilon','localFit','inspectFit','axes','angles','showStats','shape','point','background','origin','status','fixed','displayDigits','axisDigits','displayFixed','axisFixed','standard','colorField'],
  pam:['centroid','shape','background','k','seed','transform','distance','initialization','maxIterations','fastSwap','medoidMethod','samples','sampling','keepMedoids'],
  maxp:['shape','background','weights','transform','zoningSearch','constructionAttempts','seed','tabu','cooling',
    'maxIterations','inspectGrowth','serialSa','minRegionSize','maxRegionSize','bound','boundField','upperBound','upperField'],
  azp:['shape','background','weights','transform','k','numberOfRegions','zoningSearch','starts','seed','tabu','cooling',
    'maxIterations','initialField','initialSchc','searchTrace','serialSa','minRegionSize','maxRegionSize','bound','boundField','upperBound','upperField'],
  spectral:['shape','background','graphRow','modeSolver','k','seed','transform','distance','affinity','neighborCount','sigma','init','starts','maxIterations'],
  tsne:['perplexity','randomizeSeed','theta','maxIterations','learningRate','momentum','finalMomentum','switch','seed','transform','distance','localFit','legacyVp','captureIteration','stopIteration','showStats','shape','point','background','origin','status','fixed','displayDigits','axisDigits','displayFixed','axisFixed','standard','colorField'],
  neighborMatch:[...Object.keys(matchDefaults),'matchKeys','compareField','matchOperator','matchValue'],
  ...Object.fromEntries(localMaps.map(k=>[k,localArgs])),
  ...Object.fromEntries(joinKinds.map(k=>[k,[...localArgs.filter(a=>!oneOf(a,['cluster','scatter','clusterColors','medianAxes'])&&!a.startsWith('compare')),'upperTail',...(quantileKinds.includes(k)?['quantiles',...(k==='quantileMulti'?['noColocation']:[])]:[])]])),
  ...Object.fromEntries(timedLisaKinds.map(k=>[k,[...localArgs,'sync',...(k==='localBi'?['syncSecond']:[]),...(k==='getis'||k==='getisStar'?['rowStandardized']:[])]])),
  gearyMulti:[...localArgs,'syncFields'],
  medianLocal:[...localArgs,'separateMedians'],
  pcp:[...classStyle,'syncFields','axisPage','displayFixed','scientific','displayDigits','background','legendBackground','standard','showStats','showAxes','digits'],
  bubble:[...classStyle,'syncFields','timeScaleX','timeScaleY','scale','opacity','standard','axisDigits','axisFixed','origin','outlines','background','legendBackground','displayDigits','scientific'],
  '3d':[...plotStyle,'syncFields','highlight','background','dataPoints','angles','roll','zoom','pan','projectTo','rotate','distances','quality','radius','lineWidth','lineColor',
    'neighbors','connections','brushCenter','brushSize','clearBox'],
  averages:['meanGroups','periods','fixed','showSettings','axisDigits','axisFixed','valueRange','seriesName'],
  matrix:['resetColors','axisFixed','intervals','multicolor','shape','line','point','axisDigits','standard','regimes','linear','lowess','slopes','details','span','iterations','delta'],
  conditional:[...plotStyle,'syncFields','legendFixed','legendWidth','legendPosition','dockLegend','showAxes','axisDigits','axisFixed','digits','displayFixed','outlines','boundary','background','line','intervals','slopes','lowess','span','delta','iterations','displayDigits','legendBackground','scientific','facet','hm','hk','vm','vk','theme','k','regression','hinge','hCuts','vCuts','colorCuts'],
  mapView:['useProfileAlpha','outlines','boundary','background',...heatKeys,'meanCenters','meanBorder','centroids','spanningTree','thiessen','treeWidth','treeColor','status','shape','camera','mapGraph','naturalBreaks','selectionAlpha','categoryOutlines','legendWidth','legendPosition','dockLegend','legendBackground','style','k','displayDigits','scientific','reference','sync','preset','showSettings','basemap','online','labels','rivers','monochrome','transparency'],
  cartogram:['useProfileAlpha','syncFields','naturalBreaks','selectionAlpha','categoryOutlines','status','shape','legendWidth','legendPosition','dockLegend','legendBackground','displayDigits','scientific','style','k','cartCamera','cartIterations','cartOrder','cartColors','linkedMap','showSettings'],
  colocation:['mapGraph','coScheme','excludeCodes','coOrder','coColors','showSettings'],
  movie:['movieAction','frame','cutoff','revision','descending','cumulative','loop','reverse','speed','movieSpeed','moviePeriod','showSettings'],
  compare:['style','secondary','reference','secondReference','sync','syncSecond','bars'],
  SCATTER:['useProfileAlpha','unselectedAlpha','axisFixed','displayFixed','fixed','shape','origin','status','span','iterations','delta','digits','axisDigits','point','background','line','syncX','syncY','timeScale','timeScaleX','timeScaleY','standard','lowess','linear','regimes','statistics'],
  box:[...distributionStyle,'hinge','count'],
  HISTOGRAM:[...distributionStyle,'intervals','histogramMethod','binColumns','multicolor'],
  ...Object.fromEntries(partitions.map(kind=>[kind,['k','seed','transform','init','distance','starts','maxIterations','components','bound','boundField','elbow','inspectStarts','randomArithmetic','shape','background']])),
  ...Object.fromEntries(['skater','redcap'].map(kind=>[kind,['weights','k','numberOfRegions','transform','distance','explain','shape','background','regionPage','showTree','completeTree','minRegionSize','bound','boundField',...(kind==='redcap'?['linkage']:[])]])),
  schc:['weights','linkage','k','transform','distance','explain','shape','background','regionPage','treeOrientation','showTree','completeTree'],
  makespatial:['weights','indicator','transform','traceRepair','sourceClusters','shape','background'],
  scmeans:['spatialMode','autoWeightStop','clusterMethod','linkage','distance','weights','weight','indicator','k','epsg','starts','maxIterations','seed','neighborCount','transform','init','bound','boundField','traceRepair','sourceClusters','shape','background'],
  ward:['transform','distance','k','linkage','order','legacy_ward','explain','dissimilarity','treeOrientation','hierarchyPage','shape','background'],
  dbscan30:['transform','distance','minPts','minSize','method','roles','radius','autoRadius','mapSpace','panel','shape','background'],
  hdbscan30:['transform','distance','minPts','minSize','alpha','allowSingle','selection','legacyScores','tieOrder','mapSpace','layer','panel','shape','background'],
  heat30:['radius','opacity','color','group','coreField']
};
function initial(kind:string,n:number,activeWeights?:string):Row{
  const source='fields',distance='euclidean',transform='zscore';
  const density={source,distance,transform,minSize:Math.min(n,10),minPts:Math.min(n,4)};
  if(localMaps.includes(kind))return {...lisaStyle(kind)};
  switch(kind){
    case 'neighborMatch':return {...matchDefaults,neighborCount:Math.min(6,n-1)};
    case 'matrix':return {...matrixDefaults,intervals:matrixIntervals(n)};
    case 'conditional':return {facet:'scatter',hm:'geoquantile',vm:'geoquantile',hk:3,vk:3,theme:'box15',k:6};
    case 'kmeans':case 'kmedians':return {...partitionDefaults(false,kind==='kmedians'),k:2,seed:1};
    case 'redcap':case 'skater':case 'schc':return treeDefaults(kind,n,activeWeights);
    case 'makespatial':
    case 'scmeans':return spatialDefaults(n);
    case 'ward':return {distance,transform,k:2,linkage:'ward',order:'source'};
    case 'dbscan30':return {...density,minSize:density.minPts,method:'dbscan',radius:''};
    case 'hdbscan30':return {...density,minPts:Math.min(n,10),selection:'eom',alpha:1};
    case 'heat30':return {source,distance,transform:'raw',radius:''};
    case 'SCATTER':return {syncX:false,syncY:false};
    case 'cartogram':case 'movie':return {};
    case 'mapView':return {style:'geoquantile'};
    case 'compare':return {style:'box15',secondary:''};
    default:return {sync:false};
  }
}
export const mapStyles=(theme:ViewTheme)=>[...styles.slice(1),...(theme.profiles||[]).map(p=>'custom:'+p.title)];
export function patchGraph(previous:unknown,g:unknown){
  if(!isRecord(g))throw Error('Check mapGraph options.');
  if(!Object.keys(g).length)return undefined;
  const graph={...(isRecord(previous)?previous:{}),...g};
  if(g.showGraph===false&&g.hideMap===undefined)graph.hideMap=false;
  const valid=normalizeMapGraph(graph);
  if(!valid)throw Error('Check mapGraph options.');
  return valid;
}

export function buildView({epoch,id,kind,fields,preset,...patch}:ViewInput,prior:ViewPrior|null|undefined,{theme,rows,project}:ViewState){
  kind=kind??prior?.kind;
  if(!kind)throw Error('Missing view kind.');
  if(kind!=='pcp'&&fields&&fields.length>32)throw Error('Use up to 32 variables');
  if(patch.mapGraph!==undefined)patch.mapGraph=patchGraph(prior?.options?.mapGraph,patch.mapGraph);
  const allowed=perKind[kind];
  if(!allowed||Object.keys(patch).some(k=>!allowed.includes(k))||preset&&!allowed.includes('preset'))
    throw Error('Unsupported options for '+kind);
  if(prior&&!fields&&!preset&&!Object.keys(patch).length)throw Error('Provide fields or settings');
  const centroidOnly=kind==='scmeans'&&(patch.spatialMode??prior?.options.mode)==='only';
  const centroid=kind==='pam'&&(patch.centroid??(fields?0:prior?.options.centroid));
  if(centroid&&fields?.length)throw Error('Use empty fields for centroid clustering');
  let names=centroid||centroidOnly?[]:fields??prior?.fields??[];
  if(kind==='movie'&&patch.moviePeriod!==undefined){
    const group=theme.time?.groups.find(g=>g.fields.includes(names[0]!));
    if(names?.length!==1||!names[0]||!isInteger(patch.moviePeriod)||!group?.fields[patch.moviePeriod])
      throw Error('Choose a valid time period for a grouped movie variable');
    names=[group.fields[patch.moviePeriod]!];
  }
  if((kind!=='match22'&&kind!=='validity22'&&!centroid&&!centroidOnly&&!names?.length)||kind!=='conditional'&&kind!=='HISTOGRAM'&&names.some(f=>!theme.columns.includes(f)))throw Error('Choose existing numeric fields');
  if(kind==='regression'){
    if(prior&&!prior.options.classic)throw Error('Open a new classic regression window');
    const view=viewState(kind,names,{...prior?.options,classic:true,...patch},prior?.rect);
    if(!view||rows>5000||(patch.whiteTest&&view.options.estimator!=='ols'))throw Error('Check regression fields, weights, White test and row limit (5000)');
    return view;
  }
  if(pairKinds.includes(kind)){
    const options={...prior?.options,...patch};
    if(patch.diagonal&&patch.half===undefined)options.half=false;
    if(patch.half&&patch.diagonal===undefined)options.diagonal=false;
    if(patch.half&&patch.cutoff===undefined)options.cutoff=0;
    if(patch.cutoff&&patch.half===undefined)options.half=false;
    if(patch.sampleSize===0&&patch.pairSampling===undefined)options.pairSampling='distinct';
    const view=viewState(kind,names,options,prior?.rect);
    if(!view||!isStringList(view.options.coordinates)||view.options.coordinates.some(f=>!theme.columns.includes(f)))throw Error('Check distance parameters and coordinate fields');
    return view;
  }
  if(moranKinds.includes(kind)){
    if(!validMoranTime(kind,names,theme.time))throw Error('Choose two periods in the same time group');
    const view=viewState(kind,names,{...prior?.options,...patch},prior?.rect);
    if(!view||rows>5000)throw Error('Check Moran variables, weights and settings (up to 5000 rows)');
    return view;
  }
  if(methods.includes(kind)){
    if(rows>1000||names.length>32)throw Error('Use up to 1000 rows and 32 variables');
    const defaults:Row=studyDefaults[kind as keyof typeof studyDefaults];
    const settings:ViewOptions={...defaults,...prior?.options};
    const keys:Record<string,string>={standardization:'transform',rateScale:'scale',maxIterations:'iterations',medoidMethod:'method',neighborCount:'neighbors'};
    for(const [key,value] of Object.entries(patch))settings[keys[key]??key]=value;
    if(rateKinds.includes(kind)&&settings.classification?.startsWith('custom:')){
      if(kind==='risk'||patch.classes!==undefined)throw Error('Custom rate breaks determine their own class count and do not apply to excess risk.');
      if(patch.classification)settings.definition=theme.profiles?.find(p=>'custom:'+p.title===patch.classification);
      if(!settings.definition)throw Error('Unknown custom rate classification');
    }
    if(rateKinds.includes(kind)&&kind!=='risk'){
      if(settings.classification==='geojenks'){
        settings.naturalBreaks=patch.naturalBreaks??(prior?.options.classification==='geojenks'?prior.options.naturalBreaks??'exact':'classic');
      }else{
        if(patch.naturalBreaks)throw Error('Use naturalBreaks with geojenks');
        delete settings.naturalBreaks;
      }
    }
    if(kind==='mds'){
      if(fields||['dimensions','power','standardization','maxIterations','epsilon','algorithm','distance'].some(k=>patch[k as keyof typeof patch]!==undefined))
        delete settings.axisNames;
      if(patch.algorithm==='smacof'&&patch.power===undefined)settings.power=false;
      if(patch.algorithm==='classic'&&patch.distance===undefined)settings.distance='euclidean';
      if(patch.dimensions===2&&!patch.axes)Object.assign(settings,{axes:[0,1],angles:[0,0]});
    }
    if(kind==='validity22'&&patch.targetIndicator==='')Object.assign(settings,{additional:patch.additional??[],mapIndex:patch.mapIndex??0});
    if(kind==='match22'||kind==='validity22'){
      if(patch.numberOfRegions!==undefined&&patch.k!==undefined)throw Error('Specify either k or numberOfRegions');
      if(patch.numberOfRegions!==undefined)settings.k=patch.numberOfRegions;
      if(kind==='match22'&&indicatorFields({originIndicator:settings.originIndicator??'',targetIndicator:settings.targetIndicator??'',additional:settings.additional??[]}).some(v=>!theme.columns.includes(v)))throw Error('Choose existing cluster indicators');
    }
    if(kind==='azp'||kind==='maxp'){
      if(kind==='maxp'&&patch.constructionAttempts!==undefined)settings.starts=patch.constructionAttempts;
      if(patch.numberOfRegions!==undefined&&patch.k!==undefined)throw Error('Specify either k or numberOfRegions');
      for(const [key,name] of Object.entries({numberOfRegions:'k',zoningSearch:'search',minRegionSize:'minSize',maxRegionSize:'maxSize'}))
        if(Object.hasOwn(patch,key))settings[name]=patch[key as keyof typeof patch];
      if(patch.zoningSearch&&patch.zoningSearch!==prior?.options.search){
        if(patch.maxIterations===undefined)settings.iterations=settings.search==='tabu'?(kind==='maxp'?10:Math.max(10,Math.floor(rows/settings.k!))):1;
        if(settings.search!=='sa'&&patch.serialSa===undefined)settings.serialSa=false;
      }
      if(patch.boundField==='')settings.bound=0;
      if(patch.upperField==='')settings.upperBound=0;
      if([settings.boundField,settings.upperField,settings.initialField].some(f=>f&&!theme.columns.includes(f)))
        throw Error('Choose existing bound and initialization fields');
    }
    if(kind==='spectral'){
      const defaults=spectralDefaults(rows,names.length);
      if(!prior&&patch.neighborCount===undefined)settings.neighbors=defaults.neighbors;
      if(patch.sigma===undefined&&(!prior||fields&&prior.options.sigma===spectralDefaults(rows,prior.fields.length).sigma))
        settings.sigma=defaults.sigma;
      if(settings.affinity==='gaussian'&&!patch.modeSolver)delete settings.modeSolver;
    }
    if(kind==='tsne'){
      if(!prior&&patch.perplexity===undefined)settings.perplexity=snePerplexity(rows);
      if(patch.randomizeSeed){
        if(patch.seed!==undefined)throw Error('Choose a fixed seed or randomizeSeed.');
        settings.seed=randomSeed();
      }
      if(fields||['perplexity','theta','maxIterations','learningRate','momentum','finalMomentum','switch',
        'seed','randomizeSeed','transform','distance','legacyVp','stopIteration'].some(k=>patch[k as keyof typeof patch]!==undefined)){
        delete settings.axisNames;
        delete settings.axisIteration;
      }
      delete settings.randomizeSeed;
    }
    if(kind==='tsne'&&(patch.maxIterations!==undefined||patch.stopIteration!==undefined)){
      if(patch.captureIteration===undefined)delete settings.captureIteration;
      if(patch.stopIteration===undefined)delete settings.stopIteration;
    }
    if((kind==='mds'||kind==='tsne')&&settings.colorField&&!theme.columns.includes(settings.colorField))
      throw Error('Choose an existing category field');
    if(kind==='pam'){
      settings.centroid=centroid||0;
      if(patch.medoidMethod==='clara'||patch.medoidMethod==='clarans'){
        Object.assign(settings,samplingDefaults(patch.medoidMethod,rows,settings.k!),patch.samples==null?{}:{samples:patch.samples},
          patch.sampling==null?{}:{sampling:patch.sampling},patch.keepMedoids==null?{}:{keepMedoids:patch.keepMedoids});
      }
    }
    if(kind==='tsne'&&(settings.perplexity==null||settings.perplexity<1||settings.perplexity>Math.floor((rows-1)/3)))throw Error('Perplexity must be between 1 and floor((rows − 1) / 3).');
    const view=viewState(kind,names,settings,prior?.rect);
    if(!view||!autoAnalysis(kind,view.options,rows))throw Error('Invalid settings or oversized run for '+kind);
    return view;
  }
  const o:ViewOptions={...initial(kind,rows,project?.activeWeights),...prior?.options,...patch};
  if(kind==='SCATTER'&&patch.useProfileAlpha!=null){
    if(!patch.useProfileAlpha||patch.unselectedAlpha!=null)throw Error('Choose unselectedAlpha or useProfileAlpha=true.');
    delete o.unselectedAlpha;
  }
  if(kind==='SCATTER'&&'timeScale' in patch){
    if('timeScaleX' in patch||'timeScaleY' in patch)throw Error('Set timeScale or individual axis scales');
    delete o.timeScaleX;
    delete o.timeScaleY;
  }
  if(kind==='averages'){
    if(!patch.periods&&(fields||patch.meanGroups))o.periods=[0,o.meanGroups&&o.meanGroups[0]===o.meanGroups[1]&&names.length>1?1:0];
    if(o.meanGroups&&o.meanGroups[0]===o.meanGroups[1]&&names.length>1&&o.periods&&o.periods[0]>=o.periods[1])
      throw Error('Period 2 must follow Period 1 for the same group');
    if(fields&&!patch.seriesName)o.seriesName='';
    if(o.seriesName&&JSON.stringify(theme.time?.groups?.find(g=>g.name===o.seriesName)?.fields.filter(Boolean))!==JSON.stringify(names))
      throw Error('Use all nonempty fields of the named time group in period order');
  }
  if(kind==='matrix'&&patch.resetColors){
    if(patch.line||patch.point)throw Error('Choose automatic or explicit matrix colors.');
    delete o.line;
    delete o.point;
  }
  if(kind==='matrix'&&((o.intervals??0)>rows||(o.axisDigits??0)>8))throw Error('Choose no more bins than observations and 0 to 8 axis digits');
  if((multiKinds.includes(kind)||kind==='matrix'||kind==='conditional')&&rows>1000)throw Error('Automatic plots support up to 1000 rows');
  if(kind==='neighborMatch'||kind==='mapView'){
    if(patch.heatAuto&&('heatRadius' in patch||patch.coreField||patch.heatUnit&&patch.heatUnit!=='deg')||
       'heatRadius' in patch&&patch.coreField)throw Error('Choose a default bandwidth, fixed radius or core distances.');
    if(patch.heatAuto)Object.assign(o,{heatUnit:'deg',coreField:''});
    if('heatRadius' in patch)Object.assign(o,{heatAuto:false,coreField:''});
    if(patch.coreField)o.heatAuto=false;
    if(o.coreField&&!theme.columns.includes(o.coreField))throw Error('Choose a numeric core distance field.');
  }
  if(kind==='neighborMatch'){
    if(o.matchPanel==='compare')o.matchPanel='gearyMulti';
    if(o.matchPanel!=='selection'&&'matchKeys' in patch)throw Error('Select the selection comparison before providing keys');
    if(o.matchPanel==='field'){
      if(!o.compareField||!theme.columns.includes(o.compareField))throw Error('Choose a numeric comparison field');
    }else if(['compareField','matchOperator','matchValue'].some(k=>k in patch))throw Error('Choose the field comparison first');
    if(o.matchPanel!=='gearyMulti'){
      if(patch.matchPermutations||patch.bonferroni)throw Error('Permutation settings require a Geary comparison');
      o.matchPermutations=0;o.bonferroni=false;
    }
    if(!matchBudget(o,rows))throw Error('Use up to 4096 rows, 1000000 links and fewer neighbors than rows. Geary permutations support up to 1000 rows.');
  }
  if(localMaps.includes(kind)){
    if(!validMoranTime(kind,names,theme.time))throw Error('Choose two periods in the same time group');
    if(patch.compareKind!==undefined&&patch.compareKind!==prior?.options?.compareKind){
      delete o.medianAxes;delete o.compareStandard;delete o.compareSecond;
      if(oneOf(patch.compareKind,['none','reverse']))delete o.compareField;
      if(patch.compareKind==='none')delete o.compareMap;
    }
    if(patch.horizontalField===''){
      delete o.syncX;delete o.hm;delete o.hk;
      if(!patch.verticalField){delete o.syncY;delete o.verticalField;delete o.vm;delete o.vk}
    }
    if(patch.verticalField===''){delete o.syncY;delete o.vm;delete o.vk}
    if(!(patch.horizontalField??o.horizontalField)&&!(patch.verticalField??o.verticalField)){delete o.conditionalWindow;delete o.axisDigits}
    Object.assign(o,patch);
    for(const key of ['hm','vm']){
      if(typeof o[key]==='string'&&o[key].startsWith('custom:')){
        const profile=theme.profiles?.find(p=>'custom:'+p.title===o[key]);
        if(!profile)throw Error('Unknown custom classification');
        o[key[0]+'k']=profile.breaks.length+1;
      }
    }
    for(const [f,m] of [[o.horizontalField,o.hm],[o.verticalField,o.vm]]){
      if(f&&!theme.columns.includes(f)&&m!=='unique')throw Error('Text conditions require Unique Values.');
    }
    for(const f of [o.compareField,o.compareSecond])
      if(f&&!theme.columns.includes(f))throw Error('Choose numeric conditioning or comparison variables');
    if(rows>1000)throw Error('Use up to 1000 rows for local analyses.');
    if(o.weights==='@knn'){
      if(!(o.neighborCount!=null&&o.neighborCount<rows))throw Error('Invalid neighbor count');
    }else if(['neighborCount','metric','epsg'].some(k=>Object.hasOwn(patch,k)))
      throw Error('Choose @knn before setting geographic neighbors');
  }
  if(kind==='3d'){
    if((patch.brushCenter===undefined)!==(patch.brushSize===undefined)||patch.clearBox&&patch.brushSize)
      throw Error('Invalid 3D box. Set center and size together or use clearBox.');
    if(patch.clearBox||fields&&prior&&fields.some((f,i)=>f!==prior.fields[i])&&!patch.brushCenter){
      delete o.brushCenter;
      delete o.brushSize;
    }
    // The two visibility preferences survive independently, even without weights.
  }
  if(kind==='pcp'&&fields){
    if(patch.axisPage===undefined)o.axisPage=1;
    if(!patch.syncFields&&prior?.options.syncFields)
      o.syncFields=fields.map(f=>prior.options.syncFields![prior.fields.indexOf(f)]??true);
  }
  if(kind==='bubble'&&fields?.[2]&&fields[2]!==prior?.fields[2]&&!patch.colorField)o.colorField=fields[2];
  if(kind==='conditional'){
    if(!patch.syncFields&&prior?.options.syncFields){
      const before=conditionalRoles(prior.options);
      o.syncFields=conditionalRoles(o).map(role=>prior.options.syncFields![before.indexOf(role)]??true);
    }
    const axes=conditionalAxes(o);
    names.forEach((f,i)=>{
      if(theme.columns.includes(f))return;
      if(i>=axes.length)throw Error('Choose existing numeric fields');
      const key=axes[i]!;
      if(key in patch&&patch[key as keyof typeof patch]!=='unique')throw Error('Text conditions require Unique Values.');
      o[key]='unique'; // Rust validates that the text field exists before opening a view.
    });
    if((o.intervals??0)>rows||patch.intervals!=null&&o.facet!=='histogram')throw Error('Choose 1 to min(200, rows) intervals for a conditional histogram');
    if(['lowess','span','delta','iterations'].some(k=>k in patch)&&o.facet!=='scatter')throw Error('LOWESS requires a conditional scatter plot');
    if(o.facet!=='scatter'||patch.lowess===false)o.smoother=null;
    else if(patch.lowess||patch.span!=null||patch.iterations!=null||patch.delta!=null){
      const p=o.smoother;
      o.smoother={span:patch.span??p?.span??.2,iterations:patch.iterations??p?.iterations??5,delta:patch.delta??p?.delta??.02};
    }
  }
  if(kind==='conditional'||kind==='pcp'||kind==='bubble'){
    if(kind!=='conditional'){
      o.theme??=kind==='pcp'?'none':'stddev';
      if(o.colorField&&!theme.columns.includes(o.colorField))throw Error('Choose an existing numeric color field');
    }
    const classes:['hm'|'vm'|'theme','hCuts'|'vCuts'|'colorCuts'][]=kind==='conditional'?[['hm','hCuts'],['vm','vCuts'],['theme','colorCuts']]:[['theme','colorCuts']];
    for(const [key,cut] of classes){
      const style=o[key];
      if(style?.startsWith('custom:')&&!mapStyles(theme).includes(style))throw Error('Unknown custom classification');
      if(patch[cut]&&o[key]!=='inline')throw Error('Invalid break settings. Select inline for '+key);
    }
  }
  if(treeKinds.includes(kind)){
    if(patch.linkage==='ward'&&!patch.distance)o.distance='euclidean';
    if(patch.explain===false&&o.regionPage==='steps'&&!patch.regionPage)o.regionPage=kind==='schc'?'tree':'map';
    if(patch.numberOfRegions!==undefined){
      if(patch.k!==undefined)throw Error('Specify either k or numberOfRegions');
      o.k=patch.numberOfRegions;
    }
    if(patch.minRegionSize!==undefined)o.minSize=patch.minRegionSize;
    if(patch.boundField==='')o.bound=0;
    if(o.boundField&&(!theme.columns.includes(o.boundField)||(o.minSize??0)>1))
      throw Error('Use either a numeric bound field or a minimum region size');
    if(!regionAuto({kind,options:o},rows))throw Error('Review the region count and step display');
  }
  if(kind==='makespatial'&&!o.indicator)throw Error('Choose a saved cluster indicator');
  if(kind==='scmeans'||kind==='makespatial'){
    if(patch.spatialMode!==undefined)o.mode=patch.spatialMode;
    if(o.mode!=='auto'){
      if(patch.autoWeightStop!==undefined)throw Error('Use Auto Weighting to set a stopping criterion.');
      delete o.autoWeightStop;
    }
    if(patch.clusterMethod!==undefined)o.method=patch.clusterMethod;
    if(o.method==='ward'){
      if(patch.linkage==='ward'&&!patch.distance)o.distance='euclidean';
      if((o.linkage??'ward')==='ward'&&o.distance==='manhattan')throw Error('Use Ward with Euclidean distance.');
    }else{
      if(patch.linkage||patch.distance)throw Error('Linkage and distance require hierarchical clustering.');
      delete o.linkage;
      delete o.distance;
    }
    if(patch.neighborCount!==undefined)o.neighbors=patch.neighborCount;
    if(patch.maxIterations!==undefined)o.iterations=patch.maxIterations;
    if(o.mode!=='repair'){
      if(patch.indicator||patch.traceRepair||patch.sourceClusters)throw Error('Choose repair mode');
      Object.assign(o,{indicator:'',traceRepair:false,sourceClusters:false});
    }
    if(o.method!=='kmeans'||o.mode!=='repair'||o.indicator){
      if(patch.bound||patch.boundField||patch.init==='random')throw Error('Minimum bound requires SC K Means');
      Object.assign(o,{bound:0,boundField:'',init:'kmeans++'});
    }
    if(patch.boundField==='')o.bound=0;
    if([o.indicator,o.boundField].some(f=>f&&!theme.columns.includes(f))||!regionAuto({kind,options:o},rows))
      throw Error('Review regional fields or reduce the search size');
  }
  if(partitions.includes(kind)){
    if(patch.maxIterations!==undefined)o.iterations=patch.maxIterations;
    if(prior?.options.fast&&Object.keys(patch).some(k=>!oneOf(k,['k','seed'])))delete o.fast;
    if(prior?.options.clusterOrder&&(fields||o.k!==prior.options.k))delete o.clusterOrder;
    if(patch.boundField===''&&patch.bound===undefined)o.bound=0;
    if(o.boundField&&!theme.columns.includes(o.boundField))throw Error('Choose a numeric bound field');
    if(!automaticPartition({kind,fields:names,options:o},rows))throw Error('Review the cluster count, PCA components or search size');
  }else if(fields&&analyses.includes(kind))o.source='fields';
  if(analyses.includes(kind)&&(rows<2||rows>1000||names.length>32||(o.k??0)>rows||(o.minPts??0)>rows||(o.minSize??0)>rows))
    throw Error('Review the row count and cluster sizes');
  if(kind==='dbscan30'){
    // New input columns may use different units. Match the variable selector.
    if(fields&&prior&&patch.radius===undefined&&
      (fields.length!==prior.fields.length||fields.some((name,i)=>name!==prior.fields[i])))o.radius='';
    if(patch.autoRadius!==undefined){
      if(!patch.autoRadius||patch.radius!==undefined)throw Error('Use autoRadius true without radius.');
      o.radius='';
    }
    if(patch.panel==='condensed'||patch.panel==='all'||patch.panel==='tree'&&o.method!=='star')throw Error('Choose a DBSCAN result panel');
    if(patch.method&&patch.method!==prior?.options.method&&!patch.panel)o.panel=o.method==='star'?'tree':'map';
    if(o.method==='star')o.roles=false;
    if(patch.minSize==null&&(o.method==='dbscan'||prior?.options.method!=='star'))o.minSize=Math.max(2,o.minPts!);
  }
  if(kind==='hdbscan30'&&patch.layer&&!patch.panel)o.panel='map';
  if(kind==='heat30'&&(names.length!==2||[o.group,o.coreField].some(f=>f&&!theme.columns.includes(f))))
    throw Error('Choose two projected coordinates and existing heat map fields');
  if(kind==='box'||kind==='HISTOGRAM'){
    if(kind==='HISTOGRAM'){
      const text=!theme.columns.includes(names[0]!);
      if(text&&(patch.intervals!==undefined||patch.showStats||patch.binColumns||
          patch.histogramMethod&&patch.histogramMethod!=='unique'))throw Error('Text histograms use unique values without numeric statistics');
      if(text){
        o.method='unique';o.showStats=false;
      }else o.method=o.histogramMethod??o.method??'histogram';
      if(!oneOf(o.method,['histogram','unique'])&&!(theme.profiles||[]).some(p=>'custom:'+p.title===o.method))
        throw Error('Choose histogram, unique or a saved custom classification');
      if(patch.markColor&&!('multicolor' in patch))o.multicolor=false;
      if(patch.binColumns&&!('showStats' in patch))o.showStats=true;
    }
    if(kind==='box'&&names.length>1){
      if(patch.count||patch.sync||patch.fixed!==undefined)throw Error('Time settings require a single grouped variable');
      delete o.count;
    }
    const g=groupOf(theme.time,names[0]);
    if((o.intervals??0)>rows||(o.count??0)>availablePeriods(g).length)throw Error('Invalid intervals or period count');
    o.manual=g?g.fields.indexOf(names[0]!):0;
  }
  if(kind==='mapView'||kind==='cartogram'||kind==='conditional'){
    if(kind==='conditional'&&o.facet!=='map'&&['legendFixed','legendWidth','legendPosition','dockLegend'].some(k=>k in patch))
      throw Error('Use the map facet to set the conditional legend.');
    if(patch.dockLegend!=null&&(!patch.dockLegend||patch.legendPosition))throw Error('Use dockLegend=true or legendPosition');
    if(patch.dockLegend)delete o.legendPosition;
    if(patch.legendWidth && patch.legendWidth<140)throw Error('Use legendWidth 140–480 or 0 for auto');
    if(patch.legendWidth===0)delete o.legendWidth;
  }
  if(kind==='mapView'||kind==='cartogram'){
    const axis=kind==='mapView'?0:1;
    const changed=prior&&(names[axis]!==prior.fields[axis]||patch.style!=null&&patch.style!==prior.options.style||
      patch.k!=null&&patch.k!==prior.options.k||
      patch.naturalBreaks!=null&&patch.naturalBreaks!==(prior.options.naturalBreaks??'exact'));
    if(changed&&kind==='mapView'){
      delete o.legendOrder;
      delete o.colors;
    }
    if(patch.useProfileAlpha!=null){
      if(!patch.useProfileAlpha||patch.selectionAlpha)throw Error('Choose selectionAlpha or useProfileAlpha=true.');
      o.appearance={...o.appearance};
      delete o.appearance.selectionAlpha;
    }
    if(patch.selectionAlpha)o.appearance={...o.appearance,selectionAlpha:patch.selectionAlpha};
    if(patch.categoryOutlines||changed){
      o.appearance={...o.appearance,categoryOutlines:patch.categoryOutlines};
      if(patch.categoryOutlines?.some(Boolean))o.appearance.outlines=true;
    }
    if(patch.displayDigits!=null||patch.scientific!=null||patch.legendBackground){
      o.appearance={...o.appearance};
      if(patch.displayDigits!=null)o.appearance.precision=patch.displayDigits;
      if(patch.scientific!=null)o.appearance.scientific=patch.scientific;
      if(patch.legendBackground)o.appearance.background=patch.legendBackground;
    }
    if(o.style==='geojenks'){
      o.naturalBreaks=patch.naturalBreaks??(prior?.options.style==='geojenks'?prior.options.naturalBreaks??'exact':'classic');
    }else{
      if(patch.naturalBreaks!=null)throw Error('Use naturalBreaks with geojenks');
      delete o.naturalBreaks;
    }
  }
  if(kind==='mapView'){
    if(patch.outlines!=null||patch.boundary!=null||patch.background||patch.categoryOutlines?.some(Boolean)){
      const stroke=patch.categoryOutlines?.some(Boolean);
      if(patch.boundary&&(patch.outlines||stroke)||stroke&&patch.outlines===false)throw Error('Choose outlines or boundary.');
      const a=o.appearance={...o.appearance};
      if(patch.background)a.map_background=patch.background;
      if(patch.outlines!=null)a.outlines=patch.outlines;
      if(patch.boundary!=null)a.boundary=patch.boundary;
      if(patch.boundary)a.outlines=false;
      if(patch.outlines||stroke)a.boundary=false;
    }
    if(o.style==='themeless'&&preset)throw Error('Choose a classified map to use a palette');
    if(patch.k!=null&&(!variableClasses.includes(o.style??'')||patch.k>10))throw Error('Choose 2–10 classes for Quantile, Natural Breaks or Equal Intervals');
    if(!variableClasses.includes(o.style??''))delete o.k;
    if(patch.k!=null&&patch.k!==prior?.options.k)delete o.colors;
    if(patch.basemap&&Object.hasOwn(onlineThemes,patch.basemap)&&!patch.online)
      throw Error('Invalid request. Online themes need explicit online=true');
    if(patch.online&&!Object.hasOwn(onlineThemes,o.basemap??''))throw Error('Invalid online basemap');
    if((!o.basemap||o.basemap==='none')&&['labels','rivers','monochrome','transparency'].some(k=>k in patch))
      throw Error('Choose a basemap before changing its settings');
  }
  if(kind==='cartogram'){
    if(names[0]!==prior?.fields[0]&&patch.cartIterations===undefined)o.cartIterations=defaultIterations;
    if(!automaticCartogram(rows,o.cartIterations??defaultIterations))
      throw Error('Use 2–1000 rows, up to '+automaticLimit+' iterations and at most 500 million pair steps');
    if(names[1]!==prior?.fields[1]||patch.style!==undefined||patch.k!==undefined||patch.naturalBreaks!==undefined&&patch.naturalBreaks!==prior?.options.naturalBreaks){
      o.cartOrder=patch.cartOrder??[];
      o.cartColors=patch.cartColors??[];
    }
  }
  if(kind==='colocation'){
    if(rows>coLimit)throw Error('Automatic co-location maps support up to '+coLimit+' rows');
    if(fields&&JSON.stringify(fields)!==JSON.stringify(prior?.fields)){
      o.excludeCodes=patch.excludeCodes??[];
      o.coOrder=patch.coOrder??[];
      o.coColors=patch.coColors??[];
    }
    if(patch.coScheme!==undefined||patch.coOrder!==undefined)o.coColors=patch.coColors??[];
  }
  if(kind==='movie'){
    if('speed' in patch&&'movieSpeed' in patch)throw Error('Choose either speed or movieSpeed');
    if('speed' in patch)delete o.movieSpeed;
    if('movieSpeed' in patch)delete o.speed;
    const limit=names.length===1?movieLimit:1000;
    if(rows>limit)throw Error('Automatic Map Movie supports up to '+limit+' observations');
    if('cutoff' in patch&&'frame' in patch)throw Error('Choose either frame or cutoff');
    if(patch.movieAction!==undefined){
      if(!prior?.ready||names.length!==1||fields||Object.keys(patch).some(k=>k!=='movieAction'&&k!=='revision')||
        !oneOf(patch.movieAction,['play','pause','stepForward','stepBack','reset']))
        throw Error('Use a transport action alone on an open single-variable movie');
      if(patch.movieAction==='play'&&prior.summary?.playing)throw Error('Movie is already playing');
    }
    const seek='frame' in patch||'cutoff' in patch||!!patch.movieAction&&patch.movieAction!=='pause';
    if(seek!==('revision' in patch))
      throw Error('Provide the current selection revision only when seeking a movie');
    if(patch.frame!=null&&patch.frame>rows)throw Error('Movie frame exceeds row count');
    if(fields&&patch.frame===undefined)o.frame=0;
  }
  if(kind==='mapView'||kind==='compare'){
    for(const [i,ref] of (['reference','secondReference'] as const).entries()){
      if(i>=names.length)continue;
      const style=i&&o.secondary||o.style||'';
      if(!(kind==='mapView'&&style==='themeless')&&!mapStyles(theme).includes(style))throw Error('Unknown map classification');
      const reference=o[ref];
      if(reference&&(!groupOf(theme.time,names[i])?.fields.includes(reference)||style==='unique'||style.startsWith('custom:')))
        throw Error('Reference and displayed fields must belong to the same time group. Clear the reference for custom breaks or unique values.');
    }
    if(patch.style&&patch.style!==prior?.options.style)delete o.colors;
    if(preset&&o.style!=='unique'){
      const classes:Record<string,number>={quartiles:4,geoquantile:5,geoequal:5,geojenks:5,octiles:8};
      const n=theme.profiles?.find(p=>'custom:'+p.title===o.style)?.colors.length??
        (o.k||classes[o.style??'']||6);
      o.colors={...palette(preset,n)};
    }
  }
  const view=viewState(kind,names,o,prior?.rect);
  if(!view)throw Error('Invalid variables or settings for '+kind);
  return view;
}
