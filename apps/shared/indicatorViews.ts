import {integerIn,isInteger,isList,isRecord,isShape,isStringList,oneOf} from './guards.ts';
type Indicators = {originIndicator: string;targetIndicator: string;additional?: string[]};
// Field references are explicit so that a saved indicator called "ward"
// cannot silently turn into a new hierarchy on project restore.
const indicators={kmeans:'K-Means',ward:'Hierarchical · Ward',skater:'SKATER',schc:'SCHC',redcap:'REDCAP'};
const column=(key: unknown)=>typeof key==='string'&&key.startsWith('field:')?key.slice(6):'';
const indicatorKeys=(o: Indicators)=>[o.originIndicator,o.targetIndicator,...(Array.isArray(o.additional)?o.additional:[])];
const indicatorFields=(o: Indicators)=>indicatorKeys(o).map(column).filter(Boolean);
const mapIndicator=(v: string,map: (field: string)=>string)=>column(v)?'field:'+map(column(v)):v;
function indicatorOptions(kind: string,fields: string[],o: unknown){
  if(!isRecord(o))return null;
  const {originIndicator,targetIndicator,k=12,weights='queen'}=o;
  const validation=kind==='validity22';
  const {additional=[],epsg=3857,inspectConnectivity=false,mapIndex=0}=o;
  if(typeof originIndicator!=='string'||typeof targetIndicator!=='string'||!isStringList(additional)||additional.length>6||additional.length&&!targetIndicator)return null;
  const keys=validation?indicatorKeys({originIndicator,targetIndicator,additional}).filter((v,i)=>i!==1||v!==''):[originIndicator,targetIndicator];
  if(keys.some(v=>typeof v!=='string'||v.length>1030||!column(v)&&!Object.hasOwn(indicators,v))||
     new Set(keys).size!==keys.length||fields.length>30||new Set(fields).size!==fields.length||
     (!fields.length&&!keys.every(column))||!integerIn(k,2,64)||
     !oneOf(weights,['queen','rook','active']))return null;
  const out: Indicators & {k: number;weights: string;shape?: string;background?: string}={originIndicator,targetIndicator,k,weights};
  if(isShape(o.shape))out.shape=o.shape;
  if(typeof o.background==='string'&&/^#[a-f0-9]{6}$/i.test(o.background))out.background=o.background;
  if(validation){
    if(!isInteger(epsg)||!(epsg===4326||epsg===3857||epsg>=32601&&epsg<=32660||epsg>=32701&&epsg<=32760)||
       typeof inspectConnectivity!=='boolean'||!isInteger(mapIndex)||mapIndex<0||mapIndex>=keys.length)return null;
    return {...out,additional:[...additional],epsg,inspectConnectivity,mapIndex};
  }
  const ids=o.originIds;
  if(!isList(ids)||ids.length<1||ids.length>64||!ids.every((value): value is number=>Number.isSafeInteger(value))||new Set(ids).size!==ids.length)return null;
  return {...out,originIds:ids.slice()};
}
function indicatorSpec({kind,fields,options:o}: {kind: string;fields: string[];options: Indicators & {
  k: number; weights: string; originIds?: (number|string)[]; epsg?: number; inspectConnectivity?: boolean;
}}){
  const {originIndicator:origin,targetIndicator:target,k,weights,originIds}=o;
  const extras=kind==='validity22'?{epsg:o.epsg,additional:o.additional,inspectConnectivity:o.inspectConnectivity}:{originIds};
  return {model:'cluster_tool',method:kind,x:fields,options:{origin,target,k,weights,...extras}};
}
// Mirror the stored integer indicator limits in partition_validation.rs. Stop on
// excessively many distinct values before sorting large continuous fields.
function indicatorIds(values: readonly number[]){
  const ids=new Set<number>();
  for(const v of values){
    if(!Number.isSafeInteger(v))return null;
    ids.add(v);
    if(ids.size>64)return null;
  }
  return ids.size>=2?[...ids].sort((a,b)=>a-b):null;
}
const validationReportFile=(reports: string[])=>reports.join('\n\n-----\n');
export {validationReportFile,indicatorIds,indicators,indicatorKeys,indicatorFields,indicatorOptions,indicatorSpec,mapIndicator,column};
