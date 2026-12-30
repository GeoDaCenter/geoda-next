// Scoped export. Coordinates in the core are WGS84 even for layers originally
// loaded in projected units. Use DuckDB Spatial for the forward transformation,
// and common serializers because the Wasm GDAL drivers cannot reliably write.
import {ident,literal} from '../sql/query.ts';
import type {Engine} from '../sql/common.ts';
import type {StudyGeometry} from './types.ts';
import {wkt} from './export-crs.ts';
import {shapefile,dbase,zip,MAX,type Fields,type Aliases} from './export-shapefile.ts';
import {isStringList,isList,isRecord,finite,safeInteger,oneOf} from './guards.ts';
import {gml,gml3} from './export-gml.ts';
import {geopackage} from './export-geopackage.ts';
import {metadata,geoArrow} from './export-columnar.ts';
import {tableFormats} from './geometry-outputs.ts';
import {projectId} from './dbf-fields.ts';
import {kml,ods} from './export-documents.ts';
import {tableBytes} from './time-file.ts';
import {bytesForTransfer,type Scalar,type Attribute,type TableWriter} from './exports.ts';

type Plan = {columns:Attribute[];sql:string;geometryType:string|null;grouped?:boolean;epsg?:number};
export type Writers = TableWriter & Pick<Engine,'parquet'> & {
  query:(sql:string,limit?:number)=>Promise<unknown[][]>;
  describe:(table:{name:string})=>Promise<{columns:Attribute[];geometryType:string|null;rows:number}>;
  project:(alias:string,name:string,type:string)=>string;
  scalar:(v:unknown,type:string)=>Scalar;
};

function dbfFields(value:unknown): Fields|undefined {
  if(value==null)return;
  if(!isRecord(value)||!Object.values(value).every(v=>isRecord(v)&&safeInteger(v.width)&&safeInteger(v.decimals)))
    throw Error('Check DBF field width and decimal places.');
  return value as Fields;
}

function aliases(value:unknown): Aliases|undefined {
  if(value==null)return;
  if(!isList(value)||!value.every((a):a is [string,string]=>isStringList(a)&&a.length===2))
    throw Error('Choose existing fields only once.');
  return value;
}

function parseShape(feature:string):StudyGeometry {
  const shape:unknown=JSON.parse(feature);
  if(!isRecord(shape)||!oneOf(shape.type,['Point','Polygon','MultiPolygon'])||!isList(shape.coordinates))
    throw Error('Unsupported geometry type.');
  return shape as StudyGeometry;
}

const encoder=new TextEncoder();

function csv(values:unknown[]) {
  return values.map(value=>{
    if (value==null) return '';
    const text=String(value);
    return !text || /["\r\n,]|^\s|\s$/.test(text)?'"'+text.replaceAll('"','""')+'"':text;
  }).join(',')+'\r\n';
}

// Match GDAL's CREATE_CSVT column order after the ID, selected fields and
// optional geometry have been resolved. A string that looks numeric stays text.
function csvType({type,numeric}: Attribute){
  if(type==='BOOLEAN')return 'Integer(Boolean)';
  if(type==='DATE')return 'Date';
  if(type.startsWith('TIMESTAMP'))return 'DateTime';
  if(type.startsWith('TIME'))return 'Time';
  if(!numeric)return 'String';
  if(/^(?:U?(?:TINY|SMALL)INT|INT(?:EGER)?)$/.test(type))return 'Integer';
  return /INT/.test(type)?'Integer64':'Real';
}

async function exportData(request:Record<string,unknown>,{query,describe,project,scalar,sqlite,parquet,parquetTable,encodeVector}:Writers,summary:Plan|null=null) {
  const {format,epsg=4326,selectedKeys,coordinates=false}=request;
  if(typeof format!=='string'||!safeInteger(epsg))throw Error('Choose a supported export format and projection.');
  const csvt=format==='csv'&&request.csvt===true;
  const convert=['sqlite','tab','mif','gdb'].includes(format);
  const wkb=convert||format==='postgis'||['gpkg','arrow'].includes(format);
  if (!convert&&!['postgis','csv','geojson','shp','gpkg','dbf','gml','arrow','parquet','ods','kml'].includes(format)) throw Error('Unsupported export format.');
  if (format==='geojson' && epsg!==4326) throw Error('GeoJSON requires WGS84 longitude and latitude.');
  if(format==='kml'&&epsg!==4326)throw Error('KML requires WGS84 longitude and latitude.');
  wkt(epsg);
  // summary is an internal aggregate or generated geometry plan. Never accept a renderer-supplied
  // FROM clause, membership list or generated identity field for an aggregate.
  const main=summary??await describe({name:'geoda'});
  const relation=summary?'('+summary.sql+')':'geoda';
  const tableOnly=!main.geometryType;
  if(tableOnly&&(!tableFormats.includes(format)||coordinates))
    throw Error('Choose a compatible export format.');
  const useGeom=!tableOnly&&!(['dbf','ods'].includes(format) || (format==='csv' && !coordinates));
  if (useGeom && !main.geometryType) throw Error('No spatial features. Save the table as CSV or DBF.');
  const selected=request.op==='exportSelected';
  const rowLimit='rows' in main?main.rows:0;
  if (selected && (!isStringList(selectedKeys) || !selectedKeys.length ||
       selectedKeys.length>rowLimit || selectedKeys.some(k=>typeof k!=='string'||!k||k.includes('\0')) ||
       new Set(selectedKeys).size!==selectedKeys.length)) throw Error('Select records before exporting.');
  let total=selected&&isStringList(selectedKeys)?selectedKeys.length:rowLimit;
  const token=crypto.randomUUID().replaceAll('-','');
  const ids='__geo_ids_'+token, data='__geo_data_'+token;
  try {
    if (selected&&isStringList(selectedKeys)) {
      await query('CREATE TEMP TABLE '+ids+'(k VARCHAR, pos BIGINT)');
      for(let i=0;i<total;i+=2048) {
        const keys=selectedKeys.slice(i,i+2048).map(literal).join(',');
        await query(`INSERT INTO ${ids} SELECT unnest([${keys}]), ${i}+generate_subscripts([${keys}],1)`);
      }
    }
    const shape=epsg===4326||summary?.epsg===epsg?'a.geometry':
      `ST_Transform(a.geometry,'EPSG:4326','EPSG:${epsg}',always_xy:=true)`;
    const columns=main.columns.filter(c=>!['__geoda_id','geometry'].includes(c.name));
    const names=new Set(columns.map(c=>c.name.toLowerCase()));
    function available(name:string) {
      while(names.has(name.toLowerCase())) name='_'+name;
      names.add(name.toLowerCase());
      return name;
    }
    const position=available('__geo_position_'+token);
    const id=available(projectId(columns.map(c=>c.name)));
    const attrs=columns.map(c=>project('a',c.name,c.type)+' AS '+ident(c.name));
    // Nullable grouping values must remain attributes. Writers that consume
    // the first column as a feature ID need their own non-null key.
    const groupId=summary?.grouped&&(format==='postgis'||useGeom&&['geojson','kml','gml','arrow','parquet'].includes(format));
    if(!summary||groupId){
      columns.unshift({name:id,type:'VARCHAR',numeric:false});
      attrs.unshift((groupId?'CAST(row_number() OVER () AS VARCHAR)':'a.__geoda_id')+' AS '+ident(id));
    }
    // A union can return Polygon and MultiPolygon in the same layer.
    // OpenFileGDB requires a declared, homogeneous geometry family.
    const multi=format==='gdb'&&oneOf(main.geometryType,['Polygon','MultiPolygon']);
    if (useGeom) attrs.push('ST_Force2D('+(multi?'ST_Multi('+shape+')':shape)+') AS geometry');
    // Never depend on rowid (it may be a user field), or rescan and
    // sort a potentially very large prefix on every batch.
    attrs.push((selected?'s.pos':'row_number() OVER ()')+' AS '+position);
    await query(`CREATE TEMP TABLE ${data} AS SELECT ${attrs.join(',')} FROM ${relation} a `+
      (selected?`JOIN ${ids} s ON a.__geoda_id=s.k ORDER BY s.pos`:''));
    const count=(await query('SELECT count(*) FROM '+data))[0]?.[0];
    if(!safeInteger(count))throw Error('Invalid export row count.');
    if(summary)total=count;
    if (count!==total) throw Error('The selected features changed. Retry the export.');
    let extent:number[]=[],geometryType='';
    if (useGeom) {
      const [kind,types,x0,y0,x1,y1,nonempty]=(await query(`SELECT
        min(ST_GeometryType(geometry)::VARCHAR), count(distinct ST_GeometryType(geometry)),
        min(ST_XMin(geometry)),min(ST_YMin(geometry)),max(ST_XMax(geometry)),max(ST_YMax(geometry)),
        count(geometry) FROM ${data}`))[0]??[];
      const bounds=[x0,y0,x1,y1];
      if (nonempty!==total || !bounds.every(finite)||typeof kind!=='string')
        throw Error('Missing or invalid geometry. Choose a table format or another projection.');
      extent=bounds;
      geometryType=types===1?kind:'GEOMETRY';
      if (format==='gdb'&&geometryType==='GEOMETRY'||!['POINT','POLYGON','MULTIPOLYGON','GEOMETRY'].includes(geometryType))
        throw Error('Unsupported geometry type.');
    }
    if(useGeom&&format==='parquet'){
      const select='SELECT * EXCLUDE('+position+',geometry), CAST(ST_AsWKB(geometry) AS BLOB) AS geometry FROM '+data+' ORDER BY '+position;
      const bytes=await parquet(select,metadata(epsg,geometryType,extent));
      if(!bytes?.length||bytes.length>MAX)throw Error('Export exceeds 96 MiB. Select fewer observations.');
      return {bytes,rows:total,extension:format,epsg};
    }
    let geom='';
    if (useGeom) {
      if (format==='csv') {
        if (geometryType==='POINT') {
          geom=',ST_X(geometry),ST_Y(geometry)';
          for (const field of ['X','Y']) columns.push({name:available(field),numeric:true,type:'DOUBLE'});
        } else {
          geom=',ST_AsText(geometry)';
          columns.push({name:available('WKT'),type:'VARCHAR'});
        }
      } else geom=wkb?',hex(ST_AsWKB(geometry))':',ST_AsGeoJSON(geometry)::VARCHAR';
    }
    const rows:Scalar[][]=[], shapes:StudyGeometry[]=[], binary:string[]=[], output:string[]=[];
    if (format==='csv') output.push(csv(columns.map(c=>c.name)));
    const size=Math.min(2048,Math.floor(65536/columns.length));
    const sql=`SELECT * EXCLUDE(${position}${useGeom?',geometry':''})${geom} FROM ${data}`;
    let estimate=0;
    for(let offset=0;offset<total;offset+=size) {
      const batch=await query(sql+` WHERE ${position} BETWEEN ${offset+1} AND ${offset+size} ORDER BY ${position}`,size);
      if (batch.length!==Math.min(size,total-offset)) throw Error('Incomplete export.');
      for(const raw of batch) {
        const row=columns.map((c,i)=>scalar(raw[i],c.type));
        const feature=useGeom&&format!=='csv'?raw.at(-1):'';
        if(typeof feature!=='string')throw Error('Missing exported geometry.');
        estimate+=(feature?.length||0)+row.reduce<number>((n,v)=>n+(typeof v==='string'?v.length:8),0);
        if (estimate>MAX*2) throw Error('Export too large. Choose fewer observations.');
        if (format==='csv') output.push(csvt?csv(row.map(v=>typeof v==='boolean'?Number(v):v)):csv(row));
        else if (format==='geojson') {
          const properties=Object.fromEntries(columns.slice(1).map((c,i)=>[c.name,row[i+1]]));
          output.push(JSON.stringify({type:'Feature',id:row[0],geometry:JSON.parse(feature),properties}));
        } else {
          rows.push(row);
          if (useGeom) wkb?binary.push(feature):shapes.push(parseShape(feature));
        }
      }
    }
    if(format==='postgis')return {rows:total,batch:tableOnly?{columns,rows}:{columns,rows,geometry:binary,geometryType,epsg}};
    if(tableOnly&&format!=='csv'&&(summary||format!=='dbf'))return {rows:total,...await tableBytes(
      format,columns,rows,{sqlite,parquetTable,encodeVector},summary?'Aggregate':'Attributes')};
    let bytes:Uint8Array|undefined;
    if (format==='csv') {
      bytes=encoder.encode(output.join(''));
      if(csvt){
        const types:string[]=columns.map(csvType);
        if(useGeom){
          if(geometryType==='POINT')types.splice(-2,2,'CoordX','CoordY');
          else types[types.length-1]='WKT';
        }
        bytes=zip({
          'features.csv':bytes,'features.csvt':encoder.encode(csv(types)),
          ...(useGeom&&{'features.prj':encoder.encode(wkt(epsg))}),
        });
      }
    }
    if (format==='geojson') bytes=encoder.encode('{"type":"FeatureCollection","features":['+output.join(',')+']}');
    if (format==='ods') bytes=ods(columns,rows);
    if (format==='kml') bytes=kml(columns,rows,shapes);
    if (format==='shp') bytes=shapefile(rows,columns,shapes,wkt(epsg,true),dbfFields(request.dbfFields),summary?undefined:aliases(request.dbfAliases));
    if (format==='dbf') bytes=dbase(columns,rows,dbfFields(request.dbfFields),summary?undefined:aliases(request.dbfAliases)).dbf;
    if (format==='gml'){
      if(request.version!==undefined&&!oneOf(request.version,['2','3.2']))throw Error('Choose GML 2 or 3.2.');
      bytes=request.version==='3.2'?gml3(columns,rows,shapes,extent,epsg,typeof request.layerName==='string'?request.layerName:''):
        gml(columns,rows,shapes,extent,epsg);
    }
    if (format==='arrow') bytes=geoArrow(columns,rows,binary,metadata(epsg,geometryType,extent));
    if(convert&&['mif','tab'].includes(format)&&rows.some(row=>row.some(v=>typeof v==='string'&&encoder.encode(v).length>254)))
      throw Error('MapInfo text values are limited to 254 bytes. Choose GeoPackage.');
    if (format==='gpkg'||convert) bytes=await geopackage(sqlite,epsg,columns,rows,binary,extent,geometryType);
    if(convert){
      if(!bytes||bytes.length>MAX)throw Error('Export exceeds 96 MiB.');
      const parts=await encodeVector(bytesForTransfer(bytes),format);
      bytes=format==='sqlite'?parts['features.sqlite']:zip(parts);
    }
    if (!bytes?.length || bytes.length>MAX) throw Error('Export exceeds 96 MiB. Select fewer observations.');
    return {bytes,rows:total,extension:csvt||['shp','mif','tab','gdb'].includes(format)?'zip':format,epsg:useGeom?epsg:null};
  } finally {
    await query('DROP TABLE IF EXISTS temp.main.'+data);
    if (selected) await query('DROP TABLE IF EXISTS temp.main.'+ids);
  }
}

export {exportData};
