import type {Database,SqlJsStatic} from 'sql.js';
type Hint = 'integer'|'string'|'real';
type Layer = {name:string;rows:number;tableOnly?:boolean;system?:boolean};
interface BigIntStatement {
  get(params:null,options:{useBigInt:true}):unknown[];
}
// Only ordinary tables in the read-only, in-memory copy. Views, virtual tables and
// spatial indexes are not attribute layers. Keep geometry decoding in GDAL.
const reserved=/^(?:sqlite_|gpkg_|(?:views_|virts_)?geometry_columns(?:_|$)|spatial_ref_sys(?:_|$)|spatialite_history$|data_licenses$|sql_statements_log$|(?:idx|cache)_.*_geometry(?:_|$))/i;
// Only known descriptive metadata, never sqlite_* internals, logs, virtual
// tables, index shadows or user-defined views. Keep these after user layers.
const metadata=/^(?:(?:views_|virts_)?geometry_columns(?:_auth|_statistics|_time)?|spatial_ref_sys(?:_aux)?|data_licenses)$/i;
const limit=64*1024*1024;
const quote=(s:string)=>'"'+s.replaceAll('"','""')+'"';
function read(db: Database,name: string,overlay: boolean){
  const info=db.exec('PRAGMA main.table_info('+quote(name)+')')[0]?.values;
  if(!info?.length||info.length>512)throw Error('Choose a table with 1–512 columns.');
  const fields=info.map(([,key])=>String(key));
  const hints: (Hint|null)[]=info.map(([, ,declared])=>/INT/i.test(String(declared))?'integer':
    /REAL|FLOA|DOUB/i.test(String(declared))?'real':/CHAR|CLOB|TEXT/i.test(String(declared))?'string':null);
  const csv: string[]=[],encoder=new TextEncoder();
  let size=0;
  function write(values: unknown[]){
    const line=values.map(v=>v==null?(overlay?'':'""'):quote(String(v))).join(',')+'\r\n';
    if((size+=encoder.encode(line).length)>limit)throw Error('Converted table exceeds 64 MiB.');
    csv.push(line);
  }
  write(fields);
  const stmt=db.prepare('SELECT '+fields.map(quote).join(',')+' FROM main.'+quote(name));
  try{
    while(stmt.step()){
      if(csv.length*fields.length>8000000)throw Error('Choose a table with at most eight million cells.');
      // sql.js 1.14 supports useBigInt. The published declarations omit this overload.
      const values=(stmt as BigIntStatement).get(null,{useBigInt:true});
      for(const [i,v] of values.entries()){
        if(v==null)continue;
        if(v instanceof Uint8Array)throw Error('Binary fields are unsupported in attribute tables.');
        const next=typeof v==='bigint'?(Number.isSafeInteger(Number(v))?'integer':'string'):
          typeof v==='number'?'real':'string';
        hints[i]=!hints[i]||next===hints[i]?next:next==='string'||hints[i]==='string'?'string':'real';
      }
      write(values);
    }
  }finally{stmt.free()}
  if(csv.length===1)throw Error('Choose a nonempty table.');
  if(overlay)return {csv:csv.join(''),types:hints.map((t):Hint=>t||'string')};
  const types=Object.fromEntries(fields.map((key,i)=>[key.trim(),hints[i]||'string']));
  return {csv:csv.join(''),options:{delimiter:',',types}};
}

async function attributes(sqlite: ()=>Promise<SqlJsStatic>,bytes: Uint8Array,list: boolean,layer: string|undefined,spatial: (()=>Promise<{layers:Layer[]}>)|null,overlay=false){
  if(bytes.length>limit||new TextDecoder().decode(bytes.subarray(0,16))!=='SQLite format 3\0')
    throw Error('Select a local SQLite database up to 64 MiB.');
  const db=new (await sqlite()).Database(bytes);
  try{
    db.run('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON;');
    const tables=(db.exec('PRAGMA main.table_list')[0]?.values||[])
      .filter(([, ,type])=>type==='table').map(([,name])=>String(name)).sort();
    const catalog=tables.find(n=>/^geometry_columns$/i.test(n));
    const excluded=new Set<string>();
    if(catalog){
      const names=db.exec('SELECT f_table_name FROM main.geometry_columns LIMIT 1025')[0]?.values||[];
      for(const [name] of names)excluded.add(String(name).toLowerCase());
    }
    const names=tables.filter(n=>!reserved.test(n)&&!excluded.has(n.toLowerCase())&&n.trim()&&!/[\0-\x1f]/.test(n));
    const system=tables.filter(n=>metadata.test(n)&&!excluded.has(n.toLowerCase()));
    if(tables.length>=1100||names.length+system.length+excluded.size>1024)throw Error('Choose a database with up to 1,024 layers.');
    if(!list){
      if(layer===undefined)throw Error('Choose a listed SQLite layer.');
      if(names.includes(layer)||system.includes(layer))return read(db,layer,overlay);
      if(excluded.has(layer.toLowerCase()))return null;
      throw Error('Choose a listed SQLite layer.');
    }
    if(!spatial)throw Error('Missing spatial layer reader.');
    const layers=excluded.size?(await spatial()).layers:[];
    for(const name of names){
      const rows=db.exec('SELECT count(*) FROM main.'+quote(name))[0]?.values[0]?.[0];
      if(typeof rows==='number'&&rows)layers.push({name,rows,tableOnly:true});
    }
    if(!layers.length)throw Error('Choose a database with nonempty tables.');
    for(const name of system){
      const rows=db.exec('SELECT count(*) FROM main.'+quote(name))[0]?.values[0]?.[0];
      if(typeof rows==='number'&&rows)layers.push({name,rows,tableOnly:true,system:true});
    }
    return {layers};
  }finally{db.close()}
}
export {attributes};
