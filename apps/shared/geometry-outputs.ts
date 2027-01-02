import {isStringList,isList,isInteger} from './guards.ts';
// One contract for geometry exports from the owning map and both tool transports.
const outputFormats=['geojson','gpkg','shp','gml','csv','dbf','arrow','parquet','kml','ods','sqlite','tab','mif','gdb','postgis'];
const tableFormats=['gpkg','parquet','arrow','gdb','sqlite','dbf','csv','ods','postgis'];
export function geometryProjection(epsg:unknown):epsg is number{
  return isInteger(epsg)&&([4326,3857,3435].includes(epsg)||epsg>=32601&&epsg<=32660||epsg>=32701&&epsg<=32760);
}
function shapePreset(epoch:string|number,{method,filename,format='shp',createProject=false,epsg=4326}:Record<string,unknown>){
  if(!geometryProjection(epsg))throw Error('Choose a valid working projection.');
  if(typeof method!=='string'||typeof format!=='string'||!['mean','centroid','thiessen'].includes(method)||!outputFormats.includes(format)||
     typeof createProject!=='boolean'||typeof filename!=='string'||!filename.trim()||
     filename.trim().startsWith('.')||/[\x00-\x1f\x7f/\\:]/.test(filename)||new TextEncoder().encode(filename.trim()).length>200)
    throw Error('Choose a valid shape and file name without a path.');
  return {type:'save-as',epoch,filename:filename.trim(),shape:{kind:'derived',method,epsg},format,createProject};
}

function shapeFields(data: Record<string,unknown>,{xField,yField,duplicateField}: Record<string,unknown>){
  const {method,points,duplicates,columns,keys}=data;
  if(!isStringList(columns)||!isStringList(keys)||typeof method!=='string')throw Error('Incomplete shape output.');
  const count=keys.length;
  const used=new Set(columns.map(f=>f.toLowerCase()));
  const fields: {field:string;values:unknown[]}[]=[];
  function add(name: unknown,values:unknown[]){
    if(name===undefined)return;
    if(typeof name!=='string'||values.length!==count)throw Error('Incomplete shape output.');
    const field=name.trim();
    if(!field||field.length>64||used.has(field.toLowerCase()))throw Error('Choose distinct new field names.');
    used.add(field.toLowerCase());
    fields.push({field,values});
  }
  if(method==='thiessen'&&!xField&&!yField){
    if(!isList(duplicates)||!duplicates.some(v=>v!=null))throw Error('No duplicate points in this projection.');
    add(duplicateField,duplicates);
  }else if(['mean','centroid'].includes(method)&&!duplicateField){
    if(!isList(points)||!points.every(isList))throw Error('Incomplete shape output.');
    add(xField,points.map(p=>p[0]));
    add(yField,points.map(p=>p[1]));
  }
  if(!fields.length)throw Error('Choose output fields for this geometry.');
  return {keys,fields};
}
export {shapePreset,shapeFields,outputFormats,tableFormats};
