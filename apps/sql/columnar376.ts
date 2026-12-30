// File > Open only. Input paths are supplied by the private worker staging
// directory. Column names come from DESCRIBE and are always quoted.
import {parseCRS} from '../shared/export-crs17.ts';
import {isRecord,isList} from '../shared/guards.ts';
import {describe,parseGeometry,type Column,type Query} from './query.ts';
const limit=64*1024*1024;
const quote=(s:string)=>'"'+s.replaceAll('"','""')+'"';

function attributeTable(columns: Column[],rows: unknown[][]){
  const encoder=new TextEncoder(),lines: string[]=[];
  let size=0;
  const types=columns.map(([,t])=>/INT/.test(t)?'integer':
    /DOUBLE|FLOAT|DECIMAL/.test(t)?'real':t==='BOOLEAN'?'bool':'string');
  function line(values: unknown[]){
    const text=values.map(v=>v==null?'""':quote(String(v))).join(',')+'\r\n';
    if((size+=encoder.encode(text).length)>limit)throw Error('Converted table exceeds 64 MiB.');
    lines.push(text);
  }
  line(columns.map(([key])=>key));
  for(const row of rows){
    row.forEach((v,i)=>{if(typeof v==='string'&&types[i]==='integer')types[i]='string'});
    line(row);
  }
  return {csv:lines.join(''),options:{delimiter:',',types:Object.fromEntries(columns.map(([key],i)=>[key.trim(),types[i]!]))}};
}
function projection(crs: unknown){
  const id=isRecord(crs)&&isRecord(crs.id)?crs.id:undefined;
  if(crs===undefined||id?.authority==='OGC'&&id.code==='CRS84')return 'EPSG:4326';
  if(id?.authority==='EPSG'&&/^\d{4,6}$/.test(String(id.code)))return 'EPSG:'+id.code;
  throw Error('Choose a file with a known geometry CRS.');
}
function features(fields: string[],rows: unknown[][],crs: string){
  const data=rows.map(row=>{
    const properties=Object.fromEntries(fields.map((field,i)=>[field,row[i]]));
    const id=Object.hasOwn(properties,'geoda_id')?properties.geoda_id:undefined;
    return {type:'Feature',id,properties,geometry:parseGeometry(row.at(-1))};
  });
  const geojson=JSON.stringify({type:'FeatureCollection',features:data,crs:{type:'name',properties:{name:crs}}});
  if(new TextEncoder().encode(geojson).length>limit)throw Error('Converted file exceeds 64 MiB.');
  return {geojson};
}
async function parquet(path: string,query: Query){
  const size=Number((await query('SELECT sum(total_uncompressed_size) FROM parquet_metadata('+path+')')).rows[0]?.[0]);
  if(!(size>0&&size<=2*limit))throw Error('Choose a nonempty Parquet file up to 128 MiB uncompressed.');
  const meta=(await query("SELECT decode(value) FROM parquet_kv_metadata("+path+") WHERE key='geo'::BLOB LIMIT 2")).rows;
  const src='read_parquet('+path+')';
  const columns=await describe(query,'SELECT * FROM '+src);
  if(!columns.length||columns.length>514)throw Error('Choose a table with 1–512 columns.');
  const max=Math.min(100000,Math.floor(8000000/columns.length));
  const read=async (select:string)=>{
    const {rows}=await query('SELECT '+select+' FROM '+src+' LIMIT '+(max+1),max+1);
    if(!rows.length||rows.length>max)throw Error('Choose 1–100,000 rows and at most eight million cells.');
    return rows;
  };
  const scalar=(t:string)=>/^(?:U?(?:TINY|SMALL|BIG|HUGE)?INT(?:EGER)?|VARCHAR|FLOAT|DOUBLE|BOOLEAN|DECIMAL\(\d+,\d+\))$/.test(t);
  if(!meta.length){
    if(columns.some(([,t])=>!scalar(t)))throw Error('Choose scalar attributes and one supported geometry column.');
    return attributeTable(columns,await read('*'));
  }
  if(meta.length!==1)throw Error('Expected one GeoParquet metadata entry.');
  const raw=meta[0]?.[0];
  if(typeof raw!=='string')throw Error('Expected GeoParquet metadata.');
  const geo:unknown=JSON.parse(raw);
  const invalid='Choose a GeoParquet file with one WKB geometry column.';
  if(!isRecord(geo)||typeof geo.primary_column!=='string'||!isRecord(geo.columns))throw Error(invalid);
  const key=geo.primary_column,def=geo.columns[key];
  const kind=columns.find(([name])=>name===key)?.[1];
  if(!isRecord(def)||def.encoding!=='WKB'||(kind!=='BLOB'&&kind!=='GEOMETRY')||Object.keys(geo.columns).length!==1)
    throw Error(invalid);
  const bbox=isRecord(def.covering)?def.covering.bbox:undefined;
  const cover=isRecord(bbox)&&isList(bbox.xmin)?bbox.xmin[0]:undefined;
  const attrs=columns.filter(([name,t])=>name!==key&&!(name===cover&&t.startsWith('STRUCT(')&&isRecord(bbox)&&
    ['xmin','ymin','xmax','ymax'].every(k=>{
      const path=bbox[k];
      return isList(path)&&path[0]===cover&&path[1]===k;
    })));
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
export {parquet,attributeTable};
