import type {Helpers,Request,Description} from './table-contracts.ts';
// A Stack in GeoDa is either append-by-record or a full outer key
// join. Existing geometry wins on matching IDs. Only rows originating from
// the current table participate in its brush-and-link preview.
import {ident} from '../sql/query.ts';

async function stack(request:Request & {fields:{column:string;field:string}[]},
  {left,right,joinKey,query,project,label,layer}:Pick<Helpers,'query'|'project'|'label'|'layer'> & {
    left:Description;right:Description;joinKey:(table:Description,key:unknown)=>Promise<string>;
  }){
  const {mode,currentKey,importKey,fields,overwrite,name}=request;
  const tableOnly=!left.spatial;
  if(tableOnly!==!right.spatial)throw Error('Stack two tables or two spatial layers.');
  if(!right.rows)throw Error('Choose a nonempty import layer.');
  const family=async (t:Description)=>{
    if(!t.geometry)throw Error('Stack requires matching geometry types.');
    const g=ident(t.geometry);
    const kinds=await query(`SELECT DISTINCT CASE ST_GeometryType(${g})::VARCHAR
      WHEN 'POINT' THEN 'point' WHEN 'POLYGON' THEN 'area' WHEN 'MULTIPOLYGON' THEN 'area'
      ELSE NULL END FROM ${ident(t.name)}`);
    if(kinds.length!==1||!kinds[0]![0])throw Error('Stack requires complete point or polygon geometry.');
    return kinds[0]![0];
  };
  if(!tableOnly&&await family(left)!==await family(right))throw Error('Stack requires matching geometry types.');
  if(mode==='order'&&right.kind==='VIEW')throw Error('Choose key values when stacking a view.');

  const columns=left.columns.filter(c=>c.name!==left.geometry&&c.name!=='__geoda_id');
  const targets=new Map(columns.map(c=>[c.name.toLowerCase(),c]));
  const additions=new Map<string,{field:string;sql:string}>(),seen=new Set<string>();
  for(const {column,field} of fields){
    const c=right.columns.find(c=>c.name===column);
    if(!c||seen.has(column)||c.name===right.geometry||/^__geoda_ids?$/i.test(column))
      throw Error('Choose each import attribute once.');
    seen.add(column);
    const out=label(field,'field'),key=out.toLowerCase();
    if(additions.has(key)||/^(geometry|__geoda_ids?)$/.test(key))
      throw Error('Choose unique attribute names.');
    const old=targets.get(key);
    if(old){
      if(!overwrite||key!==column.toLowerCase())throw Error('Rename conflicting field '+out+'.');
      if(old.type!==c.type&&!(old.numeric&&c.numeric))throw Error('Incompatible types for '+out+'.');
    }
    additions.set(key,{field:old?.name||out,sql:project('b',column,c.type)});
  }
  const keyed=mode==='key';
  const l=keyed?await joinKey(left,currentKey):'NULL';
  const r=keyed?await joinKey(right,importKey):'NULL';
  const token=crypto.randomUUID().replaceAll('-','');
  const id='__key_'+token,pos='__position_'+token,members='__members_'+token;
  const select=columns.map(c=>{
    const update=additions.get(c.name.toLowerCase());
    const source=project('a',c.name,c.type);
    const sql=update?`CASE WHEN b.${pos} IS NULL THEN ${source} ELSE ${update.sql} END`:source;
    return sql+' AS '+ident(c.name);
  });
  for(const [key,attr] of additions)if(!targets.has(key))select.push(attr.sql+' AS '+ident(attr.field));
  if(!tableOnly)select.push(`COALESCE(a.${ident(left.geometry!)},b.${ident(right.geometry!)}) AS geometry`);
  select.push(`IF(a.__geoda_id IS NULL,[],[a.__geoda_id]) AS ${members}`);
  const relation=(table:Description,expr:string)=>`(SELECT *,${expr} AS ${id},row_number() OVER () AS ${pos} FROM ${ident(table.name)})`;
  const sql=`SELECT ${select.join(',')} FROM ${relation(left,l)} a
    FULL OUTER JOIN ${relation(right,r)} b ON ${keyed?'a.'+id+'=b.'+id:'FALSE'}
    ORDER BY a.${pos} NULLS LAST,b.${pos} NULLS LAST`;
  const metrics=Array.from(additions.values(),a=>a.field);
  const result=await layer({name:label(name,'layer'),sql},{members,metric:metrics[0]!,metrics,tableOnly});
  const appended=result.rows-left.rows,matched=right.rows-appended;
  if(appended<0||matched<0||(!keyed&&matched))throw Error('Incomplete Stack result.');
  return {...result,stack:{metrics,appended,matched,existing:left.rows,...(tableOnly?{tableOnly:true}:{})}};
}
export {stack};
