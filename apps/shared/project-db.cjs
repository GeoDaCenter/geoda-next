// Shared DuckDB file format. No SQL, paths or identifiers come from project
// settings. The Rust decoder still checks the recovered datasets and state.
const MiB=1024*1024, maxFile=512*MiB, maxText=384*MiB;
const encode=new TextEncoder();
const literal=s=>"'"+s.replaceAll("'","''")+"'";
const json=JSON.stringify;
function requireValid(ok,reason='Invalid GeoDa Next database.'){
  if(!ok)throw Error(reason);
}
function header(bytes){
  requireValid(bytes.length<=maxFile,'Choose a project up to 512 MiB.');
  requireValid(String.fromCharCode(...bytes.subarray(8,12))==='DUCK',
    'Expected a GeoDa Next DuckDB project. For legacy XML select the .gda with its GeoJSON and weights under File.');
}
// Preserve Rust's distinction between e.g. 1 and 1.0 and large integer IDs.
// Re-encoding either as a JS Number would invalidate the dataset CRC.
function parse(text){
  requireValid(typeof text==='string');
  return JSON.parse(text,(_,v,ctx)=>typeof v==='number' && json(v)!==ctx.source ? JSON.rawJSON(ctx.source):v);
}
const schema={
  gda_project:'version INTEGER, settings VARCHAR',
  gda_layers:'layer_id INTEGER, layer_name VARCHAR, feature_count INTEGER, settings VARCHAR',
  gda_features:'layer_id INTEGER, slot INTEGER, row_key VARCHAR, attributes VARCHAR, geometry VARCHAR'
};
async function restrict(run,paths){
  for(const sql of ['SET autoinstall_known_extensions=false','SET autoload_known_extensions=false',
    "SET memory_limit='512MB'","SET temp_directory=''",
    'SET allowed_paths=['+paths.map(literal).join(',')+']','SET enable_external_access=false',
    'SET lock_configuration=true'])await run(sql);
}
async function write(run,text){
  requireValid(encode.encode(text).length<=maxText,'Project exceeds 384 MiB.');
  const project=parse(text);
  const layers=project.layers;
  requireValid(project.format==='GeoDa Next'&&layers.length>0&&layers.length<=20);
  project.layers=[];
  await run('BEGIN');
  for(const [name,cols] of Object.entries(schema))
    await run('CREATE TABLE gda.main.'+name+' ('+cols+')');
  await run('INSERT INTO gda.main.gda_project VALUES (1,'+literal(json(project))+')');
  for(const [id,layer] of layers.entries()){
    const {keys,rows,geometries}=layer.dataset;
    requireValid(keys.length>0&&keys.length===rows.length&&keys.length===geometries.length);
    Object.assign(layer.dataset,{keys:[],rows:[],geometries:[]});
    await run('INSERT INTO gda.main.gda_layers VALUES ('+[id,literal(layer.name),keys.length,literal(json(layer))].join(',')+')');
    let batch=[],length=0;
    for(let i=0;i<keys.length;i++){
      const tuple='('+[id,i,literal(keys[i]),literal(json(rows[i])),literal(json(geometries[i]))].join(',')+')';
      batch.push(tuple);
      length+=tuple.length;
      if(batch.length>=1024||length>=MiB||i===keys.length-1){
        await run('INSERT INTO gda.main.gda_features VALUES '+batch.join(','));
        batch=[];length=0;
      }
    }
  }
  await run('COMMIT');
  await run('CHECKPOINT gda');
}
async function read(run){
  const tables=await run("SELECT table_name FROM duckdb_tables() WHERE database_name='gda' AND schema_name='main'");
  requireValid(tables.length===3&&Object.keys(schema).every(k=>tables.some(([name])=>name===k)));
  const cols=await run("SELECT table_name,column_name,data_type FROM duckdb_columns() WHERE database_name='gda' AND schema_name='main' ORDER BY column_index");
  for(const [name,columns] of Object.entries(schema))
    requireValid(cols.filter(c=>c[0]===name).map(c=>c[1]+' '+c[2]).join(', ')===columns);
  const root=await run('SELECT version,settings FROM gda.main.gda_project LIMIT 2');
  requireValid(root.length===1&&root[0][0]===1,'Unsupported GeoDa Next database version.');
  const project=parse(root[0][1]);
  requireValid(project.format==='GeoDa Next'&&project.layers?.length===0);
  const layers=await run('SELECT * FROM gda.main.gda_layers ORDER BY layer_id LIMIT 21');
  requireValid(layers.length>0&&layers.length<=20);
  const total=layers.reduce((n,row)=>n+row[2],0);
  const [[count,size]]=await run('SELECT count(*)::INTEGER, sum(strlen(row_key)+strlen(attributes)+strlen(geometry))::DOUBLE FROM gda.main.gda_features');
  requireValid(total===count&&size<=maxText);
  for(const [id,name,n,settings] of layers){
    const layer=parse(settings);
    requireValid(id===project.layers.length&&n>0&&name===layer.name);
    const {keys,rows,geometries}=layer.dataset;
    requireValid([keys,rows,geometries].every(a=>Array.isArray(a)&&!a.length));
    for(let start=0;start<n;start+=4096){
      const end=Math.min(n,start+4096);
      const features=await run('SELECT slot,row_key,attributes,geometry FROM gda.main.gda_features WHERE layer_id='+id+
        ' AND slot>='+start+' AND slot<'+end+' ORDER BY slot');
      requireValid(features.length===end-start);
      for(const [slot,key,attrs,geometry] of features){
        requireValid(slot===keys.length&&typeof key==='string');
        keys.push(key);rows.push(parse(attrs));geometries.push(parse(geometry));
      }
    }
    project.layers.push(layer);
  }
  const text=json(project);
  requireValid(encode.encode(text).length<=maxText,'Project exceeds 384 MiB.');
  return text;
}
const {checkedViews}=require('./view-state.cjs');
function inactiveViews(root,list){
  requireValid(Array.isArray(list)&&list.length<=19&&Array.isArray(root.layers));
  const seen=new Set([root.active]);
  return list.map(entry=>{
    const layer=entry?.layer;
    requireValid(Number.isInteger(layer)&&layer>=0&&layer<root.layers.length&&!seen.has(layer),
      'Invalid layer for saved windows.');
    seen.add(layer);
    return {layer,views:checkedViews(entry.views)};
  });
}
function attachViews(text,views){
  if(!views||Array.isArray(views)&&!views.length)return text;
  const root=parse(text);
  if(Array.isArray(views))root.studyViews=checkedViews(views);
  else{
    root.studyViews=checkedViews(views.active);
    root.inactiveStudyViews=inactiveViews(root,views.inactive);
  }
  return json(root);
}
function detachViews(text){
  const root=parse(text);
  if(!Object.hasOwn(root,'studyViews')&&!Object.hasOwn(root,'inactiveStudyViews'))return {text,views:[]};
  const active=checkedViews(root.studyViews);
  const views=Object.hasOwn(root,'inactiveStudyViews')?
    {active,inactive:inactiveViews(root,root.inactiveStudyViews)}:active;
  delete root.studyViews;
  delete root.inactiveStudyViews;
  return {text:json(root),views};
}
module.exports={attachViews,detachViews,header,restrict,write,read,literal,maxFile};
