// Read metadata through the same sandboxed DuckDB/GDAL session as ST_Read.
// Only a layer explicitly listed in this file can be opened. FileGDB and
// GeoPackage expose ordinary tables in addition to projected feature classes.
type LayerQuery = (sql: string,limit: number)=>Promise<{rows: unknown[][];truncated: boolean}>;
export async function featureLayers(query: LayerQuery,path: string,includeTables=false) {
  const {rows,truncated}=await query(`SELECT l.name,l.feature_count,l.geometry_fields[1].type,
    l.geometry_fields[1].crs.auth_name,l.geometry_fields[1].crs.auth_code,len(l.geometry_fields)
    FROM (SELECT unnest(layers) AS l FROM ST_Read_Meta(${path}))
    WHERE len(l.geometry_fields) ${includeTables?'IN (0,1)':'=1'}`,1024);
  if(truncated)throw Error('Choose a database with up to 1,024 vector layers.');
  if(!rows.length)throw Error('No spatial feature tables in this database.');
  const names=new Set<string>();
  return rows.map(([name,rows,geometry,authority,code,n])=>{
    if(typeof name!=='string'||!name||/[\0-\x1f]/.test(name)||names.has(name.toLowerCase()))
      throw Error('Expected unique feature layer names.');
    names.add(name.toLowerCase());
    if(typeof rows!=='number')throw Error('Invalid layer feature count.');
    if(includeTables&&n===0)return {name,rows,tableOnly:true};
    const crs=(String(authority)+':'+String(code)).toUpperCase();
    return {name,rows,geometry,crs:/^(EPSG:\d+|OGC:CRS84)$/.test(crs)?crs:null};
  });
}
