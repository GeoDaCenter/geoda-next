import {shapefile,MAX} from './export-shape17.cjs';
import {wkt} from './export-crs17.cjs';

// Detached Tools > Shape output. Coordinates and rows both come from the
// same Rust-built layer, including filtering and actual projected vertices.
export async function shapeOutput(client,epoch,shape,format,epsg,settings={}){
  const data=await client.shapeOutput({epoch,shape,epsg});
  const {rows,keys,columns,types,coordinates}=data;
  const count=keys.length;
  if(!count||rows.length!==count||columns.length!==types.length||data.epsg!==epsg||
     coordinates.length!==count||new Set(keys).size!==count||rows.some(r=>r.length!==columns.length))
    throw Error('Incomplete shape output.');
  const point=shape.kind==='points'||shape.kind==='derived'&&['mean','centroid'].includes(shape.method);
  const type=point?'Point':'Polygon';
  const geometry=coordinates.map(coords=>({type,coordinates:coords}));
  if(format==='geojson'&&epsg===4326){
    const features=rows.map((row,i)=>JSON.stringify({type:'Feature',id:keys[i],geometry:geometry[i],
      properties:Object.fromEntries(columns.map((name,j)=>[name,row[j]]))}));
    const bytes=new TextEncoder().encode('{"type":"FeatureCollection","features":['+features.join(',')+']}');
    if(bytes.length>MAX)throw Error('Export exceeds 96 MiB. Select fewer observations.');
    return {rows:count,extension:format,bytes};
  }

  if(columns.length>=512)throw Error('Allow one extra column for the feature ID (up to 511 attributes).');
  const used=new Set(columns.map(n=>n.toLowerCase()));
  let id='geoda_id';
  while(used.has(id))id='_'+id;
  const fields=[{name:id,type:'VARCHAR'},...columns.map((name,i)=>({name,numeric:types[i]==='number',
    type:types[i]==='bool'?'BOOLEAN':types[i]==='number'?'DOUBLE':'VARCHAR'}))];
  const records=rows.map((row,i)=>[keys[i],...row]);
  if(format!=='shp')return client.sql({epoch,op:'tools',request:{
    ...settings,op:'generatedExport',format,epsg,columns:fields,rows:records,geometry
  }});
  const bytes=shapefile(records,fields,geometry,wkt(epsg,true),settings.dbfFields);
  return {rows:count,extension:'zip',bytes};
}
