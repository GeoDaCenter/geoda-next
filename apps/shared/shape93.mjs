// Preserve row keys and all scalar attributes when saving the geometry
// shown in Shape Centers and Thiessen Polygons. The rendered SVG uses a
// simplified boundary and is deliberately never used for file export.
import {shapefile} from './export-shape17.cjs';
import {wkt} from './export-crs17.cjs';

export async function shapeFile93(data,query,name){
  const {keys,columns,points,rings,method,epsg}=data;
  const base=name.trim().replace(/\.(?:zip|shp)$/i,'');
  if(!base||/[\x00-\x1f\x7f/\\:]/.test(base)||base.startsWith('.')||new TextEncoder().encode(base).length>200)
    throw Error('Enter a file name without a path, up to 200 bytes.');
  if(!['mean','centroid','thiessen'].includes(method)||!keys?.length||
      points.length!==keys.length||(method==='thiessen'&&rings?.length!==keys.length))
    throw Error('Preview a complete point or Thiessen layer first.');
  if(columns.length>=512)throw Error('Allow one extra column for the feature ID (up to 511 attributes).');
  const prj=wkt(epsg,true);
  const rows=[];
  const used=new Set(columns.map(n=>n.toLowerCase()));
  let id='geoda_id';
  while(used.has(id))id='_'+id;
  const limit=Math.min(1024,Math.floor(65536/columns.length));
  let types;
  const stale=()=>{throw Error('The geometry source changed. Reopen this map before saving.');};
  for(let start=0;start<keys.length;start+=limit){
    const block=await query({model:'geometry',method:'attributes',options:{start,limit}});
    const n=Math.min(limit,keys.length-start);
    if(!block||block.rows.length!==n||block.keys.length!==n||block.fields.length!==columns.length||
       block.types.length!==columns.length||block.fields.some((v,i)=>v!==columns[i])||
       (types&&types.some((v,i)=>block.types[i]!==v)))stale();
    types=block.types;
    for(let i=0;i<n;i++){
      const row=block.rows[i],key=block.keys[i];
      if(key!==keys[start+i]||row.length!==columns.length)stale();
      rows.push([key,...row]);
    }
  }
  const fields=[{name:id,type:'VARCHAR'},...columns.map((name,i)=>({name,numeric:types[i]==='number',
    type:types[i]==='bool'?'BOOLEAN':types[i]==='number'?'DOUBLE':'VARCHAR'}))];
  const geometry=method==='thiessen'?rings.map(ring=>({type:'Polygon',coordinates:[ring]})):
    points.map(coordinates=>({type:'Point',coordinates}));
  return {name:base,bytes:shapefile(rows,fields,geometry,prj),extension:'zip'};
}
