import {isList,isRecord,isStringList,finite} from './guards.ts';

export type Field = {field:string;values:unknown[];integer?:boolean};
export type Write = {keys:string[]} & (Field & {fields?:never}|{fields:Field[];field?:never;values?:never;series?:unknown});
type Derived = {name:string;geojson:unknown;linked:boolean;members?:string[][]};
export type Preview = {
  columns:string[];count:number;keys:string[];rows:unknown[][];links:(number[]|null)[];linked:number;
  sorted:number[];slots?:Uint32Array;apply?:Write|Derived;
  merge?:{matched:number;unmatched:number;unused:number;matchedRows:boolean[];columns:Field[]};
  replacement?:{before:unknown[];previous?:unknown[][]};
};

function write(result:Preview):Write{
  if(!result.apply||!('keys' in result.apply))throw Error('Expected a keyed preview.');
  return result.apply;
}

// Reuse SQL result identity checks even when DuckDB returns a different order.
import { sqlResult } from './SqlRows.ts';

export function quoted(name: string) {
  return '"' + name.replaceAll('"', '""') + '"';
}

export function tableQuery(table: string) {
  return 'SELECT * FROM ' + quoted(table);
}

const pageSize=100;

// Validate the full keyed write once, including records beyond page one.
// Keep only the row-to-slot permutation, not a second copy of the values.
function keyedPreview({sourceKeys,keys,values,field}: Field & {sourceKeys:string[];keys:string[]},count: number){
  if(!Array.isArray(sourceKeys)||sourceKeys.length!==count||sourceKeys.some(k=>typeof k!=='string'))
    throw Error('Expected one source key per record.');
  const remaining=new Map(sourceKeys.map((k,i)=>[k,i]));
  const slots=new Uint32Array(count);
  for(let i=0;i<count;i++){
    const slot=remaining.get(keys[i]!);
    if(slot===undefined)throw Error('Duplicate or unrecognized source key.');
    slots[i]=slot;
    remaining.delete(keys[i]!);
  }
  const rows=keys.slice(0,pageSize).map((key,i)=>[key,values[i]]);
  return {columns:['__geoda_id',field],count,keys:sourceKeys,slots,rows,
    links:rows.map((_,i)=>[slots[i]!]),linked:rows.length,sorted:rows.map((_,i)=>i),
    apply:{field,keys,values}};
}

export function reviewIndices(result: Preview,filter: string,search: string){
  if(!result.slots)return null;
  const byKey=['matched','unmatched','matchedMissing'].includes(filter);
  if(byKey&&!result.merge)throw Error('Open a Merge preview to filter by matching keys.');
  const text=search.toLowerCase();
  if(!text&&filter==='all')return null;
  const {keys,values,fields}=write(result);
  const before=result.replacement?.before;
  const indices=[];
  for(let i=0;i<keys.length;i++){
    if(text&&!keys[i]!.toLowerCase().includes(text))continue;
    if(byKey&&result.merge!.matchedRows[i] !== (filter!=='unmatched'))continue;
    if((filter==='missing'||filter==='matchedMissing')&&!(fields?fields.some(f=>f.values[i]==null):values[i]==null))continue;
    if(fields&&result.replacement?.previous){
      const prior=result.replacement.previous;
      if(filter==='changed'&&!fields.some((f,j)=>prior[j]![i]!==f.values[i]))continue;
      if(filter==='cleared'&&!fields.some((f,j)=>prior[j]![i]!=null&&f.values[i]==null))continue;
      if(filter==='filled'&&!fields.some((f,j)=>prior[j]![i]==null&&f.values[i]!=null))continue;
      indices.push(i);
      continue;
    }
    if(!values&&filter!=='all'&&filter!=='missing'&&!byKey)throw Error('Expected previous values for all fields.');
    if(filter==='changed'&&before?.[i]===values?.[i])continue;
    if(filter==='cleared'&&!(before?.[i]!=null&&values?.[i]==null))continue;
    if(filter==='filled'&&!(before?.[i]==null&&values?.[i]!=null))continue;
    indices.push(i);
  }
  return indices;
}

// All columns, old values and selections use the same result indices.
// Changing the review page never reruns an expression or changes the write.
export function reviewPage(result: Preview,indices: number[]|null,requested: number){
  const {slots}=result;
  if(!slots)return {...result,indices:result.sorted,total:result.rows.length,page:0,pages:1,start:0};
  const total=indices?.length??result.count;
  const pages=Math.max(1,Math.ceil(total/pageSize));
  const page=Math.max(0,Math.min(pages-1,requested));
  const start=page*pageSize;
  const order=Array.from({length:Math.min(pageSize,total-start)},(_,i)=>indices?indices[start+i]!:start+i);
  const {keys,fields,values}=write(result);
  const first=fields?fields[0]!.values:values;
  return {indices:order,rows:order.map(i=>[keys[i],first[i]]),links:order.map(i=>[slots[i]!]),
    sorted:order.map((_,i)=>i),page,pages,start,total};
}

// Readers share the exact arrays shown in the open panel. The token changes
// even if another calculation uses the same data epoch and output name.
let openPreview: {epoch: string|number; result: Preview; id:string}|undefined;
export function trackPreview(epoch: string|number,result: Preview|null){
  if(!result?.slots)return;
  const id=Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('');
  const entry={epoch,result,id};
  openPreview=entry;
  return ()=>{if(openPreview===entry)openPreview=undefined};
}

export function readTablePreview({epoch,previewId,page=0,filter='all',search=''}: {epoch: string|number;previewId?:string;page?:number;filter?:string;search?:string}){
  const entry=openPreview;
  if(!entry||epoch!==entry.epoch||previewId!==undefined&&previewId!==entry.id)
    throw Error('Stale or closed table preview. Open a Calculator, Merge or Join preview first.');
  if(page>0&&!previewId)throw Error('Invalid request. Use previewId from the first page.');
  const {result}=entry;
  const {replacement}=result;
  const apply=write(result);
  if(!replacement&&filter!=='all'&&filter!=='missing'&&!(result.merge&&['matched','unmatched','matchedMissing'].includes(filter)))
    throw Error('Invalid filter. Open a replacement preview to compare values.');
  const view=reviewPage(result,reviewIndices(result,filter,search),page);
  if(view.page!==page)throw Error('Invalid preview page.');
  const fields=apply.fields??[apply];
  const reply={
    epoch,previewId:entry.id,fields:fields.map(f=>f.field),page,pages:view.pages,
    totalMatches:view.total,totalRows:result.count,
    rows:view.indices.map(i=>({
      key:apply.keys[i],values:fields.map(f=>f.values[i]),
      ...(result.merge&&{matched:result.merge!.matchedRows[i]}),
      ...(replacement?{before:replacement.previous?.map(p=>p[i])??replacement.before[i]}:{})
    }))
  };
  if(new TextEncoder().encode(JSON.stringify(reply)).length>350000)
    throw Error('Preview page too large. Narrow the row key search.');
  return reply;
}

export function toolPreview(result: unknown,count:number): Omit<Preview,'replacement'> {
  if(!isRecord(result))throw Error('Expected a table preview.');
  const {sourceKeys,rows,preview,stack}=result;
  if(!isStringList(sourceKeys)||sourceKeys.length!==count)throw Error('Expected one source key per record.');
  const tableOnly=isRecord(stack)&&stack.tableOnly;
  if(!tableOnly&&!('geojson' in result)){
    const {field,keys,values}=result;
    if(typeof field!=='string'||!isStringList(keys)||!isList(values)||keys.length!==count||values.length!==count)
      throw Error('Expected one result for each source record.');
    return keyedPreview({sourceKeys,field,keys,values},count);
  }
  if(!finite(rows)||!isList(preview)||!preview.every(isRecord)||preview.length!==Math.min(100,rows))
    throw Error(tableOnly?'Incomplete Stack result.':'Incomplete feature memberships.');
  if(tableOnly){
    const keyed=sqlResult({columns:['__geoda_ids','Record'],keys:sourceKeys,
      rows:preview.map(({keys},i)=>[keys,i+1])},count);
    keyed.rows=preview.map(({keys},i)=>{
      if(!isStringList(keys)||keys.length!==(keyed.links[i]?.length??0))throw Error('Invalid feature membership.');
      return [keys[0]??null,i+1];
    });
    return {...keyed,count:rows};
  }
  const {name,geojson,members,linked}=result;
  if(typeof name!=='string'||typeof linked!=='boolean')throw Error('Invalid layer preview.');
  // Derived features can cover many source rows. Only explicit IDs can link them.
  if(members){
    if(!isList(members)||!members.every(isStringList)||members.length!==rows||linked)
      throw Error('Incomplete feature memberships.');
    const keyed=sqlResult({columns:['__geoda_ids','Geometry'],keys:sourceKeys,
      rows:preview.map(({label},i)=>[members[i],label])},count);
    keyed.rows=preview.map(({key,label,group},i)=>{
      if(members[i]!.length!==(keyed.links[i]?.length??0))throw Error('Invalid feature membership.');
      return [group!==undefined?group??'NULL':key??'#'+(i+1),label];
    });
    return {...keyed,count:rows,apply:{name,geojson,linked:false,members}};
  }
  const keyed=sqlResult({columns:['__geoda_id','Geometry'],keys:sourceKeys,
    rows:preview.map(({key,label})=>[linked?key:null,label])},count);
  return {...keyed,count:rows,apply:{name,geojson,linked}};
}

export const vectorFiles = '.geojson,.json,.gpkg,.sqlite,.fgb,.gml,.shp,.shx,.dbf,.prj,.cpg,.kml,.tab,.dat,.map,.id,.ind,.mif,.mid';

export async function spatialFiles(input: File[]) {
  if (input.reduce((n, f) => n + f.size, 0) > 64 * 1024 * 1024)
    throw Error('Choose spatial files up to 64 MiB in total.');
  return Promise.all(
    input.map(async (f) => ({
      name: f.name,
      bytes: new Uint8Array(await f.arrayBuffer()),
    }))
  );
}
