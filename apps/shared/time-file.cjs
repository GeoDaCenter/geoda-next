// Only typed, non-spatial batches enter this writer. Neither paths nor
// DuckDB table expressions are provided by the renderer.
const {ident}=require('../sql/common.cjs');
const {MAX,dbase,zip}=require('./export-shape17.cjs');

async function sqliteTable(sqlite,columns,rows,table){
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

function arrow(columns,rows,stream){
  const A=require('apache-arrow/Arrow.es2015.min');
  const fields=columns.map(c=>new A.Field(c.name,c.numeric?new A.Float64():c.type==='BOOLEAN'?new A.Bool():new A.Utf8(),true));
  const schema=new A.Schema(fields);
  const children=fields.map(({type},i)=>A.vectorFromArray(rows.map(r=>r[i]),type).data[0]);
  const batch=new A.RecordBatch(schema,A.makeData({type:new A.Struct(fields),length:rows.length,children}));
  return A.tableToIPC(new A.Table(schema,batch),stream?'stream':'file');
}

async function timeFile({format,columns:names,rows,panel=false},engine){
  const fail=()=>{throw Error('Check the space-time table columns and values.')};
  if(!Array.isArray(names)||names[0]!=='STID'||names.length>512||
    names.some(n=>typeof n!=='string'||!n||n.length>256||/[\x00-\x1f]/.test(n))||
    new Set(names.map(n=>n.toLowerCase())).size!==names.length||
    !Array.isArray(rows)||!rows.length||names.length*(rows.length+1)>8000000)fail();
  const period=panel?(names[2]==='PERIOD'?2:-1):names[2]==='SELECT'?3:2;
  if(panel?names[1]!=='KEY':names[period]!=='TIME')fail();
  const columns=names.map((name,i)=>({name,numeric:i!==1&&i!==period}));
  let size=0;
  for(const [j,row] of rows.entries()){
    if(!Array.isArray(row)||row.length!==names.length||row[0]!==j+1)fail();
    row.forEach((v,i)=>{
      if(columns[i].numeric?v!==null&&!Number.isFinite(v):typeof v!=='string')fail();
      size+=typeof v==='string'?v.length*3:8;
    });
    if(size>MAX)throw Error('Space-time export exceeds 96 MiB.');
  }
  if(format==='postgis'){
    columns[0].type='BIGINT';
    if(!panel&&period===3)columns[2].type='INTEGER';
    return {batch:{columns,rows}};
  }
  return tableBytes(format,columns,rows,engine,'SpaceTime');
}

// Shared with the internally planned Table > Aggregate result. Only the
// space-time table has a mandatory unique integer STID as its first column.
async function tableBytes(format,columns,rows,engine,table){
  let bytes;
  switch(format){
    case 'dbf':bytes=dbase(columns,rows).dbf;break;
    case 'ods':bytes=require('./documents212.cjs').ods(columns,rows);break;
    case 'sqlite':bytes=await sqliteTable(engine.sqlite,columns,rows,table);break;
    case 'arrow':bytes=arrow(columns,rows,false);break;
    case 'parquet':bytes=await engine.parquetTable(arrow(columns,rows,true));break;
    case 'gpkg':
    case 'gdb':{
      const source=await require('./export-gpkg17.cjs').geopackage(engine.sqlite,4326,columns,rows,null);
      if(source.length>MAX)throw Error('Space-time export exceeds 96 MiB.');
      bytes=format==='gpkg'?source:zip(await engine.encodeVector(source,'gdb'));
      break;
    }
    default:throw Error('Unsupported export format.');
  }
  if(!bytes?.length||bytes.length>MAX)throw Error('Space-time export exceeds 96 MiB.');
  return {bytes,extension:format==='gdb'?'zip':format};
}
module.exports={timeFile,tableBytes};
