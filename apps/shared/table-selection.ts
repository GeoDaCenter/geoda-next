import {finite,isStringList} from './guards.ts';
import {first,type Helpers,type Request} from './table-contracts.ts';
// Keyed Table > Selection Tool. Never address a source row via SQL rowid,
// a visible result's row index or the first 100,000 records.
import {ident,literal} from '../sql/query.ts';

function numeric(v:unknown) {
  if (v == null || (typeof v === 'string' && !v.trim())) return null;
  if (typeof v==='string' && /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(v.trim()))
    v=Number(v);
  if (!finite(v)) throw Error('Enter a finite number.');
  return v;
}

async function selection(request:Request,{describe,query,layer,label}:Pick<Helpers,'query'|'layer'|'describe'|'label'>) {
  const {op,column,missing,selectedKeys} = request;
  const source = await describe({name:'geoda'});
  const {rows,columns}=source;
  if (op==='bounds' || op==='selection') {
    if (typeof column!=='string'||!columns.some(c=>c.name===column && c.numeric)) throw Error('Choose a numeric selection variable.');
    const x=ident(column);
    if (op==='bounds') {
      const [min,max,n]=first(await query(`SELECT min(${x}), max(${x}), count(*)-count(${x}) FROM geoda`));
      return {min,max,missing:n,rows};
    }
    const where=[];
    if (missing === true) where.push(x+' IS NULL');
    else {
      const lo=numeric(request.min), hi=numeric(request.max);
      if (lo!==null && hi!==null && lo>hi) throw Error('Minimum exceeds maximum.');
      where.push(x+' IS NOT NULL');
      if (lo!==null) where.push(x+'>='+lo);
      if (hi!==null) where.push(x+'<='+hi);
    }
    const ids=await query('SELECT __geoda_id FROM geoda WHERE '+where.join(' AND '),rows);
    return {keys:ids.map(row=>row[0]),rows};
  }

  if (!isStringList(selectedKeys) || selectedKeys.length>rows ||
      selectedKeys.some(k=>typeof k!=='string' || !k || k.includes('\0')))
    throw Error('Invalid source keys.');
  const ids=new Set(selectedKeys);
  if (ids.size!==selectedKeys.length) throw Error('Duplicate source keys.');
  if (op==='indicator') {
    const field=label(request.field,'field');
    if (/^__geoda_ids?$/i.test(field) || columns.some(c=>c.name.toLowerCase()===field.toLowerCase()))
      throw Error('Choose a new field name.');
    const yes=numeric(request.selected), no=numeric(request.unselected);
    if (yes===null && no===null) throw Error('Enter a selected or unselected value.');
    const keys=(await query('SELECT __geoda_id FROM geoda ORDER BY 1',rows)).map(row=>row[0]);
    if(!isStringList(keys))throw Error('Stale indicator selection.');
    const values=keys.map(k=>ids.delete(k) ? yes : no);
    if (ids.size || new Set(keys).size!==rows) throw Error('Stale indicator selection.');
    return {field,keys,values};
  }
  if (!ids.size) throw Error('Select records before saving.');
  // A bounded INSERT per chunk avoids the SQL editor statement limit, including
  // non-numeric, quoted and Unicode keys. Only generated names become identifiers.
  const temp='__subset_'+crypto.randomUUID().replaceAll('-','');
  await query('CREATE TEMP TABLE '+temp+' (k VARCHAR, pos BIGINT)');
  try {
    for (let i=0;i<selectedKeys.length;i+=2048) {
      const quoted=selectedKeys.slice(i,i+2048).map(literal).join(',');
      await query(`INSERT INTO ${temp} SELECT unnest([${quoted}]), ${i}+generate_subscripts([${quoted}],1)`);
    }
    const result=await layer({name:request.name,sql:`SELECT a.* FROM geoda a
      JOIN ${temp} s ON a.__geoda_id=s.k ORDER BY s.pos`});
    if (result.rows!==ids.size) throw Error('Incomplete subset.');
    return result;
  } finally {
    await query('DROP TABLE temp.main.'+temp);
  }
}

export {selection};
