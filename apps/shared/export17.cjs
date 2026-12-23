// Scoped export. Coordinates in the core are WGS84 even for layers originally
// loaded in projected units. Use DuckDB Spatial for the forward transformation,
// and common serializers because the Wasm GDAL drivers cannot reliably write.
const {ident,literal} = require('../sql/common.cjs');
const {wkt} = require('./export-crs17.cjs');
const {shapefile,dbase,MAX} = require('./export-shape17.cjs');
const {gml,gml3}=require('./gml32.cjs');
const {geopackage} = require('./export-gpkg17.cjs');

const {metadata,geoArrow}=require('./columnar211.cjs');
const encoder=new TextEncoder();

function csv(values) {
  return values.map(value=>{
    if (value==null) return '';
    const text=String(value);
    return !text || /["\r\n,]|^\s|\s$/.test(text)?'"'+text.replaceAll('"','""')+'"':text;
  }).join(',')+'\r\n';
}

// Match GDAL's CREATE_CSVT column order after the ID, selected fields and
// optional geometry have been resolved. A string that looks numeric stays text.
function csvType({type,numeric}){
  if(type==='BOOLEAN')return 'Integer(Boolean)';
  if(type==='DATE')return 'Date';
  if(type.startsWith('TIMESTAMP'))return 'DateTime';
  if(type.startsWith('TIME'))return 'Time';
  if(!numeric)return 'String';
  if(/^(?:U?(?:TINY|SMALL)INT|INT(?:EGER)?)$/.test(type))return 'Integer';
  return /INT/.test(type)?'Integer64':'Real';
}

async function exportData(request,{query,describe,project,scalar,sqlite,parquet,parquetTable,encodeVector},summary=null) {
  const {format,epsg=4326,selectedKeys,coordinates=false}=request;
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
  if(tableOnly&&(!require('./geometry-outputs.cjs').tableFormats.includes(format)||coordinates))
    throw Error('Choose a compatible export format.');
  const useGeom=!tableOnly&&!(['dbf','ods'].includes(format) || (format==='csv' && !coordinates));
  if (useGeom && !main.geometryType) throw Error('No spatial features. Save the table as CSV or DBF.');
  const selected=request.op==='exportSelected';
  if (selected && (!Array.isArray(selectedKeys) || !selectedKeys.length ||
       selectedKeys.length>main.rows || selectedKeys.some(k=>typeof k!=='string'||!k||k.includes('\0')) ||
       new Set(selectedKeys).size!==selectedKeys.length)) throw Error('Select records before exporting.');
  let total=selected?selectedKeys.length:main.rows;
  const token=crypto.randomUUID().replaceAll('-','');
  const ids='__geo_ids_'+token, data='__geo_data_'+token;
  try {
    if (selected) {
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
    function available(name) {
      while(names.has(name.toLowerCase())) name='_'+name;
      names.add(name.toLowerCase());
      return name;
    }
    const position=available('__geo_position_'+token);
    const id=available(require('./dbf105.cjs').projectId(columns.map(c=>c.name)));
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
    const multi=summary?.grouped&&summary.geometryType!=='Point'&&format==='gdb';
    if (useGeom) attrs.push('ST_Force2D('+(multi?'ST_Multi('+shape+')':shape)+') AS geometry');
    // Never depend on rowid (it may be a user field), or rescan and
    // sort a potentially very large prefix on every batch.
    attrs.push((selected?'s.pos':'row_number() OVER ()')+' AS '+position);
    await query(`CREATE TEMP TABLE ${data} AS SELECT ${attrs.join(',')} FROM ${relation} a `+
      (selected?`JOIN ${ids} s ON a.__geoda_id=s.k ORDER BY s.pos`:''));
    const [[count]]=await query('SELECT count(*) FROM '+data);
    if(summary)total=count;
    if (count!==total) throw Error('The selected features changed. Retry the export.');
    let extent, geometryType;
    if (useGeom) {
      const [[kind,types,x0,y0,x1,y1,nonempty]]=await query(`SELECT
        min(ST_GeometryType(geometry)::VARCHAR), count(distinct ST_GeometryType(geometry)),
        min(ST_XMin(geometry)),min(ST_YMin(geometry)),max(ST_XMax(geometry)),max(ST_YMax(geometry)),
        count(geometry) FROM ${data}`);
      extent=[x0,y0,x1,y1];
      if (nonempty!==total || !extent.every(Number.isFinite))
        throw Error('Missing or invalid geometry. Choose a table format or another projection.');
      geometryType=types===1?kind:'GEOMETRY';
      if (!['POINT','POLYGON','MULTIPOLYGON','GEOMETRY'].includes(geometryType))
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
    const rows=[], geometry=[], output=[];
    if (format==='csv') output.push(csv(columns.map(c=>c.name)));
    const size=Math.min(2048,Math.floor(65536/columns.length));
    const sql=`SELECT * EXCLUDE(${position}${useGeom?',geometry':''})${geom} FROM ${data}`;
    let estimate=0;
    for(let offset=0;offset<total;offset+=size) {
      const batch=await query(sql+` WHERE ${position} BETWEEN ${offset+1} AND ${offset+size} ORDER BY ${position}`,size);
      if (batch.length!==Math.min(size,total-offset)) throw Error('Incomplete export.');
      for(const raw of batch) {
        const row=columns.map((c,i)=>scalar(raw[i],c.type));
        const feature=useGeom && format!=='csv'?raw.at(-1):null;
        estimate+=(feature?.length||0)+row.reduce((n,v)=>n+(typeof v==='string'?v.length:8),0);
        if (estimate>MAX*2) throw Error('Export too large. Choose fewer observations.');
        if (format==='csv') output.push(csvt?csv(row.map(v=>typeof v==='boolean'?Number(v):v)):csv(row));
        else if (format==='geojson') {
          const properties=Object.fromEntries(columns.slice(1).map((c,i)=>[c.name,row[i+1]]));
          output.push(JSON.stringify({type:'Feature',id:row[0],geometry:JSON.parse(feature),properties}));
        } else {
          rows.push(row);
          if (useGeom) geometry.push(wkb?feature:JSON.parse(feature));
        }
      }
    }
    if(format==='postgis')return {rows:total,batch:tableOnly?{columns,rows}:{columns,rows,geometry,geometryType,epsg}};
    if(tableOnly&&format!=='csv'&&(summary||format!=='dbf'))return {rows:total,...await require('./time-file.cjs').tableBytes(
      format,columns,rows,{sqlite,parquetTable,encodeVector},summary?'Aggregate':'Attributes')};
    let bytes;
    if (format==='csv') {
      bytes=encoder.encode(output.join(''));
      if(csvt){
        const types=columns.map(csvType);
        if(useGeom){
          if(geometryType==='POINT')types.splice(-2,2,'CoordX','CoordY');
          else types[types.length-1]='WKT';
        }
        bytes=require('./export-shape17.cjs').zip({
          'features.csv':bytes,'features.csvt':encoder.encode(csv(types)),
          ...(useGeom&&{'features.prj':encoder.encode(wkt(epsg))}),
        });
      }
    }
    if (format==='geojson') bytes=encoder.encode('{"type":"FeatureCollection","features":['+output.join(',')+']}');
    if (format==='ods') bytes=require('./documents212.cjs').ods(columns,rows);
    if (format==='kml') bytes=require('./documents212.cjs').kml(columns,rows,geometry);
    if (format==='shp') bytes=shapefile(rows,columns,geometry,wkt(epsg,true),request.dbfFields,summary?undefined:request.dbfAliases);
    if (format==='dbf') bytes=dbase(columns,rows,request.dbfFields,summary?undefined:request.dbfAliases).dbf;
    if (format==='gml'){
      if(![undefined,'2','3.2'].includes(request.version))throw Error('Choose GML 2 or 3.2.');
      bytes=request.version==='3.2'?gml3(columns,rows,geometry,extent,epsg,request.layerName):
        gml(columns,rows,geometry,extent,epsg);
    }
    if (format==='arrow') bytes=geoArrow(columns,rows,geometry,metadata(epsg,geometryType,extent));
    if(convert&&['mif','tab'].includes(format)&&rows.some(row=>row.some(v=>typeof v==='string'&&encoder.encode(v).length>254)))
      throw Error('MapInfo text values are limited to 254 bytes. Choose GeoPackage.');
    if (format==='gpkg'||convert) bytes=await geopackage(sqlite,epsg,columns,rows,geometry,extent,geometryType);
    if(convert){
      if(bytes.length>MAX)throw Error('Export exceeds 96 MiB.');
      const parts=await encodeVector(bytes,format);
      bytes=format==='sqlite'?parts['features.sqlite']:require('./export-shape17.cjs').zip(parts);
    }
    if (!bytes?.length || bytes.length>MAX) throw Error('Export exceeds 96 MiB. Select fewer observations.');
    return {bytes,rows:total,extension:csvt||['shp','mif','tab','gdb'].includes(format)?'zip':format,epsg:useGeom?epsg:null};
  } finally {
    await query('DROP TABLE IF EXISTS temp.main.'+data);
    if (selected) await query('DROP TABLE IF EXISTS temp.main.'+ids);
  }
}

module.exports={exportData};
