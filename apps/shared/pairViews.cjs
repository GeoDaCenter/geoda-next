// Both distance plots use the same coordinate inputs, range and sample.
const pairKinds=['spatialCorrelogram','distanceScatter'];
const shared=['metric','coordinates','cutoff','half','sampleSize','seed','axisDigits','digits','status'];
const pairArgs={distanceScatter:[...shared,'diagonal','variableDistance','span','degree','family','points','valueRange','line','markColor','background'],
  spatialCorrelogram:[...shared,'intervals','pairSampling','bandwidth','iterations','delta','statistics']};
const common={metric:'euclidean',coordinates:[],cutoff:0,half:false,sampleSize:0,seed:123456789,axisDigits:3,digits:3,status:true};
const scatterDefaults={variableDistance:'euclidean',span:.75,degree:2,family:'gaussian',points:false,
  diagonal:false,valueRange:[],line:null,markColor:null,background:null};
const defaults={distanceScatter:{...common,...scatterDefaults},spatialCorrelogram:{...common,intervals:10,pairSampling:'distinct',bandwidth:.2,iterations:5,delta:.02,statistics:false}};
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
  if(kind==='distanceScatter'){
    const {diagonal,variableDistance,span,degree,family,points,valueRange:y}=o;
    if(typeof diagonal!=='boolean'||diagonal&&half||typeof points!=='boolean'||sampleSize>200000||
       !['euclidean','rootL1','cityblock'].includes(variableDistance)||![1,2].includes(degree)||
       !number(span,.01,1)||!['gaussian','symmetric'].includes(family)||
       ![o.line,o.background,o.markColor].every(v=>v===null||typeof v==='string'&&/^#[\da-f]{6}$/i.test(v))||
       !Array.isArray(y)||y.length&&!(y.length===2&&y.every(Number.isFinite)&&y[0]<y[1]))return null;
    return o;
  }
  if(fields.length!==1||!integer(o.intervals,2,200)||!integer(o.iterations,0,10)||
    !number(o.bandwidth,.000001,1)||!number(o.delta,.01,1)||typeof o.statistics!=='boolean'||
    !['legacy','distinct'].includes(o.pairSampling)||o.pairSampling==='legacy'&&(!sampleSize||seed>4294967295))return null;
  return o;
}
function pairSpec({kind,fields,options:o}){
  const {coordinates,metric,half,cutoff,sampleSize,seed,pairSampling,bandwidth,iterations,delta}=o;
  const options={spatial:{metric,fields:coordinates},half,cutoff:cutoff||null,sample:sampleSize||null,seed};
  if(kind==='distanceScatter')return {model:'pairs',method:'scatter',x:fields,options:{...options,
    diagonal:o.diagonal&&!cutoff,variableDistance:o.variableDistance,span:o.span,degree:o.degree,family:o.family}};
  return {model:'pairs',method:'correlogram',x:fields,options:{...options,bins:o.intervals,sampling:pairSampling,bandwidth,iterations,delta}};
}
function pairSummary(keys,r){
  const {n,omitted,count,total,units,bound,min,max,evaluated,range,draws}=r;
  const out={n,omitted,count,total,units,bound,min,max,evaluated,range,draws};
  if(r.pairs)return {...out,curve:r.curve,members:{keys,pairs:r.pairs}};
  out.bins=r.bins.map(({slots,...b},i)=>({...b,endpoints:slots.length,lowess:r.lowess[i]}));
  out.members={keys,bins:r.bins.map(b=>b.slots)};
  return out;
}
module.exports={scatterDefaults,pairKinds,pairArgs,pairOptions,pairSpec,pairSummary};
