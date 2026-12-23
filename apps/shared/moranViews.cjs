// Recipes contain inputs to the shared Moran calculation, never arrays of simulated values.
const moranKinds=['moran','moranBi','moranDiff','moranEB'];
const scatterKinds={lisa26:'moran',localBi:'moranBi',diffLocal:'moranDiff',ebLocal:'moranEB'};
function scatterRecipe(kind,fields,options){
  if(!Object.hasOwn(scatterKinds,kind))return null;
  const {weights,neighborCount,metric,epsg}=options;
  return {kind:scatterKinds[kind],fields,options:{weights,axisDigits:2,
    ...(weights==='@knn'?{neighborCount,metric,epsg}:{})}};
}
function scatterOnly(view){
  const o=view?.options;
  return o?.scatter&&!o.cluster&&!o.significance&&!o.compareKind&&!o.horizontalField&&!o.verticalField?
    scatterRecipe(view.kind,view.fields,o):null;
}
function validGeography({neighborCount,metric,epsg}){
  return Number.isInteger(neighborCount)&&neighborCount>=1&&['euclidean','mi','km'].includes(metric)&&
    Number.isInteger(epsg)&&epsg>=1&&epsg<=999999;
}
const moranDefaults={linear:true,lowess:false,span:.2,iterations:5,delta:.02,origin:true,fixed:true,
  regimes:false,dynamic:true,shape:'rectangle',digits:3,axisDigits:1,status:true,weights:''};
const moranArgs=[...Object.keys(moranDefaults),'sync','syncSecond','point','line','background','permutations','seed','neighborCount','metric','epsg'];
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
function invalidDisplay(o){
  return ['linear','lowess','origin','fixed','regimes','dynamic','status'].some(key=>typeof o[key]!=='boolean')||
    ['line','point','background'].some(key=>key in o&&(typeof o[key]!=='string'||!/^#[a-f0-9]{6}$/i.test(o[key])))||
    !['rectangle','circle','line'].includes(o.shape)||!integer(o.iterations,0,10)||!integer(o.digits,0,10)||
    !integer(o.axisDigits,0,8)||[o.span,o.delta].some(v=>!Number.isFinite(v)||v<.01||v>1);
}
// A linked plot owns its presentation. Fields, period and weights come from the LISA source.
const displayKeys=[...Object.keys(moranDefaults).filter(key=>key!=='weights'),'line','point','background'];
function scatterStyle(options){
  if(!options||typeof options!=='object'||Array.isArray(options)||
     Object.keys(options).some(key=>!displayKeys.includes(key))||invalidDisplay({...moranDefaults,...options}))return null;
  return {...options};
}
function linkedDisplay(peer){
  if(!peer.output?.moran)return {};
  const options=peer.plotOptions??peer.output.moran.options;
  const scatterStyle=Object.fromEntries(displayKeys.filter(k=>options[k]!==undefined).map(k=>[k,options[k]]));
  return {scatterStyle};
}
function scatterOutput(model,style){
  if(!model.moran||!style)return model;
  const moran=model.moran;
  return {...model,moran:{...moran,options:{...moran.options,...style}}};
}
function updateScatter(peer,version,style){
  if(!peer?.ready||peer.role!=='localScatter'||!peer.output?.moran||(peer.version??0)!==version)
    throw Error('Choose a ready linked Moran scatter plot.');
  const options={...peer.plotOptions,...style};
  peer.output={...peer.output,moran:{...peer.output.moran,options}};
  peer.version=version+1;
  peer.ready=false;
  peer.summary=peer.members=peer.plotOptions=undefined;
}
function moranOptions(kind,fields,options){
  if(fields.length!==(kind==='moran'?1:2)||new Set(fields).size!==fields.length)return null;
  const o={...moranDefaults};
  for(const key of moranArgs)if(options[key]!==undefined)o[key]=options[key];
  if('sync' in o&&(kind==='moranDiff'||typeof o.sync!=='boolean')||
     'syncSecond' in o&&(!['moranBi','moranEB'].includes(kind)||typeof o.syncSecond!=='boolean'))return null;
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
function validMoranTime(kind,fields,time){
  return !['moranDiff','diffLocal'].includes(kind)||!!time?.groups?.some(g=>fields.every(f=>g.fields.includes(f)));
}
function moranRequest(o,params){
  const {weights:name,neighborCount:k,metric,epsg}=o;
  return {model:'weights22',options:name==='@knn'?
    {action:'moran',name:'',params:{...params,knn:{k,metric,epsg}}}:{action:'moran',name,params}};
}
function moranSpec({kind,fields,options:o},selected=[],random=false){
  const {lowess,span,iterations,delta,dynamic,seed=123456789,permutations}=o;
  return moranRequest(o,{kind,fields,lowess,span,iterations,delta,dynamic,
    selected:o.regimes?Array.from(selected):[],...(random&&permutations?{seed,permutations}:{})});
}
const moranOutputs=['standardized','lag','derived'];
function moranColumns({z,lag,derived},names,outputs,existing){
  const columns={standardized:z,lag,derived};
  // Legacy requests pair two or three names with the leading outputs.
  const keys=outputs??moranOutputs.slice(0,names.length);
  if(!names.length||(!outputs&&names.length<2)||keys.length!==names.length||new Set(keys).size!==keys.length)
    throw Error('Provide one field per distinct Moran output');
  const used=new Set(existing.map(field=>field.toLowerCase()));
  return keys.map((key,i)=>{
    const field=names[i].trim();
    if(!field||used.has(field.toLowerCase())||!moranOutputs.includes(key)||!columns[key])
      throw Error('Choose distinct new fields for available results');
    used.add(field.toLowerCase());
    return {field,values:columns[key]};
  });
}
module.exports={scatterStyle,linkedDisplay,scatterOutput,updateScatter,scatterKinds,scatterRecipe,scatterOnly,validGeography,moranRequest,moranOutputs,moranColumns,moranKinds,moranDefaults,moranArgs,moranOptions,moranSpec,validMoranTime};
