import commands from './commands.json' with {type:'json'};
import type {RateMap} from './rate-comparison.ts';
const {Rates}=commands;
type Calculation = {
  op: string;x: string;y?: string|undefined;scale?: number|string|undefined;name?: string|undefined;
  standard?: boolean|undefined;diagonal?: boolean|undefined;median?: boolean|undefined;binary?: boolean|undefined;
};
const rateFields={
  rate:'R_RAW_RT', risk:'R_EXCESS', eb:'R_EBS',
  spatialrate:'R_SPAT_RT', spatialeb:'R_SPAT_EBS',
};
const rateTools=Object.fromEntries(Object.keys(rateFields).map(id=>[id,id==='rate'?'Raw Rate':Rates[id as keyof typeof Rates]]));

// Standardization produces a table column, not a sixth rate map.
const calculatorRates={...rateTools,ebstandard:'EB Rate Standardization'};
const calculatorFields={...rateFields,ebstandard:'R_EB_STD'};

// Both hosts forward only the calculator settings supported by Rust.
function calculatorSpec({op,x,y,scale,name,standard,diagonal,median,binary}: Calculation) {
  const transform=(params: Record<string,unknown>)=>({model:'weights22',options:{action:'transform',name,params}});
  if(op==='lag'){
    if(![name,x].every(v=>typeof v==='string'&&v.trim()))throw Error('Choose weights and a variable.');
    return transform({op,x,standard,diagonal,median,binary});
  }
  if (!Object.hasOwn(calculatorRates,op)) throw Error('Unknown rate calculation.');
  if (typeof x!=='string'||!x.trim()||typeof y!=='string'||!y.trim())
    throw Error('Choose an event and a base variable.');
  const multiplier=op==='risk'||op==='ebstandard'?1:Number(scale??1);
  if (!Number.isFinite(multiplier) || multiplier<=0) throw Error('Set a positive rate multiplier.');
  if(name && (op==='spatialrate'||op==='spatialeb'))
    return transform({op,x,y,scale:multiplier,table:true});
  return {model:'spatial_tool',method:op,x:[x,y],options:{scale:multiplier,table:true}};
}
function saveRates<T extends number|null>(field: string,keys: string[],values: T[],allowMissing=false){
  const name=field.trim();
  if (!name) throw Error('Enter a new variable name.');
  if (!keys.length || keys.length!==values.length || !values.every(v=>Number.isFinite(v)||(allowMissing&&v===null)))
    throw Error('Invalid rate values or row count.');
  return {model:'save_rates',keys,fields:[{field:name,values}]};
}
// GeoDa category numbers start at one. Preserve the renderer's empty
// bands and ties instead of cutting the rounded legend labels again.
function rateLegend(result: {groups: {label: string;slots: number[]}[];map: {legend: {color: string}[]}}){
  return result.groups.map(({label,slots},i)=>({
    category:i+1,label,count:slots.length,color:result.map.legend[i]!.color
  }));
}
function rateRows(keys: string[],result: RateMap & {groups: unknown[];values: number[]}){
  const categories=Array.from(result.map.classes,i=>i+1);
  if(categories.length!==keys.length||categories.some(i=>!Number.isInteger(i)||i<1||i>result.groups.length))
    throw Error('Invalid rate map categories.');
  return {keys,values:result.values,categories,categoryCount:result.groups.length};
}
export {calculatorRates,calculatorFields,rateRows,rateLegend,rateFields,rateTools,calculatorSpec,saveRates};
