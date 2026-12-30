// Create only. A failed batch rolls back the new table and all inserts.
import {connection,quote} from './database-reader.mts';
import {settings,tableName,type Server,type CreatedTable} from './database-input.ts';
import {isRecord,isList,isStringList,oneOf,safeInteger} from './guards.ts';
import {wkt} from './export-crs17.ts';

function invalid():never{throw Error('Invalid table')}
function plan(batch:unknown){
  if(!isRecord(batch))invalid();
  const {columns,rows,geometry,geometryType,epsg}=batch;
  if(!isList(columns)||!columns.length||columns.length>512||
    !isList(rows)||!rows.every(isList)||!rows.length||rows.length>100000||rows.length*columns.length>4000000)invalid();
  const names=new Set(['geometry']);
  const fields=columns.map((column,i)=>{
    if(!isRecord(column))invalid();
    const {name,type,numeric}=column;
    if(typeof name!=='string'||type!==undefined&&typeof type!=='string')invalid();
    if(tableName(name)||names.has(name.toLowerCase()))invalid();
    names.add(name.toLowerCase());
    const pg=type==='BOOLEAN'?'boolean':numeric?(/^(U?BIGINT|U?INTEGER|U?SMALLINT|U?TINYINT)$/.test(type??'')?'bigint':'double precision'):'text';
    return {pg,name:quote(name),primary:i===0};
  });
  for(const row of rows){
    if(row.length!==fields.length||row[0]==null)invalid();
    row.forEach((v,i)=>{
      const type=fields[i]!.pg;
      if(v!=null&&!(type==='text'?typeof v==='string'&&!v.includes('\0'):type==='boolean'?typeof v==='boolean':
        type==='bigint'?Number.isSafeInteger(v):Number.isFinite(v)))invalid();
    });
  }
  if(geometry){
    if(!safeInteger(epsg))invalid();
    wkt(epsg);
    if(!oneOf(geometryType,['POINT','POLYGON','MULTIPOLYGON','GEOMETRY'])||
       !isStringList(geometry)||geometry.length!==rows.length||
       geometry.some(hex=>typeof hex!=='string'||!/^[0-9a-f]+$/i.test(hex)||hex.length%2))invalid();
  }
  const declarations=fields.map(f=>f.name+' '+f.pg+(f.primary?' PRIMARY KEY':''));
  const values=fields.map((f,i)=>'(v->>'+i+')::'+f.pg);
  if(geometry){
    declarations.push('geometry public.geometry('+geometryType+','+epsg+')');
    values.push("public.ST_GeomFromWKB(decode(v->>"+fields.length+",'hex'),"+epsg+")");
  }
  return {rows,geometry:isStringList(geometry)?geometry:undefined,declarations:declarations.join(','),values:values.join(',')};
}

export async function createTable(request:unknown,allowed?:Server):Promise<CreatedTable>{
  const parsed=settings(request);
  if('error' in parsed)return parsed;
  const input=parsed.value;
  if(!isRecord(request))return {error:'Check database settings.'};
  const {batch,table}=request;
  const issue=tableName(table);
  if(issue||typeof table!=='string')return {error:issue||'Check table name.'};
  if(allowed&&(!allowed.create||input.host!==allowed.host||input.port!==allowed.port))
    return {error:'Table creation is disabled for this server.'};
  let statement:ReturnType<typeof plan>;
  try{
    if(Buffer.byteLength(JSON.stringify(batch))>32*1024*1024)throw Error();
    statement=plan(batch);
  }catch{return {error:'Check column names, values and geometry. Limit the table to 100,000 rows and 32 MiB.'}}
  const sql=connection(input,false);
  const relation='public.'+quote(table);
  try{
    await sql.begin(async tx=>{
      await tx.unsafe('CREATE TABLE '+relation+' ('+statement.declarations+')');
      for(let i=0;i<statement.rows.length;i+=256){
        const rows=statement.rows.slice(i,i+256).map((r,j)=>statement.geometry?[...r,statement.geometry[i+j]]:r);
        const result=await tx.unsafe('INSERT INTO '+relation+' SELECT '+statement.values+
          ' FROM jsonb_array_elements($1::text::jsonb) AS e(v)',[JSON.stringify(rows)]);
        if(result.count!==rows.length)throw Error();
      }
    });
    return {table,rows:statement.rows.length};
  }catch(e){
    if(isRecord(e)&&e.code==='42P07')return {error:'Table already exists. Choose another name.'};
    if(isRecord(e)&&e.code==='28P01')return {error:'Check the user name and password.'};
    return {error:'Could not confirm table creation. Check permissions and the destination before retrying.'};
  }finally{await sql.end({timeout:1})}
}
