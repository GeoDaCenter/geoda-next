// Only typed, non-spatial batches enter this writer. Neither paths nor
// DuckDB table expressions are provided by the renderer.
import {ident} from '../sql/query.ts';
import {geopackage} from './export-geopackage.ts';
import {ods} from './export-documents.ts';
import {isList,isStringList,finite} from './guards.ts';
import {bytesForTransfer,type Sqlite,type Column,type Scalar,type TableWriter} from './exports.ts';
import * as A from 'apache-arrow';
import {MAX,dbase,zip} from './export-shapefile.ts';

async function sqliteTable(sqlite:Sqlite,columns:Column[],rows:Scalar[][],table:string){
  const db=new (await sqlite()).Database();
  try{
    const fields=columns.map((c,i)=>ident(c.name)+(i===0&&table==='SpaceTime'?' INTEGER NOT NULL UNIQUE':c.numeric?' REAL':c.type==='BOOLEAN'?' INTEGER':' TEXT'));
    db.run('BEGIN; CREATE TABLE '+ident(table)+' ('+fields.join(',')+')');
    const insert=db.prepare('INSERT INTO '+ident(table)+' VALUES ('+columns.map(()=>'?').join(',')+')');
    try{for(const row of rows)insert.run(row.map(v=>typeof v==='boolean'?+v:v))}finally{insert.free()}
    db.run('COMMIT');
    return db.export();
  }finally{db.close()}
}

function arrow(columns:Column[],rows:Scalar[][],stream:boolean){
  const fields=columns.map(c=>new A.Field(c.name,c.numeric?new A.Float64():c.type==='BOOLEAN'?new A.Bool():new A.Utf8(),true));
  const schema=new A.Schema(fields);
  const children=fields.map(({type},i)=>A.vectorFromArray(rows.map(r=>r[i]!),type).data[0]!);
  const batch=new A.RecordBatch(schema,A.makeData({type:new A.Struct(fields),length:rows.length,children}));
  return bytesForTransfer(A.tableToIPC(new A.Table(schema,batch),stream?'stream':'file'));
}

async function timeFile({format,columns:names,rows,panel=false}:Record<string,unknown>,engine:TableWriter){
  function fail():never{throw Error('Check the space-time table columns and values.')}
  if(typeof format!=='string'||!isStringList(names)||names[0]!=='STID'||names.length>512||
    names.some(n=>typeof n!=='string'||!n||n.length>256||/[\x00-\x1f]/.test(n))||
    new Set(names.map(n=>n.toLowerCase())).size!==names.length||
    !isList(rows)||!rows.every(isList)||!rows.length||names.length*(rows.length+1)>8000000)fail();
  const period=panel?(names[2]==='PERIOD'?2:-1):names[2]==='SELECT'?3:2;
  if(panel?names[1]!=='KEY':names[period]!=='TIME')fail();
  const columns:Column[]=names.map((name,i)=>({name,numeric:i!==1&&i!==period}));
  let size=0;
  for(const [j,row] of rows.entries()){
    if(row.length!==names.length||row[0]!==j+1)fail();
    row.forEach((v,i)=>{
      if(columns[i]!.numeric?v!==null&&!finite(v):typeof v!=='string')fail();
      size+=typeof v==='string'?v.length*3:8;
    });
    if(size>MAX)throw Error('Space-time export exceeds 96 MiB.');
  }
  if(format==='postgis'){
    columns[0]!.type='BIGINT';
    if(!panel&&period===3)columns[2]!.type='INTEGER';
    return {batch:{columns,rows}};
  }
  return tableBytes(format,columns,rows as Scalar[][],engine,'SpaceTime');
}

// Shared with the internally planned Table > Aggregate result. Only the
// space-time table has a mandatory unique integer STID as its first column.
async function tableBytes(format:string,columns:Column[],rows:Scalar[][],engine:TableWriter,table:string){
  let bytes;
  switch(format){
    case 'dbf':bytes=dbase(columns,rows).dbf;break;
    case 'ods':bytes=ods(columns,rows);break;
    case 'sqlite':bytes=await sqliteTable(engine.sqlite,columns,rows,table);break;
    case 'arrow':bytes=arrow(columns,rows,false);break;
    case 'parquet':bytes=await engine.parquetTable(arrow(columns,rows,true));break;
    case 'gpkg':
    case 'gdb':{
      const source=await geopackage(engine.sqlite,4326,columns,rows,null);
      if(source.length>MAX)throw Error('Space-time export exceeds 96 MiB.');
      bytes=format==='gpkg'?source:zip(await engine.encodeVector(bytesForTransfer(source),'gdb'));
      break;
    }
    default:throw Error('Unsupported export format.');
  }
  if(!bytes?.length||bytes.length>MAX)throw Error('Space-time export exceeds 96 MiB.');
  return {bytes,extension:format==='gdb'?'zip':format};
}
export {timeFile,tableBytes};
