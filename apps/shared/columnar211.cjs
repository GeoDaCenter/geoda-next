// GeoParquet and GeoArrow store normalized 2D WKB with explicit CRS metadata.
// epsg211.json comes from projinfo -o PROJJSON -q EPSG:<code> without area of use.
const definitions=require('./epsg211.json');
const {wkt}=require('./export-crs17.cjs');
function projection(code){
  wkt(code);
  if(definitions[code])return definitions[code];
  const zone=code%100,south=code>=32700;
  const crs=structuredClone(definitions[32616]);
  crs.conversion.name='UTM zone '+zone+(south?'S':'N');
  crs.name='WGS 84 / '+crs.conversion.name;
  crs.id.code=code;
  for(const p of crs.conversion.parameters){
    if(p.id.code===8802)p.value=zone*6-183;
    if(p.id.code===8807)p.value=south?10000000:0;
  }
  return crs;
}
function metadata(epsg,kind,bbox){
  const name=({POINT:'Point',POLYGON:'Polygon',MULTIPOLYGON:'MultiPolygon'})[kind];
  const geometry={encoding:'WKB',geometry_types:name?[name]:[],crs:projection(epsg),bbox};
  return {version:'1.0.0',primary_column:'geometry',columns:{geometry}};
}

function geoArrow(columns,rows,geometry,geo){
  const A=require('apache-arrow/Arrow.es2015.min');
  const entries=columns.map(({name,type,numeric},i)=>{
    const dtype=numeric?new A.Float64():type==='BOOLEAN'?new A.Bool():new A.Utf8();
    return [name,A.vectorFromArray(rows.map(r=>r[i]),dtype)];
  });
  const bytes=geometry.map(hex=>{
    const data=new Uint8Array(hex.length/2);
    for(let i=0;i<data.length;i++)data[i]=parseInt(hex.slice(i*2,i*2+2),16);
    return data;
  });
  entries.push(['geometry',A.vectorFromArray(bytes,new A.Binary())]);
  const table=new A.Table(Object.fromEntries(entries));
  // GDAL reads legacy schema-level GeoArrow CRS as WKT. Other consumers
  // use the field extension below, which carries PROJJSON.
  const g=geo.columns.geometry;
  table.schema.metadata.set('geo',JSON.stringify({schema_version:'0.1.0',primary_column:'geometry',
    columns:{geometry:{encoding:'geoarrow.wkb',crs:wkt(g.crs.id.code),bbox:g.bbox}}}));
  const field=table.schema.fields.find(f=>f.name==='geometry');
  field.metadata.set('ARROW:extension:name','geoarrow.wkb');
  field.metadata.set('ARROW:extension:metadata',JSON.stringify({crs:geo.columns.geometry.crs}));
  return A.tableToIPC(table,'file');
}
module.exports={metadata,geoArrow};
