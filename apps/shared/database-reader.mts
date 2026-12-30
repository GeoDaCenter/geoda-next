// Both the desktop main process and the optional loopback Web host use this
// reader. No DSNs, SQL strings, filesystem paths or arbitrary table names
// are accepted from the renderer.
import postgres from 'postgres';
import {settings,local,type Settings,type Server} from './database-input.ts';
import {isRecord} from './guards.ts';
type Layer = {namespace:string;relation:string;column:string;srid:number;geometry:string;dimension:number};
type Entry = {name:string;rows:number} & ({geometry:string;crs:string}|{tableOnly:true});
const maxBytes=32*1024*1024,maxRows=100000;
class DisplayError extends Error {}

export function connection({host,port,database,user,password}:Settings,readOnly:boolean){
  // Explicit parameters only. Never fall back to the operator's PGPASSWORD.
  // postgres omits false startup values. Send PostgreSQL's explicit 'off' for writes.
  const connection:Record<string,string|number>={application_name:'GeoDa Next',statement_timeout:15000,
    default_transaction_read_only:readOnly?'on':'off',search_path:'pg_catalog'};
  return postgres({host,port:Number(port),database,user,password:()=>password,
    ssl:local(host)?false:{rejectUnauthorized:true},max:1,connect_timeout:8,fetch_types:false,
    onnotice:()=>{},debug:false,connection});
}

// Fixed PostGIS projections only. Never interpolate a supplied relation name.
async function metadataCsv(columns:string[], rows:Iterable<unknown[]>|AsyncIterable<unknown[]>) {
  const line=(values:unknown[])=>values.map(v=>v==null?'':'"'+String(v).replaceAll('"','""')+'"').join(',');
  const parts=[line(columns)];
  let size=Buffer.byteLength(parts[0]!)+1;
  for await(const row of rows){
    const text=line(row);
    size+=Buffer.byteLength(text)+1;
    if(size>maxBytes||parts.length>maxRows)throw new DisplayError('Choose a table up to 100,000 rows and 32 MiB.');
    parts.push(text);
  }
  if(parts.length===1)throw new DisplayError('This table is empty.');
  return {csv:parts.join('\n')};
}

export async function readDatabase(request:unknown,allowed?:Server){
  const parsed=settings(request);
  if('error' in parsed)return parsed;
  const input=parsed.value;
  const {host,port,layer}=input;
  if(allowed&&(host!==allowed.host||port!==allowed.port))return {error:'This server is not enabled.'};
  const sql=connection(input,true);
  try{
    return await sql.begin('read only',async tx=>{
      // The public PostGIS extension provides geometry_columns. Re-read it
      // on Open, so a client cannot supply an unlisted identifier.
      const layers=await tx<Layer[]>`
        SELECT g.f_table_schema AS namespace, g.f_table_name AS relation,
          g.f_geometry_column AS column, g.srid, g.type AS geometry, g.coord_dimension AS dimension
        FROM public.geometry_columns g
        JOIN pg_namespace n ON n.nspname=g.f_table_schema
        JOIN pg_class c ON c.relnamespace=n.oid AND c.relname=g.f_table_name
        WHERE has_schema_privilege(n.oid,'USAGE') AND has_table_privilege(c.oid,'SELECT')
          AND g.srid>0 AND g.type IN ('POINT','MULTIPOINT','LINESTRING','MULTILINESTRING','POLYGON','MULTIPOLYGON','GEOMETRY')
        ORDER BY 1,2,3 LIMIT 4097`;
      if(layers.length>4096)throw new DisplayError('Too many layers. Limit access to 4,096 layers.');
      const list:Entry[]=layers.map(l=>({name:[l.namespace,l.relation,l.column].map(quote).join('.'),
        geometry:l.geometry,crs:'EPSG:'+l.srid,rows:-1}));
      if(input.showMetadata===true){
        if(layers.length)list.push({name:'geometry_columns',tableOnly:true,rows:layers.length});
        const [ref]=await tx`
          SELECT 1 FROM pg_class c JOIN pg_namespace n ON c.relnamespace=n.oid
          WHERE n.nspname='public' AND c.relname='spatial_ref_sys' AND c.relkind='r'
            AND has_schema_privilege(n.oid,'USAGE') AND has_table_privilege(c.oid,'SELECT')`;
        if(ref)list.push({name:'spatial_ref_sys',tableOnly:true,rows:-1});
        if(layer==='geometry_columns'&&layers.length){
          return metadataCsv(['f_table_schema','f_table_name','f_geometry_column','coord_dimension','srid','type'],
            layers.map(l=>[l.namespace,l.relation,l.column,l.dimension,l.srid,l.geometry]));
        }
        if(layer==='spatial_ref_sys'&&ref){
          const rows=tx`SELECT srid,auth_name,auth_srid,srtext,proj4text
            FROM public.spatial_ref_sys ORDER BY srid LIMIT ${maxRows+1}`.values();
          async function* records(){
            for await(const batch of rows.cursor(64))yield* batch;
          }
          return metadataCsv(['srid','auth_name','auth_srid','srtext','proj4text'],records());
        }
      }
      if(!list.length)throw new DisplayError('No readable PostGIS layers with a known SRID.');
      if(layer===undefined)return {layers:list};
      const item=layers[list.findIndex(l=>l.name===layer)];
      if(!item)throw new DisplayError('Layer unavailable. Connect again.');
      const {namespace,relation,column}=item;
      const table=tx.unsafe(quote(namespace)+'.'+quote(relation)),geom=tx.unsafe(quote(column));
      const rows=tx`SELECT json_build_object('type','Feature',
        'properties',to_jsonb(t)-${column}::text,
        'geometry',public.ST_AsGeoJSON(public.ST_Transform(t.${geom},4326),15,0)::json)::text
        FROM ${table} t LIMIT ${maxRows+1}`.values();
      const parts=[];
      let size=0;
      for await(const chunk of rows.cursor(64)){
        for(const [line] of chunk){
          if(typeof line!=='string')throw Error('Invalid spatial row');
          size+=Buffer.byteLength(line)+1;
          if(size>maxBytes||parts.length>=maxRows)throw new DisplayError('Choose a layer up to 100,000 features and 32 MiB.');
          parts.push(line);
        }
      }
      if(!parts.length)throw new DisplayError('This layer is empty.');
      return {geojson:'{"type":"FeatureCollection","features":['+parts.join(',')+']}'};
    });
  }catch(err){
    if(err instanceof DisplayError)return {error:err.message};
    if(isRecord(err)&&err.code==='28P01')return {error:'Check the user name and password.'};
    if(isRecord(err)&&err.code==='42P01')return {error:'PostGIS geometry_columns is unavailable in the public schema.'};
    return {error:'Could not read the database. Check connection settings, TLS and layer permissions.'};
  }finally{await sql.end({timeout:1})}
}

// PostgreSQL identifiers may include dots and quotes. Treat each component
// as one identifier, even when its name contains a literal dot.
export function quote(s:string){return '"'+s.replaceAll('"','""')+'"'}
