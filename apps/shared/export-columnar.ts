// GeoParquet and GeoArrow store normalized 2D WKB with explicit CRS metadata.
// crs-definitions.json comes from projinfo -o PROJJSON -q EPSG:<code> without area of use.
import crsData from './crs-definitions.json' with {type:'json'};
import * as A from 'apache-arrow';
import type {Column,Scalar} from './exports.ts';
const definitions:Record<number,typeof crsData[keyof typeof crsData]>=crsData;
import {wkt} from './export-crs.ts';
function projection(code:number){
  wkt(code);
  if(definitions[code])return definitions[code];
  const zone=code%100,south=code>=32700;
  const crs=structuredClone(crsData[32616]);
  crs.conversion.name='UTM zone '+zone+(south?'S':'N');
  crs.name='WGS 84 / '+crs.conversion.name;
  crs.id.code=code;
  for(const p of crs.conversion.parameters){
    if(p.id.code===8802)p.value=zone*6-183;
    if(p.id.code===8807)p.value=south?10000000:0;
  }
  return crs;
}
function metadata(epsg:number,kind:string,bbox:number[]){
  const name=kind==='POINT'?'Point':kind==='POLYGON'?'Polygon':kind==='MULTIPOLYGON'?'MultiPolygon':undefined;
  const geometry={encoding:'WKB',geometry_types:name?[name]:[],crs:projection(epsg),bbox};
  return {version:'1.0.0',primary_column:'geometry',columns:{geometry}};
}

function geoArrow(columns:Column[],rows:Scalar[][],geometry:string[],geo:ReturnType<typeof metadata>){
  const entries:[string,A.Vector][]=columns.map(({name,type,numeric},i)=>{
    const dtype=numeric?new A.Float64():type==='BOOLEAN'?new A.Bool():new A.Utf8();
    return [name,A.vectorFromArray(rows.map(r=>r[i]!),dtype)];
  });
  const bytes=geometry.map(hex=>{
    const data=new Uint8Array(hex.length/2);
    for(let i=0;i<data.length;i++)data[i]=parseInt(hex.slice(i*2,i*2+2),16);
    return data;
  });
  entries.push(['geometry',A.vectorFromArray(bytes,new A.Binary())]);
  const table=new A.Table(Object.fromEntries(entries));
  // GDAL reads legacy schema-level GeoArrow CRS as WKT. Other consumers
  // use the field extension below, which carries PROJJSON.
  const g=geo.columns.geometry;
  table.schema.metadata.set('geo',JSON.stringify({schema_version:'0.1.0',primary_column:'geometry',
    columns:{geometry:{encoding:'geoarrow.wkb',crs:wkt(g.crs.id.code),bbox:g.bbox}}}));
  const field=table.schema.fields.find(f=>f.name==='geometry');
  if(!field)throw Error('Missing GeoArrow geometry.');
  field.metadata.set('ARROW:extension:name','geoarrow.wkb');
  field.metadata.set('ARROW:extension:metadata',JSON.stringify({crs:geo.columns.geometry.crs}));
  return A.tableToIPC(table,'file');
}
export {metadata,geoArrow};
