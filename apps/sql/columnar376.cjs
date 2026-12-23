// File > Open only. Input paths are supplied by the private worker staging
// directory. Column names come from DESCRIBE and are always quoted.
const {parseCRS}=require('../shared/export-crs17.cjs');
const limit=64*1024*1024;
const quote=s=>'"'+s.replaceAll('"','""')+'"';

function attributeTable(columns,rows){
  const encoder=new TextEncoder(),lines=[];
  let size=0;
  const types=columns.map(([,t])=>/INT/.test(t)?'integer':
    /DOUBLE|FLOAT|DECIMAL/.test(t)?'real':t==='BOOLEAN'?'bool':'string');
  function line(values){
    const text=values.map(v=>v==null?'""':quote(String(v))).join(',')+'\r\n';
    if((size+=encoder.encode(text).length)>limit)throw Error('Converted table exceeds 64 MiB.');
    lines.push(text);
  }
  line(columns.map(([key])=>key));
  for(const row of rows){
    row.forEach((v,i)=>{if(typeof v==='string'&&types[i]==='integer')types[i]='string'});
    line(row);
  }
  return {csv:lines.join(''),options:{delimiter:',',types:Object.fromEntries(columns.map(([key],i)=>[key.trim(),types[i]]))}};
}
function projection(crs){
  if(crs===undefined||crs?.id?.authority==='OGC'&&crs.id.code==='CRS84')return 'EPSG:4326';
  if(crs?.id?.authority==='EPSG'&&/^\d{4,6}$/.test(crs.id.code))return 'EPSG:'+crs.id.code;
  throw Error('Choose a file with a known geometry CRS.');
}
function features(fields,rows,crs){
  const data=rows.map(row=>{
    const properties=Object.fromEntries(fields.map((field,i)=>[field,row[i]]));
    const id=Object.hasOwn(properties,'geoda_id')?properties.geoda_id:undefined;
    return {type:'Feature',id,properties,geometry:JSON.parse(row.at(-1))};
  });
  const geojson=JSON.stringify({type:'FeatureCollection',features:data,crs:{type:'name',properties:{name:crs}}});
  if(new TextEncoder().encode(geojson).length>limit)throw Error('Converted file exceeds 64 MiB.');
  return {geojson};
}
async function parquet(path,query){
  const [size]=(await query('SELECT sum(total_uncompressed_size) FROM parquet_metadata('+path+')')).rows[0];
  if(!(size>0&&size<=2*limit))throw Error('Choose a nonempty Parquet file up to 128 MiB uncompressed.');
  const meta=(await query("SELECT decode(value) FROM parquet_kv_metadata("+path+") WHERE key='geo'::BLOB LIMIT 2")).rows;
  const src='read_parquet('+path+')';
  const columns=(await query('DESCRIBE SELECT * FROM '+src)).rows;
  if(!columns.length||columns.length>514)throw Error('Choose a table with 1–512 columns.');
  const max=Math.min(100000,Math.floor(8000000/columns.length));
  const read=async select=>{
    const {rows}=await query('SELECT '+select+' FROM '+src+' LIMIT '+(max+1),max+1);
    if(!rows.length||rows.length>max)throw Error('Choose 1–100,000 rows and at most eight million cells.');
    return rows;
  };
  const scalar=t=>/^(?:U?(?:TINY|SMALL|BIG|HUGE)?INT(?:EGER)?|VARCHAR|FLOAT|DOUBLE|BOOLEAN|DECIMAL\(\d+,\d+\))$/.test(t);
  if(!meta.length){
    if(columns.some(([,t])=>!scalar(t)))throw Error('Choose scalar attributes and one supported geometry column.');
    return attributeTable(columns,await read('*'));
  }
  if(meta.length!==1)throw Error('Expected one GeoParquet metadata entry.');
  const geo=JSON.parse(meta[0][0]),key=geo.primary_column;
  const def=geo.columns?.[key];
  const kind=columns.find(([name])=>name===key)?.[1];
  if(def?.encoding!=='WKB'||!['BLOB','GEOMETRY'].includes(kind)||Object.keys(geo.columns).length!==1)
    throw Error('Choose a GeoParquet file with one WKB geometry column.');
  const bbox=def.covering?.bbox;
  const cover=bbox?.xmin?.[0];
  const attrs=columns.filter(([name,t])=>name!==key&&!(name===cover&&t.startsWith('STRUCT(')&&
    ['xmin','ymin','xmax','ymax'].every(k=>bbox[k]?.[0]===cover&&bbox[k]?.[1]===k)));
  if(attrs.some(([,t])=>!scalar(t)))throw Error('Choose scalar attributes and one supported geometry column.');
  let crs=projection(def.crs);
  let shape=kind==='BLOB'?'ST_GeomFromWKB('+quote(key)+')':quote(key);
  try{parseCRS(crs)}catch{
    shape="ST_Transform("+shape+",'"+crs+"','EPSG:4326',always_xy := true)";
    crs='EPSG:4326';
  }
  const fields=attrs.map(([name])=>name);
  const select=[...fields.map(quote),'ST_AsGeoJSON(ST_Force2D('+shape+'))::VARCHAR'].join(',');
  return features(fields,await read(select),crs);
}
module.exports={parquet,attributeTable};
