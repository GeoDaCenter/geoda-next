// Shared allow-list for project input, Desktop MCP and WebMCP. The model
// and operation are fixed here, never read from project-supplied JSON.
import advanced from './advanced.json' with {type:'json'};
import extensions from './extensions.json' with {type:'json'};
import categories from './category-labels.json' with {type:'json'};
import {isRecord,isShape,oneOf,finite,isList,isStringList} from './guards.ts';
type Settings = Record<string,unknown>;
type Check = (value: unknown)=>boolean;
type Checks = Record<string,Check>;
import {spectralModeOptions} from './spectralOptions.ts';
const pam=extensions.pam.options;
const rateKinds=['rate','risk','eb','spatialrate','spatialeb'];
import {indicatorSpec,indicatorOptions,indicatorFields} from './indicatorViews.ts';
const methods=['validity22','match22','maxp','azp','pca','mds','pam','tsne','spectral',...rateKinds];
const themes=[...Object.keys(categories),'quantile'];
const mdsDefaults={algorithm:'classic',distance:'euclidean',dimensions:2,transform:'z',power:false,neighbors:6,ties:'first',iterations:1000,epsilon:1e-6};
const maxp=extensions.maxp.options;
const rateDefaults=Object.fromEntries(rateKinds.map(k=>[k,{classification:'geoquantile',scale:1,classes:k==='risk'?6:4,
  ...(['spatialeb','spatialrate'].includes(k)?{weightsName:''}:{})}]));
const defaults={
  validity22:{k:12,weights:'queen',targetIndicator:'',additional:[],epsg:3857,inspectConnectivity:false,mapIndex:0},
  match22:{k:12,weights:'queen'},
  maxp:{...maxp,iterations:1,starts:99,seed:123456789,minSize:1,serialSa:false,inspectGrowth:false},
  azp:{...advanced.azp.options,iterations:1,seed:123456789,initialSchc:false,serialSa:false,searchTrace:false},
  pca:{solver:'SVD',transform:'z'},
  mds:{...mdsDefaults,localFit:false,inspectFit:false},
  pam:{...pam,method:'pam',centroid:0,distance:'manhattan',initialization:'lab',seed:123456789},
  tsne:{...advanced.tsne.options,iterations:5000,perplexity:30,seed:123456789,localFit:false,legacyVp:false},
  spectral:{...advanced.spectral.options},
  ...rateDefaults
};
const number=(lo: number,hi: number)=>(v: unknown): v is number=>finite(v)&&v>=lo&&v<=hi;
const integer=(lo: number,hi: number)=>(v: unknown): v is number=>Number.isInteger(v)&&number(lo,hi)(v);
const one=(...items: (string|number)[]): Check=>v=>items.some(item=>v===item);
const enums: Checks={
  solver:one('SVD','Eigen'),algorithm:one('classic','smacof'),distance:one('euclidean','manhattan'),
  ties:one('first','last'),init:one('kmeans++','random'),initialization:one('build','lab'),
  centroid:one(0,3435,32616,3857),method:one('pam','clara','clarans','classic'),fastSwap:one('on','off'),
  affinity:one('knn','mutual','gaussian'),classification:v=>typeof v==='string'&&themes.includes(v)||typeof v==='string'&&/^custom:.{1,128}$/.test(v),
  weightsName:v=>typeof v==='string'&&v.length<=1024,
  k:integer(2,20),starts:integer(1,1000),iterations:integer(1,10000),dimensions:integer(2,3),
  neighbors:integer(1,1000),epsilon:number(0,1e6),seed:integer(0,2147483647),perplexity:number(1,1000),
  theta:number(0,1),learningRate:number(.000001,1e6),momentum:number(0,1),finalMomentum:number(0,1),
  switch:integer(0,10000),sigma:number(.000001,1e9),classes:integer(1,10),scale:number(.00000001,1e12)
};
const field: Check=v=>typeof v==='string'&&v.length<=1024;
const zoneChecks: Checks={k:integer(2,128),search:one('azp','sa','tabu'),weights:one('queen','rook','active'),
  starts:integer(1,100),seed:integer(0,4294967295),iterations:integer(1,1000),tabu:integer(1,1000),
  cooling:v=>finite(v)&&v>0&&v<1,minSize:integer(1,100000),maxSize:integer(0,100000),
  initialField:field,boundField:field,upperField:field,bound:number(0,Number.MAX_VALUE),upperBound:number(0,Number.MAX_VALUE)};
function analysisOptions(kind: string,fields: string[],options: unknown): Settings|null{
  if(!isRecord(options)||!Object.hasOwn(defaults,kind))return null;
  if(kind==='match22'||kind==='validity22')return indicatorOptions(kind,fields,options);
  const embedding=['pca','mds','tsne'].includes(kind);
  if(fields.length>128||new Set(fields).size!==fields.length||
    (rateKinds.includes(kind)?fields.length!==2:fields.length<(embedding?2:kind==='pam'&&options.centroid?0:1)))return null;
  const o: Settings={...defaults[kind as keyof typeof defaults]};
  for(const name of Object.keys(o)){
    const value=Object.hasOwn(options,name)?options[name]:o[name];
    const check: Check=kind==='maxp'&&name==='starts'?integer(1,9999):(kind==='azp'||kind==='maxp')&&zoneChecks[name]?zoneChecks[name]!:['tsne','pam','spectral'].includes(kind)&&name==='seed'?integer(0,4294967295):name==='transform'?(kind==='pca'||kind==='mds'?one('z','center','raw','mad','adjust','range'):one('raw','zscore','mad','range','adjust','demean')):
      enums[name]??(v=>typeof v==='boolean');
    if(!check(value))return null;
    o[name]=value;
  }
  if(kind==='azp'||kind==='maxp'){
    if(!finite(o.minSize)||!finite(o.bound)||!finite(o.iterations)||!finite(o.starts)||!finite(o.maxSize)||
       kind==='azp'&&!finite(o.k))return null;
    if(kind==='maxp'&&o.minSize<=1&&o.bound<=0)return null;
    if(fields.length>32||o.search==='tabu'&&o.iterations<2||o.serialSa&&o.search!=='sa'||
      o.initialSchc&&(o.initialField||!finite(o.k)||o.k>20)||o.starts>1&&(o.initialSchc||o.initialField)||
      o.bound&&!o.boundField||o.upperBound&&!o.upperField||o.maxSize&&o.minSize>o.maxSize)return null;
    if(isShape(options.shape))o.shape=options.shape;
    if(typeof options.background==='string'&&/^#[a-f0-9]{6}$/i.test(options.background))o.background=options.background;
    return o;
  }
  if(kind==='mds'&&(!finite(o.dimensions)||o.dimensions>fields.length||o.algorithm==='classic'&&o.distance!=='euclidean'))return null;
  if(kind==='pam'){
    if(o.centroid&&fields.length)return null;
    if(o.method==='clara'||o.method==='clarans'){
      if(!integer(1,1000)(options.samples)||!number(.000001,1000000)(options.sampling))return null;
      Object.assign(o,{samples:options.samples,sampling:options.sampling,keepMedoids:options.keepMedoids===true});
    }
    if(o.method==='classic'){
      const a=options.seedRows||[];
      if(!Array.isArray(a)||a.length&&a.length!==o.k||new Set(a).size!==a.length||!a.every(integer(0,999)))return null;
      o.seedRows=a;
    }
  }
  // Store a snapshot with the output so renaming or editing a scheme
  // elsewhere cannot silently change the meaning of saved rate classes.
  if(rateKinds.includes(kind)&&typeof o.classification==='string'&&o.classification.startsWith('custom:')){
    const d=options.definition;
    const valid=(s: unknown): s is string=>typeof s==='string'&&s.length>0&&s.trim()===s&&new TextEncoder().encode(s).length<=128&&!/[\x00-\x1f\x7f-\x9f]/.test(s);
    if(kind==='risk'||!isRecord(d)||!valid(d.title)||o.classification!=='custom:'+d.title||
      !isList(d.breaks)||d.breaks.length>9||!d.breaks.every(finite)||!d.breaks.every((v,i,list)=>!i||v>list[i-1]!)||
      !isStringList(d.colors)||d.colors.length!==d.breaks.length+1||!d.colors.every(c=>typeof c==='string'&&/^#[0-9a-f]{6}$/i.test(c))||
      d.labels!=null&&(!isStringList(d.labels)||d.labels.length!==d.colors.length||!d.labels.every(valid))||
      !oneOf(d.boundary??'mixed',['mixed','lower','upper']))return null;
    o.classes=d.colors.length;
    o.definition={title:d.title,breaks:d.breaks,colors:d.colors,labels:d.labels??null,boundary:d.boundary??'mixed'};
  }
  if(rateKinds.includes(kind)&&o.classification==='geojenks'&&kind!=='risk'){
    if(!one('classic','exact')(options.naturalBreaks??'exact'))return null;
    o.naturalBreaks=options.naturalBreaks??'exact';
  }
  if(rateKinds.includes(kind)&&options.syncFields!==undefined){
    const flags=options.syncFields;
    if(!Array.isArray(flags)||flags.length!==2||flags.some(flag=>typeof flag!=='boolean'))return null;
    o.syncFields=flags.slice();
  }
  if(rateKinds.includes(kind)&&options.referenceRate){
    const id=options.referenceRate;
    const spatial=kind==='spatialrate'||kind==='spatialeb';
    if(kind==='rate'||typeof id!=='string'||id.length>1032||
      !(id==='rate'||spatial&&(id==='eb'||id==='queen'&&o.weightsName||
        id.startsWith('weights:')&&id.length>8&&id.slice(8)!==o.weightsName)))return null;
    o.referenceRate=id;
  }
  if(kind==='risk')Object.assign(o,{classes:6,scale:1});
  if(rateKinds.includes(kind)&&oneOf(o.classification,['box15','box30','percentile','stddev','unique']))
    o.classes=o.classification==='unique'?5:6;
  if(kind==='pca'||kind==='mds'){
    const axes=options.axes??[0,1];
    if(!Array.isArray(axes)||axes.length!==2||axes[0]===axes[1]||!axes.every(integer(0,(finite(o.dimensions)?o.dimensions:fields.length)-1)))return null;
    o.axes=axes;
    if(kind==='pca')o.reverse=options.reverse===true;
    if(kind==='mds'){
      if(o.algorithm==='smacof'&&o.power||!finite(o.epsilon)||o.epsilon<=0)return null;
      const angles=options.angles??[0,0];
      if(!Array.isArray(angles)||angles.length!==2||!angles.every(number(-360,360)))return null;
      o.angles=angles;
    }
  }
  if(kind==='spectral'){
    if(!integer(0,512)(options.graphRow??0)||!one('standard','full','single')(options.modeSolver??'standard'))return null;
    if(options.graphRow)o.graphRow=options.graphRow;
    if(options.modeSolver&&options.modeSolver!=='standard'){
      if(o.affinity==='gaussian')return null;
      o.modeSolver=options.modeSolver;
    }
  }
  if(['mds','tsne','pam','spectral'].includes(kind)){
    const hex: Check=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
    const checks: Checks={...(['mds','tsne'].includes(kind)?{
      standard:v=>typeof v==='boolean',status:v=>typeof v==='boolean',axisFixed:v=>typeof v==='boolean',displayFixed:v=>typeof v==='boolean'}:{}),
      shape:one('rectangle','circle','line'),background:hex,point:hex,
      colorField:v=>typeof v==='string'&&v.length<=1024,axisDigits:integer(0,9),displayDigits:integer(0,9),
      origin:v=>typeof v==='boolean',fixed:v=>typeof v==='boolean',showStats:v=>typeof v==='boolean'};
    for(const [key,test] of Object.entries(checks)){
      if(options[key]===undefined)continue;
      if(!test(options[key]))return null;
      o[key]=options[key];
    }
  }
  const iterations=finite(o.iterations)?o.iterations:0;
  let last=iterations;
  if(kind==='tsne'&&options.stopIteration!==undefined){
    if(!integer(1,iterations)(options.stopIteration))return null;
    if(options.stopIteration<iterations)o.stopIteration=last=options.stopIteration;
  }
  if(kind==='tsne'&&options.captureIteration!==undefined){
    if(!integer(1,last)(options.captureIteration))return null;
    o.captureIteration=options.captureIteration;
  }
  if((kind==='mds'||kind==='tsne')&&options.axisNames!==undefined){
    const names=options.axisNames;
    if(!Array.isArray(names)||names.length!==(kind==='tsne'?2:o.dimensions)||
      !names.every(name=>typeof name==='string'&&name.length<=129))return null;
    if(kind==='tsne'){
      if(!integer(1,last)(options.axisIteration))return null;
      o.axisIteration=options.axisIteration;
    }
    o.axisNames=names.slice();
  }
  return o;
}
function splitAnalysis(kind: string,o: Settings){
  const base=kind==='maxp'?maxp:kind==='pam'?pam:advanced[kind as keyof typeof advanced]?.options;
  const params: Record<string,string|number>={};
  const keys=base?Object.keys(base):rateKinds.includes(kind)?['scale','classes']:[];
  for(const key of keys){
    const value=o[key];
    if(typeof value!=='string'&&!finite(value))throw Error('Invalid saved analysis parameter: '+key);
    params[key]=value;
  }
  const settings=Object.fromEntries(Object.entries(o).filter(([k])=>!Object.hasOwn(params,k)&&!['angles','axes','reverse'].includes(k)));
  return {params,settings};
}
export function mdsSettings(settings: Settings){
  const values={...mdsDefaults};
  for(const key of Object.keys(mdsDefaults) as (keyof typeof mdsDefaults)[]){
    const value=settings[key];
    if(typeof value!==typeof mdsDefaults[key])throw Error('Invalid MDS parameter: '+key);
    Object.assign(values,{[key]:value});
  }
  return {...values,localFit:settings.localFit===true,inspectFit:settings.inspectFit===true};
}
function analysisSpec({kind,fields:x,options:o}: {kind: string;fields: string[];options: Settings}){
  if(kind==='match22'||kind==='validity22'){
    const options=indicatorOptions(kind,x,o);
    if(!options)throw Error('Invalid cluster indicators.');
    return indicatorSpec({kind,fields:x,options});
  }
  const {params,settings}=splitAnalysis(kind,o);
  if(kind==='maxp')return {model:'cluster_tool',method:kind,x,options:{...params,statistics:true,inspectGrowth:o.inspectGrowth,serialSa:o.serialSa}};
  if(kind==='azp')return {model:'cluster_tool',method:kind,x,options:{...params,statistics:true,
    initialSchc:o.initialSchc,serialSa:o.serialSa,searchTrace:o.searchTrace}};
  if(rateKinds.includes(kind)){
    const {weightsName,referenceRate,mapGraph,syncFields,...options}=o;
    if(weightsName)return {model:'weights22',options:{action:'transform',name:weightsName,params:{...options,op:kind,x:x[0],y:x[1]}}};
    return {model:'spatial_tool',method:kind,x,options};
  }
  if(kind==='mds'){
    return {model:'cluster_tool',method:kind,x,options:mdsSettings(settings)};
  }
  let options=settings;
  if(kind==='tsne'){
    const {legacyVp,localFit,captureIteration,stopIteration}=settings;
    options={...params,trace:true,legacyVp,localFit,...(stopIteration?{stopIteration}:{}),...(captureIteration?{captureIteration}:{})};
  }
  if(kind==='spectral')options={...params,statistics:true,...spectralModeOptions(typeof settings.modeSolver==='string'?settings.modeSolver:undefined,params.affinity),
    ...(finite(settings.graphRow)&&settings.graphRow?{inspect:settings.graphRow-1}:{})};
  if(kind==='pam'){
    const {method,initialization,centroid,seed,samples,sampling,keepMedoids,seedRows}=settings;
    options={...params,...(centroid?{centroid}:{}),...(method==='classic'?{explain:true,seedRows,fastSwap:'off'}:{}),
      ...(method!=='clarans'?{initialization}:{}),...(initialization==='lab'?{seed}:{}),
      ...(oneOf(method,['clara','clarans'])?{method,samples,sampling,seed}:{}),...(method==='clara'?{keepMedoids}:{})};
  }
  return {model:'cluster_tool',method:kind,x,options};
}
function snePerplexity(n: number){
  return Math.min(defaults.tsne.perplexity,Math.floor((n-1)/3));
}
function autoAnalysis(kind: string,options: Settings,n: number){
  const {k,starts,iterations,axes,graphRow=0,samples=1,neighbors,minSize}=options;
  if(kind==='validity22'||kind==='match22'){
    const {originIndicator,targetIndicator,additional=[]}=options;
    if(typeof originIndicator!=='string'||typeof targetIndicator!=='string'||!isStringList(additional))return false;
    const count=kind==='match22'?2:1+Number(!!targetIndicator)+additional.length;
    return n>=2&&(indicatorFields({originIndicator,targetIndicator,additional}).length===count||finite(k)&&k<=n);
  }
  if(kind==='maxp')return n>=3&&finite(minSize)&&minSize<=n&&finite(starts)&&starts*n<=10000000;
  if(kind==='azp')return n>=3&&finite(k)&&k<n&&finite(minSize)&&minSize*k<=n;
  if(finite(k)&&k>n||isList(axes)&&axes.some(i=>!finite(i)||i>=n))return false;
  if(kind==='mds'&&options.algorithm==='smacof')return n<=512&&finite(iterations)&&n*(n-1)/2*iterations<=200000000;
  if(kind==='tsne')return finite(iterations)&&iterations<=5000;
  if(kind==='pam')return finite(iterations)&&iterations<=1000&&finite(samples)&&samples<=50;
  if(kind==='spectral')return finite(starts)&&starts<=200&&finite(iterations)&&iterations<=1000&&
    (options.affinity==='gaussian'||finite(neighbors)&&neighbors<n)&&
    ((!options.modeSolver&&!graphRow)||(n<=512&&finite(graphRow)&&graphRow<=n));
  return true;
}
function samplingDefaults(method: string,n: number,k: number){
  return method==='clara'?{method,samples:n<=100?5:10,sampling:Math.min(n,n<=100?40+2*k:80+4*k),keepMedoids:true}:
         method==='clarans'?{method,samples:2,sampling:.025}:{method};
}
export {rateDefaults,snePerplexity,samplingDefaults,themes,methods,rateKinds,defaults,mdsDefaults,analysisOptions,analysisSpec,splitAnalysis,autoAnalysis};
