import {oneOf,finite,safeInteger,isInteger,inRange,isRecord,isList} from './guards.ts';
import {schemes} from './colocation.ts';
import {validGeography} from './moranViews.ts';
type Options = Record<string,unknown>;
const localFields={lisa26:1,medianLocal:1,diffLocal:2,ebLocal:2,gearyLocal:1,getis:1,getisStar:1,localBi:2,gearyMulti:-1,joinLocal:1,joinBi:2,joinCo:-1,quantileLocal:1,quantileMulti:-1};
const localMaps=Object.keys(localFields);
const timedLisaKinds=['localBi','lisa26','gearyLocal','getis','getisStar'];
// GeoDa I, Fig. 16.2. The first entry in each legend is not significant.
// Significance colors are ordered from the first displayed band to the last.
const lisaComparisons={lisa26:'Local Moran',diffLocal:'Differential Local Moran',ebLocal:'EB Local Moran',medianLocal:'Median Local Moran',gearyLocal:'Local Geary',getis:'Local G',getisStar:'Local G*'};
const lisaMethods={none:'Themeless',geoquantile:'Quantile',percentile:'Percentile',box15:'Box Map (Hinge = 1.5)',
  box30:'Box Map (Hinge = 3.0)',stddev:'Standard Deviation',unique:'Unique Values',geojenks:'Natural Breaks',geoequal:'Equal Intervals'};
const lisaBins=[2,3,4,5,6,7,8,9,10];
const lisaBinsByMethod=(method: string)=>oneOf(method,['geoquantile','geojenks','geoequal']);
const lisaDefaults={
  weights:'',seed:123456789,ranges:6,permutations:999,threshold:.05,correction:'alpha',
  cluster:true,significance:true,scatter:false,shape:'rectangle',status:true,
  clusterColors:['#eeeeee','#ff0000','#0000ff','#9999ff','#ff9999'],
  significanceColors:['#eeeeee','#59ff59','#00bf00','#007800','#005000','#003600','#002600']
};
const uniDefaults={...lisaDefaults,significance:false};
const biDefaults={...uniDefaults,clusterColors:schemes.lisa.colors};
const localMoranKinds=['lisa26','medianLocal','diffLocal','ebLocal'];
const gearyDefaults={...uniDefaults,clusterColors:schemes.geary.colors,
  significanceColors:['#f0f0f0','#4bff50','#06c40b','#037406','#014603','#003202','#002600']};
const multiDefaults={...gearyDefaults,clusterColors:[...schemes.multiGeary.colors,schemes.geary.colors[4]!]};
const getisDefaults={...gearyDefaults,clusterColors:schemes.localG.colors,rowStandardized:true};
const quantileKinds=['quantileLocal','quantileMulti'];
const joinKinds=['joinLocal','joinBi','joinCo',...quantileKinds];
function quantileOptions(kind: string,fields: string[],{quantiles,noColocation=false}: Options){
  const single=kind==='quantileLocal';
  if(!isList(quantiles)||quantiles.length!==fields.length||fields.length<(single?1:2)||fields.length>32||
    typeof noColocation!=='boolean'||(noColocation&&fields.length!==2))return null;
  const recipes=new Set<string>(),used=new Set(['jc','nn','pp_val']),bins=[];
  for(const [i,item] of quantiles.entries()){
    if(!isRecord(item))return null;
    const {k,at,field=single?'QT':'QT'+(i+1)}=item;
    const key=JSON.stringify([fields[i],k,at]);
    if(!isInteger(k)||k<2||k>100||!isInteger(at)||at<1||at>k||recipes.has(key)||
      typeof field!=='string'||!field.trim()||field.length>64||used.has(field.trim().toLowerCase()))return null;
    used.add(field.trim().toLowerCase());recipes.add(key);
    bins.push({k,at,field:field.trim()});
  }
  return {quantiles:bins,noColocation};
}
const joinDefaults={...gearyDefaults,significance:true,cluster:false,clusterColors:schemes.joinCount.colors,upperTail:false};
function lisaStyle(kind: string){
  if(joinKinds.includes(kind))return joinDefaults;
  if(kind==='getis'||kind==='getisStar')return getisDefaults;
  if(kind==='localBi')return biDefaults;
  if(kind==='gearyLocal')return gearyDefaults;
  if(kind==='gearyMulti')return multiDefaults;
  return localMoranKinds.includes(kind)?uniDefaults:lisaDefaults;
}
const matchDisplay={background:'#ffffff',outlines:true,heatMap:false,heatAuto:true,heatRadius:0,heatUnit:'deg',coreField:'',heatTop:false,
  heatColor:'#286fb9',heatSingle:false,heatOpacity:20/255,heatOutline:false,heatStroke:'#52718d',
  meanCenters:false,meanBorder:'#ffffff',centroids:false,spanningTree:false,thiessen:false,treeWidth:'normal',treeColor:'#276f98',
  connections:true,neighbors:false,hideMap:false,lineColor:'#e31a1c',edgeWidth:'normal',
  highlight:'#162f45',selectedFill:'#ffc363',selectedOpacity:0,neighborColor:'#ffc363',shape:'rectangle',status:true};
const heatKeys=Object.keys(matchDisplay).filter(k=>k.startsWith('heat')||k==='coreField');
function mapHeatStyle(input: Options={}){
  const o: Options=Object.fromEntries(heatKeys.map(k=>[k,Object.hasOwn(input,k)?input[k]:matchDisplay[k as keyof typeof matchDisplay]]));
  if(!['heatMap','heatAuto','heatTop','heatSingle','heatOutline'].every(k=>typeof o[k]==='boolean')||
    !inRange(o.heatOpacity,0,1)||!finite(o.heatRadius)||o.heatRadius<0||
    typeof o.coreField!=='string'||o.coreField.length>1024||!oneOf(o.heatUnit,['m','km','deg'])||
    o.heatAuto&&(o.heatUnit!=='deg'||o.coreField!=='')||
    !['heatColor','heatStroke'].every(k=>typeof o[k]==='string'&&/^#[0-9a-f]{6}$/i.test(o[k])))return null;
  return o;
}
function mapShapeStyle(o: Options={}){
  const keys=['meanCenters','centroids','spanningTree','thiessen'];
  const settings=Object.fromEntries([...keys,'treeWidth','treeColor','meanBorder'].map(k=>[k,o[k]??matchDisplay[k as keyof typeof matchDisplay]]));
  if(keys.some(k=>typeof settings[k]!=='boolean')||!oneOf(settings.treeWidth,['light','normal','strong'])||
    !['treeColor','meanBorder'].every(k=>typeof settings[k]==='string'&&/^#[0-9a-f]{6}$/i.test(settings[k])))return null;
  return settings;
}
const matchDefaults={...matchDisplay,neighborCount:6,metric:'euclidean',epsg:4326,distance:'euclidean',matchTransform:'standardize',
  threshold:.001,matchPanel:'cardinality',matchPermutations:0,bonferroni:false,seed:lisaDefaults.seed,ranges:lisaDefaults.ranges};
const matchPanels=['cardinality','graphs','selection','field','gearyMulti'];
const matchOperators={eq:'=',le:'≤',ge:'≥',lt:'<',gt:'>'};
function matchOptions(fields: string[],input: Options){
  const o: Options=Object.fromEntries(Object.entries(matchDefaults).map(([k,d])=>[k,Object.hasOwn(input,k)?input[k]:d]));
  // The first preview only had a Geary comparison.
  if(!['outlines','connections','neighbors','hideMap','status','meanCenters','centroids','spanningTree','thiessen'].every(k=>typeof o[k]==='boolean')||!mapHeatStyle(o)||
     !isInteger(o.selectedOpacity)||o.selectedOpacity<0||o.selectedOpacity>100||
     !['background','treeColor','meanBorder','lineColor','highlight','selectedFill','neighborColor'].every(k=>typeof o[k]==='string'&&/^#[0-9a-f]{6}$/i.test(o[k]))||
     !oneOf(o.treeWidth,['light','normal','strong'])||!oneOf(o.edgeWidth,['light','normal','strong'])||!oneOf(o.shape,['rectangle','circle','line']))return null;
  if(o.matchPanel==='compare')o.matchPanel='gearyMulti';
  if(o.matchPanel==='selection'){
    const keys=input.matchKeys??[];
    if(!Array.isArray(keys)||keys.length>1000||new Set(keys).size!==keys.length||
      keys.some(k=>typeof k!=='string'||!k.length||k.length>1024))return null;
    o.matchKeys=keys.slice();
  }
  if(o.matchPanel==='field'){
    const {compareField,matchOperator='eq',matchValue=1}=input;
    if(typeof compareField!=='string'||!compareField||compareField.length>1024||
       typeof matchOperator!=='string'||!Object.hasOwn(matchOperators,matchOperator)||!finite(matchValue))return null;
    Object.assign(o,{compareField,matchOperator,matchValue});
  }
  if(!validGeography(o)||!fields.length||fields.length>32||new Set(fields).size!==fields.length||
     !oneOf(o.distance,['euclidean','manhattan'])||!oneOf(o.matchTransform,['raw','demean','standardize','mad','rangesd','range'])||
     !inRange(o.threshold,0,1)||!oneOf(o.matchPanel,matchPanels)||
     !oneOf(o.matchPermutations,[0,999,9999,99999])||typeof o.bonferroni!=='boolean'||
     !safeInteger(o.seed)||o.seed<0||!isInteger(o.ranges)||o.ranges<1||o.ranges>256)return null;
  if(o.matchPermutations&&(o.matchPanel!=='gearyMulti'||fields.length<2||o.distance!=='euclidean'||o.matchTransform!=='standardize'))return null;
  return o;
}
function matchPlan(fields: string[],o: Options){
  if(!isInteger(o.matchPermutations))throw Error('Invalid permutation count.');
  const geographic={k:o.neighborCount,metric:o.metric,epsg:o.epsg};
  return {match:{fields,geographic,distance:o.distance,transform:o.matchTransform},
    geary:o.matchPermutations?{fields,kind:'gearyMulti',knn:geographic,alpha:.01,permutations:o.matchPermutations,seed:o.seed,ranges:o.ranges}:null};
}
function lisaOptions(input: Options,kind: string,field?: string){
  const defaults=lisaStyle(kind);
  const o: Options=Object.fromEntries(Object.entries(defaults).map(([k,d])=>[k,Object.hasOwn(input,k)?input[k]:d]));
  if(oneOf(kind,['gearyLocal','getis','getisStar'])&&o.scatter)return null;
  if(joinKinds.includes(kind)&&(o.cluster||o.scatter||!o.significance||typeof o.upperTail!=='boolean'||(input.compareKind&&input.compareKind!=='none')))return null;
  if('rowStandardized' in o&&typeof o.rowStandardized!=='boolean')return null;
  if(kind==='medianLocal'){
    o.separateMedians=input.separateMedians??false;
    if(typeof o.separateMedians!=='boolean')return null;
  }
  if(typeof o.weights!=='string'||o.weights.length>1024||
    !safeInteger(o.seed)||o.seed<0||!isInteger(o.ranges)||o.ranges<1||o.ranges>256||
    !isInteger(o.permutations)||o.permutations<9||o.permutations>99999||
    !finite(o.threshold)||o.threshold<=0||o.threshold>1||
    !oneOf(o.correction,['alpha','fdr','bonferroni'])||!oneOf(o.shape,['rectangle','circle','line'])||
    !['cluster','significance','scatter','status'].every(k=>typeof o[k]==='boolean')||
    !(o.cluster||o.significance||o.scatter))return null;
  for(const [field,m,k] of [['horizontalField','hm','hk'],['verticalField','vm','vk']] as const){
    const name=input[field]===undefined?'':input[field];
    if(typeof name!=='string'||name.length>1024)return null;
    if(!name){
      if(m in input||k in input)return null;
      continue;
    }
    const method=input[m]===undefined?'geoquantile':input[m],bins=input[k]===undefined?3:input[k];
    if(typeof method!=='string'||!(Object.hasOwn(lisaMethods,method)||/^custom:.{1,128}$/.test(method))||!isInteger(bins)||!lisaBins.includes(bins))return null;
    o[field]=name;o[m]=method;
    o[k]=lisaBinsByMethod(method)||method.startsWith('custom:')?bins:oneOf(method,['none','unique'])?2:6;
  }
  if('axisDigits' in input){
    if(!(o.horizontalField||o.verticalField)||!isInteger(input.axisDigits)||input.axisDigits<0||input.axisDigits>9)return null;
    o.axisDigits=input.axisDigits;
  }
  for(const [key,allowed] of [['sync',timedLisaKinds.includes(kind)],['syncSecond',kind==='localBi'],['syncX',o.horizontalField],['syncY',o.verticalField]] as const){
    if(key in input){
      if(typeof input[key]!=='boolean'||!allowed)return null;
      o[key]=input[key];
    }
  }
  if('conditionalWindow' in input){
    if(typeof input.conditionalWindow!=='boolean'||!(o.horizontalField||o.verticalField)||joinKinds.includes(kind))return null;
    if(input.conditionalWindow)o.conditionalWindow=true;
  }
  const {compareKind='none',compareField=field,compareMap='cluster',medianAxes='legacy',compareStandard=true}=input;
  const getis=oneOf(compareKind,['getis','getisStar']);
  if(oneOf(compareKind,['diffLocal','ebLocal'])){
    const {compareSecond}=input;
    if(typeof compareSecond!=='string'||!compareSecond||compareSecond.length>1024||compareSecond===compareField)return null;
    o.compareSecond=compareSecond;
  }else if('compareSecond' in input)return null;
  if(compareKind==='reverse'){
    if(kind!=='localBi'||'compareField' in input||!oneOf(compareMap,['cluster','significance']))return null;
    Object.assign(o,{compareKind,compareMap});
  }else if(compareKind!=='none'){
    if(typeof compareKind!=='string'||!Object.hasOwn(lisaComparisons,compareKind)||
      typeof compareField!=='string'||!compareField||compareField.length>1024||
      (kind==='lisa26'&&compareKind==='lisa26'&&compareField===field)||!oneOf(compareMap,['cluster','significance'])||
      !oneOf(medianAxes,['legacy','separate'])||typeof compareStandard!=='boolean')return null;
    Object.assign(o,{compareKind,compareField,compareMap});
    if(getis)o.compareStandard=compareStandard;
    if(compareKind==='medianLocal')o.medianAxes=medianAxes;
  }else if('compareField' in input||'compareMap' in input)return null;
  if(!getis&&'compareStandard' in input||compareKind!=='medianLocal'&&'medianAxes' in input)return null;
  if(o.weights==='@knn'){
    const {neighborCount,metric,epsg}=input;
    if(!validGeography(input))return null;
    Object.assign(o,{neighborCount,metric,epsg});
  }
  for(const k of ['clusterColors','significanceColors'] as const){
    if(!Array.isArray(o[k])||o[k].length!==defaults[k].length||
      !o[k].every(c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c)))return null;
    o[k]=o[k].slice();
  }
  return o;
}

export {localFields,localMaps,timedLisaKinds,lisaComparisons,lisaMethods,lisaBins,lisaBinsByMethod,lisaDefaults,localMoranKinds,quantileKinds,joinKinds,quantileOptions,lisaStyle,matchDisplay,heatKeys,mapHeatStyle,mapShapeStyle,matchDefaults,matchPanels,matchOperators,matchOptions,matchPlan,lisaOptions};
