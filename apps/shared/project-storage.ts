import {isRecord,isList,isInteger} from './guards.ts';
// Shared DuckDB file format. No SQL, paths or identifiers come from project
// settings. The Rust decoder still checks the recovered datasets and state.
const MiB=1024*1024, maxFile=512*MiB, maxText=384*MiB;
export type Query = (sql: string) => Promise<unknown[][]>;
type Execute = (sql: string) => Promise<unknown>;
export {maxFile};
const encode=new TextEncoder();
export const literal=(s: string)=>"'"+s.replaceAll("'","''")+"'";
const json=JSON.stringify;
export function requireValid(ok: unknown,reason='Invalid GeoDa Next database.'): asserts ok{
  if(!ok)throw Error(reason);
}
export function header(bytes: Uint8Array){
  requireValid(bytes.length<=maxFile,'Choose a project up to 512 MiB.');
  requireValid(String.fromCharCode(...bytes.subarray(8,12))==='DUCK',
    'Expected a GeoDa Next DuckDB project. For legacy XML select the .gda with its GeoJSON and weights under File.');
}
// Preserve Rust's distinction between e.g. 1 and 1.0 and large integer IDs.
// Re-encoding either as a JS Number would invalidate the dataset CRC.
// TypeScript 5.9 does not yet declare the source context or rawJSON.
const sourceJSON=JSON as JSON & {
  parse(text: string,revive: (key: string,value: unknown,context: {source?: string})=>unknown): unknown;
  rawJSON(source: string): unknown;
};
function parse(text: unknown): unknown{
  requireValid(typeof text==='string');
  return sourceJSON.parse(text,(_key: string,v: unknown,ctx: {source?: string})=>{
    if(typeof v!=='number')return v;
    requireValid(typeof ctx.source==='string');
    return json(v)!==ctx.source?sourceJSON.rawJSON(ctx.source):v;
  });
}
export function parseRecord(text: unknown){
  const value=parse(text);
  requireValid(isRecord(value));
  return value;
}
function layerData(value: unknown){
  requireValid(isRecord(value)&&typeof value.name==='string'&&isRecord(value.dataset));
  const {keys,rows,geometries}=value.dataset;
  requireValid(isList(keys)&&isList(rows)&&isList(geometries));
  return {name:value.name,dataset:value.dataset,keys,rows,geometries};
}
const schema={
  gda_project:'version INTEGER, settings VARCHAR',
  gda_layers:'layer_id INTEGER, layer_name VARCHAR, feature_count INTEGER, settings VARCHAR',
  gda_features:'layer_id INTEGER, slot INTEGER, row_key VARCHAR, attributes VARCHAR, geometry VARCHAR'
};
export async function restrict(run: Execute,paths: string[]){
  for(const sql of ['SET autoinstall_known_extensions=false','SET autoload_known_extensions=false',
    "SET memory_limit='512MB'","SET temp_directory=''",
    'SET allowed_paths=['+paths.map(literal).join(',')+']','SET enable_external_access=false',
    'SET lock_configuration=true'])await run(sql);
}
export async function write(run: Execute,text: string){
  requireValid(encode.encode(text).length<=maxText,'Project exceeds 384 MiB.');
  const project=parseRecord(text);
  const layers=project.layers;
  requireValid(project.format==='GeoDa Next'&&isList(layers)&&layers.length>0&&layers.length<=20);
  project.layers=[];
  await run('BEGIN');
  for(const [name,cols] of Object.entries(schema))
    await run('CREATE TABLE gda.main.'+name+' ('+cols+')');
  await run('INSERT INTO gda.main.gda_project VALUES (1,'+literal(json(project))+')');
  for(const [id,layer] of layers.entries()){
    const {name:layerName,dataset,keys,rows,geometries}=layerData(layer);
    requireValid(keys.length>0&&keys.length===rows.length&&keys.length===geometries.length);
    Object.assign(dataset,{keys:[],rows:[],geometries:[]});
    await run('INSERT INTO gda.main.gda_layers VALUES ('+[id,literal(layerName),keys.length,literal(json(layer))].join(',')+')');
    let batch:string[]=[],length=0;
    for(let i=0;i<keys.length;i++){
      const key=keys[i];
      requireValid(typeof key==='string');
      const tuple='('+[id,i,literal(key),literal(json(rows[i])),literal(json(geometries[i]))].join(',')+')';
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
export async function read(run: Query){
  const tables=await run("SELECT table_name FROM duckdb_tables() WHERE database_name='gda' AND schema_name='main'");
  requireValid(tables.length===3&&Object.keys(schema).every(k=>tables.some(([name])=>name===k)));
  const cols=await run("SELECT table_name,column_name,data_type FROM duckdb_columns() WHERE database_name='gda' AND schema_name='main' ORDER BY column_index");
  for(const [name,columns] of Object.entries(schema))
    requireValid(cols.filter(c=>c[0]===name).map(c=>c[1]+' '+c[2]).join(', ')===columns);
  const root=await run('SELECT version,settings FROM gda.main.gda_project LIMIT 2');
  requireValid(root.length===1&&root[0]?.[0]===1,'Unsupported GeoDa Next database version.');
  const project=parseRecord(root[0][1]);
  requireValid(project.format==='GeoDa Next'&&isList(project.layers)&&project.layers.length===0);
  const layers=await run('SELECT * FROM gda.main.gda_layers ORDER BY layer_id LIMIT 21');
  requireValid(layers.length>0&&layers.length<=20);
  let total=0;
  for(const [,,count] of layers){
    requireValid(isInteger(count)&&count>0);
    total+=count;
  }
  const [summary]=await run('SELECT count(*)::INTEGER, sum(strlen(row_key)+strlen(attributes)+strlen(geometry))::DOUBLE FROM gda.main.gda_features');
  requireValid(summary&&total===summary[0]&&typeof summary[1]==='number'&&summary[1]<=maxText);
  for(const [id,name,n,settings] of layers){
    const layer=parseRecord(settings);
    requireValid(id===project.layers.length&&isInteger(n)&&n>0&&name===layer.name);
    const {keys,rows,geometries}=layerData(layer);
    requireValid(!keys.length&&!rows.length&&!geometries.length);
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
