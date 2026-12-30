import type {SqlJsStatic} from 'sql.js';
import type {readTable} from './import-tabular.ts';
import {featureKey} from '../shared/export-gml.ts';
import {parseCRS} from '../shared/export-crs.ts';
import {validate} from '../shared/file-geodatabase.ts';
import mapInfo from '../shared/mapinfo.ts';
import {finite,isStringList} from '../shared/guards.ts';
import {featureLayers} from './geopackage-layers.ts';
import {literal,ident,describe,rowCount,parseGeometry,type Query,type Column} from './query.ts';
import {attributes} from './sqlite-attributes.ts';
import {parquet,attributeTable} from './import-columnar.ts';
import {validateStandaloneGml} from './validate-standalone-gml.ts';
import {kml} from './import-kml.ts';

export type Bytes = Uint8Array<ArrayBuffer>;
export type Input = {name:string;bytes:Bytes};
export type Snapshot = Bytes|{file:string};
export type Parts = Record<string,Uint8Array>;
export type CsvOptions = {header:boolean;delimiter:string;preview?:boolean;types?:string[];x?:string;y?:string};
export type ReadOptions = {list?:boolean;layer?:string;choose?:boolean;tabular?:boolean;sheet?:string|null;preserveCrs?:boolean};
type Layer = {name:string;rows:number;geometry?:unknown;crs?:string|null;tableOnly?:boolean};
type Imported =
  | {columns:string[];rows:number;nativeCrs?:string|undefined;crs?:string;source?:string}
  | {fields:Column[];rows:unknown[][]}
  | {crs:string|undefined}
  | {name:string;features:number;points:number;bounds:number[];epsg:number}
  | {layers:Layer[]}
  | ReturnType<typeof attributeTable>;
interface Driver {
  readTable: typeof readTable;
  readMapInfo?: (files:Input[],preserve:boolean)=>Promise<{geojson?:string;crs?:string}>;
  run(sql:string):Promise<unknown>;
  query: Query;
  stage<T>(files:Input[],use:(dir:string)=>Promise<T>):Promise<T>;
  output(write:(file:string)=>Promise<unknown>):Promise<Uint8Array>;
  encodeVector(bytes:Bytes,format:string):Promise<Parts>;
  sqlite():Promise<SqlJsStatic>;
  loadIPC<T>(bytes:Snapshot,use:(src:string)=>Promise<T>):Promise<T>;
  close():Promise<void>;
}
export type Engine = ReturnType<typeof engine>;

const LIMIT = 100000;
function nativeProjection(crs: string){
  if(!crs.startsWith('EPSG:'))return;
  try{
    parseCRS(crs);
    return crs;
  }catch{/* PROJ handles other sources in ST_Transform. */}
}
function table(s: string) {
  if (!/^[a-z][a-z0-9_]*$/i.test(s)) throw Error('Use a simple table name');
  return ident(s);
}

function value(v: unknown): unknown {
  if (v == null) return null;
  if (typeof v === 'bigint') return Number.isSafeInteger(Number(v)) ? Number(v) : String(v);
  if (typeof v === 'number' && !Number.isFinite(v)) return String(v);
  if (typeof v !== 'object') return v;
  if (v instanceof Uint8Array) return Array.from(v, (b) => b.toString(16).padStart(2, '0')).join('');
  if (v instanceof Date) return v.toISOString();
  if (Array.isArray(v)) return v.map(value);
  if ('toArray' in v && typeof v.toArray==='function') return Array.from(v.toArray(),value);
  if ('toJSON' in v && typeof v.toJSON==='function') return value(v.toJSON());
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, value(x)]));
}

// Only the private staging directory is accessible during ingestion. All
// external paths and settings are locked before the first user statement.
const settings = (dir: string) => [
  'SET autoinstall_known_extensions=false',
  'SET autoload_known_extensions=false',
  "SET memory_limit='512MB'",
  "SET temp_directory=''",
  'SET allowed_directories=[' + literal(dir) + ']',
  'SET enable_external_access=false',
  'SET lock_configuration=true',
];

// Each feature layer carries its own CRS. Never treat projected values as lon/lat.
function engine({ readTable, readMapInfo, run, query, stage, output, encodeVector, sqlite, loadIPC, close }: Driver) {
  async function materialize(name: string, src: string, ipc: boolean, crs: string|undefined, append = false) {
    const columns = await describe(query,'SELECT * FROM ' + src);
    const geom = columns.filter(([key, t]) => (ipc ? key === 'geometry' : t.startsWith('GEOMETRY')));
    if (geom.length !== 1) throw Error('Expected one geometry column in ' + name);
    const [g, type] = geom[0]!;
    const fields = columns
      .filter(([key]) => key !== g)
      .map(([key]) => {
        const original = ident(key);
        return !ipc && /^(geometry|__geoda_ids?)$/i.test(key)
          ? original + ' AS ' + ident('source_' + key)
          : original;
      });
    if (!fields.length) fields.push('row_number() OVER () AS feature_number');
    let geomSQL = type === 'BLOB' ? 'ST_GeomFromWKB(' + ident(g) + ')' : ident(g);
    if (crs && crs !== 'EPSG:4326' && crs !== 'OGC:CRS84')
      geomSQL = 'ST_Transform(' + geomSQL + ',' + literal(crs) + ", 'EPSG:4326', always_xy := true)";
    fields.push(geomSQL + ' AS geometry');
    const dest = table(name);
    const statement = append ? 'INSERT INTO ' + dest : 'CREATE OR REPLACE TABLE ' + dest + ' AS';
    await run(statement + ' SELECT ' + fields.join(',') + ' FROM ' + src);
    const keys = (await describe(query,dest)).map((r) => r[0]);
    const count = await query('SELECT count(*) FROM ' + dest);
    return { columns: keys, rows: rowCount(count) };
  }
  async function mergeCsv(name: string,files: Input[],config: CsvOptions) {
    const {header,delimiter,preview,types,x,y}=config;
    if(name!=='overlay'||files.length!==1||!/[.](csv|tsv)$/i.test(files[0]!.name)||
       typeof header!=='boolean'||![',','\t',';','|'].includes(delimiter))
      throw Error('Choose a CSV or TSV and a supported delimiter.');
    return stage([{name:'input.csv',bytes:files[0]!.bytes}],async dir=>{
      const reader=(options:string)=>'read_csv('+literal(dir+'input.csv')+', delim='+literal(delimiter)+
        ', header='+header+', strict_mode=true, ignore_errors=false, sample_size=-1, '+options+')';
      const inferred=reader("auto_type_candidates=['BIGINT','DOUBLE','VARCHAR']");
      const fields=await describe(query,'SELECT * FROM '+inferred,513);
      if(!fields.length||fields.length>512||fields.some(([key])=>/^__geoda_ids?$/i.test(key)))
        throw Error('Choose at most 512 columns without reserved GeoDa field names.');
      const raw=reader('all_varchar=true');
      if(preview===true){
        const {rows}=await query('SELECT * FROM '+raw+' LIMIT 100',100);
        if(!rows.length)throw Error('This table is empty.');
        return {fields,rows};
      }
      const allowed=['VARCHAR','BIGINT','INTEGER','DOUBLE','DATE','TIME','TIMESTAMP'];
      if(!isStringList(types)||types.length!==fields.length||!types.every(type=>allowed.includes(type)))
        throw Error('Choose one supported type for every field.');
      const names=fields.map(([field])=>field);
      const columns=names.map((field,i)=>{
        const ref=ident(field),type=types[i];
        // DuckDB rounds fractional input when casting to integers. An ID must be exact.
        if(type==='INTEGER'||type==='BIGINT'){
          return `CASE WHEN ${ref} IS NULL OR regexp_full_match(trim(${ref}), '[+-]?[0-9]+([.]0+)?')
            THEN ${ref}::${type} ELSE error('Expected whole numbers.') END AS ${ref}`;
        }
        return ref+'::'+type+' AS '+ref;
      });
      if(x||y){
        if(!x||!y||!names.includes(x)||!names.includes(y)||x===y||names.some(n=>n.toLowerCase()==='geometry'))
          throw Error('Choose two different coordinate fields without a geometry column.');
        const lon=ident(x)+'::DOUBLE',lat=ident(y)+'::DOUBLE';
        columns.push(`CASE WHEN ${lon} BETWEEN -180 AND 180 AND ${lat} BETWEEN -90 AND 90
          THEN ST_Point(${lon},${lat}) ELSE error('Check longitude and latitude.') END AS geometry`);
        names.push('geometry');
      }
      const dest=table(name);
      await run('CREATE OR REPLACE TABLE '+dest+' AS SELECT '+columns.join(',')+' FROM '+raw);
      const count=await query('SELECT count(*) FROM '+dest);
      return {columns:names,rows:rowCount(count)};
    });
  }
  async function importFile(name: string, files: Input[], inspect: boolean|'layers'|'extent' = false, layer?: string, preserveCrs=false,choose=false,csv?: CsvOptions): Promise<Imported> {
    if(!files.length)throw Error('Choose a file.');
    if(csv!==undefined)return mergeCsv(name,files,csv);
    const gdb=files.length===1&&files[0]!.name==='database.gdb.zip';
    if(gdb)validate(files[0]!.bytes);
    else if(name==='overlay'&&!inspect&&files.length===1&&/\.kml$/i.test(files[0]!.name)){
      const {geojson}=kml(files[0]!.bytes,{layer});
      return importFile(name,[{name:'input.geojson',bytes:new TextEncoder().encode(geojson)}]);
    }
    else if (inspect==='layers' || inspect==='extent' || layer!==undefined || choose) {
      if(files.length!==1 || !/\.(?:gpkg|sqlite)$/i.test(files[0]!.name) ||
          new TextDecoder().decode(files[0]!.bytes.subarray(0,16))!=='SQLite format 3\0')
        throw Error('Select a local SQLite or GeoPackage database.');
    }
    if (name.toLowerCase() === 'geoda') throw Error('The project table is reserved');
    let columnTypes: string[]|undefined;
    if(name==='overlay'&&!inspect&&typeof layer==='string'&&/\.sqlite$/i.test(files[0]!.name)){
      const result=await attributes(sqlite,files[0]!.bytes,false,layer,null,true);
      if(result&&'types' in result&&result.types){
        // Preserve text IDs, quoted empty strings and unquoted NULLs.
        const types={integer:'BIGINT',real:'DOUBLE',string:'VARCHAR'};
        columnTypes=result.types.map(hint=>literal(types[hint]));
        files=[{name:'input.csv',bytes:new TextEncoder().encode(result.csv)}];
      }
    }
    if (!inspect && files.length===1 && /\.(csv|tsv)$/i.test(files[0]!.name)) {
      // Only a generated file name enters the private staging directory.
      const sep=/\.tsv$/i.test(files[0]!.name) ? '\t' : ',';
      return stage([{name:'input.csv',bytes:files[0]!.bytes}], async dir=>{
        const path=literal(dir+'input.csv');
        const typed=columnTypes?'types=['+columnTypes.join(',')+'], allow_quoted_nulls=false, ':'';
        const src=`read_csv(${path}, delim=${literal(sep)}, header=true, ${typed}sample_size=-1,
          auto_type_candidates=['BIGINT','DOUBLE','VARCHAR'], strict_mode=true, ignore_errors=false)`;
        const info=await describe(query,'SELECT * FROM '+src);
        if (info.length>512 || info.some(([key])=>/^__geoda_ids?$/i.test(key)))
          throw Error('Choose at most 512 columns without reserved GeoDa field names.');
        const dest=table(name);
        await run('CREATE OR REPLACE TABLE '+dest+' AS SELECT * FROM '+src);
        const count=await query('SELECT count(*) FROM '+dest);
        return {columns:info.map(([key])=>key), rows:rowCount(count)};
      });
    }
    const map=files.some(f=>mapInfo.match(f.name));
    if(map&&readMapInfo){
      const {geojson,crs}=await readMapInfo(files,false);
      if(inspect)return {crs};
      return importFile(name,[{name:'input.geojson',bytes:new TextEncoder().encode(geojson)}]);
    }
    const fallback=map?mapInfo.header(files):undefined;
    const inputs: Input[] = [],
      seen = new Set<string>();
    const stem = files[0]?.name.replace(/\.[^.]+$/, '').toLowerCase();
    for (const { name, bytes } of files) {
      if(gdb){inputs.push({name:'input.gdb.zip',bytes});continue;}
      const ext = name.split('.').pop()!.toLowerCase();
      if (
        !/^(tab|dat|map|id|ind|mif|mid|fgb|gpkg|sqlite|geojson|json|shp|shx|dbf|prj|cpg|kml|gml)$/.test(ext) ||
        seen.has(ext) ||
        name.replace(/\.[^.]+$/, '').toLowerCase() !== stem
      )
        throw Error('Select a single vector dataset, with its sidecar files if needed');
      if(ext==='kml'){
        const {geojson}=kml(bytes);
        inputs.push({name:'input.geojson',bytes:new TextEncoder().encode(geojson)});
        seen.add(ext);
        continue;
      }
      if(ext==='gml'){
        // GML imports are standalone UTF-8 documents. Never follow remote
        // schema references, DTDs, XLinks or entity declarations.
        validateStandaloneGml(bytes);
      }
      inputs.push({ name: 'input.' + ext, bytes });
      seen.add(ext);
    }
    const main = inputs.filter((f) => !/\.(shx|dbf|prj|cpg|mid|dat|map|id|ind)$/.test(f.name));
    if (main.length !== 1 || (files.length > 1 && !map && !seen.has('shp'))) throw Error('Select one vector file');
    return stage(inputs, async (dir) => {
      const path = literal(dir + main[0]!.name);
      if(inspect==='layers'||layer!==undefined||seen.has('sqlite')||gdb||choose){
        const tables=gdb||seen.has('gpkg')&&(name==='temp_geoda_import'||name==='overlay');
        const layers=await featureLayers(query,path,tables);
        if(inspect==='layers'||choose&&(layers.length>1||layer!==undefined))return {layers};
        const entry=layer===undefined&&layers.length===1?layers[0]:layers.find(item=>item.name===layer);
        if(!entry)throw Error('Select a feature table from this database.');
        if(entry.tableOnly&&!inspect&&(name==='temp_geoda_import'||name==='overlay')){
          const src='ST_Read('+path+', layer := '+literal(entry.name)+')';
          const columns=await describe(query,'SELECT * FROM '+src,513);
          if(!columns.length||columns.length>512)throw Error('Choose a table with 1–512 columns.');
          const max=Math.min(LIMIT,Math.floor(8000000/columns.length));
          if(columns.some(([,t])=>!['SMALLINT','INTEGER','BIGINT','VARCHAR','FLOAT','DOUBLE','BOOLEAN','DATE','TIMESTAMP','TIME'].includes(t)))
            throw Error('Choose scalar attributes and one supported geometry column.');
          if(name==='overlay'){
            // Keep DuckDB types for Merge, including text keys with leading zeroes.
            if(columns.some(([key])=>/^__geoda_ids?$/i.test(key)))
              throw Error('Choose at most 512 columns without reserved GeoDa field names.');
            const count=rowCount(await query('SELECT count(*) FROM ('+'SELECT * FROM '+src+' LIMIT '+(max+1)+')'));
            if(!count||count>max)throw Error('Choose 1–100,000 rows and at most eight million cells.');
            await run('CREATE OR REPLACE TABLE '+table(name)+' AS SELECT * FROM '+src);
            return {columns:columns.map(([key])=>key),rows:count,source:entry.name};
          }
          const select=columns.map(([key,t])=>ident(key)+(['BIGINT','DATE','TIMESTAMP','TIME'].includes(t)?'::VARCHAR':'')).join(',');
          const {rows}=await query('SELECT '+select+' FROM '+src+' LIMIT '+(max+1),max+1);
          if(!rows.length||rows.length>max)throw Error('Choose 1–100,000 rows and at most eight million cells.');
          return attributeTable(columns,rows);
        }
        if(!entry.crs)throw Error('Missing or unsupported layer CRS.');
        if(inspect==='extent'){
          // Scan the selected feature stream in source units, without
          // importing attributes or trusting cached file bounds.
          const src='ST_Read('+path+', layer := '+literal(entry.name)+')';
          const fields=(await describe(query,'SELECT * FROM '+src)).filter(([,t])=>t.startsWith('GEOMETRY'));
          if(fields.length!==1)throw Error('Select only one geometry column.');
          const geom=ident(fields[0]![0]);
          const [features,points,...bounds]=(await query(
            'SELECT count(*),sum(ST_NPoints(g))::BIGINT,min(ST_XMin(g)),min(ST_YMin(g)),max(ST_XMax(g)),max(ST_YMax(g)) '+
            'FROM (SELECT '+geom+' AS g FROM '+src+') WHERE g IS NOT NULL AND NOT ST_IsEmpty(g)'
          )).rows[0]??[];
          if(!finite(features)||!finite(points)||!features||!points||bounds.length!==4||!bounds.every(finite))throw Error('No geometry in this data source.');
          if(!(bounds[0]!<bounds[2]!&&bounds[1]!<bounds[3]!))throw Error('The source must span both X and Y.');
          return {name:entry.name,features,points,bounds,epsg:entry.crs==='OGC:CRS84'?4326:parseCRS(entry.crs)};
        }
        // Internal GeoJSON handed to Rust can carry native coordinates.
        // SQL overlays and general exports still need normalized WGS 84.
        const nativeCrs=preserveCrs?nativeProjection(entry.crs):undefined;
        const info=await materialize(name,'ST_Read('+path+', layer := '+literal(entry.name)+')',false,nativeCrs?undefined:entry.crs);
        return {...info,crs:entry.crs,nativeCrs,source:entry.name};
      }
      if(map){
        // A single GDAL open per virtual MapInfo path. In particular avoid
        // binding ST_Read repeatedly for DESCRIBE and CREATE TABLE.
        let crs:string|null|undefined=fallback;
        if(!crs){
          const field='layers[1].geometry_fields[1].crs';
          const meta=await query('SELECT '+field+'.auth_name,'+field+'.auth_code,'+field+'.proj4 FROM ST_Read_Meta('+path+')');
          const [authority,code,proj]=meta.rows[0]??[];
          crs=authority&&code?String(authority+':'+code).toUpperCase():
            typeof proj==='string'&&proj?'EPSG:'+parseCRS(proj):null;
        }
        if(!crs||!nativeProjection(crs))throw Error('Missing or unsupported MapInfo CRS.');
        if(inspect)return {crs};
        const raw='__mapinfo_input';
        const siblings=inputs.map(f=>literal(f.name)).join(',');
        await run("CREATE TEMP TABLE "+raw+" AS SELECT * FROM ST_Read("+path+
          ", allowed_drivers := ['MapInfo File'], sibling_files := ["+siblings+"])");
        try{
          const info=await materialize(name,raw,false,preserveCrs?undefined:crs);
          return {...info,crs,nativeCrs:preserveCrs?crs:undefined};
        }finally{await run('DROP TABLE '+raw)}
      }
      const field = 'layers[1].geometry_fields[1].crs';
      const meta = await query(
        'SELECT ' + field + '.auth_name, ' + field + '.auth_code FROM ST_Read_Meta(' + path + ')'
      );
      const [authority, code] = meta.rows[0] ?? [];
      const crs = String(authority + ':' + code).toUpperCase();
      if (!/^(EPSG:\d+|OGC:CRS84)$/.test(crs))
        throw Error('Missing or unsupported CRS. Export with an EPSG code or include a .prj file.');
      if (inspect) return {crs};
      const info = await materialize(name, 'ST_Read(' + path + ')', false, crs);
      return { ...info, crs };
    });
  }
  return {
    query,
    sqlite,
    encodeVector,
    // A fixed filename in the private staging area. Neither SQL nor a path
    // can be supplied in the File > Save As request.
    withGenerated<T>(bytes: Bytes,use: (src:string)=>Promise<T>){
      if(!(bytes instanceof Uint8Array)||'file' in bytes)throw Error('Expected generated feature data.');
      return loadIPC(bytes,use);
    },
    parquetTable(bytes: Bytes){
      return loadIPC(bytes,src=>output(file=>run('COPY (SELECT * FROM '+src+') TO '+literal(file)+
        ' (FORMAT PARQUET, USE_TMP_FILE FALSE, COMPRESSION SNAPPY)')));
    },
    parquet(select: string,geo: unknown){
      return output(file=>run('COPY ('+select+') TO '+literal(file)+
        " (FORMAT PARQUET, USE_TMP_FILE FALSE, COMPRESSION SNAPPY, KV_METADATA {geo: "+literal(JSON.stringify(geo))+"})"));
    },
    close,
    importFile,
    register(name: string, bytes: Snapshot, append = false) {
      return loadIPC(bytes, (src) => materialize(name, src, true, undefined, append));
    },
    async readSpatial(files: Input[],{list=false,layer,choose=false,tabular=false,sheet,preserveCrs=false}: ReadOptions={}) {
      if(tabular)return readTable(files,sheet);
      if(!list&&layer===undefined&&readMapInfo&&files.some(f=>mapInfo.match(f.name)))
        return readMapInfo(files,preserveCrs);
      if(files.length===1&&/\.kml$/i.test(files[0]!.name))
        return kml(files[0]!.bytes,{list,layer,choose});
      if((list||typeof layer==='string')&&files.length===1&&/\.sqlite$/i.test(files[0]!.name)){
        const result=await attributes(sqlite,files[0]!.bytes,list,layer,
          async()=>{
            const result=await importFile('temp_geoda_import',files,'layers');
            if(!('layers' in result))throw Error('Expected a list of layers.');
            return result;
          });
        if(result)return result;
      }
      if(files.length===1&&/\.parquet$/i.test(files[0]!.name))
        return stage([{name:'input.parquet',bytes:files[0]!.bytes}],dir=>
          parquet(literal(dir+'input.parquet'),query));
      const name='__spatial_import';
      if(list)return importFile('temp_geoda_import',files,'layers');
      const packageChoice=choose&&files.length===1&&/\.gpkg$/i.test(files[0]!.name);
      const source = await importFile('temp_geoda_import',files,false,layer,preserveCrs,packageChoice);
      if('csv' in source||'layers' in source)return source;
      if(!('columns' in source))throw Error('Expected imported spatial data.');
      try {
        const converted = await query(
          'SELECT * EXCLUDE (geometry), ST_AsGeoJSON(ST_Force2D(geometry))::VARCHAR AS ' +
            ident(name) +
            ' FROM temp_geoda_import',
          Infinity
        );
        if (converted.rows.length !== source.rows || converted.truncated)
          throw Error('Incomplete spatial read');
        const fields = converted.columns.slice(0, -1);
        const gml=files.length===1&&/\.gml$/i.test(files[0]!.name);
        const features=converted.rows.map(row=>{
          const properties=Object.fromEntries(fields.map((field,i)=>[field,row[i]]));
          const geometry=parseGeometry(row.at(-1));
          const idKey=gml&&Object.hasOwn(properties,'gml_id')?'gml_id':'fid';
          const id=gml?featureKey(properties[idKey]):undefined;
          if(id!==undefined){
            delete properties[idKey];
            // The GDAL reader can expose GML 3 per-feature envelope limits
            // as fields. Our writer reserves both names for that envelope.
            if(idKey==='gml_id'){
              delete properties.lowerCorner;
              delete properties.upperCorner;
            }
            if(Object.hasOwn(properties,'CODE_DE')&&String(properties.CODE_DE)!==id&&
              typeof properties.CODE_DE==='number'&&Number(id)===properties.CODE_DE)properties.CODE_DE=id;
          }
          return {type:'Feature',id,geometry,properties};
        });
        const crs=source.nativeCrs?{type:'name',properties:{name:source.nativeCrs}}:undefined;
        return { geojson: JSON.stringify({ type: 'FeatureCollection', features, crs }), crs: source.crs };
      } finally {
        await run('DROP TABLE temp_geoda_import');
      }
    },
  };
}
export { LIMIT, literal, ident, value, settings, engine };
