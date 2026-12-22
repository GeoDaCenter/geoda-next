// Build the temporary Arrow source here, inside the SQL worker. The host
// supplies only primitive attributes and Rust-projected point/ring coordinates.
const {ident}=require('../sql/common.cjs');
const {MAX}=require('./export-shape17.cjs');
const {exportData}=require('./export17.cjs');

async function generatedExport(request,engine,helpers){
  const {columns,rows,geometry,epsg}=request;
  const invalid=()=>{throw Error('Incomplete shape output.')};
  if(!Array.isArray(columns)||!columns.length||columns.length>512||
     !Array.isArray(rows)||!rows.length||rows.length*columns.length>9000000||
     !Array.isArray(geometry)||geometry.length!==rows.length)invalid();
  const names=new Set(['geometry','__geoda_id']);
  const A=require('apache-arrow/Arrow.es2015.min');
  const vectors={};
  const attrs=[];
  let size=0;
  for(const [i,{name,type,numeric}] of columns.entries()){
    if(!name||typeof name!=='string'||name.length>256||/[\x00-\x1f]/.test(name)||
       names.has(name.toLowerCase())||!['DOUBLE','BOOLEAN','VARCHAR'].includes(type)||
       !!numeric!==(type==='DOUBLE'))invalid();
    names.add(name.toLowerCase());
    const values=rows.map(row=>{
      if(!Array.isArray(row)||row.length!==columns.length)invalid();
      const v=row[i];
      if(v!==null&&(numeric?!Number.isFinite(v):type==='BOOLEAN'?typeof v!=='boolean':typeof v!=='string'))invalid();
      size+=typeof v==='string'?3*v.length:8;
      return v;
    });
    if(size>MAX)invalid();
    vectors['c'+i]=A.vectorFromArray(values,numeric?new A.Float64():type==='BOOLEAN'?new A.Bool():new A.Utf8());
    attrs.push('c'+i+' AS '+ident(name));
  }
  const objects=geometry.map(g=>{
    if(!['Point','Polygon'].includes(g?.type)||!Array.isArray(g.coordinates))invalid();
    const value=JSON.stringify({type:g.type,coordinates:g.coordinates});
    if((size+=value.length)>MAX)invalid();
    return value;
  });
  vectors.geom=A.vectorFromArray(objects,new A.Utf8());
  const ipc=A.tableToIPC(new A.Table(vectors),'stream');
  if(ipc.length>MAX)invalid();
  return engine.withGenerated(ipc,src=>{
    const sql='SELECT '+attrs.join(',')+',ST_GeomFromGeoJSON(geom) AS geometry FROM '+src;
    return exportData(request,helpers,{sql,columns,geometryType:geometry[0].type,epsg});
  });
}
module.exports={generatedExport};
