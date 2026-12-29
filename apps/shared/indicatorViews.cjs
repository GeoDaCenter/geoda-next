// Field references are explicit so that a saved indicator called "ward"
// cannot silently turn into a new hierarchy on project restore.
const indicators={kmeans:'K-Means',ward:'Hierarchical · Ward',skater:'SKATER',schc:'SCHC',redcap:'REDCAP'};
const column=key=>typeof key==='string'&&key.startsWith('field:')?key.slice(6):'';
const indicatorKeys=o=>[o.originIndicator,o.targetIndicator,...(Array.isArray(o.additional)?o.additional:[])];
const indicatorFields=o=>indicatorKeys(o).map(column).filter(Boolean);
const mapIndicator=(v,map)=>column(v)?'field:'+map(column(v)):v;
function indicatorOptions(kind,fields,o){
  const {originIndicator,targetIndicator,k=12,weights='queen'}=o;
  const validation=kind==='validity22';
  const {additional=[],epsg=3857,inspectConnectivity=false,mapIndex=0}=o;
  if(!Array.isArray(additional)||additional.length>6||additional.length&&!targetIndicator)return null;
  const keys=validation?indicatorKeys(o).filter((v,i)=>i!==1||v!==''):[originIndicator,targetIndicator];
  if(keys.some(v=>typeof v!=='string'||v.length>1030||!column(v)&&!Object.hasOwn(indicators,v))||
     new Set(keys).size!==keys.length||fields.length>30||new Set(fields).size!==fields.length||
     (!fields.length&&!keys.every(column))||!Number.isInteger(k)||k<2||k>64||
     !['queen','rook','active'].includes(weights))return null;
  const out={originIndicator,targetIndicator,k,weights};
  if(['rectangle','circle','line'].includes(o.shape))out.shape=o.shape;
  if(typeof o.background==='string'&&/^#[a-f0-9]{6}$/i.test(o.background))out.background=o.background;
  if(validation){
    if(!Number.isInteger(epsg)||!(epsg===4326||epsg===3857||epsg>=32601&&epsg<=32660||epsg>=32701&&epsg<=32760)||
       typeof inspectConnectivity!=='boolean'||!Number.isInteger(mapIndex)||mapIndex<0||mapIndex>=keys.length)return null;
    return {...out,additional:[...additional],epsg,inspectConnectivity,mapIndex};
  }
  const ids=o.originIds;
  if(!Array.isArray(ids)||ids.length<1||ids.length>64||!ids.every(Number.isSafeInteger)||new Set(ids).size!==ids.length)return null;
  return {...out,originIds:ids.slice()};
}
function indicatorSpec({kind,fields,options:o}){
  const {originIndicator:origin,targetIndicator:target,k,weights,originIds}=o;
  const extras=kind==='validity22'?{epsg:o.epsg,additional:o.additional,inspectConnectivity:o.inspectConnectivity}:{originIds};
  return {model:'cluster_tool',method:kind,x:fields,options:{origin,target,k,weights,...extras}};
}
// Mirror the stored integer indicator limits in partition_validation.rs. Stop on
// excessively many distinct values before sorting large continuous fields.
function indicatorIds(values){
  const ids=new Set();
  for(const v of values){
    if(!Number.isSafeInteger(v))return null;
    ids.add(v);
    if(ids.size>64)return null;
  }
  return ids.size>=2?[...ids].sort((a,b)=>a-b):null;
}
const validationReportFile=reports=>reports.join('\n\n-----\n');
module.exports={validationReportFile,indicatorIds,indicators,indicatorKeys,indicatorFields,indicatorOptions,indicatorSpec,mapIndicator,column};
