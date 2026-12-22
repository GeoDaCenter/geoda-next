// Create only. A failed batch rolls back the new table and all inserts.
const {connection,quote}=require('./database-reader.cjs');
const {validate,tableName}=require('./database-input.cjs');
const {wkt}=require('./export-crs17.cjs');

function plan({columns,rows,geometry,geometryType,epsg}){
  const invalid=()=>{throw Error('Invalid table')};
  if(!Array.isArray(columns)||!columns.length||columns.length>512||
    !Array.isArray(rows)||!rows.length||rows.length>100000||rows.length*columns.length>4000000)invalid();
  const names=new Set(['geometry']);
  const fields=columns.map(({name,type,numeric},i)=>{
    if(tableName(name)||names.has(name.toLowerCase()))invalid();
    names.add(name.toLowerCase());
    const pg=type==='BOOLEAN'?'boolean':numeric?(/^(U?BIGINT|U?INTEGER|U?SMALLINT|U?TINYINT)$/.test(type)?'bigint':'double precision'):'text';
    return {pg,name:quote(name),primary:i===0};
  });
  for(const row of rows){
    if(!Array.isArray(row)||row.length!==fields.length||row[0]==null)invalid();
    row.forEach((v,i)=>{
      const type=fields[i].pg;
      if(v!=null&&!(type==='text'?typeof v==='string'&&!v.includes('\0'):type==='boolean'?typeof v==='boolean':
        type==='bigint'?Number.isSafeInteger(v):Number.isFinite(v)))invalid();
    });
  }
  if(geometry){
    wkt(epsg);
    if(!['POINT','POLYGON','MULTIPOLYGON','GEOMETRY'].includes(geometryType)||
       !Array.isArray(geometry)||geometry.length!==rows.length||
       geometry.some(hex=>typeof hex!=='string'||!/^[0-9a-f]+$/i.test(hex)||hex.length%2))invalid();
  }
  const declarations=fields.map(f=>f.name+' '+f.pg+(f.primary?' PRIMARY KEY':''));
  const values=fields.map((f,i)=>'(v->>'+i+')::'+f.pg);
  if(geometry){
    declarations.push('geometry public.geometry('+geometryType+','+epsg+')');
    values.push("public.ST_GeomFromWKB(decode(v->>"+fields.length+",'hex'),"+epsg+")");
  }
  return {declarations:declarations.join(','),values:values.join(',')};
}

async function createTable(input,allowed){
  const issue=validate(input)||tableName(input.table);
  if(issue)return {error:issue};
  if(allowed&&(!allowed.create||input.host!==allowed.host||input.port!==allowed.port))
    return {error:'Table creation is disabled for this server.'};
  const {batch,table}=input;
  let statement;
  try{
    if(Buffer.byteLength(JSON.stringify(batch))>32*1024*1024)throw Error();
    statement=plan(batch);
  }catch{return {error:'Check column names, values and geometry. Limit the table to 100,000 rows and 32 MiB.'}}
  const sql=connection(input,false);
  const relation='public.'+quote(table);
  try{
    await sql.begin(async tx=>{
      await tx.unsafe('CREATE TABLE '+relation+' ('+statement.declarations+')');
      for(let i=0;i<batch.rows.length;i+=256){
        const rows=batch.rows.slice(i,i+256).map((r,j)=>batch.geometry?[...r,batch.geometry[i+j]]:r);
        const result=await tx.unsafe('INSERT INTO '+relation+' SELECT '+statement.values+
          ' FROM jsonb_array_elements($1::text::jsonb) AS e(v)',[JSON.stringify(rows)]);
        if(result.count!==rows.length)throw Error();
      }
    });
    return {table,rows:batch.rows.length};
  }catch(e){
    if(e.code==='42P07')return {error:'Table already exists. Choose another name.'};
    if(e.code==='28P01')return {error:'Check the user name and password.'};
    return {error:'Could not confirm table creation. Check permissions and the destination before retrying.'};
  }finally{await sql.end({timeout:1})}
}
module.exports={createTable};
