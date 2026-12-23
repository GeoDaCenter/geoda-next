// One contract for geometry exports from the owning map and both tool transports.
const outputFormats=['geojson','gpkg','shp','gml','csv','dbf','arrow','parquet','kml','ods','sqlite','tab','mif','gdb','postgis'];
const tableFormats=['gpkg','parquet','arrow','gdb','sqlite','dbf','csv','ods','postgis'];
function shapePreset(epoch,{method,filename,format='shp',createProject=false}){
  if(!['mean','centroid','thiessen'].includes(method)||!outputFormats.includes(format)||
     typeof createProject!=='boolean'||typeof filename!=='string'||!filename.trim()||
     filename.trim().startsWith('.')||/[\x00-\x1f\x7f/\\:]/.test(filename)||new TextEncoder().encode(filename.trim()).length>200)
    throw Error('Choose a valid shape and file name without a path.');
  return {type:'save-as',epoch,filename:filename.trim(),shape:{kind:'derived',method,epsg:4326},format,createProject};
}

function shapeFields(data,{xField,yField,duplicateField}){
  const {method,points,duplicates,columns,keys}=data;
  const used=new Set(columns.map(f=>f.toLowerCase()));
  const fields=[];
  function add(name,values){
    if(name===undefined)return;
    const field=name.trim();
    if(!field||field.length>64||used.has(field.toLowerCase()))throw Error('Choose distinct new field names.');
    used.add(field.toLowerCase());
    fields.push({field,values});
  }
  if(method==='thiessen'&&!xField&&!yField){
    if(!duplicates.some(v=>v!=null))throw Error('No duplicate points in this projection.');
    add(duplicateField,duplicates);
  }else if(['mean','centroid'].includes(method)&&!duplicateField){
    add(xField,points.map(p=>p[0]));
    add(yField,points.map(p=>p[1]));
  }
  if(!fields.length)throw Error('Choose output fields for this geometry.');
  return {keys,fields};
}
module.exports={shapePreset,shapeFields,outputFormats,tableFormats};
