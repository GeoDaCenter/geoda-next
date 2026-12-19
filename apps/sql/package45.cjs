// Read metadata through the same sandboxed DuckDB/GDAL session as ST_Read.
// Only a feature layer explicitly listed in this file can be opened.
async function featureLayers(query,path) {
  const {rows,truncated}=await query(`SELECT l.name,l.feature_count,l.geometry_fields[1].type,
    l.geometry_fields[1].crs.auth_name,l.geometry_fields[1].crs.auth_code
    FROM (SELECT unnest(layers) AS l FROM ST_Read_Meta(${path}))
    WHERE len(l.geometry_fields)=1`,1024);
  if(truncated)throw Error('Choose a GeoPackage with up to 1,024 vector layers.');
  if(!rows.length)throw Error('No spatial feature tables in this GeoPackage.');
  const names=new Set();
  return rows.map(([name,rows,geometry,authority,code])=>{
    if(!name||/[\0-\x1f]/.test(name)||names.has(name.toLowerCase()))
      throw Error('Expected unique GeoPackage layer names.');
    names.add(name.toLowerCase());
    const crs=String(authority+':'+code).toUpperCase();
    return {name,rows,geometry,crs:/^(EPSG:\d+|OGC:CRS84)$/.test(crs)?crs:null};
  });
}
module.exports={featureLayers};
