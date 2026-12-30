// Build the temporary Arrow source here, inside the SQL worker. The host
// supplies only primitive attributes and Rust-projected point/ring coordinates.
import {ident} from '../sql/query.ts';
import type {Engine} from '../sql/common.ts';
import {bytesForTransfer,type Attribute,type Scalar} from './exports.ts';
import {oneOf,isList,isRecord,finite,safeInteger} from './guards.ts';
import * as A from 'apache-arrow';
import {MAX} from './export-shapefile.ts';
import {exportData,type Writers} from './export-data.ts';

async function generatedExport(request:Record<string,unknown>,engine:Engine,helpers:Writers){
  const {columns,rows,geometry,epsg}=request;
  function invalid():never{throw Error('Incomplete shape output.')}
  if(!safeInteger(epsg)||!isList(columns)||!columns.every(isRecord)||!columns.length||columns.length>512||
     !isList(rows)||!rows.every(isList)||!rows.length||rows.length*columns.length>9000000||
     !isList(geometry)||!geometry.every(isRecord)||geometry.length!==rows.length)invalid();
  const names=new Set(['geometry','__geoda_id']);
  const vectors:Record<string,A.Vector>={};
  const schema:Attribute[]=[];
  const attrs:string[]=[];
  let size=0;
  for(const [i,{name,type,numeric}] of columns.entries()){
    if(!name||typeof name!=='string'||name.length>256||/[\x00-\x1f]/.test(name)||
       names.has(name.toLowerCase())||!oneOf(type,['DOUBLE','BOOLEAN','VARCHAR'])||
       !!numeric!==(type==='DOUBLE'))invalid();
    names.add(name.toLowerCase());
    schema.push({name,type,numeric:!!numeric});
    const values=rows.map(row=>{
      if(!Array.isArray(row)||row.length!==columns.length)invalid();
      const v=row[i];
      if(v!==null&&(numeric?!finite(v):type==='BOOLEAN'?typeof v!=='boolean':typeof v!=='string'))invalid();
      size+=typeof v==='string'?3*v.length:8;
      return v as Scalar;
    });
    if(size>MAX)invalid();
    vectors['c'+i]=A.vectorFromArray(values,numeric?new A.Float64():type==='BOOLEAN'?new A.Bool():new A.Utf8());
    attrs.push('c'+i+' AS '+ident(name));
  }
  const objects=geometry.map(g=>{
    if(!oneOf(g.type,['Point','Polygon'])||!Array.isArray(g.coordinates))invalid();
    const value=JSON.stringify({type:g.type,coordinates:g.coordinates});
    if((size+=value.length)>MAX)invalid();
    return value;
  });
  vectors.geom=A.vectorFromArray(objects,new A.Utf8());
  const ipc=A.tableToIPC(new A.Table(vectors),'stream');
  if(ipc.length>MAX)invalid();
  return engine.withGenerated(bytesForTransfer(ipc),src=>{
    const sql='SELECT '+attrs.join(',')+',ST_GeomFromGeoJSON(geom) AS geometry FROM '+src;
    return exportData(request,helpers,{sql,columns:schema,geometryType:String(geometry[0]!.type),epsg});
  });
}
export {generatedExport};
