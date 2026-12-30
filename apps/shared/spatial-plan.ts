import type {Request,Database,Description,Plan,Metadata} from './table-contracts.ts';
import {oneOf,finite} from './guards.ts';
// Shared DuckDB Spatial planner. Only catalog identifiers and validated constants enter SQL.
// The input geometry column is WGS84. Metric buffers use local projections.
import {ident} from '../sql/query.ts';
import {groups} from './aggregate.ts';
const polygons = "('POLYGON','MULTIPOLYGON')";

async function spatial<T>(request:Request, {tables,describe,query,joinSql,layer}:Pick<Database,'describe'|'query'>&{
  tables?:Database['tables'];joinSql?:(request:Request)=>Promise<string>;layer:(plan:Plan,meta:Metadata)=>T;
}) {
  const {method,name,distance,table,aggregate='count',column,group,predicate='intersects'} = request;
  const source = await describe({name:'geoda'});
  const members = '__members_' + crypto.randomUUID().replaceAll('-', '');
  const count = aggregate === 'count';
  const properties = (t:Description) => t.columns.filter(c => c.name !== '__geoda_id' && c.name !== t.geometry);
  const fields = properties(source);
  const names = new Set(source.columns.map(c=>c.name.toLowerCase()));
  function fresh(s:string) {
    while (names.has(s.toLowerCase())) s = '_' + s;
    names.add(s.toLowerCase());
    return s;
  }
  async function check(t:Description, polygonOnly:boolean) {
    if (!t.geometry) throw Error('Choose a spatial layer.');
    const g = ident(t.geometry);
    const required = polygonOnly ? "ST_GeometryType("+g+") NOT IN "+polygons :
      "ST_GeometryType("+g+") NOT IN ('POINT','POLYGON','MULTIPOLYGON')";
    const invalid = await query('SELECT 1 FROM '+ident(t.name)+' WHERE '+g+' IS NULL OR ST_IsEmpty('+g+
      ') OR '+required+' LIMIT 1');
    if (invalid.length) throw Error(t.name + ' must have nonempty ' +
      (polygonOnly ? 'polygon' : 'point or polygon') + ' geometries.');
  }
  const result = (sql:string,meta:Metadata={}) => layer({name,sql},meta);
  const linked = (expr:string,extra='') => `SELECT a.* EXCLUDE (geometry), ${expr} AS geometry${extra} FROM geoda a`;
  const metric = count ? 'match_count' : aggregate+'_'+column;
  if (method === 'dissolve') {
    await check(source,true);
    const plan=groups(request,fields,members);
    return result(plan.sql,{members,metric:plan.metric,metrics:plan.metrics,group:plan.key});
  }
  if (method === 'buffer') {
    const {units='degrees'} = request;
    if (!oneOf(units,['degrees','m','km']))
      throw Error('Choose degrees, metres or kilometres.');
    const radius = Number(distance) * (units === 'km' ? 1000 : 1);
    if (!finite(distance) || !Number.isFinite(radius) || distance === 0)
      throw Error('Provide a finite, non-zero buffer distance.');
    await check(source,distance < 0);
    let expression = `ST_Buffer(a.geometry,${distance},8)`;
    if (units !== 'degrees') {
      // Build a local WGS84 azimuthal equidistant projection centered on
      // each feature. Radial distances from each center are in metres.
      // For polygons this is a regional planar approximation, not a
      // geodesic offset curve. Exclude date-line discontinuities.
      const wraps = await query(`SELECT 1 FROM geoda WHERE
        ST_XMax(geometry)-ST_XMin(geometry) >= 180 OR
        greatest(abs(ST_YMax(geometry)),abs(ST_YMin(geometry)))+${Math.abs(radius)}/110000 >= 90 LIMIT 1`);
      if (wraps.length) throw Error('Use local features away from the poles and date line.');
      const crs = `('+proj=aeqd +datum=WGS84 +units=m +lat_0=' ||
        CAST(ST_Y(ST_Centroid(a.geometry)) AS DECIMAL(14,10)) ||
        ' +lon_0=' || CAST(ST_X(ST_Centroid(a.geometry)) AS DECIMAL(14,10)))`;
      const projected = `ST_Transform(a.geometry,'EPSG:4326',${crs},always_xy:=true)`;
      expression = `ST_Transform(ST_Buffer(${projected},${radius},8),${crs},'EPSG:4326',always_xy:=true)`;
    }
    const sql = linked(expression,', '+distance+' AS '+ident(fresh('buffer_distance'))+
      ", '"+units+"' AS "+ident(fresh('buffer_units')));
    return result(`SELECT * REPLACE (
      IF(ST_XMax(geometry)-ST_XMin(geometry)>=180 OR ST_XMin(geometry)< -180
        OR ST_XMax(geometry)>180 OR ST_YMin(geometry)< -90 OR ST_YMax(geometry)>90,
        error('Buffer crosses the date line or a pole.'),geometry) AS geometry)
      FROM (${sql}) WHERE NOT ST_IsEmpty(geometry) ORDER BY __geoda_id`);
  }
  if (method === 'aggregate'&&joinSql) {
    // Reuse the Spatial Join zero-match, null and population-stddev conventions.
    const join = await joinSql({table,predicate,aggregate,column});
    const field = fresh(metric);
    return result(`SELECT a.*, b.result AS ${ident(field)} FROM geoda a
      JOIN (${join}) b USING (__geoda_id) ORDER BY a.__geoda_id`,{metric:field});
  }
  if (!tables||!oneOf(method,['clip','intersect','union'])) throw Error('Unknown spatial operation.');
  const target = (await tables()).find(t=>t.name===table);
  if (!target) throw Error('Select an overlay layer.');
  const right = await describe(target);
  await check(source,method==='union');
  await check(right,true);
  // Repair invalid polygon rings only for overlays. Avoid buffering points.
  const clean = (g:string) => `IF(ST_IsValid(${g}), ${g}, ST_Buffer(${g},0))`;
  const mask = clean('b.'+ident(right.geometry!));
  const rightTable = ident(target.name);
  const intersect = (a:string,b:string) => `IF(ST_GeometryType(${a})='POINT',${a},
    ST_CollectionExtract(ST_Intersection(${a},${b}),3))`;
  if (method === 'clip') {
    const sql = linked(intersect(clean('a.geometry'),'m.mask')) +
      ` CROSS JOIN (SELECT ST_Union_Agg(${mask}) AS mask FROM ${rightTable} b) m
        WHERE ST_Intersects(${clean('a.geometry')},m.mask)`;
    return result(`SELECT * FROM (${sql}) WHERE NOT ST_IsEmpty(geometry) ORDER BY __geoda_id`);
  }

  // Union is a two-layer overlay, not a single merged boundary. Keep one row per
  // intersecting pair and the residual of each feature outside the opposite layer.
  // Only areas survive polygon intersections, so touching edges do not become rows.
  const bId = right.columns.some(c=>c.name==='__geoda_id') ?
    'b.__geoda_id::VARCHAR' : 'row_number() OVER ()::VARCHAR';
  const attrs = (t:Description,alias:string,prefix:string) => properties(t).map(c=>
    ', '+alias+'.'+ident(c.name)+' AS '+ident(prefix+c.name)).join('');
  const left = `SELECT a.__geoda_id AS source_id, ${clean('a.geometry')} AS g${attrs(source,'a','left_')}
    FROM geoda a`;
  const other = `SELECT ${bId} AS target_id, ${mask} AS h${attrs(right,'b','right_')}
    FROM ${rightTable} b`;
  const common = `SELECT a.* EXCLUDE(g), b.* EXCLUDE(h), ${intersect('a.g','b.h')} AS geometry
    FROM src a JOIN dst b ON ST_Intersects(a.g,b.h)`;
  const residual = (t:string,g:string,u:string,h:string) => `SELECT x.* EXCLUDE(${g}),
    IF(y.mask IS NULL,x.${g},ST_Difference(x.${g},y.mask)) AS geometry
    FROM ${t} x CROSS JOIN (SELECT ST_Union_Agg(${h}) AS mask FROM ${u}) y`;
  const extras = method==='union' ? ' UNION ALL BY NAME '+residual('src','g','dst','h')+
    ' UNION ALL BY NAME '+residual('dst','h','src','g') : '';
  return result(`WITH src AS (${left}), dst AS (${other}), pieces AS (${common}${extras})
    SELECT *, IF(source_id IS NULL,[],[source_id]) AS ${members}
    FROM pieces WHERE NOT ST_IsEmpty(geometry)
    ORDER BY source_id NULLS LAST, target_id NULLS LAST`,{members});
}
export {spatial};
