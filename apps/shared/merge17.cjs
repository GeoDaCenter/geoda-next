// Table > Merge. One row in the output for every active feature. Validate
// both key domains before joining so repeated IDs never silently multiply rows.
const {ident} = require('../sql/common.cjs');
const {stack}=require('./stack45.cjs');
const {unfit}=require('./dbf105.cjs');

async function merge(request, {tables,describe,query,project,scalar,label,layer}) {
  const {table,mode,currentKey,importKey,fields} = request;
  if (!['key','order'].includes(mode)) throw Error('Choose key values or record order.');
  const source = (await tables()).find(t=>t.name===table && t.name!=='geoda');
  if (!source) throw Error('Choose an import table.');
  const left = await describe({name:'geoda'});
  const right = await describe(source);
  if (!Array.isArray(fields) || !fields.length) throw Error('Include at least one variable.');
  if(request.stack===true)return stack(request,{left,right,joinKey,query,project,label,layer});
  const columns = left.columns.length - 2 + fields.length;
  if (columns > 512 || left.rows * columns > 8000000) throw Error('Too many table cells to merge.');
  const targets = new Set(left.columns.map(c=>c.name.toLowerCase()));
  const used = new Set();
  const imported = fields.map(({column,field})=>{
    const attr=right.columns.find(c=>c.name===column && !c.type.startsWith('GEOMETRY'));
    if (!attr || /^__geoda_ids?$/i.test(column) || used.has(column)) throw Error('Choose each import variable once.');
    used.add(column);
    const name=label(field,'field');
    if (/^__geoda_ids?$/i.test(name) || targets.has(name.toLowerCase())) throw Error('Rename conflicting field '+name+'.');
    targets.add(name.toLowerCase());
    return {field:name, type:attr.type, sql:project('b',column,attr.type)};
  });

  if(request.dbf&&unfit(left,fields))
    throw Error('Choose distinct DBF field names of up to 10 characters.');

  async function joinKey(info,key) {
    const c = info.columns.find(c=>c.name===key && (c.numeric || c.type==='VARCHAR'));
    if (!c) throw Error('Choose a numeric or text key in '+info.name+'.');
    const x=ident(key);
    const canonical=c.numeric
      ? `CASE WHEN ${x}=trunc(${x}) AND abs(${x}::DOUBLE)<=9007199254740991
              THEN ${x}::BIGINT::VARCHAR END`
      : `nullif(trim(${x}), '')`;
    const [[valid, unique]]=await query(`SELECT count(k), count(DISTINCT k)
      FROM (SELECT ${canonical} AS k FROM ${ident(info.name)})`);
    if (valid!==info.rows)
      throw Error('Key '+info.name+'.'+key+' contains missing values or invalid integer IDs.');
    if (unique!==valid) throw Error('Duplicate keys in '+info.name+'.'+key+'.');
    return canonical;
  }

  let l,r;
  if (mode==='key') {
    l=await joinKey(left,currentKey);
    r=await joinKey(right,importKey);
  } else {
    if (source.kind==='VIEW') throw Error('Use key values when merging a view.');
    if (right.rows<left.rows) throw Error('The import table requires at least '+left.rows+' records.');
    l=r='row_number() OVER ()';
  }
  // Use collision-free column aliases even when a table has a field called k.
  const alias = '__match_'+crypto.randomUUID().replaceAll('-','');
  const rows=await query(`SELECT a.__geoda_id, b.${alias} IS NOT NULL,
      ${imported.map(c=>c.sql).join(', ')}
    FROM (SELECT __geoda_id, ${l} AS ${alias} FROM geoda) a
    LEFT JOIN (SELECT *, ${r} AS ${alias} FROM ${ident(table)}) b
      ON a.${alias}=b.${alias}
    ORDER BY a.__geoda_id`,left.rows);
  const keys=rows.map(row=>row[0]);
  if (keys.length!==left.rows || new Set(keys).size!==left.rows)
    throw Error('Expected one merged record per source observation.');
  const matched=rows.reduce((n,r)=>n+Number(r[1]),0);
  if (!matched) throw Error('No matching keys. Check the chosen variables and ID formats.');
  return {
    keys, matched, unmatched:left.rows-matched, unused:right.rows-matched,
    // Preserve the SQL join marker even if every imported value in a matching row is NULL.
    matchedRows:rows.map(row=>Boolean(row[1])),
    fields:imported.map(({field,type},i)=>({field,values:rows.map(r=>scalar(r[i+2],type))})),
  };
}

module.exports = {merge};
