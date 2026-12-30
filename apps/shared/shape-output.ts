import {finite,isList,isStringList} from './guards.ts';
import type {StudyGeometry} from './types.ts';
import type {SqlRequest} from './sql-client.ts';
type ShapeRequest={kind:string;method?:string};
export type ShapeClient = {
  shapeOutput?:(request:{epoch:string|number;shape:ShapeRequest & {epsg:number};epsg:number})=>Promise<Record<string,unknown>>;
  sql:(request:SqlRequest)=>Promise<Record<string,unknown>>;
};
const position=(coords:unknown):coords is number[]=>isList(coords)&&coords.length>=2&&coords.every(finite);
import {shapefile,MAX,type Fields} from './export-shapefile.ts';
import {wkt} from './export-crs.ts';

// Detached Tools > Shape output. Coordinates and rows both come from the
// same Rust-built layer, including filtering and actual projected vertices.
export async function shapeOutput(client:ShapeClient,epoch:string|number,shape:ShapeRequest & {epsg:number},format:string,epsg:number,
    settings:Record<string,unknown>&{dbfFields?:Fields|undefined}={}){
  if(!client.shapeOutput)throw Error('Shape output is unavailable.');
  const data=await client.shapeOutput({epoch,shape,epsg});
  const {rows,keys,columns,types,coordinates}=data;
  if(!isStringList(keys)||!isStringList(columns)||!isStringList(types)||!isList(rows)||
    !rows.every(isList)||!isList(coordinates))throw Error('Invalid shape output.');
  const count=keys.length;
  if(!count||rows.length!==count||columns.length!==types.length||data.epsg!==epsg||
     coordinates.length!==count||new Set(keys).size!==count||rows.some(r=>r.length!==columns.length))
    throw Error('Incomplete shape output.');
  const point=shape.kind==='points'||shape.kind==='derived'&&['mean','centroid'].includes(shape.method??'');
  const geometry=coordinates.map((coords):StudyGeometry=>{
    if(point&&position(coords))return {type:'Point',coordinates:coords};
    if(!point&&isList(coords)&&coords.every(r=>isList(r)&&r.every(position)))return {type:'Polygon',coordinates:coords};
    throw Error('Invalid shape coordinates.');
  });
  if(format==='geojson'&&epsg===4326){
    const features=rows.map((row,i)=>JSON.stringify({type:'Feature',id:keys[i],geometry:geometry[i],
      properties:Object.fromEntries(columns.map((name,j)=>[name,row[j]]))}));
    const bytes=new TextEncoder().encode('{"type":"FeatureCollection","features":['+features.join(',')+']}');
    if(bytes.length>MAX)throw Error('Export exceeds 96 MiB. Select fewer observations.');
    return {rows:count,extension:format,bytes};
  }

  if(columns.length>=512)throw Error('Allow one extra column for the feature ID (up to 511 attributes).');
  const used=new Set(columns.map(n=>n.toLowerCase()));
  let id='geoda_id';
  while(used.has(id))id='_'+id;
  const fields=[{name:id,type:'VARCHAR'},...columns.map((name,i)=>({name,numeric:types[i]==='number',
    type:types[i]==='bool'?'BOOLEAN':types[i]==='number'?'DOUBLE':'VARCHAR'}))];
  const records=rows.map((row,i)=>[keys[i],...row]);
  if(format!=='shp')return client.sql({epoch,op:'tools',request:{
    ...settings,op:'generatedExport',format,epsg,columns:fields,rows:records,geometry
  }});
  const bytes=shapefile(records,fields,geometry,wkt(epsg,true),settings.dbfFields);
  return {rows:count,extension:'zip',bytes};
}
