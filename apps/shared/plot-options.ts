export type Definition={title:string;breaks:number[]};
export type Axis={mean:number;sd:number};
type Color={theme:string;k:number;colorCuts:number[]};
// Keep classification and standardization identical across the controls
// and the WebGPU geometry builders.
export function plotClass(field:string,method:string,k:number,profile?:Definition,cuts?:Definition|null){
  if(method==='none')return null;
  const definition=method==='inline'?cuts:profile;
  if(definition)return {field,method:'custom:'+definition.title,k:definition.breaks.length+1,definition};
  return {field,method,k:['stddev','box15','box30','percentile'].includes(method)?6:method==='unique'?5:k};
}

export function customBreaks(input:string) {
  const breaks=input.trim().split(/[\s,]+/).map(Number);
  if(!input.trim()||breaks.length>9||breaks.some((x,i)=>!Number.isFinite(x)||i>0&&x<=breaks[i-1]!))
    throw Error('Enter 1 to 9 increasing numeric breaks, separated by commas.');
  const palette=['#e2f5ee','#c7ece2','#a7dfd9','#80ced2','#5dbacb','#409fc2','#277fb4','#245f9d','#194582','#132e5c'];
  const colors=Array.from({length:breaks.length+1},(_,i)=>palette[Math.round(9*i/breaks.length)]!);
  return {title:'Custom Breaks',breaks,colors,boundary:'mixed'};
}

export function multiRequest(kind:string,x:string[],o:Color & {colorField:string;neighbors?:boolean;distances?:boolean},profiles:Definition[]){
  const options=kind==='3d'?{neighbors:!!o.neighbors,distances:!!o.distances}:
    {color:plotClass(o.colorField,o.theme,o.k,profiles.find(p=>'custom:'+p.title===o.theme),
      o.theme==='inline'?customBreaks(o.colorCuts.join(',')):null)};
  return {model:'multivariate',method:kind,x,options,...(options.neighbors?{weights:'active'}:{})};
}

export function conditionalRequest([x,y,h,v]:[string,string,string,string],o:Color & {
  facet:string;hm:string;hk:number;vm:string;vk:number;hCuts:number[];vCuts:number[];
  intervals:number;smoother?:Record<string,unknown>|null|false
},profiles:Definition[]){
  const spec=(field:string,method:string,k:number,breaks:number[])=>plotClass(field,method,k,profiles.find(p=>'custom:'+p.title===method),
    method==='inline'?customBreaks(breaks.join(',')):null);
  const scatter=o.facet==='scatter';
  return {model:'multivariate',method:'conditional',x:scatter?[x,y]:[x],options:{
    facet:o.facet,horizontal:spec(h,o.hm,o.hk,o.hCuts),vertical:spec(v,o.vm,o.vk,o.vCuts),
    ...(o.facet==='histogram'?{intervals:o.intervals}:{}),
    ...(scatter&&o.smoother?{lowess:o.smoother}:{}),
    color:o.facet==='map'?spec(x,o.theme,o.k,o.colorCuts):null}};
}

export function standardAxes(vars:number[][],valid:number[],axes?:Axis[]|null) {
  return vars.map((v,j)=>{
    if(axes?.[j]){
      const {mean,sd}=axes[j];
      return (value:number)=>sd?(value-mean)/sd:0;
    }
    const mean=valid.reduce((s,i)=>s+v[i]!,0)/valid.length;
    const sd=Math.sqrt(valid.reduce((s,i)=>s+(v[i]!-mean)**2,0)/(valid.length-1))||1;
    return (value:number)=>(value-mean)/sd;
  });
}
export function plotOutliers(vars:number[][],axes?:Axis[]|null){
  const valid=Array.from({length:vars[0]?.length||0},(_,i)=>i).filter(i=>vars.every(v=>Number.isFinite(v[i])));
  return standardAxes(vars,valid,axes).map((transform,j)=>{
    const low=[],high=[];
    for(const i of valid){
      const z=transform(vars[j]![i]!);
      if(z< -2)low.push(i);
      else if(z>2)high.push(i);
    }
    return {low,high};
  });
}
