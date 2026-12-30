import {finite,integerIn as integer,isInteger,isRecord,isStringList,oneOf} from './guards.ts';
type Settings = Record<string,unknown>;
type Peer = {
  ready?: boolean;role?: string;version?: number;
  output?: (Settings & {moran?: Settings})|undefined;
  summary?: Settings|undefined;members?: Settings|undefined;plotOptions?: Settings|undefined;
};
// Recipes contain inputs to the shared Moran calculation, never arrays of simulated values.
const moranKinds=['moran','moranBi','moranDiff','moranEB'];
const scatterKinds={lisa26:'moran',localBi:'moranBi',diffLocal:'moranDiff',ebLocal:'moranEB'};
function scatterRecipe(kind: string,fields: string[],options: Settings){
  if(!Object.hasOwn(scatterKinds,kind))return null;
  const {weights,neighborCount,metric,epsg}=options;
  if(typeof weights!=='string')return null;
  return {kind:scatterKinds[kind as keyof typeof scatterKinds],fields,options:{weights,axisDigits:2,
    ...(weights==='@knn'?{neighborCount,metric,epsg}:{})}};
}
function scatterOnly(view: unknown){
  if(!isRecord(view)||typeof view.kind!=='string'||!isStringList(view.fields)||!isRecord(view.options))return null;
  const o=view.options;
  return o?.scatter&&!o.cluster&&!o.significance&&!o.compareKind&&!o.horizontalField&&!o.verticalField?
    scatterRecipe(view.kind,view.fields,o):null;
}
function validGeography({neighborCount,metric,epsg}: Settings){
  return isInteger(neighborCount)&&neighborCount>=1&&oneOf(metric,['euclidean','mi','km'])&&
    isInteger(epsg)&&epsg>=1&&epsg<=999999;
}
const moranDefaults={linear:true,lowess:false,span:.2,iterations:5,delta:.02,origin:true,fixed:true,
  regimes:false,dynamic:true,shape:'rectangle',digits:3,axisDigits:1,status:true,weights:''};
const moranArgs=[...Object.keys(moranDefaults),'sync','syncSecond','point','line','background','permutations','seed','neighborCount','metric','epsg'];
function invalidDisplay(o: Settings){
  return ['linear','lowess','origin','fixed','regimes','dynamic','status'].some(key=>typeof o[key]!=='boolean')||
    ['line','point','background'].some(key=>key in o&&(typeof o[key]!=='string'||!/^#[a-f0-9]{6}$/i.test(o[key])))||
    !oneOf(o.shape,['rectangle','circle','line'])||!integer(o.iterations,0,10)||!integer(o.digits,0,10)||
    !integer(o.axisDigits,0,8)||[o.span,o.delta].some(v=>!finite(v)||v<.01||v>1);
}
// A linked plot owns its presentation. Fields, period and weights come from the LISA source.
const displayKeys=[...Object.keys(moranDefaults).filter(key=>key!=='weights'),'line','point','background'];
function scatterStyle(options: unknown){
  if(!isRecord(options)||
     Object.keys(options).some(key=>!displayKeys.includes(key))||invalidDisplay({...moranDefaults,...options}))return null;
  return {...options};
}
function linkedDisplay(peer: Peer){
  if(!peer.output?.moran)return {};
  const options=peer.plotOptions??peer.output.moran.options;
  if(!isRecord(options))return {};
  const scatterStyle=Object.fromEntries(displayKeys.filter(k=>options[k]!==undefined).map(k=>[k,options[k]]));
  return {scatterStyle};
}
function scatterOutput<T extends Settings>(model: T,style?: Settings){
  if(!isRecord(model.moran)||!style)return model;
  const moran=model.moran;
  return {...model,moran:{...moran,options:{...(isRecord(moran.options)?moran.options:{}),...style}}};
}
function updateScatter(peer: Peer|undefined,version: number,style: Settings){
  if(!peer?.ready||peer.role!=='localScatter'||!peer.output?.moran||(peer.version??0)!==version)
    throw Error('Choose a ready linked Moran scatter plot.');
  const options={...peer.plotOptions,...style};
  peer.output={...peer.output,moran:{...peer.output.moran,options}};
  peer.version=version+1;
  peer.ready=false;
  peer.summary=peer.members=peer.plotOptions=undefined;
}
function moranOptions(kind: string,fields: string[],options: unknown){
  if(!isRecord(options))return null;
  if(fields.length!==(kind==='moran'?1:2)||new Set(fields).size!==fields.length)return null;
  const o: Settings={...moranDefaults};
  for(const key of moranArgs)if(options[key]!==undefined)o[key]=options[key];
  if('sync' in o&&(kind==='moranDiff'||typeof o.sync!=='boolean')||
     'syncSecond' in o&&(!oneOf(kind,['moranBi','moranEB'])||typeof o.syncSecond!=='boolean'))return null;
  if(o.weights==='@knn'){
    if(!validGeography(o))return null;
  }else{
    delete o.neighborCount;delete o.metric;delete o.epsg;
  }
  if(invalidDisplay(o)||
    typeof o.weights!=='string'||o.weights.length>1024||
    'seed' in o&&!integer(o.seed,0,Number.MAX_SAFE_INTEGER)||'permutations' in o&&!integer(o.permutations,9,99999))return null;
  return o;
}
function validMoranTime(kind: string,fields: string[],time?: {groups?: {fields: (string|null)[]}[]}|null){
  return !oneOf(kind,['moranDiff','diffLocal'])||!!time?.groups?.some(g=>fields.every(f=>g.fields.includes(f)));
}
function moranRequest<T extends Settings>(o: Settings,params: T){
  const {weights:name,neighborCount:k,metric,epsg}=o;
  return {model:'weights22',options:name==='@knn'?
    {action:'moran',name:'',params:{...params,knn:{k,metric,epsg}}}:{action:'moran',name,params}};
}
function moranSpec({kind,fields,options:o}: {kind: string;fields: string[];options: Settings},selected: ArrayLike<number>=[],random=false){
  const {lowess,span,iterations,delta,dynamic,seed=123456789,permutations}=o;
  return moranRequest(o,{kind,fields,lowess,span,iterations,delta,dynamic,
    selected:o.regimes?Array.from(selected):[],...(random&&permutations?{seed,permutations}:{})});
}
const moranOutputs=['standardized','lag','derived'];
function moranColumns({z,lag,derived}: {z: number[];lag: number[];derived?: number[]|undefined},names: string[],outputs: string[]|undefined,existing: string[]){
  const columns: Record<string,number[]|undefined>={standardized:z,lag,derived};
  // Legacy requests pair two or three names with the leading outputs.
  const keys=outputs??moranOutputs.slice(0,names.length);
  if(!names.length||(!outputs&&names.length<2)||keys.length!==names.length||new Set(keys).size!==keys.length)
    throw Error('Provide one field per distinct Moran output');
  const used=new Set(existing.map(field=>field.toLowerCase()));
  return keys.map((key,i)=>{
    const field=names[i]?.trim();
    if(!field||used.has(field.toLowerCase())||!moranOutputs.includes(key)||!columns[key])
      throw Error('Choose distinct new fields for available results');
    used.add(field.toLowerCase());
    return {field,values:columns[key]};
  });
}
export {scatterStyle,linkedDisplay,scatterOutput,updateScatter,scatterKinds,scatterRecipe,scatterOnly,validGeography,moranRequest,moranOutputs,moranColumns,moranKinds,moranDefaults,moranArgs,moranOptions,moranSpec,validMoranTime};
