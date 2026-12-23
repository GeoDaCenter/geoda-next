// Reuse SQL result identity checks even when DuckDB returns a different order.
import { sqlResult } from './SqlRows.mjs';

export function quoted(name) {
  return '"' + name.replaceAll('"', '""') + '"';
}

export function tableQuery(table) {
  return 'SELECT * FROM ' + quoted(table);
}

const pageSize=100;

// Validate the full keyed write once, including records beyond page one.
// Keep only the row-to-slot permutation, not a second copy of the values.
function keyedPreview({sourceKeys,keys,values,field},count){
  if(!Array.isArray(sourceKeys)||sourceKeys.length!==count||sourceKeys.some(k=>typeof k!=='string'))
    throw Error('Expected one source key per record.');
  const remaining=new Map(sourceKeys.map((k,i)=>[k,i]));
  const slots=new Uint32Array(count);
  for(let i=0;i<count;i++){
    const slot=remaining.get(keys[i]);
    if(slot===undefined)throw Error('Duplicate or unrecognized source key.');
    slots[i]=slot;
    remaining.delete(keys[i]);
  }
  const rows=keys.slice(0,pageSize).map((key,i)=>[key,values[i]]);
  return {columns:['__geoda_id',field],count,keys:sourceKeys,slots,rows,
    links:rows.map((_,i)=>[slots[i]]),linked:rows.length,sorted:rows.map((_,i)=>i),
    apply:{field,keys,values}};
}

export function reviewIndices(result,filter,search){
  if(!result.slots)return null;
  const byKey=['matched','unmatched','matchedMissing'].includes(filter);
  if(byKey&&!result.merge)throw Error('Open a Merge preview to filter by matching keys.');
  const text=search.toLowerCase();
  if(!text&&filter==='all')return null;
  const {keys,values,fields}=result.apply;
  const before=result.replacement?.before;
  const indices=[];
  for(let i=0;i<keys.length;i++){
    if(text&&!keys[i].toLowerCase().includes(text))continue;
    if(byKey&&result.merge.matchedRows[i] !== (filter!=='unmatched'))continue;
    if((filter==='missing'||filter==='matchedMissing')&&!(fields?fields.some(f=>f.values[i]==null):values[i]==null))continue;
    if(result.replacement?.previous){
      const prior=result.replacement.previous;
      if(filter==='changed'&&!fields.some((f,j)=>prior[j][i]!==f.values[i]))continue;
      if(filter==='cleared'&&!fields.some((f,j)=>prior[j][i]!=null&&f.values[i]==null))continue;
      if(filter==='filled'&&!fields.some((f,j)=>prior[j][i]==null&&f.values[i]!=null))continue;
      indices.push(i);
      continue;
    }
    if(filter==='changed'&&before[i]===values[i])continue;
    if(filter==='cleared'&&!(before[i]!=null&&values[i]==null))continue;
    if(filter==='filled'&&!(before[i]==null&&values[i]!=null))continue;
    indices.push(i);
  }
  return indices;
}

// All columns, old values and selections use the same result indices.
// Changing the review page never reruns an expression or changes the write.
export function reviewPage(result,indices,requested){
  if(!result.slots)return {...result,indices:result.sorted};
  const total=indices?.length??result.count;
  const pages=Math.max(1,Math.ceil(total/pageSize));
  const page=Math.max(0,Math.min(pages-1,requested));
  const start=page*pageSize;
  const order=Array.from({length:Math.min(pageSize,total-start)},(_,i)=>indices?indices[start+i]:start+i);
  const {keys,fields,values}=result.apply;
  const first=fields?fields[0].values:values;
  return {indices:order,rows:order.map(i=>[keys[i],first[i]]),links:order.map(i=>[result.slots[i]]),
    sorted:order.map((_,i)=>i),page,pages,start,total};
}

// Readers share the exact arrays shown in the open panel. The token changes
// even if another calculation uses the same data epoch and output name.
let openPreview;
export function trackPreview(epoch,result){
  if(!result?.slots)return;
  const id=Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('');
  const entry={epoch,result,id};
  openPreview=entry;
  return ()=>{if(openPreview===entry)openPreview=undefined};
}

export function readTablePreview({epoch,previewId,page=0,filter='all',search=''}){
  const entry=openPreview;
  if(!entry||epoch!==entry.epoch||previewId!==undefined&&previewId!==entry.id)
    throw Error('Stale or closed table preview. Open a Calculator, Merge or Join preview first.');
  if(page>0&&!previewId)throw Error('Invalid request. Use previewId from the first page.');
  const {result}=entry;
  const {apply,replacement}=result;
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
      ...(result.merge&&{matched:result.merge.matchedRows[i]}),
      ...(replacement?{before:replacement.previous?.map(p=>p[i])??replacement.before[i]}:{})
    }))
  };
  if(new TextEncoder().encode(JSON.stringify(reply)).length>350000)
    throw Error('Preview page too large. Narrow the row key search.');
  return reply;
}

export function toolPreview(result, count) {
  if(result.stack?.tableOnly){
    const {rows,preview,sourceKeys}=result;
    if(preview.length!==Math.min(100,rows))throw Error('Incomplete Stack result.');
    const keyed=sqlResult({columns:['__geoda_ids','Record'],keys:sourceKeys,
      rows:preview.map(({keys},i)=>[keys,i+1])},count);
    if(preview.some(({keys},i)=>keys.length!==(keyed.links[i]?.length??0)))throw Error('Invalid feature membership.');
    keyed.rows=preview.map(({keys},i)=>[keys[0]??null,i+1]);
    return {...keyed,count:rows};
  }
  const layer = 'geojson' in result;
  if (!layer && (result.keys.length !== count || result.values.length !== count))
    throw Error('Expected one result for each source record.');
  if(!layer)return keyedPreview(result,count);
  // A derived feature can cover many source rows. Never infer membership
  // from its new feature ID or its position in a sorted result.
  if (layer && result.members) {
    const { name, geojson, members, preview, sourceKeys } = result;
    if (!Array.isArray(members) || members.length !== result.rows || result.linked ||
        preview.length !== Math.min(100, result.rows)) throw Error('Incomplete feature memberships.');
    const keyed = sqlResult({
      columns: ['__geoda_ids', 'Geometry'],
      rows: preview.map(({ label }, i) => [members[i], label]),
      keys: sourceKeys,
    }, count);
    keyed.rows = preview.map(({ key, label, group }, i) => {
      const ids = members[i];
      if (!Array.isArray(ids) || (ids.length && !keyed.links[i]) ||
          (ids.length !== (keyed.links[i]?.length ?? 0))) throw Error('Invalid feature membership.');
      return [group !== undefined ? group ?? 'NULL' : key ?? '#' + (i + 1), label];
    });
    return { ...keyed, count: result.rows, apply: { name, geojson, linked: false, members } };
  }
  const {name,geojson,linked,sourceKeys}=result;
  const rows=result.preview.map(({key,label})=>[linked?key:null,label]);
  const preview=sqlResult({columns:['__geoda_id','Geometry'],rows,keys:sourceKeys},count);
  return {...preview,count:result.rows,apply:{name,geojson,linked}};
}

export const vectorFiles = '.geojson,.json,.gpkg,.sqlite,.fgb,.gml,.shp,.shx,.dbf,.prj,.cpg,.kml,.tab,.dat,.map,.id,.ind,.mif,.mid';

export async function spatialFiles(input) {
  if (input.reduce((n, f) => n + f.size, 0) > 64 * 1024 * 1024)
    throw Error('Choose spatial files up to 64 MiB in total.');
  return Promise.all(
    input.map(async (f) => ({
      name: f.name,
      bytes: new Uint8Array(await f.arrayBuffer()),
    }))
  );
}
