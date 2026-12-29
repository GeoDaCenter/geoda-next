// Shared Desktop MCP and WebMCP contract. Only named operations can cross
// this boundary. Neither transport accepts SQL, file paths or study recipes.
import {pcaReportFile} from './pca35.mjs';
import {normalizeMapGraph} from './graph-display.cjs';
import {details as projectDetails,projectName} from './project-files.cjs';
import {parseCRS as parseExportCRS} from './export-crs17.cjs';
import {dbfRange,validSeparators,displayValue} from './Variable17.mjs';
import fileTypes from './formats82.cjs';
import httpPolicy from './http-timeout.json' with {type:'json'};
import {endpoint53} from './request53.ts';
import {classicSpec,saveColumns} from './classicRegression.cjs';
import {randomSeed128} from './preferences128.mjs';
import {snePerplexity,methods,samplingDefaults,defaults as studyDefaults,rateKinds,analysisSpec,autoAnalysis} from './analysisViews.cjs';
import {populationFloor,partitions,clusterMapKinds,clusterKinds,partitionDefaults,partitionSpec,automaticPartition,clusterPage} from './clusterViews.cjs';
import {spectralDefaults} from './spectralOptions.cjs';
import {histogramClick} from './histogramClick.mjs';
import {gridProblem} from './Shape17.mjs';
import {variableClasses} from './classicMaps.cjs';
import {embeddingRequest} from './embeddingWeights.mjs';
import {weightsCommand} from './weightsCommand.mjs';
import {timeGaps,prepareTime,outputTypes,fileContent} from './time-export.mjs';
import {lisaPeriods,moranPeriods} from './time20.mjs';
import {filterParams,inferenceAction,lisaPartition} from './lisa26.mjs';
import {conditionalRequest,multiRequest} from './plots32.mjs';
import {defaults as matrixDefaults,matrixIntervals} from './matrix19.mjs';
import {shapePreset,shapeFields,outputFormats,tableFormats} from './geometry-outputs.cjs';
import {gwt,mapLayout} from './geometry18.mjs';
import {heatKeys,cubeFields,movieLimit,pcpLimit,axisPages,timedLisaKinds,conditionalRoles,conditionalAxes,quantileKinds,joinKinds,matchPanels,matchOperators,matchPlan,matchDefaults,matchBudget,lisaStyle,localMaps,lisaDefaults,lisaComparisons,viewFields,viewState,styles,multiKinds,conditionalNames,baseSources,onlineThemes} from './view-state.cjs';
import {categoryScene,svg as imageSvg} from './image33.mjs';
import {categoryHistogram,request as categoryRequest,seed as seedCategory,fresh as categoryDraft,referencePeriods,equalRange} from './Category18.mjs';
import {palette,presets} from './palette106.mjs';
import {calculatorSpec,calculatorRates,rateLegend,saveRates} from './rates19.cjs';
import {containsCenter,bounds as orderedBounds} from './rectangle.mjs';
import {circleBrush,circleLayout,cartogramHits} from './statmaps19.mjs';
import {outlineOptions} from './map-frame.cjs';
import {defaultIterations,automaticLimit,cartStyle,automaticCartogram} from './cartogram.cjs';
import {schemes,coLegend,coLimit,coField} from './colocation.cjs';
import {cutoffFrame,manualFrame} from './statmaps19.mjs';
import {sources as byteSources,encodings,reviewText,textEdit} from './recode.cjs';
import {seriesEdit,seriesReview} from './replace121.mjs';
import {operations,dates,groupedCalculation} from './Calculator17.mjs';
import {selectionEdit} from './SelectionForm.mjs';
import {outputNames} from './dbf105.cjs';
import {mergePreview,include as mergeFields} from './Merge17.mjs';
import {toolPreview} from './DataTools.mjs';
import {availablePeriods,groupOf,periodDelay,playbackStep,parallelPeriods,plotPeriods,scatterPeriods,missingAxes} from './time20.mjs';

const bool={type:'boolean'};
const integer=(minimum,maximum)=>({type:'integer',minimum,maximum});
const number=(minimum,maximum)=>({type:'number',minimum,maximum});
const string=(maxLength=1024,minLength=1)=>({type:'string',minLength,maxLength});
const choice=(...values)=>({type:'string',enum:values});
const list=(minItems,maxItems,items=string())=>({type:'array',items,minItems,maxItems});
const epoch={...string(24),description:'Current layer version from geoda_workspace_state. Read again after a table edit.'};
const id={...string(60),description:'Window id from the current workspace.'};
const fields=list(1,32);
import {indicatorFields,validationReportFile} from './indicatorViews.cjs';
import {cuts123,counterpart123} from './cuts123.mjs';
import {treeDefaults,regionKinds,treeKinds,writeTree,regionSpec,spatialDefaults,regionAuto} from './regionalViews.cjs';
const analyses=[...regionKinds,...partitions,'ward','dbscan30','hdbscan30','heat30'];
import {scatterStyle,moranColumns,moranOutputs,moranKinds,moranArgs,moranSpec,validMoranTime,scatterKinds,scatterOnly} from './moranViews.cjs';
import {pairSlider,pairCsv,pairKinds,pairArgs,pairSpec} from './pairViews.cjs';
const kinds=['regression',...pairKinds,...moranKinds,...methods,'neighborMatch',...localMaps,...multiKinds,'matrix','conditional','mapView','compare','movie','colocation','cartogram','SCATTER','box','HISTOGRAM','averages',...analyses];
const distributionStyle=['axisFixed','displayFixed','sync','fixed','showStats','status','showAxes','displayDigits','axisDigits','background','markColor'];
const plotStyle=['point','shape','status'];
const classStyle=[...plotStyle,'colorField','theme','k','colorCuts'];
const localArgs=[...Object.keys(lisaDefaults),'compareKind','compareField','compareSecond','compareMap','medianAxes','compareStandard','conditionalWindow','syncX','syncY','axisDigits','horizontalField','verticalField','hm','hk','vm','vk','neighborCount','metric','epsg'];
const perKind={...pairArgs,
  regression:['estimator','weights','whiteTest','predictions','coefficientMatrix'],
  ...Object.fromEntries(moranKinds.map(k=>[k,moranArgs])),
  ...Object.fromEntries(rateKinds.map(k=>[k,['syncFields','mapGraph','classification','rateScale','classes',...(k==='risk'?[]:['naturalBreaks']),...(k==='rate'?[]:['referenceRate']),...(['spatialrate','spatialeb'].includes(k)?['weightsName']:[])]])),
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
  ...Object.fromEntries(joinKinds.map(k=>[k,[...localArgs.filter(a=>!['cluster','scatter','clusterColors','medianAxes'].includes(a)&&!a.startsWith('compare')),'upperTail',...(quantileKinds.includes(k)?['quantiles',...(k==='quantileMulti'?['noColocation']:[])]:[])]])),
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
const cutList=list(1,9,{type:'number'});
const color={type:'string',pattern:'^#[0-9a-fA-F]{6}$'};
const connectionStyle={type:'object',properties:{showGraph:bool,showNeighbors:bool,hideMap:bool,thickness:choice('light','normal','strong'),
        edgeColor:color,selectedFill:color,selectedOutline:color,neighborFill:color},required:[],additionalProperties:false};
export const selectionAlphaSchema={...list(2,2,integer(0,255)),
  description:'Selected and unselected opacity, 0 transparent to 255 opaque. Active during selection only. Maps default to [255,80], cartograms to [255,50].'};
const plotArgs={
  isolatePolicy:{...choice('exclude','reject'),description:'Global Moran only. Exclude isolates (default), or reject before changing a window if any are present.'},
  selectionAlpha:selectionAlphaSchema,
  useProfileAlpha:{...bool,description:'Set true to clear a map, cartogram or SCATTER selection opacity override and follow local preferences.'},
  unselectedAlpha:{...integer(0,255),description:'SCATTER opacity for unselected points during brushing. 0 transparent, 255 opaque.'},
  mapGraph:{...connectionStyle,description:'Overlay a named weights matrix on mapView, colocation or rate maps. Update individual settings. An empty object resets the overlay.',
    properties:{matrix:string(1024),...connectionStyle.properties}},
  naturalBreaks:{...choice('classic','exact'),description:'mapView, cartogram or rate map geojenks only. Classic GeoDa seed 123456789 (new maps) or exact Jenks.'},
  categoryOutlines:{...list(0,66,string(7,0)),description:'mapView or cartogram outlines in original class order. Each value is #rrggbb or empty to inherit. [] resets.'},
  legendFixed:bool,legendWidth:integer(0,480),legendPosition:list(2,2,number(0,1)),dockLegend:bool,legendBackground:color,
  camera:{...list(3,3,number(-1,24)),description:'Independent mapView or linked cartogram map center x,y in [-1,2] and zoom [1,24]. Full extent is [0.5,0.5,1].'},
  cartCamera:list(3,3,number(-1,24)),
  cartIterations:integer(1,automaticLimit),linkedMap:bool,cartOrder:list(0,66,integer(0,65)),cartColors:list(0,66,color),
  coScheme:choice(...Object.keys(schemes)),
  excludeCodes:list(0,63,integer(Number.MIN_SAFE_INTEGER,Number.MAX_SAFE_INTEGER)),
  coOrder:list(0,66,string(17)),coColors:list(0,66,color),
  frame:integer(0,movieLimit),cutoff:{type:'number'},revision:string(24),
  descending:bool,cumulative:bool,loop:bool,speed:integer(1,10),movieSpeed:integer(0,100),movieAction:choice('play','pause','stepForward','stepBack','reset'),moviePeriod:integer(0,999),
  solver:choice('SVD','Eigen'),standardization:choice('z','center','raw','mad','adjust','range'),axes:list(2,2,integer(0,31)),reverse:bool,
  algorithm:choice('classic','smacof'),dimensions:integer(2,3),power:bool,epsilon:number(0,1e6),localFit:bool,inspectFit:bool,
  centroid:integer(0,999999),initialization:choice('lab','build'),medoidMethod:choice('pam','clara','clarans'),samples:integer(1,50),
  sampling:number(.000001,1000),keepMedoids:bool,fastSwap:choice('on','off'),
  graphRow:integer(0,512),modeSolver:choice('standard','full','single'),
  affinity:choice('knn','mutual','gaussian'),sigma:number(.000001,1e9),legacyVp:bool,
  perplexity:number(1,1000),theta:number(0,1),learningRate:number(.000001,1e6),
  momentum:number(0,1),finalMomentum:number(0,1),switch:integer(0,5000),
  classification:string(135),rateScale:number(.00000001,1e12),classes:integer(1,10),weightsName:string(1024,0),
  referenceRate:{...string(1032,0),description:'Compare in a linked window. Use rate, or for spatial rates eb, queen or weights:NAME. Empty ends comparison.'},
  originIndicator:string(1030),targetIndicator:string(1030,0),additional:list(0,6,string(1030)),inspectConnectivity:bool,mapIndex:integer(0,7),originIds:list(1,64,integer(Number.MIN_SAFE_INTEGER,Number.MAX_SAFE_INTEGER)),
  heatMap:bool,heatAuto:bool,heatRadius:number(0,Number.MAX_VALUE),heatUnit:choice('deg','m','km'),
  heatTop:bool,heatSingle:bool,heatColor:color,heatOpacity:number(0,1),heatOutline:bool,heatStroke:color,
  meanCenters:bool,meanBorder:color,centroids:bool,spanningTree:bool,thiessen:bool,treeWidth:choice('light','normal','strong'),treeColor:color,
  hideMap:bool,selectedFill:color,selectedOpacity:integer(0,100),neighborColor:color,edgeWidth:choice('light','normal','strong'),
  matchTransform:choice('raw','demean','standardize','mad','rangesd','range'),matchPanel:choice(...matchPanels,'compare'),
  matchKeys:list(0,1000),matchOperator:choice(...Object.keys(matchOperators)),matchValue:{type:'number'},
  matchPermutations:{type:'integer',enum:[0,999,9999,99999]},bonferroni:bool,
  compareKind:choice('none','reverse',...Object.keys(lisaComparisons)),compareField:string(),compareSecond:string(),compareMap:choice('cluster','significance'),
  quantiles:list(1,32,{type:'object',properties:{k:integer(2,100),at:integer(1,100),field:string(64)},required:['k','at'],additionalProperties:false}),
  noColocation:bool,upperTail:bool,rowStandardized:bool,separateMedians:bool,medianAxes:choice('legacy','separate'),compareStandard:bool,
  conditionalWindow:{...bool,description:'Open a linked conditional cluster map alongside its source. Requires at least one axis field.'},horizontalField:string(1024,0),verticalField:string(1024,0),
  neighborCount:integer(1,999),metric:choice('euclidean','km','mi'),epsg:integer(1,999999),
  estimator:choice('ols','lag','error'),whiteTest:bool,predictions:bool,coefficientMatrix:bool,
  weights:string(1024,0),seed:integer(0,Number.MAX_SAFE_INTEGER),ranges:integer(1,256),
  permutations:integer(9,99999),threshold:number(0,1),correction:choice('alpha','bonferroni','fdr'),
  cluster:bool,significance:bool,scatter:bool,
  clusterColors:list(3,5,color),significanceColors:list(7,7,color),
  resetColors:bool,point:color,shape:choice('rectangle','circle','line'),status:bool,colorField:string(),scale:number(.05,2),outlines:bool,boundary:bool,
  meanGroups:list(2,2,choice('selected','unselected','all')),periods:list(2,2,integer(0,4095)),
  valueRange:list(0,2,{type:'number'}),seriesName:string(1024,0),line:color,origin:bool,
  randomizeSeed:bool,captureIteration:integer(1,5000),stopIteration:integer(1,5000),scientific:bool,axisFixed:bool,displayFixed:bool,displayDigits:integer(0,9),axisDigits:integer(0,9),background:color,markColor:color,
  histogramMethod:string(135),binColumns:bool,multicolor:bool,
  showStats:bool,showAxes:bool,digits:integer(0,6),angles:list(2,2,number(-360,360)),roll:number(-180,180),zoom:number(.35,3),pan:list(2,2,number(-1,1)),
  projectTo:list(0,3,integer(0,2)),rotate:bool,distances:bool,quality:integer(1,3),lineWidth:number(.5,5),
  lineColor:color,highlight:color,dataPoints:bool,neighbors:bool,connections:bool,brushCenter:list(3,3,number(-.5,.5)),brushSize:list(3,3,number(.0001,1)),clearBox:bool,
  facet:choice('map','scatter','box','histogram'),hm:string(135),vm:string(135),theme:string(135),
  hCuts:cutList,vCuts:cutList,colorCuts:cutList,hk:integer(2,10),vk:integer(2,10),regression:bool,
  slopes:bool,details:bool,span:number(.01,1),iterations:integer(0,10),delta:number(.01,1),
  basemap:choice(...baseSources),online:bool,labels:bool,rivers:bool,monochrome:bool,transparency:integer(0,100),
  starts:integer(1,200),maxIterations:integer(1,5000),components:integer(0,32),init:choice('random','kmeans++'),
  boundPercent:{...number(0,100),description:'AZP and max-p. Percent of the raw nonnegative boundField total, above 0 and at most 100. Omit bound and minRegionSize.'},
  bound:number(0,Number.MAX_VALUE),boundField:string(1024,0),elbow:bool,inspectStarts:bool,randomArithmetic:choice('split','fused'),
  fields:list(0,pcpLimit),axisPage:integer(1,axisPages(pcpLimit)),style:string(135),secondary:string(135,0),reference:string(1024,0),secondReference:string(1024,0),
  preset:choice(...Object.keys(presets)),showSettings:bool,sync:bool,syncSecond:bool,syncFields:{...list(2,pcpLimit,bool),description:'One time flag per input in axis order for cartograms (size, color), rate maps (event, base), PCP, multivariate Local Geary or 3D scatter (X, Y, Z). For conditional plots follow fields order: active horizontal/vertical conditions, X or theme, then Y for scatter only. For bubble charts supply four flags in X, Y, size, color order, including constant size. Use timeScaleX and timeScaleY for fixed original units.'},syncX:bool,syncY:bool,timeScale:bool,timeScaleX:bool,timeScaleY:bool,
  distancePosition:{...integer(0,1000),description:'Spatial Correlogram and Distance Scatter Plot. Set the classic Max Distance slider, 0 to 1000. Omit cutoff and half. On distance scatter diagonal=true changes the slider maximum. Compare summary.distanceSlider.estimatedPairs with actual summary.count.'},
  diagonal:bool,variableDistance:choice('euclidean','rootL1','cityblock'),degree:integer(1,2),family:choice('gaussian','symmetric'),points:bool,
  coordinates:list(0,2),half:bool,sampleSize:integer(0,1000000),pairSampling:choice('distinct','legacy'),bandwidth:number(.000001,1),
  dynamic:bool,fixed:bool,bars:bool,standard:bool,lowess:bool,linear:bool,regimes:bool,statistics:bool,
  hinge:{type:'number',enum:[1.5,3]},intervals:integer(1,200),count:integer(0,4095),
  transform:choice('zscore','raw','mad','range','adjust','demean'),distance:choice('euclidean','manhattan'),
  spatialMode:choice('attributes','repair','manual','auto','only','include'),clusterMethod:choice('kmeans','kmedians','pam','spectral','ward'),
  weight:number(0,1),autoWeightStop:number(0,1),indicator:string(1024,0),traceRepair:bool,sourceClusters:bool,
  constructionAttempts:integer(1,9999),inspectGrowth:bool,zoningSearch:choice('azp','tabu','sa'),initialField:string(1024,0),initialSchc:bool,searchTrace:bool,serialSa:bool,
  tabu:integer(1,1000),cooling:number(0,1),maxRegionSize:integer(0,100000),upperField:string(1024,0),upperBound:number(0,Number.MAX_VALUE),
  numberOfRegions:integer(2,128),minRegionSize:integer(1,4096),regionPage:choice('tree','map','summary','steps'),showTree:bool,completeTree:bool,
  treeOrientation:choice('right','top'),hierarchyPage:choice('tree','summary','map'),legacy_ward:bool,explain:bool,dissimilarity:bool,
  k:integer(2,20),linkage:choice('ward','single','complete','average','first'),order:choice('size','source'),
  minPts:integer(1,1000),minSize:integer(2,1000),method:choice('dbscan','star'),roles:bool,
  autoRadius:{...bool,description:'Use true to reset DBSCAN epsilon to the maximum nearest-neighbor distance. Omit radius. Changing DBSCAN fields also resets the threshold unless radius is supplied.'},
  radius:number(0,Number.MAX_VALUE),alpha:number(.0001,100),allowSingle:bool,selection:choice('eom','leaf'),
  tieOrder:{...choice('current','classic'),description:'HDBSCAN equal-distance order. Classic reproduces older macOS GeoDa builds.'},
  mapSpace:choice('input','geography'),legacyScores:bool,layer:choice('cluster','membership','core','outlier'),panel:choice('tree','condensed','summary','all','map','inspect'),
  opacity:number(0,1),color,group:string(1024,0),coreField:string(1024,0)
};
const tool=(name,description,properties,required)=>({
  name:'geoda_'+name,description,inputSchema:{type:'object',properties,required,additionalProperties:false}
});
const help='SCHC, SKATER and REDCAP require a connected symmetric graph. They default to active weights when available, otherwise queen. Disconnected graphs report component and isolate counts without creating a partial tree. For scmeans spatialMode auto, autoWeightStop controls the interval width (strictly between 0 and 1, default 0.0001). For centroid weighting open scmeans with spatialMode manual or auto and clusterMethod pam (FastPAM, LAB, Manhattan) or spectral (K-NN, Euclidean). Use clusterMethod ward for hierarchical clustering and choose linkage ward (Euclidean only), single, complete or average and distance euclidean or manhattan. Set weight from 0 to 1 for manual. For regression supply fields [dependent, ...1–16 covariates], estimator ols, lag or error, weights none, queen, rook or active (required for lag and error), whiteTest (OLS only), predictions and coefficientMatrix. For distanceScatter use 1–32 fields, coordinates [X,Y] or [] for centroids, metric euclidean/km/mi. Use cutoff, half or diagonal (defaults to half the box diagonal when cutoff=0). Set variableDistance euclidean, rootL1 (classic Manhattan) or cityblock, sampleSize 0–200000, span .01–1, degree 1 or 2, family gaussian or symmetric, points, valueRange [] or [Ymin,Ymax], line, markColor, background. For spatialCorrelogram use one field, 2 to 200 intervals, optional coordinates [X,Y] or [] for centroids, metric euclidean, km or mi. Use cutoff (0 clears) or half. sampleSize 0 uses all pairs, otherwise pairSampling distinct or legacy with a seed. For global Moran scatter plots use moran [X], moranBi [X,Y] with lagged Y, moranDiff [time1,time2] from one group (time1 minus time2), or moranEB [events,base]. Time groups follow the player with relative offsets. Set sync or (for moranBi and moranEB) syncSecond false to pin a field. moranDiff is fixed. Weights "" means Queen, @rook means Rook, or use a matrix name. Optional permutations 9 to 99999, seed, regimes and dynamic. summary.random.histogram contains permutation counts on [-1,1], zero-based observedBin and the smaller tail (left or right). For validity22 use epsg 3857 or a WGS84 UTM zone for metric compactness, or explicitly choose 4326 for classic planar degrees and square degrees. Set originIndicator to field:NAME (integer or text) with fields [] for spatial validation, or ward, kmeans, schc, skater or redcap with numeric fields. Optional targetIndicator and additional compare up to eight indicators. Use mapIndex (zero-based) for rows and save, inspectConnectivity for components or paths. For makespatial supply the saved integer cluster indicator in indicator, assessment fields and weights queen, rook or active. Set traceRepair for up to 512 rows or sourceClusters to inspect the initial partition. For match22 set originIndicator and targetIndicator to field:NAME, kmeans, ward, skater, schc or redcap. Use fields [] for a saved pair. Supply originIds as actual indicator IDs. For maxp set inspectGrowth=true to inspect finalists with geoda_cluster_rows. Supply minRegionSize or a positive bound with boundField. constructionAttempts (1–9999) controls the initial partitions and maxIterations controls local search. No fixed k. For AZP choose numberOfRegions (2–128), zoningSearch azp, tabu or sa, maxIterations for ConvTabu or MaxIt, and either starts for ARiSeL, initialField or initialSchc. For REDCAP use linkage first for first-order single or ward, average, complete, single for full order. For SKATER and REDCAP use numberOfRegions (2–64) and either minRegionSize or boundField with bound. Check requested and k in the result for unmet targets. Bubble fields are X, Y and optional size. Changing size also changes colorField unless supplied separately. Use scale 0.05–2, standard for axis units and origin for zero lines. For matrix, use axisDigits (0–8) with axisFixed to control trailing zeroes. For HISTOGRAM, box and SCATTER, axisFixed and displayFixed preserve trailing zeroes. Use axisDigits and displayDigits (digits for SCATTER). SCATTER fields are [X,Y]. geoda_analysis_rows returns displayed coordinates for up to 1000 records. For classic regressions keep physical period fields in input order. Read summary.inputLabels and coefficientLabels for time groups. For averages use one field, a pair or a complete series with seriesName. meanGroups defaults to selected and unselected, periods are zero-based [0,0]. valueRange is [] for automatic or [min,max]. axisFixed keeps trailing zeros on Y ticks. Read summary.yAxis for the drawn scale. Matrix pairs use zero-based row Y, column X. Use standard for correlations. SCATTER uses timeScaleX and timeScaleY for independent scales over time (timeScale sets both). When syncX and syncY are both enabled, advancing the time player keeps the chosen lag and clamps at the last valid pair. Grouped box plots use count 0 for all or 1 through the number of periods, fixed for a common scale and sync to follow Time Player. With sync false, choose a period by field. summary.periods lists visible statistics. Class selections and analysis rows use the active period. For HISTOGRAM a text field automatically uses unique values (at most 200), with summary.bins in classic string order and no numeric statistics. For numeric fields use histogramMethod histogram (equal intervals), unique or custom:<title>. Use showStats with binColumns for statistics below the bars, multicolor for category colors. Histogram and box support displayDigits, axisDigits, showAxes, status, background and markColor. For cartogram supply two fields [Circle Size, Circle Color], often the same. Default box15. Set status to show the size and color on hover. Styles custom:<title>, themeless, box15, box30, percentile, stddev, unique (integer color), geoquantile, geoequal or geojenks (k=2..10). cartCamera is [normalized center x and y in -1..2, zoom 1..24], initially [0.5,0.5,1]. cartIterations is the total number, initially 100. Set linkedMap=true for a separate linked polygon window. cartOrder is a permutation of zero-based legend ids, cartColors are hex colors indexed by id. For individual numeric category maps use mapView with style unique (up to 64 codes). For colocation supply 2 to 16 different integer fields. Excluded codes join Others. coOrder uses all summary.legend keys including hidden codes. coColors are hex swatches in that order. Movie uses kind movie and one sequence field to animate existing views. Set movieSpeed (0–100, default 33) or legacy speed (1–10 steps/s). For grouped fields, moviePeriod is a zero-based local time index. summary.availablePeriods lists non-placeholder indices. A single field supports up to 50000 observations. Two fields retain the legacy linked-map layout. Supply either frame (one-based rank, 0 clears) or cutoff (inclusive at six displayed decimals, >= for descending), with the current workspace revision to change the linked selection. For an open single-field movie use movieAction play, stepBack, stepForward or reset with revision instead of frame/cutoff. Pause with movieAction pause alone. Read summary.playing, valueLabel and the inclusive one-based rankRange of the displayed movie value. Rust preserves source order within exact ties. Without a seek the selection stays unchanged. Use numeric fields in axis order. Matrix takes 2 to 32 distinct fields. PCP takes 2 to 512 distinct fields. axisPage starts at 1, each page shows up to 32 axes with one shared axis. summary.axisRange uses a zero-based start and exclusive end, total is the page count. Plot PNG exports the current page. For bubble use X, Y and optionally size. Set colorField separately for bubble or pcp. For 3d use X, Y, Z, angles [yaw, pitch] and roll in degrees, pan [right,down] as viewport fractions (-1 to 1), projectTo [2] for XY, [1] for XZ, [0] for YZ. Set brushCenter and brushSize together or clearBox=true. The box is an overlay until geoda_cube_select applies it to linked rows. With active weights and dataPoints, neighbors reveals adjacent points without selecting them. connections independently remembers whether to draw links. Read summary.neighborCount and summary.connectionCount for visible neighbors and directed links. Use dataPoints=false for projections alone and highlight for the selected color. Conditional takes horizontal, vertical, X and (scatter only) Y. Use intervals for histogram, lowess, span, iterations, delta and slopes for scatter. Empty cells retain their number. Omit each axis with hm or vm set to none. Set hm, vm or theme to geoquantile, geoequal, geojenks, unique, box15, box30, percentile, stddev, a saved custom style or inline with hCuts, vCuts or colorCuts. For mapView use basemap to select a background. Online themes require online=true and request tiles for the viewport from tiles.openfreemap.org. Maps accept a style from mapStyles and an optional reference column from the same time group. Cluster views use up to 1000 rows and 32 columns. PCA and MDS take two or more fields, standardization z or center and optional zero-based axes. For t-SNE perplexity defaults to min(30, floor((rows-1)/3)). Set maxIterations, seed or randomizeSeed=true (the chosen seed is returned in the window options), optional stopIteration to end the fit early, and optional captureIteration to inspect or save a completed step. For spectral set affinity knn, mutual or gaussian. graphRow is one-based (0 disables). Up to 512 rows support graph inspection and non-Gaussian modeSolver full or single. For PAM use medoidMethod pam, clara or clarans. Choose numeric fields or fields=[] and centroid EPSG 3435, 32616 or 3857. Medoids include one-based rows and source keys. Use classification="custom:Title" with a named scheme for raw, EB and spatial rates. Omit classes for custom schemes. Stored cuts apply to the scaled result. Rates take events then population, with rateScale (default 1), classification (default geoquantile, four classes) and optional weightsName for spatial rates. For kmeans or kmedians choose k, seed, starts, maxIterations, components (0 for raw fields), transform, optional boundField and positive bound. K-medians requires random initialization and Manhattan distance. Use cluster_rows for displayed labels and cluster_save for writing them to a new column. For neighborMatch overlay meanCenters, centroids, spanningTree (treeColor and treeWidth), or thiessen on point layers. Overlays use EPSG 4326. On points heatMap uses maximum nearest distance in degrees by default. Supply heatRadius or coreField and heatUnit (deg/m/km), or heatAuto=true to reset. Set heatTop, heatSingle, heatColor, heatOutline, heatStroke and heatOpacity (0–1). Use connections for links, lineColor and edgeWidth (light, normal, strong), neighbors for highlights, neighborColor, highlight for selected outlines, selectedFill and selectedOpacity (0–100, default 0 preserves category colors), hideMap, shape and status. Use 1–32 distinct fields, neighborCount, metric, epsg, matchTransform, distance and probability threshold. Use matchPanel selection with matchKeys for a fixed reference, field with compareField, matchOperator (eq, le, ge, lt, gt) and matchValue, or gearyMulti with matchPermutations (0 skips Geary, positive requires standardized Euclidean and 2+ fields), optionally bonferroni at alpha 0.01. For gearyMulti use 2–32 distinct fields, up to 99999 permutations, scatter for parallel coordinates and three cluster colors (not significant, positive, negative). For quantileLocal use one field, quantileMulti 2–32 fields and one quantiles entry {k,at,field?} per field (k 2–100, at 1–k). Use noColocation with two disjoint bins in focal, neighbor order. Repeated variables require distinct bins. Opening a view does not write columns. For joinLocal use one binary field, joinBi two disjoint indicators [focal,neighbor], joinCo 2–32 overlapping indicators. Standard significance filters show attainable bands, custom cutoffs give a single band. summary.permutationFloor is the smallest attainable pseudo p-value. Read map significance, use upperTail:true only for excess joins. For gearyMulti choose 2–32 distinct fields. Set scatter:true to show a linked Parallel Coordinate Plot (role localParallel when a map is open). For localBi give two distinct variables [X,Y] in order. The spatial lag is taken on Y. Use compareKind reverse for the other direction. For getis (Gi) and getisStar (Gi*) use one nonnegative field, cluster or significance maps and rowStandardized (true by default, false for binary weights). For gearyLocal choose one field and cluster or significance maps without scatter. For medianLocal use one variable and optional separateMedians. For diffLocal give [time1,time2] in a single time group (first minus second), for ebLocal give [events,population]. For Local Moran use lisa26, one field, cluster only by default. Set significance and/or scatter for separate windows. With cluster and significance false, scatter alone returns a standalone moran for lisa26, moranDiff for diffLocal, moranBi for localBi (sync and syncSecond control time tracking of X and Y on its maps) or moranEB for ebLocal. Choose weights "" for Queen, "@rook", a named matrix or "@knn" with neighborCount, metric and epsg. Set threshold in (0,1], correction and visibility flags cluster, significance and scatter. For bivariate localBi use two distinct fields X and Y (spatial lag) and compareKind reverse to map both directions. For paired Local Moran set compareKind, optional compareField (default same) and compareMap (cluster or significance). For diffLocal use compareField minus compareSecond, for ebLocal use compareField events and compareSecond population. Use medianAxes for medianLocal or compareStandard for getis/getisStar. End with compareKind none. For conditional LISA maps set horizontalField and/or verticalField, with conditionalWindow=true for a separate map. hm/vm accept geoquantile, geoequal or geojenks with hk/vk (2 to 10), or percentile, stddev, box15, box30, unique, none or custom:<saved category title>. Use the child ID to change methods or axisDigits (0 to 9). For time groups sync controls univariate Local Moran, Local Geary, Gi and Gi* from either map and syncX/syncY control each conditional axis independently. Clear horizontalField with "" to return to one map. Cluster colors start with not significant, then HH, LL, LH, HL. Significance colors start with not significant followed by six bands in order.';
import samples from './samples.json' with {type:'json'};
import {classicSamples,practiceSamples} from './sample-menu.cjs';
const legendPlacement={show:bool,transparent:bool,x:number(0,1),y:number(0,1),scale:number(.2,2)};
const layeredFiles=['gdb','kml','sqlite','gpkg'];
export const workspaceTools=[
  tool('connect_source','Show Connect to Data Source in an empty workspace. May select a file format (with optional layer for a gdb folder, multi-layer KML, GeoPackage or SQLite database) or prefill the GeoJSON or WFS page with a public HTTPS endpoint. Database accepts driver=postgis for the read-only PostGIS form. With this driver layer may preselect geometry_columns or spatial_ref_sys after the user connects. An explicit SQLite layer can preselect a nonempty spatial metadata table such as geometry_columns. Use showSamples to show or hide the Recent and Sample Data panel for this dialog only. Optional timeoutSeconds is specific to this Web connection (0 disables the timer). Only the user can enter credentials, start a request or choose local files.',
    {source:choice('file','database','geojson','wfs'),showSamples:bool,timeoutSeconds:integer(0,httpPolicy.maxSeconds),driver:choice('local','postgis'),format:choice(...fileTypes.formats.map(([id])=>id)),address:string(4096),version:choice('2.0.0','1.1.0','1.0.0'),layer:string(512)},['source']),
  tool('open_sample','Open a bundled sample by name in an empty workspace only. Get the available names from geoda_workspace_state. Cannot replace an active project.',
    {name:string(128)},['name']),
  tool('create_grid','Create and activate a grid layer. Give [xmin,ymin,xmax,ymax] and EPSG, or omit both for the current spatial layer extent. Defaults to 2 rows and 2 columns. Alternatively pass referenceLayer for a grid dialog using a named layer in a user-chosen KML, SQLite or GeoPackage file, without bounds or epsg. In an empty workspace supply epoch "empty", bounds, epsg and saveAs to prepare a file. Set saveAs to open a detached export instead, without adding a layer.',
    {epoch,name:string(128),saveAs:choice(...outputFormats),createProject:bool,rows:integer(1,250000),columns:integer(1,250000),bounds:list(4,4,{type:'number'}),referenceLayer:string(255),epsg:integer(1,999999)},['epoch','name']),
  tool('geometry','Compute mean centers, centroids, point Thiessen cells or a minimum spanning tree in EPSG 4326. For tree read keyed edges (degrees) with optional idField from identifiers for GWT text. Concatenate the pages in order. Read a page of keyed coordinates, duplicateOf (one-based source row or null) and rings. Supply xField and/or yField for centers or duplicateField for Thiessen to add new columns instead. To open a detached export supply saveAs and filename, optionally createProject. No path access.',
    {epoch,method:choice('mean','centroid','thiessen','tree'),idField:string(128),offset:integer(0,49999),limit:integer(1,100),
      xField:string(64),yField:string(64),duplicateField:string(64),filename:string(200),saveAs:choice(...outputFormats),createProject:bool},['epoch','method']),
  tool('points_from_table','Create and activate points using two numeric fields in the specified CRS. Defaults to longitude and latitude in EPSG 4326. Set saveAs to open a detached export instead, without adding a layer.',
    {epoch,name:string(128),saveAs:choice(...outputFormats),createProject:bool,x:string(),y:string(),epsg:integer(1,999999),skipMissing:bool},['epoch','name','x','y']),
  tool('project_info','Read the active layer record, variable and time group counts, selection, active weights, source EPSG, PROJ.4, source and WGS84 bounds and session file names. No local paths.',{epoch},['epoch']),
  tool('save_project','Open Save Project for a complete DuckDB .gda snapshot including data and views. Optional file name only. The user must confirm the destination or download.',{epoch,filename:string(204)},['epoch']),
  tool('save_as','Open the File > Save As dialog for the active layer, optionally selected features only. For ordinary tables gpkg writes attributes without a geometry column or EPSG. No path access. Review the settings and save manually. createProject adds a standalone .gda for the exported records. For a new PostGIS table, choose format postgis and use filename for the table name. The user enters credentials and chooses Create table. For csv, csvt=true bundles the CSV with field types in a ZIP, false requests plain CSV. Omit to use the profile default. For shp or dbf only, dbfAliases accepts [source, output] pairs. Output names are unique, ASCII identifiers up to 10 characters.',
    {epoch,csvt:bool,dbfAliases:list(1,64,list(2,2,string(128))),filename:string(200),selectedOnly:bool,createProject:bool,coordinates:bool,format:choice(...outputFormats),epsg:integer(1,99999)},['epoch']),
  tool('table_show','Show or focus the active attribute table without changing its selection or data. Pass separators={} for Setup Number Formatting, or supply both decimal and thousands for a preview. Only a user action saves the local preference.',
    {epoch,separators:{type:'object',properties:{decimal:choice('.',','),thousands:choice('.',',',' ','')},required:[],additionalProperties:false}},['epoch']),
  tool('table_rename','Rename one source field without changing its type or display settings. Refresh workspace_state after the change.',
    {epoch,field:string(),name:string(128)},['epoch','field','name']),
  tool('table_add','Add a variable with an initial value as text. Defaults to a real zero before the first column. Optionally insert before a named column.',
    {epoch,name:string(128),kind:choice('integer','number','text','date','time','datetime'),initial:string(4096,0),before:string(),digits:integer(0,15)},['epoch','name']),
  tool('workspace_state','List study windows and separate mapOutput windows with id, sourceId, role and ready status. Use sourceId for analysis settings. Include columns, data epoch, time groups, classifications and first 200 selected row keys. Each layer has visible and selectedCount. Supply epoch after a switch to reject a read of another version. Add revision to require the same selection within that epoch. Pass layout=true for windowTitle, minimized and window rect in logical pixels relative to its work area or browser viewport. Optional screenOffset is [dx,dy] from the toolbar display origin.',{epoch,revision:string(24),layout:bool},[]),
  tool('connectivity','Open a separate view bound to weightsName (default active matrix), or update its window by id. Choose histogram, map or graph. Use display for independent graph or neighbor styles. Set camera [x,y,zoom] with zoom 1–24, legendWidth, legendPosition or dockLegend. Online basemaps require online=true. hideMap requires showGraph. Use status and background for the histogram. Histogram returns exact half-open bins, percentages and sample SD. Use 1 to 120 intervals, or 0 for one per degree up to 120.',
    {epoch,id,weightsName:string(256),connectivity:choice('histogram','map','graph'),display:connectionStyle,
      camera:list(3,3,number(-1,24)),basemap:choice(...baseSources),online:bool,labels:bool,rivers:bool,monochrome:bool,transparency:integer(0,100),
      legendWidth:integer(0,480),legendPosition:list(2,2,number(0,1)),dockLegend:bool,status:bool,background:color,intervals:integer(0,120),barColor:color,statistics:bool,axes:bool},['epoch']),
  tool('rate_calculate','Table Rates calculator. Use fields [event,base]. Set resultGroup to preview an existing group, matching input group names by period or pinning physical names. Repeat resultGroup as confirm to assign all populated periods without paging. Omit field for a paged preview or supply a new field to save all rows. Both spatial methods require weightsName. Excess risk and ebstandard (EB Rate Standardization) are unscaled. Missing inputs, zero bases and isolated spatial rows return null.',
    {epoch,kind:choice(...Object.keys(calculatorRates)),fields:list(2,2),resultGroup:string(128),confirm:string(128),rateScale:number(.00000001,1e12),weightsName:string(1024),field:string(64),offset:integer(0,1000),limit:integer(1,100)},['epoch','kind','fields']),
  tool('plot_image','Read a standalone connectivity histogram (PNG, SVG or BMP with optional width or height and dpi), a matrix (PNG or BMP), or a PNG from a ready HISTOGRAM, box, SCATTER (including visible statistics), bubble, 3d, pcp, conditional, global Moran (including visible regimes and linked localScatter Moran windows), spatial correlogram, distance scatter, MDS or t-SNE plot. Request part legend for a mapView, cartogram, bubble, parallel coordinate plot or conditional map. For HISTOGRAM, box, SCATTER, distance plots, MDS and t-SNE optionally specify one side in pixels (width or height) and dpi, preserving the aspect ratio up to 25 megapixels. All conditional plots support BMP. For mapView, cartograms, conditional maps, bubble and pcp plots use layout to include a legend (show, transparent, x and y in [0,1], scale .2–2), PNG or BMP, optionally one side and dpi. MapView and cartograms also support SVG and include the legend by default. For other plots omit layout, size and format for the original PNG without a legend. Does not touch the clipboard.',
    {epoch,id,part:choice('plot','legend'),layout:{type:'object',properties:legendPlacement,required:[],additionalProperties:false},format:choice('png','svg','bmp'),width:integer(100,10000),height:integer(100,10000),dpi:integer(36,2400)},['epoch','id']),
  tool('matrix_cells','Read fitted scatter matrix pages with physical fields and period axisLabels. Row is Y, column is X. Value is slope or, when standardized, correlation. Indices start at zero.',
    {epoch,id,offset:integer(0,1000),limit:integer(1,100)},['epoch','id']),
  tool('tsne_control','Read progress or request Stop for an interactive t-SNE fit in an open window. Stop keeps the latest completed step. Read the workspace again for the ready result. For tool-initiated fits set stopIteration on view_open or view_update. Use report for a completed fit to read the localized iteration log, sampled errors before updates and final cost, independent of replay.',
    {epoch,id,action:choice('status','stop','report')},['epoch','id','action']),
  tool('embedding_weights','Preview or create named weights from all unrotated MDS axes or the displayed t-SNE frame (up to 5000 rows). For band, omit threshold for max–min. For band or knn, set power for inverse distance. KNN defaults to four neighbors and source order. Use tieSeed with random ties. Use manual, maximum or adaptive bandwidth for kernel. Inspect saved links with geoda_weights.',
    {epoch,id,action:choice('preview','create'),name:string(128),idField:string(),kind:choice('band','knn','kernel'),
      threshold:number(0,1e15),k:integer(1,4999),power:integer(1,10),ties:choice('source','random','all'),tieSeed:integer(0,4294967295),kernel:choice('uniform','triangular','epanechnikov','quartic','gaussian'),
      bandwidth:choice('manual','adaptive','maximum'),diagonal:bool},['epoch','id','action','kind']),
  tool('embedding_save','Write MDS coordinates before rotation or t-SNE coordinates at the displayed iteration (captureIteration), to new fields in one-based indices order. Optional reverse lists axes to negate. The restored source window uses saved axis names for MDS or the saved t-SNE frame. Use open3d=true with all three MDS axes for a linked 3D scatter plot in V1, V2, V3 order. Refresh window IDs after saving.',
    {epoch,id,open3d:bool,indices:list(1,3,integer(1,3)),fields:list(1,3,string(128)),reverse:list(0,3,integer(1,3))},
    ['epoch','id','indices','fields']),
  tool('validation_report','Read the displayed Spatial Validation Summary. Run 1 is newest (default). Up to 10 reports in the current window and data epoch. Use all=true without run for the complete text export.',
    {epoch,id,run:integer(1,10),all:bool},['epoch','id']),
  tool('pca_report','Read one localized PCA report in this window. Run 1 is newest (default). Up to 10 recent fits per window, including runs before a recipe change. Use all=true without run to return the complete Save Summary text.',
    {epoch,id,run:integer(1,10),all:bool},['epoch','id']),
  tool('pca_save','Save specific PCA scores to new fields. Provide one-based indices and matching field names in the desired order. Optional reverse lists saved indices to negate. Returns a new epoch.',
    {epoch,id,indices:list(1,32,integer(1,32)),fields:list(1,32,string(128)),reverse:list(0,32,integer(1,32))},
    ['epoch','id','indices','fields']),
  tool('rate_save','Use rawField to also save the corresponding raw rate from a smoothed map. Save the rate (field), one-based legend category (categoryField), or both in new columns for a rate map or its independent referenceRate window. Returns a new epoch.',
    {epoch,id,field:string(64),rawField:string(64),categoryField:string(64)},['epoch','id']),
  tool('conditional_map_select','Brush a ready conditional map by feature centers in summary.canvas units (origin top left, y down). Read canvasCenter from geoda_analysis_rows. Supply [x1,y1,x2,y2] for a rectangle, disk center and rim, or line endpoints. Lines use a 3-unit tolerance inside the endpoint rectangle.',
    {epoch,id,revision:string(24),mode:choice('replace','add','subtract','toggle'),shape:choice('rectangle','circle','line'),
      bounds:list(4,4,number(-10000,10000))},['epoch','id','revision','mode','shape','bounds']),
  tool('bubble_select','Brush touching bubbles using current CSS pixels in summary.canvas (y down, up to 1000 rows). Get canvasCircle from geoda_analysis_rows after resize. Supply [x1,y1,x2,y2] for rectangle, disk center and rim or line endpoints. Coincident endpoints hit every overlapping bubble.',
    {epoch,id,revision:string(24),mode:choice('replace','add','subtract','toggle'),shape:choice('rectangle','circle','line'),
      bounds:list(4,4,number(-10000,10000))},['epoch','id','revision','mode','shape','bounds']),
  tool('cartogram_select','Select circles touching a rectangle, disk or line segment. Use [x1,y1,x2,y2] in the full 620 by 500 canvas (y down). For a disk give center and rim. Get canvasCircle from geoda_analysis_rows. Camera independent.',
    {epoch,id,revision:string(24),mode:choice('replace','add','subtract','toggle'),shape:choice('rectangle','circle','line'),
      bounds:list(4,4,number(-10000,10000))},['epoch','id','revision','mode','shape','bounds']),
  tool('cube_select','Apply the current 3D box to the linked selection by source key. Set brushCenter (XYZ from -0.5 to 0.5) and brushSize (full side lengths from 0.0001 to 1) with view_open/update first. Camera and projection planes do not affect membership.',
    {epoch,id,revision:string(24),mode:choice('replace','add','subtract','toggle')},['epoch','id','revision','mode']),
  tool('class_select','For pcp, geoda_view_update fields sets the axis order independently of colorField. summary.legend gives the colors and observed ranges for quantiles. For a conditional plot, text conditioning fields use unique values in first-seen order. horizontalLabels and verticalLabels follow screen order. summary.horizontalDividers and verticalDividers are in ascending class order. Numeric axes use observed midpoints or custom cuts. Use digits 0–6 and displayFixed for dividers. Conditional maps use displayDigits and legendFixed for the legend, legendWidth 140–480 or 0 for automatic width, legendPosition [x,y] in 0–1 to float or dockLegend=true to dock. Use categories to select one-based summary.cells in display order, including empty cells. Brush one or more one-based categories in a bubble chart, PCP, rate map, referenceRate window, cartogram or its outline (one-based display order), box (1 lower outliers, 2 inside, 3 upper outliers) or HISTOGRAM. Read summary.legend or summary.bins for category numbers. Uses the current selection revision. Empty bands match no records. For one histogram bin, use click or shiftClick to complete a partial bin or deselect a full bin. shiftClick preserves other bins.',
    {epoch,id,revision:string(24),mode:choice('replace','add','subtract','toggle','click','shiftClick'),categories:list(1,200,integer(1,200))},
    ['epoch','id','revision','mode','categories']),
  tool('view_save_categories','Save the displayed mapView, conditional map, bubble or PCP class codes (1-based, blanks for missing data) to a new column for up to 1000 rows.',
    {epoch,id,field:string(128)},['epoch','id','field']),
  tool('custom_breaks','Preview or create fixed breaks for a numeric field. histogram returns numeric edges, fractional widths, counts, frequency ticks and maximum without the missing-value class. Supply 0–9 increasing breaks and matching colors (empty breaks and one color for a single category), or a source and k to derive fixed breaks. Only geojenks accepts naturalBreaks: classic (default, seed 123456789) or exact. Saved schemes always freeze the cutoffs. An optional period selects a zero-based time index within the field group. For grouped geoequal, allPeriods=true uses the range of all available periods for the cutoffs and the chosen period for the legend. For preview only, image=svg returns an SVG string including selection, with an optional #rrggbb background. Select brushes one-based histogram categories using revision and mode without storing the scheme. Create adds a project scheme without changing the base map. Use its style in cartogram and mapView windows.',
    {epoch,action:choice('preview','create','select'),image:choice('svg'),background:color,title:string(128),field:string(),period:integer(0,999),allPeriods:bool,
      categories:list(1,10,integer(1,10)),revision:string(24),mode:choice('replace','add','subtract','toggle'),
      naturalBreaks:choice('classic','exact'),source:choice('geoquantile','geoequal','geojenks','unique'),k:integer(2,10),breaks:list(0,9,{type:'number'}),
      colors:list(1,10,color),labels:list(1,10,string(128)),boundary:choice('mixed','lower','upper')},
    ['epoch','action','title','field']),
  tool('cartogram_save','Save Circle Color class codes by row key into a new field. Missing colors remain blank. Returns a new epoch.',
    {epoch,id,field:string(64)},['epoch','id','field']),
  tool('colocation_save','Save the displayed co-location codes to a new table field (default '+coField+'). Unchecked categories use othersCode. Missing values stay empty. Returns a new epoch.',
    {epoch,id,field:string(64)},['epoch','id']),
  tool('analysis_rows','Read conditional map canvasCenter [x,y], one-based cell and color class (null for no color), bubble canvasCircle {x,y,radius} or null, bubble/PCP class codes or SCATTER [X,Y] coordinates (null for an incomplete pair, standardized when enabled), actual scores of the two displayed plot axes (MDS/t-SNE standard adds displayCoordinates without changing fitted scores), co-location codes, cartogram class codes with circle centers and radii in layout units, or rate, box and histogram observations with one-based category by source row key, including referenceRate windows. Missing observations have null category. Use cluster_rows for partition and density labels. Co-location windows support up to '+coLimit+' rows, other fitted windows up to 1000.',
    {epoch,id,offset:integer(0,coLimit),limit:integer(1,100)},['epoch','id']),
  tool('cluster_tree','Return a fitted regional spanning tree or its cut forest as symmetric GWT text. By default use the displayed export setting. For unconstrained REDCAP set compareCuts to compare cut edges by row ID against SCHC or SKATER.',
    {epoch,id,completeTree:bool,compareCuts:bool},['epoch','id']),
  tool('cluster_save','Save displayed labels (field, zero for noise). Set openMap for K Means, K Medians, K Medoids, Spectral, Hierarchical, DBSCAN, DBSCAN*, HDBSCAN, SC K Means, SCHC, SKATER, REDCAP, AZP, max-p, Make Spatial or Validation with a label field to open a linked Unique Values map. Match maps also support openMap. They retain all target categories, save original target IDs and leave unmatched rows blank. HDBSCAN accepts any combination of field, coreField, membershipField and outlierField. Use distinct new names. Returns a new epoch.',
    {epoch,id,field:string(64),openMap:bool,coreField:string(64),membershipField:string(64),outlierField:string(64)},['epoch','id']),
  tool('pair_rows','Read distance scatter pairs in increasing distance order (omit bin) or unique keys in one correlogram bin (one-based). Distances, counts, autocorrelation and LOWESS are in summary.bins. For CSV without a bin use format classicCsv (Save Results) or rowsCsv (full precision). Correlogram returns the entire report. For scatter concatenate pages in order, with a header only at offset 0.',
    {epoch,id,format:choice('classicCsv','rowsCsv'),bin:integer(1,200),offset:integer(0,1000000),limit:integer(1,100)},['epoch','id']),
  tool('lisa_save','Save selected outputs from a fitted local spatial analysis or its live significance map. Provide at least one new column name. For neighborMatch use cardinalityField and probabilityField for card and cpval. Supply indicatorFields in quantile order to save all binary columns of Quantile LISA. For Join Count use indexField for JC, neighborField for NN and significanceField for PP_VAL. focalOnly leaves non-focal rows missing. derivedField saves the difference or EB rate for diffLocal or ebLocal. Cluster codes use the active significance filter. Use the source id for linked windows.',
    {epoch,id,indexField:string(64),clusterField:string(64),significanceField:string(64),derivedField:string(64),neighborField:string(64),cardinalityField:string(64),probabilityField:string(64),focalOnly:bool,indicatorFields:list(1,32,string(64))},['epoch','id']),
  tool('moran_results','Read a page of standardized X, spatial lag and quadrants. Isolates have isolate=true and null standardized values and lags. Accepts a global Moran window or a ready localScatter child with plotKind. Write all rows with fields [standardized, lag, optional derived] or supply outputs and one new field per output in that order. Derived is available for differences and EB rates. For univariate inference use analytical=true on either the standalone or linked Moran scatter plot.',
    {epoch,id,offset:integer(0,1000000),limit:integer(1,100),fields:list(1,3,string(64)),outputs:list(1,3,choice(...moranOutputs)),analytical:bool},['epoch','id']),
  tool('regression_rows','Read fitted values, residuals and spatial prediction errors in source row order. Coefficients and diagnostics are in the regression window summary. Weighted classic OLS retains isolates as zero-lag rows. summary.isolates counts them. For residual Moran, value is I and stat is the classic binary-adjacency z score. Set report=true for localized reportText (last 10 runs, newest first) or run=1..10 for a single report. Rows always describe the current fit.',
    {epoch,id,report:bool,run:integer(1,10),offset:integer(0,2147483647),limit:integer(1,100)},['epoch','id']),
  tool('regression_save','Save one or more results from a classic regression to distinct new table columns. Prediction error is available only for spatial models.',
    {epoch,id,fitted:string(128),residuals:string(128),pred_error:string(128)},['epoch','id']),
  tool('averages_panel','Use format postgis to open Save Dummy or (results=true) Save Test Results for database review without credentials or automatic writes. Read the active Averages Chart regression, its localized reportText and a page of the Save Dummy panel, with predictions and residuals if results=true. Use showReport to open its separate report. Supply the selection revision. Set format in place of offset and limit to return the complete panel file as base64 up to 3 MiB.',
    {epoch,id,revision:string(24),offset:integer(0,2147483647),limit:integer(1,100),results:bool,showReport:bool,format:choice(...Object.keys(outputTypes),'tsv','postgis')},['epoch','id','revision']),
  tool('cluster_rows','Read the actual displayed cluster labels of a fitted K-Means, K-Medians, hierarchical, K-Medoids, spectral, spatial clustering, DBSCAN or HDBSCAN window. DBSCAN includes role and coreDistance. Read summary.distanceUnits (fields, metres, mds or transformed) in DBSCAN and HDBSCAN windows. DBSCAN radius 0 matches coincident input positions only. HDBSCAN includes coreDistance, membership and outlier. Filter by one-based category or 0 for noise. For maxp with inspectGrowth=true, pass one-based finalist (summary.winningFinalist for the winner) to read seeds, costs and one-based beforeSearch and afterSearch IDs in construction order. Category and cluster always refer to the displayed winning map. For match22 category 0 means unmatched, targetId is the original label or null. Page with offset and limit. Keys work with geoda_selection. For K-Means, K-Medians, K-Medoids, hierarchical, spectral, DBSCAN, DBSCAN*, HDBSCAN, SCHC, SKATER, REDCAP, AZP, maxp or connectivity repair (SC K Means and Make Spatial) set report=true without row filters for the current localized summary in displayed cluster order. For density reports set all=true to include up to ten runs from the same window, newest first.',
    {epoch,id,report:bool,all:bool,category:integer(0,1000),finalist:integer(1,9999),offset:integer(0,1000),limit:integer(1,100)},['epoch','id']),
  tool('weights','For grouped variables pass physical field names. Preview and inspect return entry.inputLabels with fixed periods. Use action=precision with epoch only for a suggested polygon tolerance and layer EPSG. To apply it pass precision in layer units to a Queen or Rook preview or creation (default 0 for exact boundaries). Use addId with only epoch and field to add a unique integer ID column starting at 1 in source order. Use the returned epoch and field as idField for creation. Use saveCounts with name and field to save neighbor counts as a new integer variable. For selection including neighbors use geoda_selection_save with neighborWeights. For kind=block, pass one or more distinct fields with complete integer or string values. Members match on every field. Preview or create Queen, Rook, distance band, k-nearest-neighbor or kernel weights using source keys or a unique idField. Create and activate set active weights. Inspect named or active weights by matrix ID (key), or page neighbor counts and isolates. For isolates=true, self-links alone do not count as neighbors. Use sourceKey with geoda_selection and key for the weights ID. For key, returns up to 1000 neighbor IDs with aligned values when stored. Distance uses centroids or ordered fields. Kernel defaults to Uniform, unit diagonal and maximum KNN bandwidth. Set diagonal=true to apply the kernel to the diagonal. Pass matrices with one name for inclusive, mutual or average symmetrization and two or more for union or intersection. Set includeNeighbors for paged lists of at most 1000 links. To remove a matrix, first request dependencies with its name. Pass back closeWindows unchanged to remove the matrix from this layer and close those views.',
    {epoch,action:choice('preview','inspect','create','activate','dependencies','remove','addId','saveCounts','precision'),precision:number(0,1e15),field:string(128),closeWindows:list(0,256,string(96)),name:string(128),kind:choice('queen','rook','block','knn','band','kernel','inclusive','mutual','average','union','intersection'),matrices:list(1,100,string(128)),includeNeighbors:bool,
      fields,transform:choice('raw','demean','standardize','mad','range','rangesd'),threshold:number(0,1e15),
      kernel:choice('uniform','triangular','epanechnikov','quartic','gaussian'),bandwidth:choice('manual','adaptive','maximum'),diagonal:bool,idField:string(),order:integer(1,100),includeLower:bool,k:integer(1,999),metric:choice('km','mi','euclidean','manhattan'),key:string(),isolates:bool,offset:integer(0,2147483647),limit:integer(1,100)},['epoch','action']),
  tool('spatial_lag','Calculator Spatial Lag on a numeric x with named or active weights. Set resultGroup to preview an existing group using a time group x or a fixed physical column. Repeat resultGroup in confirm for one undoable change without field, weightId or paging. Read a page, give a matrix weightId for a breakdown of its contributing neighbors, or supply a new field to assign the whole preview. Binary weights default to a row mean. Median excludes the focal observation. Missing neighbors are skipped.',
    {epoch,x:string(),weightsName:string(128),standard:bool,diagonal:bool,median:bool,binary:bool,weightId:string(),resultGroup:string(128),confirm:string(128),field:string(128),offset:integer(0,2147483647),limit:integer(1,100)},['epoch','x']),
  tool('calculator','Calculator Special, Univariate, Bivariate and Date/Time. For date use part (Year through Second), either a single strptime pattern or patterns (1–32 formats tried in order per value), and either a field x or a string constant. The tool always uses explicit formats independent of local preferences. For packed dates use %Y%m%d%H%M%S. Unrecognized dates are null. For binary operations use x or a for the left input, y or b for the right, with x and y numeric field names and a and b numeric constants. For univariate op names use x for a numeric source field or a for a constant. Shuffle requires a seed. Normal random defaults to mean 0 and deviation 1. Normal and uniform use classic MT19937 by default. Choose stream=splitmix for the previous preview or integer=true for truncation toward zero on new columns or standalone previews. Uniform draws are in [0,1). Random operations require a seed, reuse it for paging and saving. For Special, Univariate, Bivariate and Date/Time, resultGroup previews existing time columns together, skipping placeholders. In group calculations set x or y to a group name to align periods, a physical field to pin one period, or a and b for constants. Repeat the group name in confirm to overwrite every populated period as one undoable edit. Omit field, offset and limit for this write. Integer targets truncate toward zero. Enumerate from one in source order or by sortField. Omit field for a paged preview in source order, or provide a new field to save all values.',
    {epoch,op:choice(...Object.keys(operations.special),...Object.keys(operations.univariate),...Object.keys(operations.bivariate),'date'),part:choice(...dates),pattern:string(128),patterns:list(1,32,string(128)),constant:string(128),x:string(),a:{type:'number'},y:string(),b:{type:'number'},seed:integer(0,4294967295),mean:{type:'number'},deviation:{type:'number'},stream:choice('classic','splitmix'),integer:bool,resultGroup:string(128),confirm:string(128),sortField:string(),descending:bool,field:string(128),offset:integer(0,2147483647),limit:integer(1,100)},['epoch','op']),
  tool('selection_save','Write the current selection as a new integer or real field, default integer before the first column. To change an existing numeric field, repeat its physical name in confirm and omit format and position. Supply selected and/or unselected as number strings. Blank writes missing. An omitted group keeps old values or starts missing. Use a physical column from time.groups for a specific period. To include one hop of outgoing neighbors in the saved selection only, pass the active matrix name as neighborWeights or a ready connectivity window as connectivityId.',
    {epoch,revision:string(24),field:string(128),connectivityId:id,neighborWeights:string(128),selected:string(64,0),unselected:string(64,0),confirm:string(128),kind:choice('integer','number'),digits:integer(0,15),before:string()},['epoch','revision','field']),
  tool('spatial_select','Select the current layer. With visible overlays the current layer still owns the selection even if hidden. Check mapSelectable in geoda_map_state. Bounds [x0,y0,x1,y1] use the full projected data extent from top left [0,0] to bottom right [1,1], independent of pan and zoom. The longer axis spans 1000 logical pixels. Rectangle, circle (center to edge) and line (3 pixel tolerance) test observation centers. Equal endpoints click geometry and toggle hits, clearing other rows unless shift is true. Shift-drag adds. With an independent mapView id, drag in its full 620 by 500 layout normalized to [0,1], independent of camera. Equal endpoints toggle all geometries under the pointer in that view, including coincident points. Shift keeps other selections. Set the UI brush separately with view_update shape.',
    {epoch,id,revision:string(24),shape:choice('rectangle','circle','line'),bounds:list(4,4,number(0,1)),shift:bool},
    ['epoch','revision','shape','bounds']),
  tool('selection_tool','Apply a single Selection Tool edit using the current revision. For new, sub (intersect, or start from all if empty) and append, give field, min and max inclusive. Missing replaces the selection using only field. Neighbors expands one order using optional weights name. Clear and invert take no options. Returns counts and up to 200 selected keys.',
    {epoch,revision:string(24),mode:choice('new','sub','append','missing','invert','clear','neighbors'),field:string(),min:{type:'number'},max:{type:'number'},weights:string(128)},
    ['epoch','revision','mode']),
  tool('selection','Select up to 100 source row keys using the current selection revision. An empty replace clears the selection.',
    {epoch,revision:string(24),mode:choice('replace','add','subtract','toggle'),keys:list(0,100)},
    ['epoch','revision','mode','keys']),
  tool('basemap_settings','Open the current map’s basemap configuration or live transparency dialog.',{epoch,mode:choice('config','transparency')},['epoch']),
  tool('layer_settings','Open Map Layer Settings for the current project, including selection counts and linked highlighting.',{epoch},['epoch']),
  tool('layer_add','Add a bundled sample under the current map without replacing its table, windows or selection. Omit name to show Connect to Data Source for the user to choose a file, database, URL or sample. Maximum 20 layers. Without name, use format to preselect a file type, with optional layer for KML, GeoPackage, SQLite or File Geodatabase. The user chooses the file and confirms the layer.',
    {epoch,name:choice(...Object.keys(samples)),format:choice(...fileTypes.formats.map(([id])=>id).filter(id=>id!=='project')),layer:string(512)},['epoch']),
  tool('layer_activate','Switch to a layer from workspace_state by zero-based index and layerId. Each layer restores its own configured windows. Set snapshot=true to read the target layer and its new window IDs under the same version guard.',
    {epoch,index:integer(0,19),layerId:string(60),snapshot:bool},['epoch','index','layerId']),
  tool('table_read','Read source keys and requested fields by key or page. Values follow fields order. Use selectedOnly to page through the selection.',
    {epoch,fields,key:string(),offset:integer(0,2147483647),limit:integer(1,200),selectedOnly:bool},['epoch','fields']),
  tool('table_preview','Read the open Calculator, Merge or Join preview without applying it. Page zero returns previewId, required for subsequent pages of 100 rows. Search matches part of the row key. Use matched, unmatched or matchedMissing on a Merge preview to distinguish missing keys from missing imported values. Changed, cleared and filled require a replacement preview.',
    {epoch,previewId:string(32),page:integer(0,21474836),filter:choice('all','missing','changed','cleared','filled','matched','unmatched','matchedMissing'),search:string(128,0)},['epoch']),
  tool('table_cell','Edit one cell by source row key. Provide input as text or missing=true. Returns the committed value and a new epoch.',
    {epoch,key:string(),field:string(),input:string(4096,0),missing:bool},['epoch','key','field']),
  tool('table_aggregate','Read Table Aggregate by a group field, or omit group for all observations. Count uses no measures. Other methods need distinct numeric fields. Values follow columns including AGG_COUNT. Each group returns up to 100 source keys with a truncation flag. To export all groups, omit pagination and give saveAs and optional filename. User confirms in Save As.',
    {epoch,group:string(),aggregate:choice('count','avg','max','min','sum','median','stddev'),fields:list(1,32),offset:integer(0,2147483647),limit:integer(1,100),saveAs:choice(...tableFormats),filename:string(200)},['epoch','aggregate']),
  tool('dissolve','Union active polygons by an optional group, or all together. Count without fields or summarize distinct numeric fields. Returns up to ten groups with member keys. Set apply=true to add the linked output layer or saveAs to review a separate file or PostGIS export. Optional epsg for projected formats.',
    {epoch,group:string(),aggregate:choice('count','avg','max','min','sum','median','stddev'),fields,output:string(128),apply:bool,saveAs:choice(...outputFormats),epsg:integer(1,99999)},['epoch','aggregate']),
  tool('spatial_join','Supply only epoch, source and optional layer to choose a local spatial layer in the dialog. Otherwise supply table from geoda_table_merge. Count contained features or pair fields with operations in order (mixed). Assign polygons to points with a unique integer idField or zero-based project layer order. Optional targets rename outputs. Preview first, apply=true writes only requested outputs.',
    {epoch,source:choice('sqlite','gpkg','kml'),layer:string(255),table:string(),mode:choice('count','mixed','assign'),fields,operations:list(1,32,choice('sum','avg','median','stddev')),targets:fields,idField:string(),predicate:choice('intersects','contains','within','touches','covers','coveredby'),apply:bool},['epoch']),
  tool('table_merge','Pass only epoch to list available tables. Supply only epoch and source (postgis, geojson, wfs, sqlite, gpkg, kml or csv) to open Merge. With csv the user selects a CSV or TSV and reviews header, types and optional coordinates before import. For sqlite, gpkg or kml optionally supply layer to preselect a table in the user-chosen file. User enters settings, connects and chooses a layer. Merge named fields from an open table into geoda by key (supply currentKey and importKey) or order. Optional targets rename fields in order. For Merge only, autoRename=true uses the dialog suffixes for conflicting names when targets are omitted. Reuse the preview fields as explicit targets to commit those exact names. Set stackName to stack two attribute tables or two spatial layers, overwrite=true to reuse matching fields there. Preview by default. Use saveAs to review a separate file. Only spatial Stack accepts apply=true or epsg.',
    {epoch,source:choice('postgis','geojson','wfs','sqlite','gpkg','kml','csv'),layer:string(255),table:string(),mode:choice('key','order'),currentKey:string(),importKey:string(),fields,targets:fields,autoRename:bool,stackName:string(128),overwrite:bool,apply:bool,saveAs:choice(...outputFormats),epsg:integer(1,99999)},['epoch']),
  tool('table_encode','Repair a text field decoded with the wrong encoding. Use from for the current decoding and encoding for the intended one. GBK, Big5, Shift JIS, EUC-JP and EUC-KR sources require uniquely reversible bytes. Preview by default. Review changed and invalid counts, then repeat the field name in confirm to apply. Rejects invalid rows and identifier columns. Undo via table_history.',
    {epoch,field:string(128),from:choice(...byteSources),encoding:choice(...encodings),confirm:string(128)},['epoch','field','from','encoding']),
  tool('table_properties','Read a field type, missing count, time group, display settings and DBF capacity (dbfRange as exact decimal strings when available). Optionally set numeric display style and real decimal places, or automatic=true to follow the local table setting. For real columns effectiveDigits includes that fallback (null for full precision). Does not round stored values. For DBF and Shapefile exports set dbfWidth (text 1–254 bytes, integer 1–20, real up to 35) and dbfDecimals (real 1–15, width at least decimals + 2), or resetDbf=true.',
    {epoch,field:string(),digits:integer(0,15),automatic:bool,dbfWidth:integer(1,254),dbfDecimals:integer(0,15),resetDbf:bool,style:choice('plain','comma','dot')},['epoch','field']),
  tool('table_type','Preview a column type change over every row or apply it atomically. Use preview first. Dates accept a single pattern or ordered patterns (1–32 strptime formats, first valid match per row). Omit both for the storage format. Use the same formats for preview and apply. Preview returns valid, missing and invalid counts and up to five failing keys.',
    {epoch,field:string(),target:choice('integer','number','date','time','datetime','text','bool'),pattern:string(128),patterns:list(1,32,string(128)),action:choice('preview','apply')},
    ['epoch','field','target','action']),
  tool('table_history','Undo or redo one table edit on the active layer.',{epoch,action:choice('undo','redo')},['epoch','action']),
  tool('time_table','Use format postgis alone to open the Time Editor database dialog. Credentials and table creation stay in the dialog. Read a page of the Time Editor space-time table with typed values, CSV and optional GAL. Offset is zero-based. STID is one-based and weights stay within each period. Check revision and time across pages. missingPeriods lists blank periods by group, independent of individual missing cells. Alternatively set format alone for a complete file as base64 up to 3 MiB.',
    {epoch,offset:integer(0,2147483647),limit:integer(1,100),format:choice(...Object.keys(outputTypes),'gal','postgis')},['epoch']),
  tool('time_group','Add a named time group in period order. Existing groups keep their labels. Use replace=true with the entire reordered fields array to move variables between fixed periods. Use an empty string for a missing period. Each group needs at least one real numeric field.',
    {epoch,name:string(128),fields:list(2,128,string(1024,0)),labels:list(2,128,string(128)),replace:bool},['epoch','name','fields','labels']),
  tool('time_period','Append a period with label and one new field per group in workspace order (empty string for an explicit placeholder), remove an index (zero-based) retaining the original columns, rename all labels, or ungroup one name. At least two periods must remain.',
    {epoch,operation:choice('add','remove','rename','ungroup'),label:string(128),fields:list(1,128,string(1024,0)),index:integer(0,4095),labels:list(2,128,string(128)),name:string(128)},['epoch','operation']),
  tool('time_step','Step through the Time Player. The first step always wraps. Supply frames for bounded playback (1–20, up to 8 seconds of delay), reverse, loop and speed 0–100. Returns the visited period indices.',
    {epoch,frames:integer(1,20),reverse:bool,loop:bool,speed:integer(0,100)},['epoch']),
  tool('time_seek','Move the Time Player to a zero-based period. Set showPlayer=true to open or raise the clock and grouping editor together. Only synced axes follow it. For a placeholder, histogram and box windows retain the last available field and report summary.missingPeriod alongside summary.period and availablePeriods. SCATTER holds the entire lagged pair and reports summary.missingPeriods with axis and period.',
    {epoch,index:integer(0,4095),showPlayer:bool},['epoch','index']),
  tool('view_open','Open one independent linked study. For mapView specify a field and style, optionally camera [x,y,zoom] and status for the observation and selection bar. Use geoda_weights inspect with includeNeighbors for IDs. Overlay meanCenters, centroids, spanningTree or point-only thiessen. On point maps (up to 10000 rows) set heatMap:true and choose heatAuto:true for degrees, heatRadius or a nonnegative coreField with heatUnit deg/m/km. Use heatSingle, heatColor, heatOpacity, heatTop, heatOutline and heatStroke. Set background for the map, legendBackground for its key. Use outlines or polygon boundary, mutually exclusive. Read summary.shapesReady before image export and geoda_geometry for coordinates or files. Use k=2–10 for geoquantile, geojenks or geoequal. Themeless style is themeless. '+help,{epoch,kind:choice(...kinds),...plotArgs},['epoch','kind','fields']),
  tool('view_update','Update the named window, retaining its other settings. Use windowAction alone to minimize or restore and focus a study or linked window without recomputing. A cartogram outline accepts camera, shape, legendWidth, legendPosition or dockLegend=true, displayDigits, scientific, legendBackground, background, outlines, selectionAlpha and cartColors. A linked localScatter Moran plot accepts only display settings (linear, lowess, span, iterations, delta, origin, fixed, regimes, dynamic, shape, digits, axisDigits, status, point, line and background). A referenceRate window accepts only mapGraph and has its own weights and display. On a linked LISA significance map, send threshold with optional correction (alpha, bonferroni or fdr) or permutations with optional seed and ranges to recompute both maps in place. '+help,{epoch,id,windowAction:choice('minimize','restore'),...plotArgs},['epoch','id']),
  tool('lisa_navigate','Read or set the independent camera for one visible LISA map. Use map=matches for the neighborMatch map and its linked maps, with camera and basemap only. Set match connections and colors via geoda_view_update on the source. Supply camera [x,y,zoom] relative to the full extent, x and y from -1 to 2 (y down), zoom 1–24. Reset with [0.5,0.5,1]. Omit camera and style to read. Use appearance for background, outlines or boundary, shape and status. Set connectivity to inspect the analysis weights without changing the selection. Hide the map only with showGraph enabled. Optionally set a window basemap. Online themes require online=true and send tile requests to OpenFreeMap. Read background for offline, loading or online status.',
    {epoch,id,map:choice('cluster','significance','matches'),camera:list(3,3,number(-1,24)),
      appearance:{type:'object',properties:{outlines:bool,boundary:bool,background:color,shape:choice('rectangle','circle','line'),status:bool},required:[],additionalProperties:false},
      connectivity:connectionStyle,
      basemap:choice(...baseSources),online:bool,labels:bool,rivers:bool,monochrome:bool,transparency:integer(0,100)},['epoch','id','map']),
  tool('lisa_select','Brush all significant cores, their non-core neighbors or their union in one operation. Use a live local analysis or its linked significance map and the current workspace revision.',
    {epoch,id,scope:choice('cores','neighbors','both'),revision:string(24),mode:choice('replace','add','subtract','toggle')},['epoch','id','scope','revision','mode']),
  tool('lisa_map','Read a visible map from a local analysis window. For neighborMatch and its children use map matches with png, svg or bmp. Use geoda_neighbor_match for rows. A ready mapOutput with a matching map also accepts direct row and PNG requests without links. A conditionalLisa child accepts global zero-based cell filters. Text axes require unique. A large grid PNG reflects the displayed sheet. A linked significance map also accepts scope while the source is open. Single maps report layers and layersReady. Use geoda_layer_add and geoda_layer_settings to manage the project stack. Request a PNG with legend, or use layout for a single-map print preview (PNG, SVG, BMP, legend and DPI). Position x,y as fractions of remaining travel. Row output returns a zero-based page of 100 keyed results. Local Moran uses category -1 for rows without usable neighbors (summary.neighborless) and -2 for missing inputs. These rows have null statistics and p-values. Filter rows by category and/or zero-based cell (left to right, top to bottom on conditional cluster maps). Optional scope uses all significant cores, their non-core neighbors or both before filtering rows. Use links mutual or either for connected cores of the same class on a cluster map. Optional component is one-based, as displayed. For map comparison use category (main), rightCategory (linked) and/or overlap. Paired PNG includes both legends.',
    {epoch,id,links:choice('mutual','either'),component:integer(1,2147483647),scope:choice('cores','neighbors','both'),cell:integer(0,4095),map:choice('cluster','significance','comparison','matches'),
      layout:{type:'object',properties:{width:integer(100,10000),height:integer(100,10000),dpi:integer(36,2400),
        ...legendPlacement},required:[],additionalProperties:false},
      rightCategory:integer(-2,6),overlap:choice('both','left','right','neither','omitted'),output:choice('png','rows','svg','bmp'),category:integer(-2,6),page:integer(0,21474836)},['epoch','id','map','output']),
  tool('neighbor_match','Read a neighborMatch map with keyed rows, shared neighbors and exact probabilities. Filter by cardinality or group (matches uses the probability threshold, both, matchOnly and referenceOnly require a comparison). Alternatively pass one key for both rankings and distances using the current metric and transformation.',
    {epoch,id,key:string(),cardinality:integer(0,999),group:choice('matches','both','matchOnly','referenceOnly','gearyOnly'),page:integer(0,21474836)},['epoch','id']),
  tool('view_close','Close a linked study by id. Other studies remain open.',{epoch,id},['epoch','id'])
];

function valid(v,s){
  if(s.type==='object')return v!==null&&typeof v==='object'&&!Array.isArray(v)&&
    s.required.every(k=>Object.hasOwn(v,k))&&Object.keys(v).every(k=>Object.hasOwn(s.properties,k)&&valid(v[k],s.properties[k]));
  if(s.type==='array')return Array.isArray(v)&&v.length>=s.minItems&&v.length<=s.maxItems&&v.every(i=>valid(i,s.items));
  if(s.enum&&!s.enum.includes(v))return false;
  if(['number','integer'].includes(s.type))return Number.isFinite(v)&&(s.type==='number'||Number.isInteger(v))&&
    v>=(s.minimum??-Infinity)&&v<=(s.maximum??Infinity);
  return typeof v===s.type&&(!s.pattern||new RegExp(s.pattern).test(v))&&
    (s.type!=='string'||v.length>=(s.minLength??0)&&v.length<=(s.maxLength??Infinity));
}
export function checkInput(tools,name,args){
  const schema=tools.find(t=>t.name===name)?.inputSchema;
  if(!schema||!args||typeof args!=='object'||Array.isArray(args)||
    schema.required.some(k=>!Object.hasOwn(args,k))||Object.keys(args).some(k=>
      !Object.hasOwn(schema.properties,k)||!valid(args[k],schema.properties[k])))throw Error('Invalid arguments for '+name);
}

function initial(kind,n,activeWeights){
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
const mapStyles=theme=>[...styles.slice(1),...(theme.profiles||[]).map(p=>'custom:'+p.title)];
function patchGraph(previous,g){
  if(!g||typeof g!=='object'||Array.isArray(g))throw Error('Check mapGraph options.');
  if(!Object.keys(g).length)return undefined;
  const graph={...previous,...g};
  if(g.showGraph===false&&g.hideMap===undefined)graph.hideMap=false;
  const valid=normalizeMapGraph(graph);
  if(!valid)throw Error('Check mapGraph options.');
  return valid;
}

export function buildView({epoch,id,kind,fields,preset,...patch},prior,{theme,rows,project}){
  kind=kind??prior?.kind;
  if(kind!=='pcp'&&fields?.length>32)throw Error('Use up to 32 variables');
  if(patch.mapGraph!==undefined)patch.mapGraph=patchGraph(prior?.options?.mapGraph,patch.mapGraph);
  const allowed=perKind[kind];
  if(!allowed||Object.keys(patch).some(k=>!allowed.includes(k))||preset&&!allowed.includes('preset'))
    throw Error('Unsupported options for '+kind);
  if(prior&&!fields&&!preset&&!Object.keys(patch).length)throw Error('Provide fields or settings');
  const centroidOnly=kind==='scmeans'&&(patch.spatialMode??prior?.options.mode)==='only';
  const centroid=kind==='pam'&&(patch.centroid??(fields?0:prior?.options.centroid));
  if(centroid&&fields?.length)throw Error('Use empty fields for centroid clustering');
  let names=centroid||centroidOnly?[]:fields??prior?.fields;
  if(kind==='movie'&&patch.moviePeriod!==undefined){
    const group=theme.time?.groups.find(g=>g.fields.includes(names?.[0]));
    if(names?.length!==1||!names[0]||!Number.isInteger(patch.moviePeriod)||!group?.fields[patch.moviePeriod])
      throw Error('Choose a valid time period for a grouped movie variable');
    names=[group.fields[patch.moviePeriod]];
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
    if(!view||view.options.coordinates.some(f=>!theme.columns.includes(f)))throw Error('Check distance parameters and coordinate fields');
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
    const settings={...studyDefaults[kind],...prior?.options};
    const keys={standardization:'transform',rateScale:'scale',maxIterations:'iterations',medoidMethod:'method',neighborCount:'neighbors'};
    for(const [key,value] of Object.entries(patch))settings[keys[key]??key]=value;
    if(rateKinds.includes(kind)&&settings.classification.startsWith('custom:')){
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
      if(fields||['dimensions','power','standardization','maxIterations','epsilon','algorithm','distance'].some(k=>patch[k]!==undefined))
        delete settings.axisNames;
      if(patch.algorithm==='smacof'&&patch.power===undefined)settings.power=false;
      if(patch.algorithm==='classic'&&patch.distance===undefined)settings.distance='euclidean';
      if(patch.dimensions===2&&!patch.axes)Object.assign(settings,{axes:[0,1],angles:[0,0]});
    }
    if(kind==='validity22'&&patch.targetIndicator==='')Object.assign(settings,{additional:patch.additional??[],mapIndex:patch.mapIndex??0});
    if(kind==='match22'||kind==='validity22'){
      if(patch.numberOfRegions!==undefined&&patch.k!==undefined)throw Error('Specify either k or numberOfRegions');
      if(patch.numberOfRegions!==undefined)settings.k=patch.numberOfRegions;
      if(kind==='match22'&&indicatorFields(settings).some(v=>!theme.columns.includes(v)))throw Error('Choose existing cluster indicators');
    }
    if(kind==='azp'||kind==='maxp'){
      if(kind==='maxp'&&patch.constructionAttempts!==undefined)settings.starts=patch.constructionAttempts;
      if(patch.numberOfRegions!==undefined&&patch.k!==undefined)throw Error('Specify either k or numberOfRegions');
      for(const [key,name] of Object.entries({numberOfRegions:'k',zoningSearch:'search',minRegionSize:'minSize',maxRegionSize:'maxSize'}))
        if(Object.hasOwn(patch,key))settings[name]=patch[key];
      if(patch.zoningSearch&&patch.zoningSearch!==prior?.options.search){
        if(patch.maxIterations===undefined)settings.iterations=settings.search==='tabu'?(kind==='maxp'?10:Math.max(10,Math.floor(rows/settings.k))):1;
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
        settings.seed=randomSeed128();
      }
      if(fields||['perplexity','theta','maxIterations','learningRate','momentum','finalMomentum','switch',
        'seed','randomizeSeed','transform','distance','legacyVp','stopIteration'].some(k=>patch[k]!==undefined)){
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
        Object.assign(settings,samplingDefaults(patch.medoidMethod,rows,settings.k),patch.samples==null?{}:{samples:patch.samples},
          patch.sampling==null?{}:{sampling:patch.sampling},patch.keepMedoids==null?{}:{keepMedoids:patch.keepMedoids});
      }
    }
    if(kind==='tsne'&&(settings.perplexity<1||settings.perplexity>Math.floor((rows-1)/3)))throw Error('Perplexity must be between 1 and floor((rows − 1) / 3).');
    const view=viewState(kind,names,settings,prior?.rect);
    if(!view||!autoAnalysis(kind,view.options,rows))throw Error('Invalid settings or oversized run for '+kind);
    return view;
  }
  const o={...initial(kind,rows,project?.activeWeights),...prior?.options,...patch};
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
    if(o.meanGroups&&o.meanGroups[0]===o.meanGroups[1]&&names.length>1&&o.periods[0]>=o.periods[1])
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
  if(kind==='matrix'&&(o.intervals>rows||o.axisDigits>8))throw Error('Choose no more bins than observations and 0 to 8 axis digits');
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
      if(!theme.columns.includes(o.compareField))throw Error('Choose a numeric comparison field');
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
      if(['none','reverse'].includes(patch.compareKind))delete o.compareField;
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
      if(!(o.neighborCount<rows))throw Error('Invalid neighbor count');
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
      o.syncFields=fields.map(f=>prior.options.syncFields[prior.fields.indexOf(f)]??true);
  }
  if(kind==='bubble'&&fields?.[2]&&fields[2]!==prior?.fields[2]&&!patch.colorField)o.colorField=fields[2];
  if(kind==='conditional'){
    if(!patch.syncFields&&prior?.options.syncFields){
      const before=conditionalRoles(prior.options);
      o.syncFields=conditionalRoles(o).map(role=>prior.options.syncFields[before.indexOf(role)]??true);
    }
    const axes=conditionalAxes(o);
    names.forEach((f,i)=>{
      if(theme.columns.includes(f))return;
      if(i>=axes.length)throw Error('Choose existing numeric fields');
      const key=axes[i];
      if(key in patch&&patch[key]!=='unique')throw Error('Text conditions require Unique Values.');
      o[key]='unique'; // Rust validates that the text field exists before opening a view.
    });
    if(o.intervals>rows||patch.intervals!=null&&o.facet!=='histogram')throw Error('Choose 1 to min(200, rows) intervals for a conditional histogram');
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
    const classes=kind==='conditional'?[['hm','hCuts'],['vm','vCuts'],['theme','colorCuts']]:[['theme','colorCuts']];
    for(const [key,cut] of classes){
      if(o[key].startsWith('custom:')&&!mapStyles(theme).includes(o[key]))throw Error('Unknown custom classification');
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
    if(o.boundField&&(!theme.columns.includes(o.boundField)||o.minSize>1))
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
    if(prior?.options.fast&&Object.keys(patch).some(k=>!['k','seed'].includes(k)))delete o.fast;
    if(prior?.options.clusterOrder&&(fields||o.k!==prior.options.k))delete o.clusterOrder;
    if(patch.boundField===''&&patch.bound===undefined)o.bound=0;
    if(o.boundField&&!theme.columns.includes(o.boundField))throw Error('Choose a numeric bound field');
    if(!automaticPartition({kind,fields:names,options:o},rows))throw Error('Review the cluster count, PCA components or search size');
  }else if(fields&&analyses.includes(kind))o.source='fields';
  if(analyses.includes(kind)&&(rows<2||rows>1000||names.length>32||o.k>rows||o.minPts>rows||o.minSize>rows))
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
    if(patch.minSize==null&&(o.method==='dbscan'||prior?.options.method!=='star'))o.minSize=Math.max(2,o.minPts);
  }
  if(kind==='hdbscan30'&&patch.layer&&!patch.panel)o.panel='map';
  if(kind==='heat30'&&(names.length!==2||[o.group,o.coreField].some(f=>f&&!theme.columns.includes(f))))
    throw Error('Choose two projected coordinates and existing heat map fields');
  if(kind==='box'||kind==='HISTOGRAM'){
    if(kind==='HISTOGRAM'){
      const text=!theme.columns.includes(names[0]);
      if(text&&(patch.intervals!==undefined||patch.showStats||patch.binColumns||
          patch.histogramMethod&&patch.histogramMethod!=='unique'))throw Error('Text histograms use unique values without numeric statistics');
      if(text){
        o.method='unique';o.showStats=false;
      }else o.method=o.histogramMethod??o.method??'histogram';
      if(!['histogram','unique'].includes(o.method)&&!(theme.profiles||[]).some(p=>'custom:'+p.title===o.method))
        throw Error('Choose histogram, unique or a saved custom classification');
      if(patch.markColor&&!('multicolor' in patch))o.multicolor=false;
      if(patch.binColumns&&!('showStats' in patch))o.showStats=true;
    }
    const g=groupOf(theme.time,names[0]);
    if(o.intervals>rows||o.count>availablePeriods(g).length)throw Error('Invalid intervals or period count');
    o.manual=g?g.fields.indexOf(names[0]):0;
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
    if(patch.k!=null&&(!variableClasses.includes(o.style)||patch.k>10))throw Error('Choose 2–10 classes for Quantile, Natural Breaks or Equal Intervals');
    if(!variableClasses.includes(o.style))delete o.k;
    if(patch.k!=null&&patch.k!==prior?.options.k)delete o.colors;
    if(patch.basemap&&Object.hasOwn(onlineThemes,patch.basemap)&&!patch.online)
      throw Error('Invalid request. Online themes need explicit online=true');
    if(patch.online&&!Object.hasOwn(onlineThemes,o.basemap))throw Error('Invalid online basemap');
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
        !['play','pause','stepForward','stepBack','reset'].includes(patch.movieAction))
        throw Error('Use a transport action alone on an open single-variable movie');
      if(patch.movieAction==='play'&&prior.summary?.playing)throw Error('Movie is already playing');
    }
    const seek='frame' in patch||'cutoff' in patch||!!patch.movieAction&&patch.movieAction!=='pause';
    if(seek!==('revision' in patch))
      throw Error('Provide the current selection revision only when seeking a movie');
    if(patch.frame>rows)throw Error('Movie frame exceeds row count');
    if(fields&&patch.frame===undefined)o.frame=0;
  }
  if(kind==='mapView'||kind==='compare'){
    for(const [i,ref] of ['reference','secondReference'].entries()){
      if(i>=names.length)continue;
      const style=i&&o.secondary||o.style;
      if(!(kind==='mapView'&&style==='themeless')&&!mapStyles(theme).includes(style))throw Error('Unknown map classification');
      if(o[ref]&&(!groupOf(theme.time,names[i])?.fields.includes(o[ref])||style==='unique'||style.startsWith('custom:')))
        throw Error('Reference and displayed fields must belong to the same time group. Clear the reference for custom breaks or unique values.');
    }
    if(patch.style&&patch.style!==prior?.options.style)delete o.colors;
    if(preset&&o.style!=='unique'){
      const n=theme.profiles?.find(p=>'custom:'+p.title===o.style)?.colors.length??
        (o.k||{quartiles:4,geoquantile:5,geoequal:5,geojenks:5,octiles:8}[o.style]||6);
      o.colors={...palette(preset,n)};
    }
  }
  const view=viewState(kind,names,o,prior?.rect);
  if(!view)throw Error('Invalid variables or settings for '+kind);
  return view;
}

// Each renderer reports the actual state of its controls after mounting.
// Keep that acknowledgement separate from the serializable view. Version
// changes invalidate late notifications from the previous set of controls.
export function describeWindow(item,epoch){
  if(item.kind==='mapOutput')return {id:epoch+'/'+item.id,kind:item.kind,version:item.version??0,
    sourceId:item.sourceId==null?null:epoch+'/'+item.sourceId,role:item.role,title:item.output.title,
    ...(item.role==='localScatter'&&item.output.moran?{plotKind:item.output.moran.kind,
      ...(item.ready?{options:item.plotOptions,summary:item.summary}:{})}:{}),
    ...(item.role==='conditionalLisa'?{summary:{...item.output.periodIssue,recipe:item.output.split.recipe,axes:item.output.split.axes,rows:item.output.split.rows,cols:item.output.split.cols}}:{}),
    ...(item.role==='significance'&&item.output.renderer==='lisa'&&item.output.colors?{summary:{...item.output.periodIssue,
      ...(typeof item.output.sync==='boolean'?{sync:item.output.sync}:{}),
      ...(typeof item.output.syncSecond==='boolean'?{syncSecond:item.output.syncSecond}:{}),
      ...(item.output.syncFields?{syncFields:item.output.syncFields}:{}),
      cuts:item.output.view.cuts,neighborless:item.output.view.neighborless,cutoff:item.output.view.cutoff,permutationFloor:item.output.view.floor,correction:item.output.correction,
      inference:item.output.result.inference,permutations:item.output.result.permutations,
      seed:item.output.result.seed,ranges:item.output.result.ranges}}:{}),
    ...(item.role==='outline'&&item.output.style?.cartogram?{options:item.outline,summary:{
      method:item.output.style.method,breaks:item.output.style.breaks,
      legend:(item.output.style.coOrder??item.output.style.legend.map((_,i)=>i)).map(id=>{
        const {label,count}=item.output.style.legend[id];return {id,label,count};
      })
    }}:{}),
    ...(item.role==='referenceRate'&&item.output.result?.map?{
      options:{mapGraph:item.mapGraph},...(item.mapGraph?{weightSources:[item.mapGraph.matrix]}:{}),
      summary:{legend:rateLegend(item.output.result),mapGraph:item.summary}}:{}),
    fields:item.output.moran?.fields??item.output.fields??item.output.result?.fields??[],map:item.output.renderer==='neighbor'?'matches':item.output.type,ready:item.ready===true};
  const view=item.settings??item.savedView;
  const {kind,id,version=0,confirmed,summary}=item;
  const options=view?.options;
  const named=localMaps.includes(kind)||moranKinds.includes(kind);
  const sources=[
    named&&!['@rook','@queen','@knn'].includes(options?.weights)&&options?.weights,
    options?.weightsName,
    options?.mapGraph?.matrix,
    options?.referenceRate?.startsWith('weights:')&&options.referenceRate.slice(8),
    !named&&options?.weights==='active'&&item.boundWeights,
    kind==='weights22'&&(item.facet==='connectivity'||item.connectivityView)&&summary?.matrix
  ].filter(Boolean);
  return {id:epoch+'/'+id,kind:view?.kind??kind,...(sources.length?{weightSources:[...new Set(sources)]}:{}),version,ready:confirmed===version,
    ...(view?{fields:view.fields,options:view.options,summary}:{})};
}
export function recordWindow(item,version,fields,options,summary,activeWeights){
  if(version!==(item.version??0))return false;
  if(item.kind==='mapOutput'&&item.role==='outline'&&item.output?.style?.cartogram){
    const frame=outlineOptions(options);
    if(!frame)return false;
    item.outline=frame;
    return false;
  }
  if(item.kind==='mapOutput'&&item.role==='referenceRate'&&item.output?.renderer==='rate'){
    const graph=normalizeMapGraph(options?.mapGraph);
    if(options?.mapGraph&&!graph)return false;
    item.mapGraph=graph??undefined;
    item.summary=graph&&summary?{ready:summary.ready===true,edges:summary.edges,
      neighbors:summary.neighbors,error:summary.error}:undefined;
    return false;
  }
  if(item.kind==='mapOutput'&&item.role==='localScatter'&&item.output?.moran){
    // A plot is ready only after the Rust fit for this exact parent recipe.
    // Keep it out of settings, otherwise it becomes a second project view.
    const recipe=item.output.moran;
    const view=summary&&Array.isArray(fields)&&viewState(recipe.kind,fields,options);
    if(!view||JSON.stringify(fields)!==JSON.stringify(recipe.fields)||view.options.weights!==recipe.options.weights){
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
  const kind=options?.resultKind??item.kind;
  if(kind!==item.kind&&scatterKinds[item.kind]!==kind&&![rateKinds,['ward','kmeans']].some(f=>f.includes(item.kind)&&f.includes(kind)))return false;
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
  }else item.summary=summary;
  return true;
}
async function waitFor(read){
  const end=Date.now()+10000;
  do{
    const result=read();
    if(result)return result;
    await new Promise(resolve=>setTimeout(resolve,20));
  }while(Date.now()<end);
  throw Error('The window did not confirm its state. Refresh geoda_workspace_state.');
}
function synced(window,time){
  const {kind,fields,options}=window;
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
    const slots=kind!=='bubble'?fields:[fields[0],fields[1],fields[2]??'',options.colorField];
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

async function gridReference(args,host,empty){
  const {epoch,name,referenceLayer:layer,rows=2,columns=2,saveAs:format,createProject}=args;
  if(args.bounds||args.epsg||!name.trim()||name.trim().startsWith('.')||/[\x00-\x1f\x7f/\\:]/.test(name+layer))
    throw Error('Choose a reference layer and a grid name without paths or explicit bounds.');
  const problem=gridProblem(rows,columns,null);
  if(problem)throw Error(problem);
  const preset={reference:{layer,rows,columns},filename:name.trim(),format,createProject};
  if(empty)await host.emptyGrid(preset);
  else await host.tableTool({type:'grid-reference',...preset});
  return {epoch,referenceLayer:layer,rows:rows*columns,awaitingInput:true};
}
export async function workspaceCommand(name,args,host){
  checkInput(workspaceTools,name,args);
  const initial=host.state();
  if(initial?.empty){
    if(name==='geoda_workspace_state'){
      if(args.revision!=null)throw Error('No selection in an empty workspace.');
      if(args.epoch!==undefined&&args.epoch!=='empty')throw Error('Stale workspace epoch. The project is closed.');
      return {empty:true,epoch:'empty',windows:[],layers:[],samples:Object.keys(classicSamples),practiceSamples:Object.keys(practiceSamples)};
    }
    if(name==='geoda_create_grid'){
      const {epoch,bounds,epsg,rows=2,columns=2,name:filename,saveAs:format,createProject}=args;
      if(epoch==='empty'&&args.referenceLayer)return gridReference(args,host,true);
      if(epoch!=='empty'||!bounds||!epsg||!format)throw Error('Provide bounds, EPSG and saveAs in the empty workspace.');
      if(!filename.trim()||filename.trim().startsWith('.')||/[\x00-\x1f\x7f/\\:]/.test(filename))throw Error('Choose a file name without a path.');
      parseExportCRS(String(epsg));
      const problem=gridProblem(rows,columns,bounds,epsg);
      if(problem)throw Error(problem);
      await host.emptyGrid({shape:{kind:'grid',rows,columns,epsg,bounds},filename:filename.trim(),format,createProject});
      return {epoch,format,rows:rows*columns,awaitingInput:true};
    }
    if(name==='geoda_connect_source'){
      const {source,address,version='2.0.0',layer}=args;
      const timeout=args.timeoutSeconds;
      if(timeout!==undefined&&(!['geojson','wfs'].includes(source)||!Number.isInteger(timeout)||timeout<0||timeout>httpPolicy.maxSeconds))
        throw Error('Invalid web source timeout');
      const metadata=source==='database'&&args.driver==='postgis'&&['geometry_columns','spatial_ref_sys'].includes(layer);
      const folder=source==='file'&&layeredFiles.includes(args.format);
      if((args.driver&&source!=='database')||(args.format&&source!=='file')||(address&&!['wfs','geojson'].includes(source))||
         (args.version&&source!=='wfs')||(layer&&!folder&&!metadata&&!(source==='wfs'&&address)))throw Error('Check data source parameters');
      if(address)endpoint53({address,version,layer,action:source==='geojson'?'geojson':layer?'features':'catalog'});
      await host.connectSource({...args});
      return {source,...(args.showSamples!==undefined&&{showSamples:args.showSamples}),...(timeout!==undefined&&{timeoutSeconds:timeout}),...(args.driver&&{driver:args.driver}),...(args.format&&{format:args.format}),opened:true,awaitingInput:true};
    }
    if(name==='geoda_open_sample'&&Object.hasOwn(samples,args.name)){
      const epoch=await host.openSample(args.name);
      return {epoch,name:args.name};
    }
    throw Error('Open a listed sample or a project first');
  }
  if(name==='geoda_open_sample'||name==='geoda_connect_source')throw Error('Close the current project first');
  if(!initial||args.epoch!==undefined&&initial.epoch!==args.epoch)throw Error('Stale workspace epoch. Refresh geoda_workspace_state.');
  const {epoch,theme}=initial;
  const current=()=>{
    const s=host.state();
    if(!s||s.epoch!==epoch)throw Error('Workspace changed during '+name+' from '+epoch+' to '+(s?.epoch??'busy'));
    return s;
  };
  const windows=layout=>{current();return host.windows(layout)};
  const query=async(params,version=epoch)=>{
    const r=await host.query(version,{model:'workspace',...params});
    const now=host.state();
    if(now?.epoch!==version)throw Error('Workspace changed during '+name+' read from '+version+' to '+(now?.epoch??'busy'));
    return {epoch:version,...r};
  };
  if(name==='geoda_workspace_state'){
    if(args.revision!=null&&!args.epoch)throw Error('Supply epoch with a selection revision.');
    const {rows,fields,offset,...stats}=await query({});
    const s=current();
    // Brushing changes the selection without advancing the layer epoch.
    // Never attach fresh windows to row keys read before a new brush.
    if(args.revision!=null&&String(stats.revision)!==args.revision)
      throw Error('Stale selection revision for epoch '+epoch+': expected '+args.revision+', read '+stats.revision);
    if(s.rev!=null&&String(stats.revision)!==String(s.rev))
      throw Error('Selection changed during workspace read for epoch '+epoch+' from '+stats.revision+' to '+s.rev);
    const layers=s.project?.layers?.map(({name,active,rows,visible,selected},index)=>({
      index,name,active,rows,visible,selectedCount:active?stats.selectedCount:selected,layerId:epoch+'@'+(s.project.viewIds?.[index]??index)}));
    return {...stats,windows:windows(args.layout).map(w=>w.summary?.revision!=null&&String(w.summary.revision)!==String(stats.revision)
      ?{...w,ready:false,summary:undefined}:w),layers,weightNames:s.project?.weightNames??[],activeWeights:s.project?.activeWeights??null,time:s.theme.time||null,mapStyles:['themeless',...mapStyles(s.theme)],
      undo:s.project?.tableUndo?.label,redo:s.project?.tableRedo?.label};
  }
  if(name==='geoda_custom_breaks'){
    const {action,title,period,source,k=5}=args;
    if((args.image&&action!=='preview')||(args.background&&!args.image))throw Error('Use image and background only for preview images.');
    const selecting=action==='select';
    if(selecting?args.revision===undefined||!args.mode||!args.categories:('revision' in args||'mode' in args||'categories' in args))
      throw Error('Supply categories, revision and mode only with select');
    const group=groupOf(initial.theme.time,args.field);
    const field=period===undefined?args.field:group?.fields[period];
    if(!field)throw Error('Choose an existing period for a grouped variable');
    if(args.allPeriods&&(!group||source!=='geoequal'))throw Error('Choose Equal Intervals for a grouped variable.');
    if(args.naturalBreaks!=null&&source!=='geojenks')throw Error('Use naturalBreaks with geojenks');
    const naturalBreaks=source==='geojenks'?args.naturalBreaks??'classic':undefined;
    let definition,derivation;
    if(source){
      if(['breaks','colors','labels','boundary'].some(key=>key in args))
        throw Error('Use a classification source or fixed breaks, not both');
      const draft={...categoryDraft(initial.theme,'new'),title,field,k,source,naturalBreaks};
      const options=categoryRequest(draft);
      if(args.allPeriods)options.periods=referencePeriods(group);
      if(naturalBreaks)derivation={naturalBreaks,naturalSeed:options.naturalSeed};
      const result=await host.query(epoch,{model:'category_preview',options});
      current();
      const seeded=seedCategory(draft,result);
      if(args.allPeriods){
        derivation={periodRange:result.periodRange};
        Object.assign(seeded,equalRange(seeded,result.periodRange.map(String)));
      }
      definition=categoryRequest(seeded).definition;
    }else{
      const {breaks,colors,labels,boundary='mixed'}=args;
      if(!breaks||!colors||colors.length!==breaks.length+1||args.k!==undefined)
        throw Error('Supply a source and optional k or fixed breaks and one color per category');
      definition={title,breaks,colors,labels,boundary};
    }
    const {colors}=definition;
    const style='custom:'+title;
    const preview=await host.query(epoch,{model:'category_preview',
      options:{method:style,k:colors.length,field,definition}});
    current();
    if(action==='create'){
      await host.categories(epoch,{action:'store',definition});
      current();
    }
    const histogram=categoryHistogram(preview.theme.legend,preview.range,definition.breaks);
    let selection;
    if(args.image){
      const counts=histogram.counts.map(()=>0);
      const selected=new Set();
      let revision;
      for(let offset=0;offset<initial.rows;offset+=200){
        const page=await query({selectedOnly:true,offset,limit:200});
        if(offset&&page.revision!==revision)throw Error('Selection changed during preview.');
        revision=page.revision;
        for(const row of page.rows)selected.add(row.key);
        if(selected.size>=page.selectedCount)break;
      }
      preview.keys.forEach((key,i)=>{
        const c=preview.classes[i];
        if(selected.has(key)&&c>=0&&c<counts.length)counts[c]++;
      });
      const {width,height,body}=categoryScene(histogram,preview.theme.legend,counts,field,args.background);
      selection={revision,selectedCounts:counts,svg:imageSvg(width,height,body,300)};
    }
    if(selecting){
      const classes=new Set(args.categories.map(n=>n-1));
      if(classes.size!==args.categories.length||args.categories.some(n=>n>histogram.counts.length))
        throw Error('Choose distinct numeric categories from this preview');
      const keys=preview.keys.filter((_,i)=>classes.has(preview.classes[i]));
      await host.select(epoch,{base:args.revision,mode:args.mode,keys});
      const {revision,selectedCount}=await query({});
      selection={revision,selectedCount,matched:keys.length};
    }
    return {epoch,field,style,definition,histogram,...selection,...derivation,...(group?{group:group.name,period:group.fields.indexOf(field),
      availablePeriods:availablePeriods(group)}:{}),created:action==='create',legend:preview.theme.legend};
  }
  if(name==='geoda_weights')return weightsCommand(args,host,current);
  async function calculateGroup(options){
      const {resultGroup,field,confirm,offset=0,limit=100}=args;
      const time=initial.theme.time,group=time?.groups.find(g=>g.name===resultGroup);
      if(!group||field||args.weightId!=null||options.integer!=null||confirm!=null&&
        (confirm!==resultGroup||args.limit!=null||args.offset!=null))throw Error('Choose one existing time group and confirm it only when writing all periods.');
      const spec=groupedCalculation(time,group,options);
      const {targets}=spec;
      const result=await host.query(epoch,{model:'calculator',options:spec});
      current();
      const {keys,columns}=result;
      if(keys.length!==initial.rows)throw Error('Incomplete calculation');
      const review=seriesReview(group,time,result);
      const info={op:args.op??options.op,resultGroup,fields:targets,labels:time.labels.filter((_,i)=>group.fields[i]),
        total:keys.length,changed:review.changed,integerFields:columns.filter(c=>c.integer).map(c=>c.field),seed:options.seed};
      if(confirm==null)return {epoch,...info,offset,rows:keys.slice(offset,offset+limit).map((key,i)=>({
        key,values:columns.map(c=>c.values[offset+i]),before:columns.map(c=>c.before[offset+i])}))};
      if(JSON.stringify(current().theme.time?.groups)!==JSON.stringify(time.groups))throw Error('Time groups changed. Refresh the preview.');
      const next=await host.edit(epoch,seriesEdit(keys,columns,review,confirm));
      if(!next||next===epoch)throw Error('No table change confirmed');
      return {epoch:next,...info};
  }
  if(name==='geoda_rate_calculate'){
    const {kind:op,fields:[x,y],rateScale:scale,weightsName:name}=args;
    if(initial.rows>1000||x===y||![x,y].every(f=>initial.theme.columns.includes(f)||
      args.resultGroup&&initial.theme.time?.groups.some(g=>g.name===f)))
      throw Error('Use two distinct numeric fields with up to 1000 rows');
    if(name&&!['spatialrate','spatialeb'].includes(op))throw Error('Only spatial rates use weights');
    if(!name?.trim()&&['spatialrate','spatialeb'].includes(op))throw Error('Choose spatial weights');
    if(['risk','ebstandard'].includes(op)&&scale!=null&&scale!==1)throw Error('This method has no scale factor');
    if(args.field&&('offset' in args||'limit' in args))throw Error('Save all rows without paging');
    if(args.resultGroup!=null||args.confirm!=null)return calculateGroup({op,x,y,scale,name});
    const {keys,values}=await host.query(epoch,calculatorSpec({op,x,y,scale,name}));
    current();
    if(keys.length!==initial.rows)throw Error('Incomplete rate results');
    const {fields}=saveRates(args.field??'preview',keys,values,true);
    if(!args.field){
      const {offset=0,limit=50}=args;
      return {epoch,total:keys.length,offset,rows:keys.slice(offset,offset+limit).map((key,i)=>({key,value:values[offset+i]}))};
    }
    const {columns}=await query({});
    const field=fields[0].field;
    if(columns.some(c=>c.toLowerCase()===field.toLowerCase()))throw Error('Choose a new field name');
    const next=await host.edit(epoch,{keys,fields});
    if(!next||next===epoch)throw Error('No table change confirmed');
    return {epoch:next,field,rows:keys.length};
  }
  if(name==='geoda_spatial_lag'){
    const {x,standard,median,diagonal,binary,field,weightId,offset=0,limit=100}=args;
    const weights=args.weightsName??initial.project?.activeWeights;
    if(median&&(diagonal||standard||binary))throw Error('Median excludes the diagonal and does not use weight values');
    if(field&&weightId!=null||field&&(args.offset!=null||args.limit!=null))throw Error('Save a full column or inspect a preview.');
    if(args.resultGroup!=null||args.confirm!=null)return calculateGroup({op:'lag',x,name:weights,standard,median,diagonal,binary});
    const spec=calculatorSpec({op:'lag',x,name:weights,standard,median,diagonal,binary});
    if(weightId!=null){
      const detail=await host.query(epoch,{...spec,options:{...spec.options,action:'lagdetail',weightId}});
      current();
      const {terms,...info}=detail;
      return {epoch,weights,...info,total:terms.length,offset,terms:terms.slice(offset,offset+limit)};
    }
    const {keys,values}=await host.query(epoch,spec);
    current();
    if(keys.length!==initial.rows||keys.length!==values.length)throw Error('Incomplete spatial lag');
    if(!field)return {epoch,weights,total:keys.length,offset,rows:keys.slice(offset,offset+limit).map((key,i)=>({key,value:values[i+offset]}))};
    const next=await host.edit(epoch,{variable:{action:'add',name:field,format:{kind:'number'},position:'first',initial:{keys,values}}});
    if(!next||next===epoch)throw Error('No table change confirmed');
    return {epoch:next,weights,field,total:keys.length,missing:values.filter(v=>v==null).length};
  }
  if(name==='geoda_calculator'){
    const {epoch,field,resultGroup,confirm,offset=0,limit=100,...options}=args;
    if(field&&(args.offset!=null||args.limit!=null))throw Error('Page only a preview');
    const pair=Object.hasOwn(operations.bivariate,options.op);
    if(pair){
      if((options.y==null)===(options.b==null))throw Error('Supply y or b');
      options.y??=options.b;
      delete options.b;
    }
    if(pair||Object.hasOwn(operations.univariate,options.op)){
      if((options.x==null)===(options.a==null))throw Error('Supply x or a');
      options.x??=options.a;
      delete options.a;
      options.method=options.op;
      options.op=pair?'bivariate':'univariate';
    }
    const random=options.op==='normal'||options.op==='uniform';
    if(!random&&(options.stream!=null||options.integer!=null))throw Error('Choose a random operation first.');
    if(options.op==='normal'){
      options.mean??=0;
      options.deviation??=1;
    }
    if(resultGroup!=null||confirm!=null)return calculateGroup(options);
    const {keys,values}=await host.query(epoch,{model:'calculator',options});
    current();
    if(keys.length!==initial.rows||values.length!==keys.length)throw Error('Incomplete calculation');
    const calendar=args.op==='date';
    const missing=calendar?values.filter(v=>v==null).length:0;
    const summary={op:args.op,total:keys.length,...random?{stream:options.stream??'classic',integer:!!options.integer}:{},...calendar?{part:options.part,missing}:{},...options.seed!=null?{seed:options.seed}:{}};
    if(!field)return {epoch,...summary,offset,rows:keys.slice(offset,offset+limit).map((key,i)=>({key,value:values[i+offset]}))};
    if(calendar&&missing===keys.length)throw Error('No dates recognized. Check the variable and input format.');
    const next=await host.edit(epoch,{variable:{action:'add',name:field,format:{kind:calendar||options.integer?'integer':'number'},position:'first',initial:{keys,values}}});
    if(!next||next===epoch)throw Error('No table change confirmed');
    return {epoch:next,field,...summary};
  }
  if(name==='geoda_selection_save'){
    const pinned=args.connectivityId===undefined?null:windows().find(v=>v.id===args.connectivityId);
    if(args.connectivityId!==undefined&&(args.neighborWeights!==undefined||pinned?.kind!=='weights22'||!pinned.ready||!pinned.options.weightsName))
      throw Error('Choose a single ready connectivity window or active weights.');
    const neighborWeights=pinned?{matrix:pinned.options.weightsName}:args.neighborWeights;
    const variable=selectionEdit({...args,neighborWeights});
    const preview=neighborWeights===undefined?null:await query({model:'weights22',
      options:{action:'selectionCount',name:neighborWeights,base:args.revision}});
    if(pinned&&!windows().some(v=>v.id===pinned.id&&v.ready&&v.version===pinned.version&&v.options.weightsName===neighborWeights.matrix))
      throw Error('Connectivity window changed. Read again.');
    const next=await host.edit(epoch,{variable});
    if(!next||next===epoch)throw Error('No table change confirmed');
    const {columns,revision,selectedCount,rowCount}=await query({},next);
    const index=columns.indexOf(args.field);
    if(index<0)throw Error('Field unavailable after edit');
    const included=preview?.included??selectedCount;
    const written=(args.selected===undefined?0:included)+(args.unselected===undefined?0:rowCount-included);
    return {epoch:next,field:args.field,index,revision,selectedCount,written,...preview&&{included}};
  }
  if(name==='geoda_spatial_select'&&args.id!=null){
    const view=windows().find(w=>w.id===args.id);
    if(view?.kind!=='mapView'||!view.ready)throw Error('Choose a ready independent map.');
    const [x,y,u,v]=args.bounds;
    if(x===u&&y===v){
      const {keys,matched}=await host.lisaMap({id:view.id,map:'mapPick',revision:args.revision,point:[x*620,y*500],shift:args.shift});
      if(!windows().some(w=>w.id===view.id&&w.ready&&w.version===view.version))throw Error('Map changed. Read again.');
      await host.select(epoch,{base:args.revision,mode:args.shift?'toggle':'replace',keys});
      const {revision,selectedCount,selectedKeys}=await query({});
      return {epoch,id:args.id,matched,revision,selectedCount,selectedKeys};
    }
    const a=[x*620,y*500],b=[u*620,v*500];
    const region=args.shape==='rectangle'?orderedBounds(a,b):[...a,...b];
    const {keys}=await host.query(epoch,{model:'statmap',method:'metadata'});
    const outline=await host.query(epoch,{model:'statmap',method:'outlines'});
    const projected=(view.options.basemap??'none')!=='none'||initial.project.layers.length>1;
    const {locations}=mapLayout(outline,projected);
    if(locations.length!==keys.length||!windows().some(w=>w.id===view.id&&w.ready&&w.version===view.version))
      throw Error('Map changed. Read again.');
    const hits=keys.filter((_,i)=>containsCenter(region,locations[i],args.shape));
    await host.select(epoch,{base:args.revision,mode:args.shift?'add':'replace',keys:hits});
    const {revision,selectedCount,selectedKeys}=await query({});
    return {epoch,id:args.id,matched:hits.length,revision,selectedCount,selectedKeys};
  }
  if(name==='geoda_selection_tool'||name==='geoda_spatial_select'){
    const {epoch,revision:base,...input}=args;
    const options=name==='geoda_selection_tool'?input:{
      mode:'spatial',shape:input.shape,bounds:input.bounds,operation:input.shift?'add':'replace'
    };
    const summary=await host.selectionFilter({epoch,base,options});
    const {revision,selectedCount,selectedKeys}=await query({});
    if(revision!==summary.revision||selectedCount!==summary.total)throw Error('Selection changed. Refresh geoda_workspace_state.');
    return {epoch,...summary,selectedCount,selectedKeys};
  }
  if(name==='geoda_selection'){
    const {revision:base,mode,keys}=args;
    if(new Set(keys).size!==keys.length)throw Error('Use distinct row keys');
    await host.select(epoch,{base,mode,keys});
    const {revision,selectedCount,selectedKeys}=await query({});
    return {epoch,revision,selectedCount,selectedKeys};
  }
  if(name==='geoda_basemap_settings'){
    const p=initial.project;
    if(!p.layers.some(l=>l.epsg))throw Error('Choose a spatial layer.');
    if(args.mode==='transparency'&&!(p.background&&p.coverage))throw Error('Choose a basemap first.');
    await host.basemapSettings(args.mode==='transparency');
    return {epoch,opened:true};
  }
  if(name==='geoda_layer_settings'){
    await host.layerSettings();
    return {epoch,opened:true};
  }
  if(name==='geoda_layer_add'){
    if(initial.project.layers.length>=20)throw Error('Up to 20 layers.');
    const {name:sample,format,layer}=args;
    if((sample&&format)||(layer&&!layeredFiles.includes(format)))throw Error('Choose a sample or a file format with an optional supported layer');
    const entry=format?{source:'file',format,...(layer&&{layer})}:{};
    const next=await host.addMapLayer(sample,entry);
    if(!sample)return {epoch,...entry,awaitingInput:true};
    const state=host.state();
    if(!next||state.epoch!==next||state.project.layers.length!==initial.project.layers.length+1)
      throw Error('Layer stack changed. Refresh geoda_workspace_state.');
    return {epoch:next,layers:state.project.layers.map(({name,rows,active},index)=>({name,rows,active,index}))};
  }
  if(name==='geoda_layer_activate'){
    const {index,layerId}=args;
    const layer=initial.project?.layers?.[index];
    if(!layer||layerId!==epoch+'@'+(initial.project.viewIds?.[index]??index))
      throw Error('Stale layer. Refresh geoda_workspace_state.');
    const expected=layer.name;
    async function activated(version){
      const result={epoch:version,index,name:expected};
      if(!args.snapshot)return result;
      const s=host.state();
      if(s?.epoch!==version)throw Error('Target layer changed before snapshot');
      const workspace=await workspaceCommand('geoda_workspace_state',{epoch:version},host);
      if(workspace.epoch!==version||!workspace.layers?.[index]?.active||
         workspace.layers[index].name!==expected||host.state()?.epoch!==version)
        throw Error('Target layer changed during snapshot');
      return {...result,workspace};
    }
    if(layer.active)return activated(epoch);
    const next=await host.edit(epoch,{action:'activate',index,value:null});
    const after=host.state();
    const active=after?.project?.layers?.[index];
    if(!next||next===epoch||after?.epoch!==next||!active?.active||active.name!==expected)
      throw Error('Workspace changed. Refresh geoda_workspace_state.');
    return activated(next);
  }
  if(name==='geoda_project_info'){
    const info=await host.query(epoch,{model:'project_info',sourceBounds:true});
    current();
    return {epoch,...projectDetails(info,host.projectFiles?.())};
  }
  if(name==='geoda_save_project'){
    const filename=projectName(args.filename??host.projectFiles?.().projectFile??'Project');
    if(!filename)throw Error('Enter a project name without a path.');
    await host.promptProject(filename);
    return {epoch,filename,awaitingInput:true};
  }
  if(name==='geoda_save_as'){
    const {selectedOnly=false,createProject=false,filename,coordinates=false,epsg}=args;
    const {records,sourceEpsg,selected}=await host.query(epoch,{model:'project_info'});
    current();
    const format=args.format??(sourceEpsg?'geojson':'csv');
    if(selectedOnly&&!selected)throw Error('Please select features first.');
    if(filename!==undefined&&(!filename.trim()||filename.trim().startsWith('.')||/[\x00-\x1f\x7f/\\:]/.test(filename)||new TextEncoder().encode(filename).length>200))
      throw Error('Choose a file name without a path, up to 200 bytes.');
    if(!sourceEpsg&&(!tableFormats.includes(format)||epsg!=null)||coordinates&&(!sourceEpsg||format!=='csv'))
      throw Error('Choose a compatible export format.');
    if(epsg!=null){
      if(!coordinates&&!['postgis','shp','gpkg','gml','arrow','parquet','sqlite','tab','mif','gdb'].includes(format))throw Error('This format does not accept an EPSG code.');
      parseExportCRS(String(epsg));
    }
    if(args.csvt!==undefined&&(format!=='csv'||typeof args.csvt!=='boolean'))throw Error('Only CSV accepts a boolean csvt option.');
    if(args.dbfAliases){
      if(!['shp','dbf'].includes(format))throw Error('Only DBF or Shapefile accepts dbfAliases');
      outputNames((await query({})).columns,args.dbfAliases);
    }
    await host.tableTool({type:'save-as',...args,format,selectedOnly});
    return {epoch,format,selectedOnly,rows:selectedOnly?selected:records,createProject,awaitingInput:true};
  }
  if(name==='geoda_table_show'){
    if(args.separators){
      const preset=Object.keys(args.separators).length?args.separators:null;
      if(preset&&!validSeparators(preset))throw Error('Choose different decimal and thousands separators.');
      await host.tableTool({type:'separators',preset});
      current();
      return {epoch,awaitingInput:true,preview:preset?displayValue(1234.56,{style:'plain',digits:2},preset):null};
    }
    const visible=await host.showTable();
    current();
    if(!visible)throw Error('Table did not open');
    return {epoch,visible};
  }
  if(name==='geoda_geometry'){
    const {method,offset=0,limit=50,saveAs,filename,createProject}=args;
    const write=['xField','yField','duplicateField'].some(k=>k in args);
    if(method==='tree'?(write||saveAs||initial.rows>4096):'idField' in args)
      throw Error('Only tree accepts idField. Read up to 4096 sites without writing fields.');
    if((write||saveAs)&&('offset' in args||'limit' in args)||write&&saveAs||!saveAs&&(filename||createProject!==undefined))
      throw Error('Choose one geometry operation: read, write columns, or export.');
    const result=await host.query(epoch,{model:'geometry',method,options:{epsg:4326,precise:true}});
    current();
    const {points,keys,duplicates,rings}=result;
    if(keys.length!==initial.rows||points.length!==keys.length)throw Error('Incomplete geometry');
    if(method==='tree'){
      const identifiers=result.identifiers.map(([id])=>id);
      const edges=result.edges.slice(offset,offset+limit);
      const rows=edges.map(([a,b,distance])=>({from:keys[a],to:keys[b],distance}));
      const page={epoch,method,epsg:4326,identifiers,total:result.edges.length,offset,rows};
      if(args.idField){
        const layer=initial.project.layers.find(l=>l.active)?.name??'Layer';
        const lines=gwt(result,layer,args.idField).split('\n');
        page.gwt=(offset?'':lines[0]+'\n')+lines.slice(1+2*offset,1+2*(offset+rows.length)).map(s=>s+'\n').join('');
      }
      return page;
    }
    if(saveAs){
      await host.tableTool(shapePreset(epoch,{method,filename,format:saveAs,createProject}));
      return {epoch,format:saveAs,awaitingInput:true};
    }
    if(write){
      const edit=shapeFields(result,args);
      const next=await host.edit(epoch,edit);
      if(!next||next===epoch)throw Error('No table change confirmed');
      return {epoch:next,fields:edit.fields.map(f=>f.field),rows:keys.length};
    }
    return {epoch,method,epsg:4326,total:keys.length,offset,rows:keys.slice(offset,offset+limit).map((key,j)=>{
      const i=offset+j;
      return {key,x:points[i][0],y:points[i][1],...(rings&&{ring:rings[i],duplicateOf:duplicates[i]})};
    })};
  }
  if(name==='geoda_create_grid'||name==='geoda_points_from_table'){
    const {name:layer,x,y,skipMissing=false,rows=2,columns=2,bounds,epsg}=args;
    const layers=current().project.layers;
    if(!layer.trim()||!args.saveAs&&layers.some(l=>l.name.toLowerCase()===layer.trim().toLowerCase()))throw Error('Choose a new layer name');
    let shape;
    if(name==='geoda_create_grid'){
      if(args.referenceLayer)return gridReference(args,host,false);
      const index=layers.findIndex(l=>l.active);
      if(bounds?epsg==null:epsg!=null||!layers[index]?.epsg)throw Error('Specify both bounds and EPSG or use a spatial layer');
      const crs=epsg??layers[index].epsg;
      const problem=gridProblem(rows,columns,bounds??null,crs);
      if(problem)throw Error(problem);
      shape={kind:'grid',rows,columns,epsg:crs,...(bounds?{bounds}:{layer:index})};
    }else{
      if(x===y)throw Error('Choose distinct X and Y fields');
      shape={kind:'points',x,y,epsg:epsg??4326,skip_missing:skipMissing};
    }
    if(args.saveAs){
      if(layer.trim().startsWith('.')||/[\x00-\x1f\x7f/\\:]/.test(layer))throw Error('Choose a file name without a path.');
      parseExportCRS(String(shape.epsg));
      if(shape.kind==='points'){
        const {numeric}=await query({});
        if(![x,y].every(f=>numeric.includes(f)))throw Error('Choose numeric coordinates.');
      }
      await host.tableTool({type:'save-as',epoch,filename:layer.trim(),shape,format:args.saveAs,createProject:args.createProject});
      return {epoch,format:args.saveAs,awaitingInput:true};
    }
    if(args.createProject)throw Error('Use saveAs to create a project file.');
    const next=await host.edit(epoch,{name:layer.trim(),shape});
    if(!next||next===epoch)throw Error('No layer change confirmed');
    const s=host.state();
    if(s?.epoch!==next)throw Error('Workspace changed after creating the layer');
    return {epoch:next,layer:s.project.layers.find(l=>l.active)?.name,rows:s.rows};
  }
  if(name==='geoda_table_rename'||name==='geoda_table_add'){
    let variable;
    if(name==='geoda_table_rename'){
      if(args.field===args.name)throw Error('Choose a different name');
      const {format}=await host.query(epoch,{model:'field_info',field:args.field});
      current();
      if(!format)throw Error('Field format unavailable');
      variable={action:'set',field:args.field,name:args.name,format};
    }else{
      const {kind='number',initial=({text:'',date:'2000-01-01',time:'00:00:00',datetime:'2000-01-01 00:00:00'})[kind]??'0',before,digits}=args;
      if(digits!=null&&kind!=='number')throw Error('Decimals require a real variable');
      variable={action:'add',name:args.name,initial,position:before?{before}:'first',format:{kind,digits}};
    }
    const next=await host.edit(epoch,{variable});
    if(!next||next===epoch)throw Error('No table change confirmed');
    const result=await query({},next);
    if(!result.columns.includes(args.name))throw Error('Field unavailable after edit');
    return {epoch:next,field:args.name,index:result.columns.indexOf(args.name),count:result.columns.length};
  }
  if(name==='geoda_table_read'){
    const {epoch:unused,...q}=args;
    if(q.key!==undefined&&(q.offset!==undefined||q.limit!==undefined||q.selectedOnly!==undefined))
      throw Error('Choose a key or a page');
    return query({limit:20,...q});
  }
  if(name==='geoda_table_aggregate'){
    const {epoch:unused,saveAs,filename,...options}=args;
    if(saveAs&&(options.limit||options.offset!==undefined)||!saveAs&&filename!==undefined)
      throw Error('Choose a page or save all groups.');
    if(filename!==undefined&&(!filename.trim()||filename.trim().startsWith('.')||/[\x00-\x1f\x7f/\\:]/.test(filename)||new TextEncoder().encode(filename).length>200))
      throw Error('Choose a file name without a path, up to 200 bytes.');
    const result=await host.aggregate(epoch,saveAs?{...options,limit:1}:options);
    current();
    if(saveAs){
      const {aggregate,group,fields=[]}=options;
      const groupTable={aggregate,group,column:fields[0],additional:fields.slice(1)};
      await host.tableTool({type:'save-as',epoch,filename:filename?.trim()||'Aggregate',format:saveAs,groupTable});
      return {epoch,format:saveAs,total:result.total,awaitingInput:true};
    }
    return {epoch,...result};
  }
  if(name==='geoda_dissolve'){
    const {group,aggregate,fields=[],output='Dissolve',apply=false}=args;
    if((aggregate==='count')!==(fields.length===0)||fields.includes(group))
      throw Error('Choose a group and distinct measures, or Count without measures.');
    const {saveAs,epsg}=args;
    if(apply&&saveAs||epsg&&!['postgis','shp','gpkg','gml','arrow','parquet','sqlite','tab','mif','gdb'].includes(saveAs))
      throw Error('Choose one destination and a compatible export format.');
    if(epsg)parseExportCRS(String(epsg));
    const dissolve={group,aggregate,column:fields[0],additional:fields.slice(1)};
    const result=await host.dissolve(epoch,{...dissolve,name:output,original:true});
    current();
    const preview=toolPreview(result,initial.rows);
    const sample=result.preview.slice(0,10).map(({keys,label,group,value,extra})=>({
      group,geometry:label,count:keys.length,keys:keys.slice(0,100),truncated:keys.length>100,
      values:aggregate==='count'?[]:[value,...(extra??[])]
    }));
    if(saveAs){
      await host.tableTool({type:'save-as',epoch,filename:output,dissolve,format:saveAs,epsg});
      return {epoch,format:saveAs,total:result.rows,awaitingInput:true};
    }
    const next=apply?await host.edit(epoch,preview.apply):epoch;
    if(apply&&(!next||next===epoch))throw Error('No layer confirmed.');
    return {epoch:next,applied:apply,output:result.name,total:result.rows,fields,sample};
  }
  if((name==='geoda_spatial_join'||name==='geoda_table_merge')&&(args.source||args.layer)){
    if(args.layer&&!['sqlite','gpkg','kml'].includes(args.source))throw Error('Choose a local data source for a layer name.');
    if(Object.keys(args).some(k=>!['epoch','source','layer'].includes(k)))throw Error('Connect a data source before choosing fields.');
    const source={source:args.source,...(args.layer?{layer:args.layer}:{})};
    await host.tableTool({type:name==='geoda_spatial_join'?'join-source':'merge-source',...source});
    return {epoch,...source,awaitingInput:true};
  }
  if(name==='geoda_spatial_join'){
    const {table,mode='count',fields,operations,targets,idField,apply=false}=args;
    const mixed=mode==='mixed',assign=mode==='assign';
    const predicate=args.predicate??(assign?'within':'contains');
    if(!table||table==='geoda'||(mixed?(!fields||fields.length!==operations?.length):fields||operations)||
      (!assign&&idField)||(targets&&targets.length!==(fields?.length??1)))
      throw Error('Check join layer, variables, operations and target fields.');
    const result=await host.join(epoch,{table,predicate,aggregate:mode,review:true,
      ...(mixed?{metrics:fields.map((column,i)=>({column,aggregate:operations[i],field:targets?.[i]??'SJ_'+(i+1)}))}:
        {field:targets?.[0]??(assign?'SA':'SC'),...(assign?(idField?{column:idField}:{recordOrder:true}):{})})});
    current();
    const {keys,sourceKeys,coverage}=result;
    const outputs=result.fields??[{field:result.field,values:result.values}];
    const index=new Map(keys.map((key,i)=>[key,i]));
    toolPreview({...result,...outputs[0]},initial.rows);
    const sample=sourceKeys.slice(0,10).map(key=>({key,values:outputs.map(f=>f.values[index.get(key)])}));
    const unmatched=coverage?.unmatched.length??result.values.filter(v=>v===-1).length;
    const next=apply?await host.edit(epoch,{keys,fields:outputs}):epoch;
    if(apply&&(!next||next===epoch))throw Error('No join confirmed.');
    return {epoch:next,applied:apply,total:keys.length,fields:outputs.map(f=>f.field),...coverage,unmatched,sample};
  }
  if(name==='geoda_table_merge'){
    const {table,mode,currentKey,importKey,fields,targets,stackName,overwrite=false,apply=false}=args;
    if(!table){
      if(Object.keys(args).some(k=>k!=='epoch'))throw Error('Choose an import table.');
      const {tables}=await host.merge(epoch);
      current();
      return {epoch,tables:tables.map(({name,rows,spatial,columns})=>({name,rows,spatial,columns:columns
        .filter(c=>!c.type.startsWith('GEOMETRY')&&!/^__geoda_ids?$/i.test(c.name)).map(c=>c.name)}))};
    }
    const stack=stackName!=null;
    if(!mode||!fields?.length||targets&&fields.length!==targets.length||
       (mode==='key'?!currentKey||!importKey:currentKey!=null||importKey!=null)||overwrite&&!stack)
      throw Error('Check merge method, keys and output fields.');
    const {saveAs,epsg}=args;
    if(saveAs&&(!stack||apply||!stackName.trim()||/^[.]|[\x00-\x1f\x7f/\\:]/.test(stackName.trim()))||
       epsg&&!['postgis','shp','gpkg','gml','arrow','parquet','sqlite','tab','mif','gdb'].includes(saveAs))
      throw Error('Choose one destination and a compatible export format.');
    if(epsg)parseExportCRS(String(epsg));
    let output=fields.map((column,i)=>({column,field:targets?.[i]??column}));
    if(args.autoRename){
      if(stack||targets||new Set(fields).size!==fields.length)throw Error('Use autoRename only for distinct merge columns without targets.');
      const {tables}=await host.merge(epoch);
      current();
      const main=tables.find(t=>t.name==='geoda');
      if(!main)throw Error('Choose an active table.');
      output=mergeFields(main,{fields:[]},fields);
    }
    const plan={table,mode,currentKey,importKey,stack,name:stackName,overwrite,fields:output};
    const result=await host.merge(epoch,plan);
    current();
    if(result.stack?.tableOnly&&(apply||epsg!=null||saveAs&&!tableFormats.includes(saveAs)))
      throw Error('Save a table Stack separately without a coordinate system.');
    const preview=stack?toolPreview(result,initial.rows):mergePreview(result,initial.rows);
    if(saveAs){
      await host.tableTool({type:'save-as',epoch,filename:result.name,stackPlan:plan,stackRows:preview.count,format:saveAs,epsg});
      return {epoch,format:saveAs,total:preview.count,awaitingInput:true,...result.stack};
    }
    const summary=stack?{name:result.name,...result.stack}:{matched:result.matched,unmatched:result.unmatched,unused:result.unused};
    const sample=stack?result.preview.slice(0,10).map(r=>({keys:r.keys,values:[r.value,...(r.extra??[])]})):
      result.keys.slice(0,10).map((key,i)=>({keys:[key],matched:result.matchedRows[i],values:result.fields.map(f=>f.values[i])}));
    const next=apply?await host.edit(epoch,preview.apply):epoch;
    if(apply&&(!next||next===epoch))throw Error('No merge confirmed.');
    return {epoch:next,applied:apply,total:preview.count,fields:stack?result.stack.metrics:result.fields.map(f=>f.field),...summary,sample};
  }
  if(name==='geoda_table_encode'){
    const {field,from,encoding,confirm}=args;
    const column=await host.query(epoch,{model:'text_column',x:[field]});
    current();
    if(column.keys.length!==initial.rows)throw Error('Incomplete text column.');
    const preview=reviewText(column,from,encoding);
    if(confirm==null)return {epoch,field,from,encoding,...preview.summary};
    const next=await host.edit(epoch,{variable:textEdit(preview,field,confirm)});
    if(!next||next===epoch)throw Error('No table change confirmed');
    return {epoch:next,field,from,encoding,changed:preview.summary.changed};
  }
  if(name==='geoda_table_properties'){
    const {field,digits,style,automatic=false}=args;
    const {format,missing}=await host.query(epoch,{model:'field_info',field});
    current();
    const group=groupOf(theme.time,field);
    const info={field,missing,group:group?.name,time:group&&theme.time.labels[group.fields.indexOf(field)]};
    const describe=(epoch,format)=>({epoch,...info,format,dbfRange:dbfRange(format),
      ...(format.kind==='number'?{effectiveDigits:format.digits??host.tableDigits?.()}:{})});
    const {dbfWidth,dbfDecimals,resetDbf}=args;
    const dbfEdit=dbfWidth!=null||dbfDecimals!=null;
    const display=automatic||digits!=null||style;
    if(!display&&!dbfEdit&&!resetDbf)return describe(epoch,format);
    if(dbfEdit&&resetDbf)throw Error('Check DBF field width and decimal places.');
    if(display&&((automatic&&digits!=null)||!['number','integer'].includes(format.kind)||
       (format.kind!=='number'&&(automatic||digits!=null))))throw Error('Check numeric display settings.');
    const update={...format,style:style??format.style,digits:automatic?null:digits??format.digits};
    if(resetDbf)delete update.dbf;
    if(dbfEdit)update.dbf={width:dbfWidth??format.dbf?.width??(format.kind==='number'?24:0),
      decimals:dbfDecimals??format.dbf?.decimals??(format.kind==='number'?15:0)};
    if(update.style===format.style&&update.digits===format.digits&&
       update.dbf?.width===format.dbf?.width&&update.dbf?.decimals===format.dbf?.decimals)return describe(epoch,format);
    const next=await host.edit(epoch,{variable:{action:'set',field,name:field,format:update}});
    if(!next||next===epoch)throw Error('No formatting change confirmed');
    return describe(next,update);
  }
  if(name==='geoda_table_type'){
    const {field,target,pattern,patterns,action}=args;
    if((pattern||patterns)&&!['date','time','datetime'].includes(target))throw Error('Invalid pattern for '+target);
    const options={field,format:{kind:target},...(pattern&&{pattern}),...(patterns&&{patterns})};
    const preview=await host.query(epoch,{model:'conversion_preview',options});
    current();
    const convertible=['number','integer'].includes(target);
    const dependencies=windows().filter(v=>v.fields&&viewFields(v).includes(field)).map(v=>v.id);
    const group=groupOf(theme.time,field)?.name;
    if(action==='preview')return {epoch,...preview,dependencies,group};
    if(preview.from.kind===target)throw Error('The field already has this type');
    if(preview.invalid)throw Error('Invalid values in '+preview.invalid+' records. First key '+preview.problems[0].key);
    if(!convertible&&(dependencies.length||group))throw Error('Check linked windows and time groups before conversion');
    const next=await host.edit(epoch,{variable:{action:'set',name:field,...options}});
    if(!next||next===epoch)throw Error('No type change confirmed');
    return {epoch:next,field,from:preview.from,to:preview.to,valid:preview.valid,missing:preview.missing};
  }
  if(name==='geoda_table_preview'){
    const preview=await host.preview(args);
    current();
    return preview;
  }
  if(name==='geoda_table_cell'||name==='geoda_table_history'){
    const {field,key,input,missing,action}=args;
    const cell=name==='geoda_table_cell';
    if(cell&&((input!==undefined)===!!missing))throw Error('Provide input or missing=true');
    const edit=cell?{variable:{action:'cell',field,key,input:missing?null:input}}:{history:action};
    const next=await host.edit(epoch,edit);
    if(!next||next===epoch)throw Error('No table change confirmed');
    return cell?query({fields:[field],key},next):{epoch:next,action};
  }
  if(name==='geoda_time_step'){
    const {frames=1,reverse=false,loop=true,speed=33}=args;
    const delay=periodDelay(speed),visited=[];
    if((frames-1)*delay>8000)throw Error('Use fewer frames or increase the playback speed');
    let time=theme.time,actual;
    if(!time)throw Error('Create a time group before playback');
    for(let i=0;i<frames;i++){
      if(i)await new Promise(resolve=>setTimeout(resolve,delay));
      if(JSON.stringify(current().theme.time)!==JSON.stringify(time))throw Error('Time changed during playback');
      const {target,stop}=playbackStep(time.index,time.labels.length,reverse,loop,i===0);
      if(target==null)break;
      time=(await host.time(epoch,{action:'seek',index:target})).time;
      visited.push(time.index);
      actual=await waitFor(()=>{
        const list=windows();
        return list.every(v=>synced(v,time))&&list;
      });
      if(stop)break;
    }
    return {epoch,time,visited,delay,windows:actual??windows()};
  }
  if(name==='geoda_time_table'){
    if(args.format){
      if('offset' in args||'limit' in args||!theme.time)throw Error('Choose a complete grouped time table for file output.');
      if(args.format==='postgis'){
        if(!theme.time.groups?.length||!host.timeExport())throw Error('Open a grouped time table first.');
        return {epoch,format:args.format,dialog:'timeEditor',requiresConfirmation:true,missingPeriods:timeGaps(theme.time)};
      }
      const {revision}=await query({});
      const size=3*1024*1024;
      const file=await prepareTime(spec=>host.query(epoch,spec),params=>host.encodeTime(epoch,params),
        args.format,theme.time,revision,initial.project?.activeWeights,size);
      current();
      const base64=fileContent(file.bytes);
      return {epoch,revision,format:args.format,extension:file.extension,rows:file.total,base64,missingPeriods:timeGaps(theme.time)};
    }
    const {offset=0,limit=25}=args;
    const page=await host.query(epoch,{model:'time_page',start:offset,limit});
    current();
    if(!page||page.end!==offset+page.rows.length||page.end>page.total)throw Error('Invalid space-time page');
    return {epoch,offset,...page,missingPeriods:timeGaps(page.time)};
  }
  if(name==='geoda_time_period'||name==='geoda_time_group'||name==='geoda_time_seek'){
    const t=theme.time;
    let edit;
    if(name==='geoda_time_period'){
      const {operation,label,fields,index,labels,name:group}=args;
      const required={add:['label','fields'],remove:['index'],rename:['labels'],ungroup:['name']}[operation];
      if(!t||required.some(k=>!Object.hasOwn(args,k))||Object.keys(args).some(k=>!['epoch','operation',...required].includes(k)))
        throw Error('Choose an existing time group and valid arguments for '+operation);
      if(operation==='rename')edit={action:'define',before:t,labels,groups:t.groups};
      else if(operation==='ungroup'){
        const groups=t.groups.filter(g=>g.name!==group);
        if(groups.length===t.groups.length)throw Error('Choose an existing group');
        edit={action:'define',before:t,labels:groups.length?t.labels:[],groups};
      }else edit={action:'period',before:t,change:operation==='add'?{operation,label,fields}:{operation,index}};
    }else if(name==='geoda_time_group'){
      const {fields,labels,name:group,replace}=args;
      if(fields.length!==labels.length||t&&JSON.stringify(t.labels)!==JSON.stringify(labels))
        throw Error('Time periods must match the labels of every group');
      const groups=t?.groups.slice()||[],index=groups.findIndex(g=>g.name===group);
      if((index>=0)!==!!replace)throw Error('Use replace=true only for an existing group');
      groups[index<0?groups.length:index]={name:group,fields};
      edit={action:'define',before:t,groups,labels};
    }else{
      if(!t||args.index>=t.labels.length)throw Error('Choose an existing time period');
      edit={action:'seek',index:args.index};
    }
    const result=await host.time(epoch,edit);
    const time=result.time;
    if(name==='geoda_time_seek'&&args.showPlayer){
      if(!host.showPlayer())throw Error('Open a grouped time table first.');
      await waitFor(()=>{
        const list=windows();
        return ['timeEditor','timePlayer'].every(kind=>list.some(w=>w.kind===kind));
      });
    }
    // A same-period seek doesn't emit a time change. Respect any manually
    // chosen lagged pair until the next step, including after a group rename.
    if(time?.index===t?.index)return {epoch,time,windows:windows()};
    const actual=await waitFor(()=>{
      const list=windows();
      return list.every(v=>synced(v,time))&&list;
    });
    return {epoch,time,windows:actual};
  }
  const list=windows();
  const prior=list.find(v=>v.id===args.id);
  if(name==='geoda_view_update'&&args.windowAction!==undefined){
    if(!prior||Object.keys(args).some(k=>!['epoch','id','windowAction'].includes(k)))
      throw Error('Choose an open window and send windowAction separately from analysis settings.');
    host.windowAction(prior.id,args.windowAction);
    const minimized=args.windowAction==='minimize';
    const view=await waitFor(()=>windows(true).find(w=>w.id===prior.id&&w.minimized===minimized));
    return {epoch,view};
  }
  async function checkNetwork(network){
    if(!initial.project?.weightNames?.includes(network.matrix))throw Error('Choose an available weights matrix.');
    if(network.showGraph||network.showNeighbors){
      await host.query(epoch,{model:'weights22',options:{action:'lisaGraph',name:network.matrix,params:{}}});
      current();
    }
  }
  if(name==='geoda_view_update'&&prior?.kind==='mapOutput'&&prior.role==='outline'){
    const {epoch:unused,id,...patch}=args;
    const visual={displayDigits:'precision',scientific:'scientific',legendBackground:'background',
      background:'map_background',outlines:'outlines',selectionAlpha:'selectionAlpha'};
    const allowed=['camera','shape','legendWidth','legendPosition','dockLegend','cartColors',...Object.keys(visual)];
    if(!prior.ready||!prior.options||!Object.keys(patch).length||Object.keys(patch).some(k=>!allowed.includes(k)))
      throw Error('Choose display settings for a ready cartogram companion map.');
    if(patch.dockLegend!=null&&(!patch.dockLegend||patch.legendPosition))throw Error('Use dockLegend=true or legendPosition');
    const config={...prior.options,appearance:{...prior.options.appearance}};
    for(const key of Object.keys(patch)){
      if(Object.hasOwn(visual,key))config.appearance[visual[key]]=patch[key];
      else if(key==='dockLegend')delete config.legendPosition;
      else if(key==='cartColors'){
        if(patch.cartColors.length&&patch.cartColors.length!==prior.summary.legend.length)throw Error('Use one color per class or an empty list.');
        if(patch.cartColors.length)config.colors=patch.cartColors;
        else delete config.colors;
      }else config[key]=patch[key];
    }
    const frame=outlineOptions(config);
    if(!frame)throw Error('Invalid linked map camera or legend.');
    host.outlineDisplay(id,prior.version,frame);
    const view=await waitFor(()=>{
      const w=windows().find(w=>w.id===id);
      if(!w||w.version>prior.version+1)throw Error('Cartogram companion map changed.');
      return w.ready&&w.version===prior.version+1&&w;
    });
    return {epoch,view};
  }
  if(name==='geoda_view_update'&&prior?.kind==='mapOutput'&&prior.role==='localScatter'){
    const {id,epoch:unused,...changes}=args;
    const style=scatterStyle(changes);
    if(!prior.ready||!prior.plotKind||!style||!Object.keys(style).length)
      throw Error('Choose display settings for a ready linked Moran scatter plot.');
    host.scatterDisplay(id,prior.version,style);
    const view=await waitFor(()=>{
      const w=windows().find(w=>w.id===id);
      if(!w||w.version>prior.version+1)throw Error('Linked Moran scatter plot changed.');
      return w.ready&&w.version===prior.version+1&&w;
    });
    return {epoch,view};
  }
  if(name==='geoda_view_update'&&prior?.kind==='mapOutput'&&prior.role==='referenceRate'){
    const {id,mapGraph,epoch:unused,...rest}=args;
    if(!prior.ready||Object.keys(rest).length)throw Error('Use only mapGraph on a ready reference rate map.');
    const graph=patchGraph(prior.options?.mapGraph,mapGraph);
    if(graph)await checkNetwork(graph);
    const latest=windows().find(w=>w.id===id);
    if(!latest?.ready||latest.version!==prior.version||
       JSON.stringify(latest.options)!==JSON.stringify(prior.options))throw Error('Reference rate map changed.');
    host.referenceGraph(id,prior.version,graph);
    const view=await waitFor(()=>{
      const w=windows().find(w=>w.id===id);
      if(!w||w.version>prior.version+1)throw Error('Reference rate map changed.');
      if(!w.ready||w.version===prior.version)return false;
      if(w.summary.mapGraph?.error)throw Error(w.summary.mapGraph.error);
      return (!graph||w.summary.mapGraph?.ready)&&w;
    });
    return {epoch,view};
  }
  if(name==='geoda_view_update'&&['conditionalLisa','significance'].includes(prior?.role)&&prior.kind==='mapOutput'){
    const {epoch:unused,id,...changes}=args;
    if(!prior.ready||!prior.summary)throw Error('Choose a ready LISA map.');
    let action=changes;
    if(prior.role==='conditionalLisa'){
      const {recipe}=prior.summary;
      const allowed=['axisDigits',...(recipe.horizontalField?['hm','hk','syncX']:[]),...(recipe.verticalField?['vm','vk','syncY']:[])];
      if(!Object.keys(changes).length||Object.keys(changes).some(k=>!allowed.includes(k)))throw Error('Choose a visible axis and its break settings.');
      const conditional={...recipe,...changes};
      const next=lisaPeriods(theme.time,null,null,conditional);
      if(changes.syncX)conditional.horizontalField=next.horizontalField;
      if(changes.syncY)conditional.verticalField=next.verticalField;
      action={conditional};
    }else if(Object.hasOwn(changes,'syncFields')){
      if(!prior.summary.syncFields||changes.syncFields.length!==prior.fields.length||Object.keys(changes).length!==1)
        throw Error('Set one time flag per field on a time-enabled multivariate map.');
    }else if(Object.hasOwn(changes,'sync')||Object.hasOwn(changes,'syncSecond')){
      const key=Object.hasOwn(changes,'sync')?'sync':'syncSecond';
      if(typeof prior.summary[key]!=='boolean'||typeof changes[key]!=='boolean'||Object.keys(changes).length!==1)
        throw Error('Choose one time-enabled variable on a significance map.');
    }else if(!inferenceAction(action))throw Error('Choose threshold with optional correction or permutations with optional seed and ranges.');
    const updated=await host.infer(id,prior.version,action);
    current();
    if(!updated)throw Error('Check the source analysis window and try again.');
    if(updated==='unchanged')return {epoch,view:prior};
    const view=await waitFor(()=>{
      const child=windows().find(w=>w.id===id);
      if(changes.sync===true||changes.syncSecond===true||changes.syncFields?.some((v,i)=>v&&!prior.summary.syncFields[i])){
        const next=lisaPeriods(theme.time,list.find(w=>w.id===prior.sourceId)?.kind,prior.fields,{...prior.summary,...changes});
        if(next.fields.some((f,i)=>f!==child?.fields[i]))return false;
      }
      return child?.ready&&child.version>prior.version&&child;
    });
    return {epoch,view};
  }
  if(name==='geoda_tsne_control'){
    if(prior?.kind!=='tsne')throw Error('Choose an open t-SNE window.');
    if(args.action==='report'){
      const out=prior.ready&&host.analysisRows(prior.id);
      if(!out?.iterationLog)throw Error('Wait for the t-SNE calculation to finish.');
      const {iterations,kl}=prior.summary;
      return {epoch,id:prior.id,iterations,kl,trace:out.trace,text:out.iterationLog};
    }
    const progress=await host.query(epoch,{model:'cluster_tool',method:'tsne',job:{id:prior.id,action:args.action}});
    current();
    return {epoch,id:prior.id,...progress};
  }
  if(name==='geoda_connectivity'){
    if(!initial.project?.activeWeights)throw Error('Activate a matrix before opening connectivity');
    if(args.id&&prior?.kind!=='weights22')throw Error('Choose an open Weights Manager');
    if(!prior&&list.filter(v=>v.kind!=='mapOutput').length>=16)throw Error('A project can restore up to 16 windows');
    const {id,epoch:unused,...settings}=args;
    const weightsName=settings.weightsName??prior?.options?.weightsName??initial.project.activeWeights;
    if(!initial.project.weightNames?.includes(weightsName))throw Error('Choose an available weights matrix.');
    const connectivity=settings.connectivity??prior?.options?.connectivity??'histogram';
    const same=prior?.options?.connectivity===connectivity;
    const config={...(same&&prior.options),...settings,weightsName,connectivity};
    if(connectivity==='histogram'&&['camera','basemap','online','labels','rivers','monochrome','transparency','legendWidth','legendPosition','dockLegend'].some(k=>k in settings))
      throw Error('Choose a connectivity map or graph.');
    if(settings.dockLegend&&settings.legendPosition)throw Error('Choose a legend position or dock the legend.');
    if(settings.dockLegend)delete config.legendPosition;
    if(Object.hasOwn(onlineThemes,settings.basemap)!==(settings.online===true))throw Error('Online styles require online=true.');
    if(['labels','rivers','monochrome','transparency'].some(k=>k in settings)&&(!config.basemap||config.basemap==='none'))
      throw Error('Choose a basemap first.');
    if(settings.display){
      config.display={...(same&&prior?.options?.display),...settings.display};
      if(settings.display.showGraph===false&&settings.display.hideMap===undefined)config.display.hideMap=false;
    }
    const view=viewState('weights22',[],config,prior?.rect);
    if(!view)throw Error('Check intervals or display options. Hide Map requires Show Graph.');
    const histogram=view.options.connectivity==='histogram'?await host.query(epoch,{model:'weights22',
      options:{action:'connectivity',name:weightsName,intervals:view.options.intervals}}):null;
    current();
    const target=host.show(view,id,settings.online===true);
    const ready=await waitFor(()=>windows().find(w=>w.id===target.id&&w.version===target.version&&w.ready));
    return {epoch,view:ready,...(histogram&&{histogram})};
  }
  if(name!=='geoda_view_open'&&!(name==='geoda_view_close'?prior:prior?.fields))throw Error('Window closed or not configured');
  const referenceRows=['geoda_analysis_rows','geoda_rate_save','geoda_class_select'].includes(name)&&prior?.kind==='mapOutput'&&prior.role==='referenceRate';
  const linkedLisa=prior?.kind==='mapOutput'&&prior.role==='significance'&&prior.summary;
  const lisaSource=linkedLisa?list.find(w=>w.id===prior.sourceId):prior;
  const targetMap=prior?.kind!=='mapOutput'&&args.map==='significance'&&prior
    ?list.find(w=>w.sourceId===prior.id&&w.role==='significance')??prior:prior;
  if(name==='geoda_lisa_navigate'){
    const match=args.map==='matches';
    if(match&&(args.connectivity||args.appearance))throw Error('Set match styles on the source window.');
    const allowed=match?prior.kind==='neighborMatch'||prior.kind==='mapOutput'&&prior.map==='matches':
      prior.kind==='mapOutput'?linkedLisa&&prior.map===args.map:
      localMaps.includes(prior.kind)&&prior.options[args.map]&&!prior.options.compareKind;
    if(!prior.ready||!targetMap.ready||!allowed)
      throw Error('Choose a ready LISA map.');
    const camera=args.camera;
    if(camera&&(camera[0]>2||camera[1]>2||camera[2]<1))throw Error('Invalid map camera.');
    const read=()=>host.lisaMap({id:targetMap.id,map:args.map,navigate:true});
    const {epoch:unused,id,map,camera:requested,online,connectivity,appearance,...settings}=args;
    if(appearance?.outlines&&appearance.boundary)throw Error('Choose outlines or boundary.');
    const style=Object.keys(settings).length?settings:undefined;
    if(Object.hasOwn(onlineThemes,style?.basemap)!==(online===true))throw Error('Online styles require online=true.');
    if(style&&(!style.basemap||style.basemap==='none'&&Object.keys(style).length>1))throw Error('Choose a basemap first.');
    if(connectivity?.hideMap&&!(connectivity.showGraph??(await read()).connectivity?.showGraph))
      throw Error('Enable Show Graph before hiding the map.');
    if(camera||style||connectivity||appearance)await host.lisaMap({id:targetMap.id,map:args.map,navigate:true,camera,style,connectivity,appearance});
    let actual=await read();
    const pending=()=>appearance&&Object.entries(appearance).some(([k,v])=>actual.appearance?.[k]!==v)||
      connectivity&&!actual.connectivity?.error&&(!actual.connectivity?.ready||
      Object.entries(connectivity).some(([k,v])=>actual.connectivity[k]!==v))||camera&&actual.camera.join()!==camera.join()||style&&(
      Object.entries(style).some(([k,v])=>actual.style?.[k]!==v)||actual.background==='loading');
    for(let i=0;pending();i++){
      if(i>=200)throw Error('Map did not confirm the requested camera or basemap.');
      await new Promise(resolve=>setTimeout(resolve,20));
      actual=await read();
    }
    if(connectivity&&actual.connectivity?.error)throw Error(actual.connectivity.error);
    if(!windows().some(v=>v.id===targetMap.id&&v.version===targetMap.version&&v.ready))throw Error('Stale local map');
    return {epoch,id:targetMap.id,map:args.map,...actual};
  }
  if(name==='geoda_lisa_select'){
    if(!prior.ready||!lisaSource?.ready||!localMaps.includes(lisaSource.kind)||lisaSource.options.compareKind||
       !(lisaSource.options.cluster||lisaSource.options.significance))throw Error('Choose a visible local analysis map.');
    const map=linkedLisa||!lisaSource.options.cluster?'significance':'cluster';
    const {keys}=await host.lisaMap({id:lisaSource.id,map,output:'rows',scope:args.scope,selectScope:true});
    if(!windows().some(v=>v.id===prior.id&&v.ready&&v.version===prior.version))throw Error('Stale local map');
    await host.select(epoch,{base:args.revision,mode:args.mode,keys});
    const {revision,selectedCount,selectedKeys}=await query({});
    return {epoch,id:prior.id,scope:args.scope,matched:keys.length,revision,selectedCount,selectedKeys};
  }
  const linkedPlot=prior?.kind==='mapOutput'&&prior.role==='localScatter'&&moranKinds.includes(prior.plotKind);
  const plotRead=linkedPlot&&['geoda_plot_image','geoda_moran_results'].includes(name);
  const outlineClass=prior?.kind==='mapOutput'&&prior.role==='outline'&&name==='geoda_class_select';
  if(!outlineClass&&!referenceRows&&!plotRead&&!(name==='geoda_lisa_save'&&linkedLisa&&prior.ready&&lisaSource?.ready)&&prior?.kind==='mapOutput'&&name!=='geoda_view_close'&&name!=='geoda_lisa_map')
    throw Error('Use the source window to change the analysis.');
  if(name==='geoda_plot_image'){
    const part=args.part??'plot';
    const degrees=prior.kind==='weights22'&&prior.options.weightsName&&prior.options.connectivity==='histogram';
    const matrixBmp=prior.kind==='matrix'&&args.format==='bmp';
    const conditionalPlot=part==='plot'&&prior.kind==='conditional';
    const mapPanel=['mapView','cartogram'].includes(prior.kind);
    const hasLayout=conditionalPlot&&prior.options.facet==='map'||part==='plot'&&(mapPanel||['bubble','pcp'].includes(prior.kind));
    if(args.layout&&!hasLayout)throw Error('Choose an independent map, cartogram, bubble, parallel coordinate plot or conditional map for layout.');
    const layoutFormat=(conditionalPlot||hasLayout)&&args.format==='bmp'||mapPanel&&part==='plot'&&args.format==='svg';
    if(!degrees&&!matrixBmp&&!layoutFormat&&args.format&&args.format!=='png')throw Error('Choose a mapView, cartogram or connectivity histogram for SVG or BMP, or a matrix, bubble, conditional or parallel coordinate plot for BMP.');
    const mapLegend=part==='legend'&&mapPanel;
    const canvasPlot=['HISTOGRAM','box','SCATTER'].includes(prior.kind);
    if(!prior.ready||!canvasPlot&&!degrees&&!mapLegend&&!hasLayout&&!['matrix','conditional','mds','tsne',...pairKinds,...moranKinds,...multiKinds].includes(linkedPlot?prior.plotKind:prior.kind)||
      part==='legend'&&!mapLegend&&!['bubble','pcp','conditional'].includes(prior.kind))throw Error('Choose a ready plot with the requested output.');
    const {width,height,dpi}=args;
    const resize=width!=null||height!=null||dpi!=null;
    if(resize&&(!canvasPlot&&!degrees&&!hasLayout&&!['mds','tsne',...pairKinds].includes(prior.kind)||width!=null&&height!=null))
      throw Error('Specify one side of an independent map, cartogram, histogram, box, scatter, bubble, parallel coordinate, conditional map, distance, MDS or t-SNE plot.');
    const detail=await host.lisaMap({id:prior.id,map:'plot',part,...(args.layout&&{layout:args.layout}),...((degrees||matrixBmp||layoutFormat)&&{format:args.format}),...(resize?{size:{width,height,dpi}}:{})});
    current();
    if(!windows().some(v=>v.id===prior.id&&v.ready&&v.version===prior.version))throw Error('Plot changed. Read again.');
    return {epoch,id:prior.id,kind:prior.kind,part,...detail};
  }
  if(name==='geoda_matrix_cells'){
    if(!prior.ready||prior.kind!=='matrix')throw Error('Choose a fitted scatter matrix');
    const {revision}=await query({});
    if(prior.options.regimes&&String(prior.summary?.revision)!==String(revision))throw Error('Wait for selection results');
    const out=host.analysisRows(prior.id);
    if(!out?.pairs||JSON.stringify(windows().find(w=>w.id===prior.id))!==JSON.stringify(prior))throw Error('Matrix settings changed');
    const {offset=0,limit=50}=args;
    return {epoch,revision,fields:prior.fields,axisLabels:prior.summary?.axisLabels??prior.fields,standard:prior.options.standard,total:out.pairs.length,offset,cells:out.pairs.slice(offset,offset+limit)};
  }
  const cartLayout=circles=>circleLayout({locations:circles.map(c=>[c.x,c.y]),radius:circles.map(c=>c.radius)});
  if(name==='geoda_conditional_map_select'){
    if(prior.kind!=='conditional'||prior.options?.facet!=='map'||!prior.ready)throw Error('Choose a ready conditional map.');
    const out=host.analysisRows(prior.id);
    if(!out?.centers||out.keys.length!==initial.rows||out.centers.length!==initial.rows)
      throw Error('Use a ready conditional map with up to 1000 rows.');
    const {bounds,shape}=args;
    const box=shape==='rectangle'?orderedBounds(bounds.slice(0,2),bounds.slice(2)):bounds;
    const keys=out.keys.filter((_,i)=>containsCenter(box,out.centers[i],shape));
    await host.select(epoch,{base:args.revision,mode:args.mode,keys});
    const {revision,selectedCount,selectedKeys}=await query({});
    return {epoch,revision,selectedCount,selectedKeys,matched:keys.length};
  }
  if(name==='geoda_bubble_select'){
    if(prior.kind!=='bubble'||!prior.ready)throw Error('Choose a fitted bubble chart.');
    const out=host.analysisRows(prior.id);
    if(!out?.bubbles||out.keys.length!==initial.rows)throw Error('Use a fitted result with up to 1000 rows');
    const touches=circleBrush(args.bounds,args.shape);
    const keys=out.keys.filter((_,i)=>{
      const c=out.bubbles[i];
      return c&&touches(c.x,c.y,c.radius);
    });
    await host.select(epoch,{base:args.revision,mode:args.mode,keys});
    const {revision,selectedCount,selectedKeys}=await query({});
    return {epoch,revision,selectedCount,selectedKeys,matched:keys.length};
  }
  if(name==='geoda_cartogram_select'){
    if(prior.kind!=='cartogram'||!prior.ready)throw Error('Choose a fitted cartogram.');
    const out=host.analysisRows(prior.id);
    if(!out?.circles||out.keys.length!==initial.rows)throw Error('Use a fitted result with up to 1000 rows');
    const keys=cartogramHits(cartLayout(out.circles),args.bounds,args.shape).map(i=>out.keys[i]);
    await host.select(epoch,{base:args.revision,mode:args.mode,keys});
    const {revision,selectedCount,selectedKeys}=await query({});
    return {epoch,revision,selectedCount,selectedKeys,matched:keys.length};
  }
  if(name==='geoda_cube_select'){
    if(prior.kind!=='3d'||!prior.ready||!prior.options.brushSize)throw Error('Choose a 3D plot with an active selection box');
    const {brushCenter:center,brushSize:size}=prior.options;
    const {keys}=await host.query(epoch,{model:'multivariate',method:'3d',x:prior.fields,options:{brush:{center,size}}});
    if(JSON.stringify(windows().find(w=>w.id===prior.id))!==JSON.stringify(prior))throw Error('3D box changed');
    await host.select(epoch,{base:args.revision,mode:args.mode,keys});
    const {revision,selectedCount,selectedKeys}=await query({});
    return {epoch,revision,selectedCount,selectedKeys,matched:keys.length};
  }
  if(name==='geoda_class_select'){
    if(!prior.ready||(!outlineClass&&!referenceRows&&!rateKinds.includes(prior.kind)&&!['cartogram','box','HISTOGRAM','bubble','pcp','conditional'].includes(prior.kind)))
      throw Error('Choose a classified plot or rate map');
    const out=host.analysisRows(prior.id);
    if(!out?.categories||out.keys.length!==initial.rows)throw Error('Use a classified result with up to 1000 rows');
    const categories=new Set(args.categories);
    if(categories.size!==args.categories.length||args.categories.some(i=>i>out.categoryCount))
      throw Error('Use distinct categories from this window');
    const keys=out.keys.filter((_,i)=>categories.has(out.categories[i]));
    let hit={items:keys,mode:args.mode};
    if(args.mode==='click'||args.mode==='shiftClick'){
      if(prior.kind!=='HISTOGRAM'||categories.size!==1||!keys.length)throw Error('Click one non-empty histogram bin');
      const selected=[];
      // The workspace summary only includes the first 200 selected keys.
      for(let offset=0;offset<initial.rows;offset+=200){
        const page=await query({selectedOnly:true,offset,limit:200});
        if(page.revision!==args.revision)throw Error('Stale selection revision. Refresh geoda_workspace_state.');
        selected.push(...page.rows.map(row=>row.key));
        if(selected.length>=page.selectedCount)break;
      }
      hit=histogramClick(keys,selected,args.mode==='shiftClick');
    }
    await host.select(epoch,{base:args.revision,mode:hit.mode,keys:hit.items});
    const {revision,selectedCount,selectedKeys}=await query({});
    return {epoch,revision,selectedCount,selectedKeys,matched:keys.length};
  }
  if(name==='geoda_embedding_weights'){
    if(!['mds','tsne'].includes(prior.kind)||!prior.ready)throw Error('Choose a fitted MDS or t-SNE window.');
    const out=host.analysisRows(prior.id);
    const snapshot=out?.embedding??(out?.axes&&{keys:out.keys,points:out.keys.map((_,i)=>out.axes.map(col=>col[i]))});
    if(!snapshot||snapshot.keys.length!==initial.rows)throw Error('Use a fitted embedding with up to 5000 rows.');
    const source=prior.kind==='mds'?'MDS':'t-SNE '+prior.summary.captureIteration;
    const request=embeddingRequest({...snapshot,source},args);
    if(args.action==='create'){
      if(!args.name?.trim())throw Error('Name the new weights matrix.');
      await host.weights(epoch,{action:'create',...request});
      current();
      return {epoch,active:request.name,source,dimensions:snapshot.points[0].length};
    }
    const {entry}=await host.query(epoch,{model:'weights22',options:{action:'preview',...request}});
    current();
    return {epoch,entry,source};
  }
  if(name==='geoda_pca_report'||name==='geoda_validation_report'){
    const validation=name==='geoda_validation_report';
    if(prior.kind!==(validation?'validity22':'pca')||!prior.ready)
      throw Error(validation?'Choose a fitted Validation window':'Choose a fitted PCA window');
    const reports=host.analysisRows(prior.id)?.reports;
    const run=args.run??1;
    if(!reports?.[run-1])throw Error(validation?'This validation report is unavailable':'This PCA report is unavailable');
    if(args.all){
      if(args.run!=null)throw Error('Specify either all or a single run.');
      return {epoch,id:prior.id,total:reports.length,all:true,text:validation?validationReportFile(reports):pcaReportFile(reports)};
    }
    return {epoch,id:prior.id,total:reports.length,run,text:reports[run-1]};
  }
  if(name==='geoda_pca_save'||name==='geoda_embedding_save'){
    const pca=name==='geoda_pca_save';
    if((pca?prior.kind!=='pca':!['mds','tsne'].includes(prior.kind))||!prior.ready)throw Error('Choose a fitted '+(pca?'PCA':'MDS or t-SNE'));
    const count=pca?prior.fields.length:prior.kind==='tsne'?2:prior.options.dimensions;
    const {indices,reverse=[]}=args,fields=args.fields.map(s=>s.trim());
    if(indices.length!==fields.length||indices.some(k=>k>count)||new Set(indices).size!==indices.length||
        reverse.some(k=>!indices.includes(k))||new Set(reverse).size!==reverse.length)
      throw Error('Choose distinct component numbers and one field name per component');
    const {columns}=await query({});
    const used=new Set(columns.map(s=>s.toLowerCase()));
    for(const field of fields){
      if(!field||used.has(field.toLowerCase()))throw Error('Choose distinct new field names');
      used.add(field.toLowerCase());
    }
    if(JSON.stringify(windows().find(w=>w.id===prior.id))!==JSON.stringify(prior))throw Error('Analysis settings changed');
    const {solver,transform}=prior.options;
    let edit;
    if(pca)edit={components:fields,x:prior.fields,options:{solver,transform,componentIndices:indices,...(reverse.length?{reverseComponents:reverse}:{})}};
    else{
      const out=host.analysisRows(prior.id);
      if(!out?.axes||out.keys.length!==initial.rows)throw Error('Use a fitted result with up to 1000 rows');
      edit={keys:out.keys,fields:indices.map((k,i)=>({field:fields[i],values:out.axes[k-1].map(v=>reverse.includes(k)?-v:v)}))};
    }
    const destination=pca?undefined:{kind:prior.kind,open3d:args.open3d,owner:Number(prior.id.slice(epoch.length+1)),
      iteration:prior.summary.captureIteration,indices,reverse};
    const next=await host.edit(epoch,edit,destination);
    if(!next||next===epoch)throw Error('No table change confirmed');
    return {epoch:next,indices,fields,rows:initial.rows,
      ...(args.open3d?{plotFields:cubeFields(indices,fields)}:{})};
  }
  if(name==='geoda_rate_save'){
    if(!prior.ready||(!referenceRows&&!rateKinds.includes(prior.kind)))throw Error('Choose a ready rate map');
    const out=host.analysisRows(prior.id);
    if(!out?.categories||out.keys.length!==initial.rows)throw Error('Use a rate map with up to 1000 rows');
    const fields=[];
    if(args.field)fields.push(...saveRates(args.field,out.keys,out.values).fields);
    if(args.categoryField)fields.push(...saveRates(args.categoryField,out.keys,out.categories).fields);
    if(args.rawField){
      if(!['spatialrate','eb','spatialeb'].includes(prior.kind))throw Error('Choose a smoothed rate map');
      const [x,y]=prior.fields;
      const raw=await host.query(epoch,calculatorSpec({op:'rate',x,y,scale:prior.options.scale}));
      current();
      if(JSON.stringify(raw.keys)!==JSON.stringify(out.keys))throw Error('Mismatched source keys');
      fields.push(...saveRates(args.rawField,raw.keys,raw.values).fields);
    }
    const names=fields.map(f=>f.field.toLowerCase());
    if(!names.length||new Set(names).size!==names.length)throw Error('Provide distinct new fields');
    const {columns}=await query({});
    if(columns.some(c=>names.includes(c.toLowerCase())))throw Error('Choose a new field name');
    const snapshot=windows().find(w=>w.id===prior.id);
    if(!snapshot?.ready||JSON.stringify(snapshot)!==JSON.stringify(prior))
      throw Error('Map settings changed. Refresh geoda_workspace_state.');
    const next=await host.edit(epoch,{keys:out.keys,fields});
    if(!next||next===epoch)throw Error('No table change confirmed');
    return {epoch:next,fields:fields.map(f=>f.field),rows:out.keys.length};
  }
  if(['geoda_colocation_save','geoda_cartogram_save','geoda_view_save_categories'].includes(name)){
    const target=name==='geoda_cartogram_save'?'cartogram':name==='geoda_view_save_categories'?(['bubble','pcp'].includes(prior.kind)||prior.kind==='conditional'&&prior.options.facet==='map'?prior.kind:'mapView'):'colocation';
    if(prior.kind!==target||!prior.ready||prior.options?.style==='themeless'||prior.options?.clusterSource==='match22')
      throw Error('Choose a configured '+target+' with categories');
    const field=(args.field??(target==='colocation'?coField:'')).trim();
    const {columns}=await query({});
    if(!field||columns.some(c=>c.toLowerCase()===field.toLowerCase()))throw Error('Choose a new field name');
    const snapshot=windows().find(w=>w.id===prior.id);
    if(!snapshot?.ready||snapshot.version!==prior.version||
        JSON.stringify([snapshot.fields,snapshot.options])!==JSON.stringify([prior.fields,prior.options]))
      throw Error('Map settings changed. Refresh geoda_workspace_state.');
    const out=host.analysisRows(prior.id);
    if(!out?.values||out.keys.length!==initial.rows||out.values.length!==initial.rows)throw Error('Use a result with up to '+(target==='colocation'?coLimit:1000)+' rows');
    const next=await host.edit(epoch,{keys:out.keys,fields:[{field,values:out.values}]});
    if(!next||next===epoch)throw Error('No table change confirmed');
    return {epoch:next,field,rows:out.keys.length,...(target==='colocation'?{othersCode:prior.summary.othersCode}:{})};
  }
  if(name==='geoda_analysis_rows'){
    const conditionalMap=prior.kind==='conditional'&&prior.options?.facet==='map';
    if(!prior.ready||(!conditionalMap&&!referenceRows&&!['box','HISTOGRAM','SCATTER','bubble','pcp'].includes(prior.kind)&&prior.kind!=='cartogram'&&prior.kind!=='colocation'&&!methods.includes(prior.kind))||clusterKinds.includes(prior.kind))throw Error('Choose a fitted analysis');
    const out=host.analysisRows(prior.id);
    const maxRows=prior.kind==='colocation'?coLimit:1000;
    if(!out?.keys||args.offset>maxRows)throw Error('Use a fitted result with up to '+maxRows+' rows');
    const {offset=0,limit=100}=args;
    if(conditionalMap){
      if(!out.centers)throw Error('Wait for the conditional map to finish.');
      const rows=out.keys.slice(offset,offset+limit).map((key,i)=>({key,canvasCenter:out.centers[offset+i],
        cell:out.categories[offset+i],category:out.values?.[offset+i]??null}));
      return {epoch,id:prior.id,total:out.keys.length,offset,rows};
    }
    if(out.bubbles){
      const rows=out.keys.slice(offset,offset+limit).map((key,i)=>({key,canvasCircle:out.bubbles[offset+i],
        value:out.values?.[offset+i]??null,category:out.categories?.[offset+i]??null}));
      return {epoch,id:prior.id,total:out.keys.length,offset,rows};
    }
    const layout=out.circles&&cartLayout(out.circles);
    const rows=out.keys.slice(offset,offset+limit).map((key,i)=>({key,...(out.coordinates?
      {coordinates:out.coordinates[offset+i],...(out.displayCoordinates?{displayCoordinates:out.displayCoordinates[offset+i]}:{})}:{value:out.values[offset+i],...(out.categories?{category:out.categories[offset+i]}:{}),...(out.circles?{circle:out.circles[offset+i],
        canvasCircle:{x:layout.locations[offset+i][0],y:layout.locations[offset+i][1],radius:layout.radius[offset+i]}}:{})})}));
    return {epoch,id:prior.id,total:out.keys.length,offset,rows};
  }
  if(name==='geoda_cluster_tree'){
    if(!prior.ready||!treeKinds.includes(prior.kind))throw Error('Choose a fitted regional tree');
    const out=host.clusterMembers(prior.id);
    if(!out?.tree)throw Error('Choose a fitted tree with up to 1000 rows');
    const complete=args.completeTree??prior.options.completeTree;
    const gwt=writeTree(out.keys,out.labels,out.tree,complete);
    const result={epoch,id:prior.id,complete,edges:(gwt.trim().split('\n').length-1)/2,gwt};
    if(args.compareCuts){
      const o=prior.options;
      if(prior.kind!=='redcap'||o.bound>0||o.minSize>1||o.k>20||out.keys.length>512)
        throw Error('Compare unconstrained REDCAP trees with up to 20 regions and 512 rows');
      const spec=counterpart123(o,prior.fields);
      const other=await host.query(epoch,spec);
      current();
      const cuts=cuts123({edges:out.tree.edges,values:out.labels,k:o.k},other);
      const ids=pairs=>pairs.map(([i,j])=>[out.keys[i],out.keys[j]]);
      result.comparison={method:spec.options.method,ratio:other.metrics.betweenRatio,
        common:ids(cuts.common),redcap:ids(cuts.red),alternative:ids(cuts.alternative)};
    }
    return result;
  }
  if(name==='geoda_pair_rows'){
    if(!prior.ready||!pairKinds.includes(prior.kind))throw Error('Choose a fitted distance plot');
    const {offset=0,limit=100}=args;
    const data=host.clusterMembers(prior.id);
    if(args.format){
      const scatter=prior.kind==='distanceScatter';
      if(args.bin!==undefined||(!scatter&&(args.offset!==undefined||args.limit!==undefined)))
        throw Error('CSV takes no bin. Only scatter CSV accepts offset and limit.');
      if(scatter?!data?.pairs:!prior.summary?.bins)throw Error('Wait for distance results');
      const total=scatter?data.pairs.length:prior.summary.bins.length;
      const csv=pairCsv(scatter?data:prior.summary,args.format,offset,limit);
      return {epoch,id:prior.id,offset,total,csv};
    }
    if(prior.kind==='distanceScatter'){
      if(args.bin!==undefined||!data?.pairs)throw Error('Read distance scatter pairs without a bin');
      const rows=data.pairs.slice(offset,offset+limit).map(([a,b,d,v])=>({
        source:data.keys[a],target:data.keys[b],geographicDistance:d,variableDistance:v
      }));
      return {epoch,id:prior.id,offset,total:data.pairs.length,rows};
    }
    const slots=data?.bins?.[args.bin-1];
    if(!slots)throw Error('Choose a bin in this correlogram');
    return {epoch,id:prior.id,offset,total:slots.length,keys:slots.slice(offset,offset+limit).map(i=>data.keys[i])};
  }
  if(name==='geoda_lisa_save'){
    const source=lisaSource;
    const match=source.kind==='neighborMatch';
    if(!source.ready||(!match&&!localMaps.includes(source.kind)))throw Error('Choose a fitted local analysis');
    if(match?Object.keys(args).some(k=>!['id','epoch','cardinalityField','probabilityField'].includes(k)):args.cardinalityField||args.probabilityField)
      throw Error('Use cardinalityField and probabilityField only for Neighbor Match');
    const fit=host.clusterMembers(source.id);
    if(!fit||fit.keys.length!==initial.rows||!fit.columns)throw Error('Refresh this analysis before saving results');
    const used=new Set((await query({})).columns.map(v=>v.toLowerCase()));
    const fields=[];
    if(args.derivedField!==undefined&&!['diffLocal','ebLocal'].includes(source.kind))throw Error('Choose a differential or EB analysis');
    const join=joinKinds.includes(source.kind);
    if(join?args.clusterField!==undefined:args.neighborField!==undefined||args.focalOnly!==undefined)
      throw Error('Use neighborField and focalOnly only with Join Count, clusterField only with cluster statistics');
    if(args.focalOnly&&fit.focal?.length!==fit.keys.length)throw Error('Refresh the focal group before saving');
    const names=match?['cardinalityField','probabilityField']:join?['indexField','neighborField','significanceField']:['indexField','clusterField','significanceField','derivedField'];
    if(args.indicatorFields&&(!quantileKinds.includes(source.kind)||args.indicatorFields.length!==source.fields.length))
      throw Error('Choose one indicator name per selected quantile');
    const outputNames=[...names.map(key=>args[key]),...(args.indicatorFields||[])];
    for(const [i,name] of outputNames.entries()){
      if(name===undefined)continue;
      const field=name.trim(),values=fit.columns[i];
      if(!field||used.has(field.toLowerCase())||!values||values.length!==fit.keys.length)throw Error('Choose distinct new fields for available local results');
      used.add(field.toLowerCase());
      fields.push({field,values:args.focalOnly&&i<3?values.map((v,j)=>fit.focal[j]===1?v:null):values});
    }
    if(!fields.length)throw Error('Choose at least one output column');
    if(JSON.stringify(windows().find(v=>v.id===source.id))!==JSON.stringify(source)||
       linkedLisa&&!windows().some(v=>v.id===prior.id&&v.ready&&v.version===prior.version))throw Error('Local analysis changed');
    const next=await host.edit(epoch,{keys:fit.keys,fields});
    if(!next||next===epoch)throw Error('No table change confirmed');
    return {epoch:next,fields:fields.map(x=>x.field),rows:fit.keys.length};
  }
  if(name==='geoda_moran_results'){
    if(!prior.ready||!moranKinds.includes(linkedPlot?prior.plotKind:prior.kind))throw Error('Choose a fitted Moran scatter plot');
    if(args.outputs&&!args.fields)throw Error('Moran outputs require field names');
    if(args.analytical){
      const kind=linkedPlot?prior.plotKind:prior.kind;
      if(kind!=='moran'||args.fields)throw Error('Use a univariate window without output fields');
      const spec=moranSpec({kind,fields:prior.fields,options:prior.options});
      spec.options.params.analytical=true;
      const report=await host.query(epoch,spec);
      current();
      return {epoch,id:prior.id,report};
    }
    const fit=host.clusterMembers(prior.id);
    if(!fit||fit.keys.length!==initial.rows)throw Error('Use a fitted window with up to 5000 rows');
    const {keys,z,lag,quadrant,derived}=fit;
    const isolates=new Set(fit.isolateSlots);
    if(args.fields){
      const fields=moranColumns(fit,args.fields,args.outputs,(await query({})).columns);
      const names=fields.map(f=>f.field);
      if(JSON.stringify(windows().find(v=>v.id===prior.id))!==JSON.stringify(prior))throw Error('Moran settings changed');
      const next=await host.edit(epoch,{keys,fields});
      if(!next||next===epoch)throw Error('No table change confirmed');
      return {epoch:next,fields:names,rows:keys.length};
    }
    const {offset=0,limit=100}=args;
    return {epoch,id:prior.id,offset,total:keys.length,rows:keys.slice(offset,offset+limit).map((key,j)=>{
      const i=j+offset;
      return {key,z:z[i],lag:lag[i],quadrant:quadrant[i],isolate:isolates.has(i),...(derived?{derived:derived[i]}:{})};
    })};
  }
  if(name==='geoda_cluster_save'){
    if(!prior.ready||!clusterKinds.includes(prior.kind))throw Error('Choose a fitted cluster window');
    const targets=Object.entries({field:'labels',coreField:'core',membershipField:'membership',outlierField:'outlier'})
      .filter(([key])=>args[key]!=null).map(([key,source])=>({field:args[key].trim(),source}));
    if(!targets.length||prior.kind!=='hdbscan30'&&targets.some(t=>t.source!=='labels'))throw Error('Choose a label field or HDBSCAN measures');
    const {columns}=await query({}),used=new Set(columns.map(c=>c.toLowerCase()));
    for(const {field} of targets){
      if(!field||used.has(field.toLowerCase()))throw Error('Choose a new cluster field');
      used.add(field.toLowerCase());
    }
    if(JSON.stringify(windows().find(w=>w.id===prior.id))!==JSON.stringify(prior))throw Error('Cluster settings changed');
    const out=host.clusterMembers(prior.id);
    if(!out||out.keys.length!==initial.rows||out.labels.length!==initial.rows)throw Error('Use a fitted result with up to 1000 rows');
    const fields=targets.map(({field,source})=>({field,values:prior.kind==='match22'?out.targetIds:out[source]}));
    if(fields.some(f=>f.values?.length!==initial.rows))throw Error('Incomplete HDBSCAN measures');
    if(args.openMap&&['azp','maxp'].includes(prior.kind)&&new Set(out.labels).size>64)
      throw Error('Unique Values supports up to 64 categories. Save the field without a map.');
    if(args.openMap&&!args.field)throw Error('Choose a cluster label field to open a map');
    if(args.openMap&&!clusterMapKinds.includes(prior.kind))throw Error('This result does not support a unique values cluster map');
    if(args.openMap&&['scmeans','makespatial'].includes(prior.kind)&&prior.options.sourceClusters)
      throw Error('Show the contiguous result before opening its map.');
    const resultView=args.openMap?{kind:'clusterMap',method:prior.kind,field:fields[0].field,
      ...(prior.kind==='match22'?{matchIds:prior.summary.targetIds}:prior.kind==='ward'?{k:prior.options.k}:prior.kind==='dbscan30'?{star:prior.options.method==='star'}:{})}:undefined;
    const next=await host.edit(epoch,{keys:out.keys,fields},resultView);
    if(!next||next===epoch)throw Error('No table change confirmed');
    const saved={epoch:next,field:args.field?.trim(),fields:fields.map(f=>f.field),rows:initial.rows};
    if(!resultView)return saved;
    // The field is committed even if the renderer closes before it acknowledges the new epoch.
    try{
      const map=await waitFor(()=>host.state()?.epoch===next&&host.windows().find(w=>
        w.kind==='mapView'&&w.ready&&w.fields[0]===resultView.field&&w.options.style==='unique'));
      return {...saved,mapId:map.id};
    }catch{return {...saved,mapId:null,warning:'Field saved. Check geoda_workspace_state for the map.'}}
  }
  if(name==='geoda_cluster_rows'){
    if(!prior.ready||!clusterKinds.includes(prior.kind))throw Error('Choose a fitted cluster window');
    if(args.all&&!args.report)throw Error('Use all with report=true.');
    if(args.report){
      const output=host.analysisRows(prior.id);
      const reports=output?.densityReports;
      const text=reports?(args.all?reports.join('\n------\n'):reports[0]):output?.partitionReport;
      if(!text||args.all&&!reports||['category','offset','limit','finalist'].some(k=>args[k]!=null))
        throw Error('Choose a fitted cluster report without row filters. Only density reports support all=true.');
      return {epoch,id:prior.id,text};
    }
    return {epoch,id:prior.id,...clusterPage(host.clusterMembers(prior.id),args)};
  }
  if(name==='geoda_regression_save'||name==='geoda_regression_rows'){
    if(!prior.ready||prior.kind!=='regression'||!prior.options.classic)throw Error('Run a classic regression first');
    const out=host.analysisRows(prior.id);
    if(!out||out.keys.length!==initial.rows)throw Error('Run the regression again');
    const {keys,fitted,residuals,pred_error}=out;
    if(name==='geoda_regression_rows'){
      const {offset=0,limit=100,run}=args;
      const reports=out.reports??[];
      if(run&&!reports[run-1])throw Error('This regression report is unavailable');
      const reportText=run?reports[run-1]:args.report?reports.join('\n'):undefined;
      return {epoch,id:prior.id,total:keys.length,offset,reportCount:reports.length,reportText,rows:keys.slice(offset,offset+limit).map((key,j)=>{
        const i=offset+j;
        return {key,fitted:fitted[i],residual:residuals[i],...(out.model==='ols'?{}:{predictionError:pred_error[i]})};
      })};
    }
    const {epoch:unused,id,...names}=args;
    const fields=saveColumns(out,names,(await query({})).columns);
    if(JSON.stringify(windows().find(v=>v.id===prior.id))!==JSON.stringify(prior))throw Error('Regression changed');
    const next=await host.edit(epoch,{keys,fields});
    if(!next||next===epoch)throw Error('No table change confirmed');
    return {epoch:next,fields:fields.map(x=>x.field),rows:keys.length};
  }
  if(name==='geoda_averages_panel'){
    if(prior.kind!=='averages'||!prior.ready||String(prior.summary?.revision)!==args.revision||
       (await query({})).revision!==args.revision)throw Error('Refresh the Averages Chart and selection revision');
    if(args.format&&('offset' in args||'limit' in args))throw Error('Choose a page or a complete file.');
    const panel=await host.lisaMap({...args,map:'averages'});
    if((await query({})).revision!==args.revision||!windows().some(w=>w.id===args.id&&w.version===prior.version&&w.ready))
      throw Error('Selection or chart changed while reading the panel');
    return {epoch,id:prior.id,...panel};
  }
  if(name==='geoda_neighbor_match'){
    if(prior.kind!=='neighborMatch'||!prior.ready)throw Error('Open a Neighbor Match map first');
    if(args.key!==undefined&&['group','cardinality','page'].some(k=>k in args))throw Error('Use a single key without row filters');
    const detail=await host.lisaMap({...args,map:'neighbors'});
    current();
    if(!windows().some(v=>v.id===prior.id&&v.version===prior.version&&v.ready))throw Error('Stale Neighbor Match window');
    return {epoch,id:prior.id,...detail};
  }
  if(name==='geoda_lisa_map'){
    if((args.layout||['bmp','svg'].includes(args.output))&&(args.output==='rows'||args.map==='comparison'))
      throw Error('Choose a single map image.');
    if(args.component!==undefined&&!args.links||args.links&&(args.map!=='cluster'||args.output!=='rows'||args.scope!==undefined))
      throw Error('Connected groups require cluster rows and links, without scope');
    const paired=args.map==='comparison';
    if(!paired&&(args.rightCategory!==undefined||args.overlap!==undefined)||paired&&(args.cell!==undefined||args.scope!==undefined))
      throw Error('Invalid filters for this map');
    const match=args.map==='matches';
    if(match&&args.output==='rows')throw Error('Use geoda_neighbor_match for rows.');
    if(!prior.ready||(prior.kind==='mapOutput'?prior.map!==args.map||args.scope&&(!linkedLisa||!lisaSource?.ready)||args.links||args.cell!==undefined&&prior.role!=='conditionalLisa':
        match?prior.kind!=='neighborMatch':!localMaps.includes(prior.kind)||(prior.options.compareKind?!paired:paired||!prior.options[args.map])))
      throw Error('Invalid or hidden Local Moran map');
    const detail=await host.lisaMap({...args,id:args.scope?lisaSource.id:targetMap.id});
    current();
    if(!windows().some(v=>v.id===prior.id&&v.version===prior.version))
      throw Error('Stale Local Moran window');
    return {epoch,id:prior.id,map:args.map,...detail};
  }
  if(name==='geoda_view_close'){
    host.close(prior.id);
    await waitFor(()=>!windows().some(v=>v.id===args.id));
    return {epoch,closed:args.id};
  }
  if(!prior&&list.filter(v=>v.kind!=='mapOutput').length>=16)throw Error('A project can restore up to 16 windows');
  let recipe=args;
  if(args.boundPercent!==undefined){
    const field=args.boundField??prior?.options.boundField;
    if(!['azp','maxp'].includes(args.kind??prior?.kind)||initial.rows>1000||
        !(args.boundPercent>0&&args.boundPercent<=100)||args.bound!==undefined||args.minRegionSize!==undefined||
        !field||!initial.theme.columns.includes(field))
      throw Error('Choose a positive AZP or max-p boundPercent and a bound field without bound or minRegionSize.');
    const values=[];
    for(let offset=0;offset<initial.rows;offset+=200){
      const page=await query({fields:[field],offset,limit:200});
      values.push(...page.rows.map(row=>row.values[0]));
    }
    const {boundPercent,...rest}=args;
    const bound=populationFloor(values,boundPercent);
    if(values.length!==initial.rows||values.some(v=>!Number.isFinite(v)||v<0)||!Number.isFinite(bound)||bound<=0)
      throw Error('Use nonnegative, complete values with a positive finite total.');
    recipe={...rest,bound,minRegionSize:1};
  }
  let distanceBounds;
  if(args.distancePosition!==undefined){
    const {distancePosition, ...rest}=recipe;
    if(!pairKinds.includes(rest.kind??prior?.kind)||rest.half!==undefined||rest.cutoff!==undefined)
      throw Error('Use distancePosition only on a distance plot without half or cutoff.');
    const {options}=buildView({...rest,half:false,cutoff:0},prior,initial);
    distanceBounds=await host.query(epoch,{model:'weights22',options:{action:'distance',
      params:{metric:options.metric,fields:options.coordinates}}});
    current();
    const slider=pairSlider(initial.rows,distanceBounds,{diagonal:options.diagonal,position:distancePosition});
    if(!slider||slider.cutoff<=0)throw Error('Choose a larger distance position.');
    recipe={...rest,half:false,cutoff:slider.cutoff};
  }
  if(args.isolatePolicy!==undefined){
    if(!moranKinds.includes(recipe.kind??prior?.kind))throw Error('Use isolatePolicy with a global Moran plot.');
    const {isolatePolicy,...rest}=recipe;
    recipe=rest;
  }
  const requested=buildView(recipe,prior,initial);
  const standalone=scatterOnly(requested);
  const next=standalone?viewState(standalone.kind,standalone.fields,standalone.options):requested;
  // Validate expensive or fallible computations before replacing a working
  // window. A rejected recipe leaves the previous display intact.
  const network=next.options.mapGraph;
  if(network)await checkNetwork(network);
  if(['mapView','compare'].includes(next.kind)){
    for(const [i,field] of next.fields.entries()){
      const style=i&&next.options.secondary||next.options.style;
      if(style!=='unique')continue;
      const unique=await host.query(epoch,{model:'statmap',method:'mapView',x:[field],options:{style}});
      current();
      if(args.preset)next.options.colors={...palette(args.preset,unique.breaks.length+1)};
    }
  }
  if(next.kind==='cartogram'){
    const {cartColors,cartOrder,linkedMap}=next.options;
    const first=await host.query(epoch,{model:'statmap',method:'cartogram',x:next.fields,options:{...cartStyle(next.options,theme.profiles),iterations:1}});
    current();
    if([cartColors,cartOrder].some(a=>a.length&&a.length!==first.color.legend.length))
      throw Error('Match the current Circle Color legend length');
    if(linkedMap){
      await host.query(epoch,{model:'statmap',method:'outlines'});
      current();
    }
  }
  if(next.kind==='colocation'){
    const {excludeCodes}=next.options;
    const data=await host.query(epoch,{model:'statmap',method:'colocation',x:next.fields,options:{excludeCodes}});
    current();
    if(!data.matches.length)throw Error('No common categories. Choose other variables.');
    coLegend(data,next.options,true);
  }
  let movieRevision;
  if(next.kind==='movie'){
    const {descending}=next.options;
    const result=await host.query(epoch,{model:'statmap',method:'movie',x:next.fields,options:{descending}});
    current();
    if(args.cutoff!==undefined)next.options.frame=cutoffFrame(result,args.cutoff,descending);
    const action=args.movieAction;
    if(action){
      const live=windows().find(w=>w.id===prior.id);
      if(!live?.ready||live.version!==prior.version)throw Error('Refresh the movie window');
      const {frame,reverse}=live.options;
      next.options.frame=action==='pause'?frame:action==='reset'?0:
        manualFrame(frame,result.order.length,action==='stepBack'||action==='play'&&reverse);
    }
    if(next.options.frame>result.order.length)throw Error('Movie frame exceeds non-missing observations');
    if(args.revision!==undefined){
      movieRevision=(await query({})).revision;
      if(movieRevision!==args.revision)throw Error('Stale selection revision. Refresh geoda_workspace_state.');
    }
  }
  if(multiKinds.includes(next.kind)){
    // Visibility is a saved preference. Only request a graph when one exists.
    const options=next.kind==='3d'&&!initial.project?.activeWeights&&!initial.hasAnalysis
      ?{...next.options,neighbors:false}:next.options;
    await host.query(epoch,multiRequest(next.kind,next.fields,options,theme.profiles||[]));
    current();
  }
  if(next.kind==='conditional'){
    await host.query(epoch,conditionalRequest(conditionalNames(next),next.options,theme.profiles||[]));
    current();
  }
  if(next.kind==='HISTOGRAM'&&!theme.columns.includes(next.fields[0])){
    await host.query(epoch,{model:'distribution',options:{method:'unique',field:next.fields[0]}});
    current();
  }
  if(next.kind==='matrix'){
    const {standard,lowess,span,iterations,delta}=next.options;
    const request=options=>host.query(epoch,{model:'matrix',x:next.fields,options});
    await request({operation:'fit',standard,selected:[]});
    current();
    if(lowess)await request({operation:'smooth',span,iterations,delta});
    current();
  }
  let lisaRun;
  if(next.kind==='regression'){
    const spec=classicSpec(next);
    const signature=JSON.stringify([epoch,spec]),cached=prior&&host.lisaRun(prior.id);
    const fit=cached?.signature===signature?cached.result.fit:await host.query(epoch,spec);
    current();
    lisaRun={signature,result:{fit}};
  }
  if(pairKinds.includes(next.kind)){
    const spec=pairSpec(next);
    const signature=JSON.stringify([epoch,spec]),cached=prior&&host.lisaRun(prior.id);
    const fit=cached?.signature===signature?cached.result.fit:await host.query(epoch,spec);
    current();
    lisaRun={signature,result:{fit:distanceBounds?{...fit,distanceBounds}:fit}};
  }
  if(moranKinds.includes(next.kind)){
    const spec=moranSpec(next,initial.selectedSlots??[],true);
    const signature=JSON.stringify([epoch,spec]),cached=prior&&host.lisaRun(prior.id);
    const fit=cached?.signature===signature?cached.result.fit:await host.query(epoch,spec);
    current();
    if(args.isolatePolicy==='reject'&&fit.isolateSlots?.length)
      throw Error('Moran scatter plot excludes '+fit.isolateSlots.length+' isolates. Use isolatePolicy exclude to continue.');
    // Native selection indices may only become available after the first
    // study subscribes. Check the mask again when the renderer mounts.
    lisaRun={signature,result:{fit:{...fit,selectionMask:spec.options.params.selected.join()}}};
  }
  if(methods.includes(next.kind)){
    const fit=await host.query(epoch,analysisSpec(next));
    current();
    lisaRun={result:{fit}};
  }
  if(analyses.includes(next.kind)){
    const {kind,fields:x,options:o}=next;
    const {k,treeOrientation,hierarchyPage,shape,background,...options}=o;
    const spec=regionKinds.includes(kind)?regionSpec(next):partitions.includes(kind)?partitionSpec(next):kind==='ward'?{model:'ward',x,k,options}:
      {model:'cluster_tool',method:'density30',x,options:{
        method:kind==='heat30'?'heat':kind==='hdbscan30'?'hdbscan':o.method,
        distance:o.distance,transform:o.transform,
        ...(o.radius!==''&&o.radius!=null?{radius:o.radius}:{}),
        ...Object.fromEntries(['minPts','minSize','allowSingle','selection','alpha','legacyScores','tieOrder','epsg','coreField']
          .filter(k=>o[k]!=null).map(k=>[k,o[k]])),...(o.source==='mds'?{mds:true}:{})}};
    const fit=await host.query(epoch,spec);
    current();
    if(regionKinds.includes(kind)||partitions.includes(kind)||kind==='ward'||kind==='dbscan30'||kind==='hdbscan30')lisaRun={result:{fit}};
  }
  if(['mapView','neighborMatch'].includes(next.kind)&&next.options.heatMap&&initial.rows>10000)throw Error('Heat Map supports up to 10000 points.');
  if(next.kind==='mapView'){
    const {meanCenters,centroids,spanningTree,thiessen,heatMap,appearance,basemap}=next.options;
    if(initial.rows>50000&&(meanCenters||centroids||spanningTree)||initial.rows>4096&&thiessen)
      throw Error('Too many records for this geometry overlay.');
    if(thiessen||heatMap||appearance?.boundary||basemap==='maplibre'){
      const outline=await host.query(epoch,{model:'statmap',method:'outlines'});
      current();
      if(!outline.outlines&&appearance?.boundary)throw Error('Show Map Boundary requires polygons.');
      if(outline.outlines&&(thiessen||heatMap))throw Error('Heat Map and Thiessen Polygons require points.');
      if(basemap==='maplibre'){
        const [x,y,w,h]=mapLayout(outline,true).extent,t=Math.PI/8;
        if(x< -t||x+w>t||y< -4*t||y+h> -t)throw Error('Invalid extent for the offline Western Europe tiles');
      }
    }
  }
  if(['mapView','neighborMatch'].includes(next.kind)){
    if(next.options.heatMap&&next.options.coreField){
      for(let offset=0;offset<initial.rows;offset+=200){
        const {rows}=await query({fields:[next.options.coreField],offset,limit:200});
        if(rows.some(({values:[v]})=>!Number.isFinite(v)||v<0))throw Error('Select a complete, nonnegative core distance variable.');
      }
    }
  }
  // Preflight the Rust calculation once. Send that result to the renderer,
  // never to a saved project. Display edits reuse the permutation sample.
  if(next.kind==='neighborMatch'){
    const plan=matchPlan(next.fields,next.options);
    const previous=prior&&host.lisaRun(prior.id);
    const signature=JSON.stringify([epoch,plan.match]),comparison=JSON.stringify([epoch,plan.geary]);
    async function compute(action,params){
      const result=await host.query(epoch,{model:'weights22',options:{action,name:'',params}});
      current();
      return result;
    }
    const match=previous?.signature===signature?previous.result.match:await compute('neighborMatch',plan.match);
    if(next.options.matchKeys?.length){
      const keys=new Set(match.keys);
      if(next.options.matchKeys.some(k=>!keys.has(k)))throw Error('Unknown row in reference selection');
    }
    const geary=!plan.geary?null:previous?.comparison===comparison?previous.result.geary:await compute('lisa',plan.geary);
    let tree;
    if(next.options.heatMap||next.options.thiessen){
      tree=previous?.result.tree??await host.query(epoch,{model:'geometry',method:'tree',options:{epsg:4326,precise:true,trace:true}});
      current();
      if(tree.areas)throw Error('Heat Map and Thiessen Polygons require points.');
    }
    lisaRun={signature,comparison,result:{match,geary,tree}};
  }
  if(localMaps.includes(next.kind)){
    const {weights,seed,ranges,permutations,threshold}=next.options;
    const params={kind:next.kind,fields:next.fields,seed,ranges,permutations};
    if(quantileKinds.includes(next.kind)){
      params.quantiles=next.options.quantiles;
      params.noColocation=next.options.noColocation;
    }
    if(joinKinds.includes(next.kind))params.upperTail=next.options.upperTail;
    if(['getis','getisStar'].includes(next.kind))params.standard=next.options.rowStandardized;
    if(next.kind==='medianLocal')params.medianAxes=next.options.separateMedians?'separate':'legacy';
    if(weights==='@knn'){
      const {neighborCount:k,metric,epsg}=next.options;
      params.knn={k,metric,epsg};
    }
    const cached=prior&&host.lisaRun(prior.id);
    const run=(action,params)=>host.query(epoch,{model:'weights22',options:{action,name:weights==='@knn'?'':weights,params}});
    async function calculate(args,previous){
      const signature=JSON.stringify([epoch,weights,args]);
      let result=previous?.signature===signature?previous.result:await run('lisa',{...args,alpha:threshold});
      current();
      if(result.inference.alpha!==threshold){
        const inference=await run('lisaFilter',filterParams(result,threshold));
        current();
        result={...result,inference};
      }
      return {signature,result};
    }
    const {signature,result}=await calculate(params,cached);
    const {compareKind,compareField,medianAxes,compareStandard}=next.options;
    const reverse=compareKind==='reverse';
    const paired=compareKind?await calculate({...params,kind:reverse?'localBi':compareKind,
      fields:reverse?next.fields.slice().reverse():[compareField,next.options.compareSecond].filter(Boolean),
      medianAxes,standard:compareStandard},cached?.paired):null;
    const partition=await lisaPartition(next.options,spec=>host.query(epoch,spec),theme.profiles,theme.columns);
    current();
    lisaRun={signature,paired,result:{...result,partition,paired:paired?.result}};
  }
  const target=host.show(next,prior?.id,args.online===true,lisaRun,movieRevision,args.movieAction==='play');
  const view=await waitFor(()=>{
    const v=windows().find(v=>v.id===target.id);
    if(!v?.ready||v.version!==target.version)return;
    if(network&&v.summary?.mapGraph?.error)throw Error(v.summary.mapGraph.error);
    return (!network||v.summary?.mapGraph?.ready)&&v;
  });
  if(movieRevision!==undefined&&!view.summary?.linked)
    throw Error('Selection changed during movie seek. Refresh geoda_workspace_state.');
  return {epoch,view};
}
