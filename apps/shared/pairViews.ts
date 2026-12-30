import {finite,integerIn as integer,isList,isRecord,isStringList,oneOf} from './guards.ts';
type Settings = Record<string,unknown>;
type PairResult = {
  n: number; omitted: number; count: number; total: number; units: string; bound: number;
  min: number; max: number; evaluated: number; draws?: {seed: number}|null;
} & ({pairs: number[][]; curve: number[][]; range?: {lower: number;upper: number;estimate: number|null}|null} | {
  pairs?: null; bins: {slots: number[];lower: number;upper: number;count: number;avg: number|null}[];
  lowess: (number|null)[]; range?: {lower: number;upper: number;estimate: number|null}|null;
});
// Both distance plots use the same coordinate inputs, range and sample.
const pairKinds=['spatialCorrelogram','distanceScatter'];
const shared=['metric','coordinates','cutoff','half','sampleSize','seed','axisDigits','digits','status'];
const pairArgs={distanceScatter:[...shared,'diagonal','variableDistance','span','degree','family','points','valueRange','line','markColor','background'],
  spatialCorrelogram:[...shared,'intervals','pairSampling','bandwidth','iterations','delta','statistics']};
const common={metric:'euclidean',coordinates:[],cutoff:0,half:false,sampleSize:0,seed:123456789,axisDigits:3,digits:3,status:true};
const scatterDefaults={variableDistance:'euclidean',span:.75,degree:2,family:'gaussian',points:false,
  diagonal:false,valueRange:[],line:null,markColor:null,background:null};
const defaults={distanceScatter:{...common,...scatterDefaults},spatialCorrelogram:{...common,intervals:10,pairSampling:'distinct',bandwidth:.2,iterations:5,delta:.02,statistics:false}};
const number=(v: unknown,min: number,max: number): v is number=>finite(v)&&v>=min&&v<=max;
function pairOptions(kind: string,fields: string[],options: unknown){
  if(!isRecord(options)||!oneOf(kind,['distanceScatter','spatialCorrelogram']))return null;
  if(!fields.length||fields.length>32||new Set(fields).size!==fields.length)return null;
  const o: Settings={...defaults[kind]};
  for(const k of pairArgs[kind])if(options[k]!==undefined)o[k]=options[k];
  const {coordinates:xy,metric,cutoff,half,sampleSize,seed,axisDigits,digits,status}=o;
  if(!isStringList(xy)||!oneOf(xy.length,[0,2])||new Set(xy).size!==xy.length||
    xy.some(v=>typeof v!=='string'||!v.length||v.length>1024)||!oneOf(metric,['km','mi','euclidean'])||
    !number(cutoff,0,Number.MAX_VALUE)||half&&cutoff||typeof half!=='boolean'||
    !integer(sampleSize,0,1000000)||!integer(seed,0,Number.MAX_SAFE_INTEGER)||
    !integer(axisDigits,0,6)||!integer(digits,1,6)||typeof status!=='boolean')return null;
  if(kind==='distanceScatter'){
    const {diagonal,variableDistance,span,degree,family,points,valueRange:y}=o;
    if(typeof diagonal!=='boolean'||diagonal&&half||typeof points!=='boolean'||sampleSize>200000||
       !oneOf(variableDistance,['euclidean','rootL1','cityblock'])||!oneOf(degree,[1,2])||
       !number(span,.01,1)||!oneOf(family,['gaussian','symmetric'])||
       ![o.line,o.background,o.markColor].every(v=>v===null||typeof v==='string'&&/^#[\da-f]{6}$/i.test(v))||
       !isList(y)||y.length&&!(y.length===2&&finite(y[0])&&finite(y[1])&&y[0]<y[1]))return null;
    return o;
  }
  if(fields.length!==1||!integer(o.intervals,2,200)||!integer(o.iterations,0,10)||
    !number(o.bandwidth,.000001,1)||!number(o.delta,.01,1)||typeof o.statistics!=='boolean'||
    !oneOf(o.pairSampling,['legacy','distinct'])||o.pairSampling==='legacy'&&(!sampleSize||seed>4294967295))return null;
  return o;
}
// Both classic distance dialogs estimate work from the slider position,
// not a spatial query. Only the applied result knows the actual pair count.
type Bounds = {minDistance:number;maxDistance:number;halfDiagonal:number;exact?:boolean};
type Limits = {diagonal?:boolean;half?:boolean;cutoff?:number;position?:number};
function pairSlider(n: number,bounds: Bounds,{diagonal=false,half=false,cutoff,position}: Limits){
  const min=bounds.minDistance,max=diagonal?bounds.halfDiagonal:bounds.maxDistance;
  if(!Number.isFinite(max)||!Number.isFinite(min))return null;
  const span=Math.max(0,max-min),total=n*(n-1)/2;
  if(position==null){
    const distance=half?bounds.maxDistance/2:cutoff??max;
    position=span?Math.round(1000*Math.max(0,Math.min(1,(distance-min)/span))):1000;
  }
  return {position,min,max,upperBound:!diagonal&&!bounds.exact,cutoff:min+span*position/1000,
    estimatedPairs:Math.min(total,Math.trunc(n+(total-n)*(position/1000)))};
}
function pairSpec({kind,fields,options:o}: {kind: string;fields: string[];options: Settings}){
  const {coordinates,metric,half,cutoff,sampleSize,seed,pairSampling,bandwidth,iterations,delta}=o;
  const options={spatial:{metric,fields:coordinates},half,cutoff:cutoff||null,sample:sampleSize||null,seed};
  if(kind==='distanceScatter')return {model:'pairs',method:'scatter',x:fields,options:{...options,
    diagonal:o.diagonal&&!cutoff,variableDistance:o.variableDistance,span:o.span,degree:o.degree,family:o.family}};
  return {model:'pairs',method:'correlogram',x:fields,options:{...options,bins:o.intervals,sampling:pairSampling,bandwidth,iterations,delta}};
}
function pairSummary(keys: string[],r: PairResult){
  const {n,omitted,count,total,units,bound,min,max,evaluated,range,draws}=r;
  const out={n,omitted,count,total,units,bound,min,max,evaluated,range,draws};
  if(r.pairs)return {...out,curve:r.curve,members:{keys,pairs:r.pairs}};
  const bins=r.bins.map(({slots,...b},i)=>({...b,endpoints:slots.length,lowess:r.lowess[i]}));
  return {...out,bins,members:{keys,bins:r.bins.map(b=>b.slots)}};
}
// Stable CSV headings across locales. Preserve all numeric precision in
// row mode and use the classic report layout for Save Results.
function pairCsv(r: PairResult,format='classicCsv',offset=0,limit=Infinity){
  const classic=format==='classicCsv';
  if(r.pairs){
    const lines=offset?[]:[classic?'geo_distance, var_distance':'geo_distance,var_distance'];
    for(const [,,d,v] of r.pairs.slice(offset,offset+limit)){
      if(d===undefined||v===undefined)throw Error('Incomplete distance pair.');
      lines.push(classic?d.toFixed(6)+','+v.toFixed(6):[d,v].join(','));
    }
    return lines.length?lines.join('\n')+'\n':'';
  }
  const {bins,range}=r;
  if(!classic)return ['distance_lower,distance_upper,num_pairs,autocorrelation',
    ...bins.map(b=>[b.lower,b.upper,b.count,b.avg].join(','))].join('\n')+'\n';
  const fmt=(v: number|null|undefined)=>finite(v)?String(Number(v.toPrecision(6))):'';
  const series=(label: string,key: 'avg'|'lower'|'upper'|'count')=>[label,...bins.map(b=>fmt(b[key]))].join(',');
  return [
    ','+bins.map((_,i)=>'bin-'+i).join(','),
    series('Autocorr.','avg'),series('Min','lower'),series('Max','upper'),series('# Pairs','count'),
    '','Summary:','min dist, max dist, total # pairs, Autocorr.=0 range, est. distance',
    [fmt(bins[0]?.lower),fmt(bins.at(-1)?.upper),r.count,
      range?'['+fmt(range.lower)+' : '+fmt(range.upper)+']':'',fmt(range?.estimate)].join(',')
  ].join('\n')+'\n';
}
export {pairSlider,pairCsv,scatterDefaults,pairKinds,pairArgs,pairOptions,pairSpec,pairSummary};
