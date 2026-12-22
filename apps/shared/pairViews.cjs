// Both distance plots use the same coordinate inputs, range and sample.
const pairKinds=['spatialCorrelogram'];
const shared=['metric','coordinates','cutoff','half','sampleSize','seed','axisDigits','digits','status'];
const pairArgs={spatialCorrelogram:[...shared,'intervals','pairSampling','bandwidth','iterations','delta','statistics']};
const common={metric:'euclidean',coordinates:[],cutoff:0,half:false,sampleSize:0,seed:123456789,axisDigits:3,digits:3,status:true};
const defaults={spatialCorrelogram:{...common,intervals:10,pairSampling:'distinct',bandwidth:.2,iterations:5,delta:.02,statistics:false}};
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const number=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
function pairOptions(kind,fields,options){
  if(!fields.length||fields.length>32||new Set(fields).size!==fields.length)return null;
  const o={...defaults[kind]};
  for(const k of pairArgs[kind])if(options[k]!==undefined)o[k]=options[k];
  const {coordinates:xy,metric,cutoff,half,sampleSize,seed,axisDigits,digits,status}=o;
  if(!Array.isArray(xy)||![0,2].includes(xy.length)||new Set(xy).size!==xy.length||
    xy.some(v=>typeof v!=='string'||!v.length||v.length>1024)||!['km','mi','euclidean'].includes(metric)||
    !number(cutoff,0,Number.MAX_VALUE)||half&&cutoff||typeof half!=='boolean'||
    !integer(sampleSize,0,1000000)||!integer(seed,0,Number.MAX_SAFE_INTEGER)||
    !integer(axisDigits,0,6)||!integer(digits,1,6)||typeof status!=='boolean')return null;
  if(fields.length!==1||!integer(o.intervals,2,200)||!integer(o.iterations,0,10)||
    !number(o.bandwidth,.000001,1)||!number(o.delta,.01,1)||typeof o.statistics!=='boolean'||
    !['legacy','distinct'].includes(o.pairSampling)||o.pairSampling==='legacy'&&(!sampleSize||seed>4294967295))return null;
  return o;
}
function pairSpec({kind,fields,options:o}){
  const {coordinates,metric,half,cutoff,sampleSize,seed,pairSampling,bandwidth,iterations,delta}=o;
  const options={spatial:{metric,fields:coordinates},half,cutoff:cutoff||null,sample:sampleSize||null,seed};
  return {model:'pairs',method:'correlogram',x:fields,options:{...options,bins:o.intervals,sampling:pairSampling,bandwidth,iterations,delta}};
}
function pairSummary(keys,r){
  const {n,omitted,count,total,units,bound,min,max,evaluated,range,draws}=r;
  const out={n,omitted,count,total,units,bound,min,max,evaluated,range,draws};
  out.bins=r.bins.map(({slots,...b},i)=>({...b,endpoints:slots.length,lowess:r.lowess[i]}));
  out.members={keys,bins:r.bins.map(b=>b.slots)};
  return out;
}
module.exports={pairKinds,pairArgs,pairOptions,pairSpec,pairSummary};
