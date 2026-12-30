import {first,type Request,type Description,type Column,type Table,type Metadata} from './table-contracts.ts';
import type {Engine,Input} from '../sql/common.ts';
import type {LayerHandle} from './sql-client.ts';
import type {Scalar} from './exports.ts';
import {parseGeometry} from '../sql/query.ts';
import {finite,safeInteger,isRecord,isList,oneOf,isStringList} from './guards.ts';
import {tableFormats} from './geometry-outputs.ts';
import {timeFile} from './time-file.ts';
import {geojson} from './geometry-bounds.ts';
import {generatedExport} from './generated-export.ts';

export function isInput(value:unknown):value is Input{
  return isRecord(value)&&typeof value.name==='string'&&value.bytes instanceof Uint8Array&&value.bytes.buffer instanceof ArrayBuffer;
}

// Database side of the shared Table tools, used in either isolated SQL service.
// Output is a proposal: the project applies it after checking its epoch and keys.
import { selection } from './table-selection.ts';
import { merge } from './merge-tables.ts';
import { exportData } from './export-data.ts';
import { groups } from './aggregate.ts';
import { spatial } from './spatial-plan.ts';
import {makeJoin,coverage} from './join-plan.ts';
import { literal, ident } from '../sql/query.ts';

const predicates = new Map([
  ['intersects', 'ST_Intersects'], ['within', 'ST_Within'], ['contains', 'ST_Contains'],
  ['touches', 'ST_Touches'], ['covers', 'ST_Covers'], ['coveredby', 'ST_CoveredBy'],
]);
const aggregates = new Map([
  ['avg', 'avg'], ['sum', 'sum'], ['min', 'min'], ['max', 'max'],
  ['median', 'median'], ['stddev', 'stddev_pop'],
]);
const numeric = /^(?:U?(?:(?:TINY|SMALL|BIG|HUGE)?INT(?:EGER)?)|FLOAT|DOUBLE|DECIMAL\(\d+,\d+\))$/;
const projectTable = /^(geoda|layer_[0-9]+)$/i;
const projectKey = '__geoda_id';
const bytes = new TextEncoder();

function label(value:unknown, kind:string) {
  const s = typeof value === 'string' && value.trim();
  if (!s || /[\x00-\x1f\x7f-\x9f]/.test(s) || bytes.encode(s).length > 128)
    throw Error('Use a ' + kind + ' name of 1–128 bytes without control characters.');
  return s;
}

// DuckDB parses query() as a single SELECT, even for SQL pasted from a file.
// Parameters are SQL string literals here; generated column names are identifiers.
function select(sql:unknown) {
  if (typeof sql !== 'string' || !sql.trim() || sql.length > 1000000 || sql.includes('\0'))
    throw Error('Enter one SELECT statement up to 1 MB.');
  return 'query(' + literal(sql) + ')';
}

function scalar(value:unknown, type:string):Scalar {
  if (value == null) return null;
  if (numeric.test(type)) {
    if (!finite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value)))
      throw Error('Numeric value outside the safe range. Use NULLIF for zero divisors or cast to VARCHAR.');
    return value;
  }
  if (typeof value === 'string' || typeof value === 'boolean') return value;
  throw Error('Use number, text or boolean values. Cast complex attributes to VARCHAR.');
}

// Decimal results use different JS representations in the two DuckDB clients.
function project(alias:string, name:string, type:string) {
  const ref = alias + '.' + ident(name);
  if (type.startsWith('DECIMAL(')) return 'CAST(' + ref + ' AS DOUBLE)';
  if (numeric.test(type) || ['VARCHAR', 'BOOLEAN', 'NULL', '"NULL"'].includes(type)) return ref;
  if (/^(?:DATE|TIME|UUID|INTERVAL|JSON)/.test(type)) return 'CAST(' + ref + ' AS VARCHAR)';
  throw Error('Cast ' + name + ' to VARCHAR before creating a field or layer.');
}

function createTools(engine:Engine, stage?:(parts:Uint8Array[],size:number)=>LayerHandle) {
  async function query(sql:string, limit?:number) {
    const result = await engine.query(sql, limit);
    if (result.truncated) throw Error('Too many rows to apply. Filter the result or reduce its columns.');
    return result.rows;
  }
  const schema = async (source:string) => (await query('DESCRIBE SELECT * FROM ' + source)).map(
    ([name,type]):Column=>{
      if(typeof name!=='string'||typeof type!=='string')throw Error('Invalid column metadata.');
      return {name,type,numeric:numeric.test(type)};
    }
  );

  async function tables() {
    const rows = await query(`SELECT table_name, table_type FROM information_schema.tables
      WHERE table_schema='main' AND table_catalog IN (current_database(), 'temp')
      ORDER BY table_name, table_catalog`);
    const names = new Set<string>();
    return rows.map(([name, kind]) => {
      if(typeof name!=='string'||typeof kind!=='string')throw Error('Invalid table metadata.');
      if (names.has(name.toLowerCase())) throw Error('Ambiguous table name: ' + name);
      names.add(name.toLowerCase());
      return {name, kind, managed: !projectTable.test(name)};
    });
  }

  async function describe(table:Table): Promise<Description> {
    const from = ident(table.name);
    const columns = await schema(from);
    const geometry = columns.find(c => c.type.startsWith('GEOMETRY'))?.name ?? null;
    const [rows] = first(await query('SELECT count(*) FROM ' + from));
    if(!safeInteger(rows))throw Error('Invalid table row count.');
    let geometryType = null;
    if (geometry) {
      const g = ident(geometry);
      const sample = await query(`SELECT ST_GeometryType(${g})::VARCHAR FROM ${from}
        WHERE ${g} IS NOT NULL LIMIT 1`);
      const value=sample[0]?.[0];
      const kind=typeof value==='string'?value:'';
      geometryType = {POINT:'Point', POLYGON:'Polygon', MULTIPOLYGON:'MultiPolygon'}[kind] || kind || null;
    }
    // The project IPC schema reserves a nullable geometry column even
    // for plain tables. Keep it hidden, but don't treat it as a map.
    const spatial=table.name==='geoda'?!!geometryType:!!geometry;
    return {...table, columns, rows, geometry, geometryType, spatial};
  }

  // Draw a bounded sample but compute the extent and excluded pair count
  // over all rows. Resolve both columns against the active Arrow schema.
  async function pointPreview({x,y}:Request) {
    const fields=await schema('geoda');
    if(typeof x!=='string'||typeof y!=='string'||x===y||![x,y].every(key=>fields.some(c=>c.numeric&&c.name===key)))
      throw Error('Choose two different numeric coordinate fields.');
    const from='(SELECT '+ident(x)+'::DOUBLE AS px,'+ident(y)+'::DOUBLE AS py,__geoda_id AS k FROM geoda)';
    const both=' FROM '+from+' WHERE isfinite(px) AND isfinite(py)';
    const [total,count,minX,minY,maxX,maxY]=first(await query(
      'SELECT (SELECT count(*) FROM geoda),count(*),min(px),min(py),max(px),max(py)'+both));
    if(!count)throw Error('No complete coordinate pairs.');
    const sample=await query('SELECT px,py'+both+' ORDER BY k LIMIT 4096',4096);
    return {total,count,sample,bounds:[minX,minY,maxX,maxY]};
  }

  async function catalog() {
    const list = [];
    for (const table of await tables()) list.push(await describe(table));
    return {tables: list};
  }

  async function manage({op, table, name:requested}:Request) {
    const all = await tables();
    const target = all.find(t => t.name === table);
    if (!target?.managed) throw Error('Only additional SQL tables or views may be changed.');
    const ref = (target.kind === 'VIEW' ? 'VIEW ' : 'TABLE ') + ident(target.name);
    if (op === 'rename') {
      const name = label(requested, 'table');
      if (projectTable.test(name) || all.some(t => t.name.toLowerCase() === name.toLowerCase()))
        throw Error('Choose a new table name.');
      await query('ALTER ' + ref + ' RENAME TO ' + ident(name));
    } else {
      await query('DROP ' + ref);
    }
    return catalog();
  }

  const planJoin=(request:Request)=>makeJoin(request,{tables,describe,query,aggregates,predicates});
  const joinSql=async (request:Request)=>(await planJoin(request)).sql;

  async function fieldResult(request:Request) {
    const source=await describe({name:'geoda'});
    const plan=request.op==='join'?await planJoin(request):null;
    const names=(plan?plan.fields:[request.field]).map(n=>label(n,'field'));
    const occupied=new Set(source.columns.map(c=>c.name.toLowerCase()));
    for(const name of names){
      if(request.op==='calculate'&&request.replace===true){
        if(!source.columns.some(c=>c.name===name&&c.numeric))
          throw Error('Choose an existing numeric variable.');
        continue;
      }
      if(/^__geoda_ids?$/i.test(name)||occupied.has(name.toLowerCase()))
        throw Error('Choose a new field name. Already used: '+name);
      occupied.add(name.toLowerCase());
    }
    if(request.op==='calculate'&&(typeof request.expression!=='string'||!request.expression.trim()))
      throw Error('Enter a field expression.');
    const relation=select(plan?plan.sql:'SELECT __geoda_id, ('+request.expression+'\n) AS result FROM geoda');
    const columns=await schema(relation);
    const diagnostic=plan?.targets!=null;
    const expected=[projectKey,...names.map((_,i)=>'result'+(i||'')),...(diagnostic?['hits','used','repeated']:[])];
    if(columns.length!==expected.length||columns.some((c,i)=>c.name!==expected[i]))
      throw Error('Expected one result per feature.');
    const selectList=columns.slice(1).map(c=>project('q', c.name, c.type));
    const rows = await query(`SELECT q.__geoda_id, ${selectList.join(',')}
      FROM ${relation} q ORDER BY 1 LIMIT ${source.rows + 1}`, source.rows);
    const keys = rows.map(r => r[0]);
    if (rows.length !== source.rows || keys.some(k => typeof k !== 'string') || new Set(keys).size !== rows.length)
      throw Error('Expected one unique source key per feature.');
    const result=names.map((name,i)=>({field:name,values:rows.map(r=>scalar(r[i+1],columns[i+1]!.type))}));
    const extra=diagnostic?{coverage:coverage(rows,plan.targets)}:{};
    if (result.length>1) return {keys,fields:result,...extra};
    return {keys,...result[0]!,...extra};
  }

  async function layer({name:requested, sql}:{name?:unknown;sql?:unknown}, spatialMeta?:Metadata) {
    const name = label(requested, 'layer');
    const relation = select(sql);
    const columns = await schema(relation);
    if(spatialMeta?.tableOnly){
      // Preview at most 100 records. The export rebuilds the complete plan
      // in DuckDB and never sends an attribute table to Add Layer.
      const {members,metrics}=spatialMeta;
      if(!members||!metrics)throw Error('Missing stack metadata.');
      const width=columns.length-1;
      if(width>512)throw Error('Reduce the layer to 512 columns or fewer.');
      const rows=await query('SELECT count(*) OVER (),'+[members,...metrics].map(ident).join(',')+
        ' FROM '+relation+' LIMIT 100',100);
      const total=rows[0]?.[0];
      if(!safeInteger(total)||!total||total*width>8000000)throw Error('Reduce the layer to 512 columns and 8 million cells.');
      const preview=rows.map(([,keys,value,...extra])=>({keys,value,extra}));
      return {name,rows:total,preview};
    }
    const key = columns.find(c => c.name.toLowerCase() === projectKey);
    const spatial = columns.filter(c => c.type.startsWith('GEOMETRY'));
    if (spatial.length > 1) throw Error('Select only one geometry column.');
    if (key && key.type !== 'VARCHAR') throw Error('Keep __geoda_id as text.');
    if (!key && !spatial.length) throw Error('Select geometry or include __geoda_id from geoda.');
    const membership = spatialMeta?.members;
    const attrs = columns.filter(c => c !== key && c !== spatial[0] && c.name !== membership);
    const fields = attrs.map(c => project('q', c.name, c.type));
    const geometry = spatial.length ? 'q.' + ident(spatial[0]!.name) : 'a.geometry';
    const join = key ? ' LEFT JOIN geoda a ON a.__geoda_id=q.' + ident(key.name) : '';
    if (membership) fields.push('q.' + ident(membership));
    fields.push(key ? 'a.__geoda_id' : 'NULL', 'ST_AsGeoJSON(ST_Force2D(' + geometry + '))::VARCHAR');
    const limit = Math.floor(8000000 / Math.max(attrs.length, 2));
    if (attrs.length > 512) throw Error('Reduce the layer to 512 columns or fewer.');

    // Evaluate the SELECT only once. A private DuckDB relation retains geometry
    // in its binary form; only a page at a time expands to JS cells + GeoJSON.
    // Capture the incoming order before a hash join can rearrange the rows.
    const token = crypto.randomUUID().replaceAll('-', '');
    const temp = 'temp.main.__layer_' + token;
    const ordinal = '__position_' + token;
    await query(`CREATE TEMP TABLE __layer_${token} AS
      SELECT *, row_number() OVER () AS ${ordinal} FROM ${relation} LIMIT ${limit+1}`);
    try {
      const names = attrs.map(c => c.name);
      const numericColumns = attrs.filter(c => c.numeric);
      const stats = ['count(*)', ...numericColumns.map(c => 'count(' + ident(c.name) + ')')];
      // The GeoJSON reader gives CODE_DE precedence over feature.id.
      const code = names.indexOf('CODE_DE');
      const checkCode = code >= 0 && key && attrs[code]!.type === 'VARCHAR';
      if (checkCode) stats.push('count(*) FILTER (WHERE "CODE_DE" IS DISTINCT FROM __geoda_id)');
      const counts = first(await query(`SELECT ${stats.join(',')} FROM ${temp}`));
      if(!counts.every(safeInteger))throw Error('Invalid query counts.');
      const count = counts[0];
      if (!count) throw Error('No features returned.');
      if (count > limit) throw Error('Reduce the layer to 8 million cells or fewer.');
      const used = new Set(names.map(n => n.toLowerCase()));
      const fresh = (name:string) => {
        while (used.has(name.toLowerCase())) name = '_' + name;
        used.add(name.toLowerCase());
        return name;
      };
      if (code >= 0 && (!checkCode || counts.pop()! > 0)) names[code] = fresh('source_CODE_DE');
      const axes = counts.slice(1).filter(n => n > 0).length;
      const added = [];
      if (axes < 2) added.push(fresh('feature_number'));
      if (!axes) added.push(fresh('feature_count'));
      if (names.length + added.length > 512 || (names.length + added.length) * count > 8000000)
        throw Error('Reduce the layer to 512 columns and 8 million cells.');

      const seen = new Set();
      const preview = [];
      const members = [];
      // Keep large results in the SQL worker. Do not create or send a
      // second, multi-megabyte escaped JSON string through the UI process.
      const parts:Uint8Array[] = [];
      let segment = '{"type":"FeatureCollection","features":[';
      let length = segment.length + 2, items = 0;
      function flush() {
        parts.push(bytes.encode(segment));
        segment = '';
      }
      const page = Math.min(1024, Math.floor(65536 / fields.length));
      for (let start = 0; start < count; start += page) {
        const size = Math.min(count - start, page);
        const rows = await query(`SELECT ${fields.join(',')} FROM ${temp} q${join}
          WHERE q.${ordinal} BETWEEN ${start+1} AND ${start+size}
          ORDER BY q.${ordinal} LIMIT ${size+1}`, size);
        if (rows.length !== size) throw Error('Incomplete query layer.');
        for (const row of rows) {
          const i = items++;
          const id = key ? row.at(-2) : 'feature:' + (i+1);
          if (typeof id!=='string'||!id || seen.has(id))
            throw Error('Expected unique, known __geoda_id values. Aggregate duplicate matches first.');
          if (key) seen.add(id);
          const geometry = parseGeometry(row.at(-1));
          if (!isRecord(geometry)||!oneOf(geometry.type,['Point','Polygon','MultiPolygon']))
            throw Error('Select nonempty Point, Polygon or MultiPolygon geometries.');
          const properties = Object.fromEntries(attrs.map((c, j) => [names[j]!, scalar(row[j], c.type)]));
          if (added.length) properties[added[0]!] = i+1;
          if (added.length === 2) properties[added[1]!] = 1;
          const keys = membership ? row.at(-3) : key ? [id] : [];
          if(!isStringList(keys))throw Error('Invalid feature membership.');
          if (membership) members.push(keys);
          if (i < 100) {
            const item:Request = {key: key ? id : null, label: geometry.type};
            if (spatialMeta) {
              item.keys = keys;
              if (spatialMeta.metric) item.value = properties[spatialMeta.metric];
              if (spatialMeta.metrics&&spatialMeta.metrics.length>1)
                item.extra=spatialMeta.metrics.slice(1).map(k=>properties[k]);
              if (spatialMeta.group) item.group = properties[spatialMeta.group];
            }
            preview.push(item);
          }
          const feature = JSON.stringify({type:'Feature', id, geometry, properties});
          length += bytes.encode(feature).length + Number(i > 0);
          if (length > 256 * 1024 * 1024) throw Error('Layer exceeds the 256 MiB transfer budget.');
          segment += (i ? ',' : '') + feature;
          if (stage && segment.length >= 1024 * 1024) flush();
        }
      }
      segment += ']}';
      if (parts.length) flush();
      const geojson = parts.length && stage ? stage(parts, length) : segment;
      return {name, geojson, linked: !!key, rows: count, preview, ...(membership ? {members} : {})};
    } finally {
      await query('DROP TABLE ' + temp);
    }

  }

  // The same query and row keys feed the linked table, downloads and tools.
  async function aggregateRows({group,aggregate,fields=[],offset=0,limit=50}:Request) {
    if(!safeInteger(offset)||offset<0||!safeInteger(limit)||limit<1||limit>100||
       !isStringList(fields)||fields.length>32||(aggregate==='count')!==(fields.length===0)||
       typeof group==='string'&&fields.includes(group))throw Error('Choose a group and distinct measures, or Count without measures.');
    const source=await describe({name:'geoda'});
    const plan=groups({group,aggregate,column:fields[0],additional:fields.slice(1),original:true},source.columns);
    const columns=[plan.key,'AGG_COUNT',...plan.metrics];
    const relation=select(plan.sql);
    const data=await query('SELECT '+columns.map(ident).join(', ')+
      ',list_slice(__geoda_ids,1,100),count(*) OVER () FROM '+relation+
      ' ORDER BY 1 NULLS LAST LIMIT '+limit+' OFFSET '+offset);
    const total=data.length?Number(data[0]!.at(-1)):Number(first(await query('SELECT count(*) FROM '+relation))[0]);
    const rows=data.map(row=>{
      const keys=row.at(-2),values=row.slice(0,-2);
      if(!safeInteger(values[1])||!isStringList(keys)||keys.length!==Math.min(values[1],100))throw Error('Missing aggregate membership.');
      return {values,keys,truncated:keys.length<values[1]};
    });
    return {columns,rows,total,offset};
  }

  const writers={query,describe,project,scalar,sqlite:engine.sqlite,parquet:engine.parquet,parquetTable:engine.parquetTable,encodeVector:engine.encodeVector};
  // Rebuild the same validated plan as Add Layer. Never accept SQL from the
  // renderer or expose the private membership column in a saved dataset.
  async function stackExport({plan,format,epsg,version,layerName,coordinates,csvt}:Request){
    if(!isRecord(plan)||!plan.stack)throw Error('Choose a Stack result.');
    const source=await describe({name:'geoda'});
    const output=await merge({...plan,stack:true},{tables,describe,query,project,scalar,label,
      async layer({sql},{members}={}){
        const columns=(await schema(select(sql))).filter(c=>c.name!==members);
        if(columns.length>513)throw Error('Reduce the layer to 512 columns or fewer.');
        return exportData({format,epsg,version,layerName,coordinates,csvt},writers,
          {columns,sql,grouped:true,geometryType:source.geometryType});
      }
    });
    return output;
  }

  async function aggregateExport(request:Request) {
    const {format}=request;
    const dissolve=request.dissolve===true||format==='shp';
    if(!dissolve&&(typeof format!=='string'||!tableFormats.includes(format)))
      throw Error('Choose Shapefile for polygons or a supported table format.');
    const source=await describe({name:'geoda'});
    const config={...request,original:true};
    let sql;
    if(dissolve){
      // Run the same polygon validation and calculation used by Add Layer.
      sql=await spatial({...config,method:'dissolve'},{describe,query,layer:({sql})=>sql});
    }else sql=groups(config,source.columns).sql;
    const columns=(await schema(select(sql))).filter(c=>!c.type.endsWith('[]'));
    const {epsg,version,layerName,coordinates,csvt}=request;
    return exportData({format,epsg,version,layerName,coordinates,csvt},writers,
      {columns,sql,grouped:true,geometryType:dissolve?'Polygon':null});
  }

  return async (request:Request) => {
    switch (request?.op) {
      case 'catalog': return catalog();
      case 'pointPreview': return pointPreview(request);
      case 'aggregateRows': return aggregateRows(request);
      case 'timeFile': return timeFile(request,engine);
      case 'stackExport': return stackExport(request);
      case 'aggregateExport': return aggregateExport(request);
      case 'gridExtent':
      case 'listLayers':
      case 'inspectCRS': {
        const {files}=request;
        if(!isList(files)||!files.every(isInput) || !files.length || files.length>12 ||
           files.some(f=>!(f.bytes instanceof Uint8Array) || typeof f.name!=='string') ||
           files.reduce((n,f)=>n+f.bytes.length,0)>64*1024*1024)
          throw Error('Choose a spatial layer up to 64 MiB.');
        if(request.op==='gridExtent'){
          if(typeof request.layer!=='string'||!request.layer)throw Error('Choose a layer');
          if(files.length===1&&/\.kml$/i.test(files[0]!.name)){
            const result=await engine.readSpatial(files,{layer:request.layer});
            if(!('geojson' in result)||!result.geojson)throw Error('Missing converted geometry.');
            return {name:request.layer,...geojson(result.geojson)};
          }
          return engine.importFile('crs',files,'extent',request.layer);
        }
        if(request.op==='listLayers'&&files.length===1&&
            (/\.kml$/i.test(files[0]!.name)||request.attributes===true&&/\.(sqlite|gpkg)$/i.test(files[0]!.name)))
          return engine.readSpatial(files,{list:true});
        return engine.importFile('crs',files,request.op==='listLayers'?'layers':true);
      }
      case 'generatedExport': return generatedExport(request,engine,writers);
      case 'export':
      case 'exportSelected': return exportData(request,writers);
      case 'merge': return merge(request,{tables,describe,query,project,scalar,label,layer});
      case 'bounds':
      case 'selection':
      case 'indicator':
      case 'subset': return selection(request,{describe,query,layer,label});
      case 'rename':
      case 'drop': return manage(request);
      case 'join':
      case 'calculate': return fieldResult(request);
      case 'layer': return layer(request);
      case 'spatial': return spatial(request,{tables,describe,query,joinSql,layer});
      default: throw Error('Unknown data tool.');
    }
  };
}

export {createTools};
