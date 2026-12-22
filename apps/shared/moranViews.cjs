// Recipes contain inputs to the shared Moran calculation, never arrays of simulated values.
const moranKinds=['moran','moranBi','moranDiff','moranEB'];
const moranDefaults={linear:true,lowess:false,span:.2,iterations:5,delta:.02,origin:true,fixed:true,
  regimes:false,dynamic:true,shape:'rectangle',digits:4,axisDigits:1,status:true,weights:''};
const moranArgs=[...Object.keys(moranDefaults),'point','line','background','permutations','seed'];
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
function moranOptions(kind,fields,options){
  if(fields.length!==(kind==='moran'?1:2)||new Set(fields).size!==fields.length)return null;
  const o={...moranDefaults};
  for(const key of moranArgs)if(options[key]!==undefined)o[key]=options[key];
  if(['linear','lowess','origin','fixed','regimes','dynamic','status'].some(key=>typeof o[key]!=='boolean')||
    ['line','point','background'].some(key=>key in o&&(typeof o[key]!=='string'||!/^#[a-f0-9]{6}$/i.test(o[key])))||
    !['rectangle','circle','line'].includes(o.shape)||!integer(o.iterations,0,10)||!integer(o.digits,0,10)||
    !integer(o.axisDigits,0,8)||[o.span,o.delta].some(v=>!Number.isFinite(v)||v<.01||v>1)||
    typeof o.weights!=='string'||o.weights.length>1024||
    'seed' in o&&!integer(o.seed,0,Number.MAX_SAFE_INTEGER)||'permutations' in o&&!integer(o.permutations,9,99999))return null;
  return o;
}
function validMoranTime(kind,fields,time){
  return !['moranDiff','diffLocal'].includes(kind)||!!time?.groups?.some(g=>fields.every(f=>g.fields.includes(f)));
}
function moranSpec({kind,fields,options:o},selected=[],random=false){
  const {weights:name,lowess,span,iterations,delta,dynamic,seed=123456789,permutations}=o;
  return {model:'weights22',options:{action:'moran',name,params:{kind,fields,lowess,span,iterations,delta,dynamic,
    selected:o.regimes?Array.from(selected):[],...(random&&permutations?{seed,permutations}:{})}}};
}
module.exports={moranKinds,moranDefaults,moranArgs,moranOptions,moranSpec,validMoranTime};
