import {toolPreview} from './DataTools.mjs';

export function variables(table) {
  return table.columns.filter(c=>!c.type.startsWith('GEOMETRY') && !/^__geoda_ids?$/i.test(c.name));
}

export function initialMerge(main, source) {
  const names = t => variables(t).filter(c=>c.numeric || c.type==='VARCHAR').map(c=>c.name);
  const left=names(main), right=names(source);
  const currentKey=left.find(n=>n.toLowerCase()==='area_num_1' && right.includes('GEOID'))
    || left.find(n=>right.includes(n)) || left[0] || '';
  const importKey=currentKey.toLowerCase()==='area_num_1' && right.includes('GEOID') ? 'GEOID'
    : (right.find(n=>n===currentKey) || right[0] || '');
  return {table:source.name,mode:'key',currentKey,importKey,skip:false,fields:[]};
}

// Existing columns never get overwritten. Either propose a free name for
// every conflict, or exclude duplicate imports upon explicit request.
export function include(main, config, columns) {
  const used=new Set(main.columns.map(c=>c.name.toLowerCase()));
  const seen=new Set(config.fields.map(f=>f.column));
  const fields=config.fields.slice();
  for (const f of fields) used.add(f.field.trim().toLowerCase());
  for (const column of columns) {
    if (seen.has(column)) continue;
    seen.add(column);
    let field=column;
    if(config.stack&&config.overwrite){
      const prior=main.columns.find(c=>c.name.toLowerCase()===column.toLowerCase());
      if(prior){fields.push({column,field:prior.name});continue;}
    }
    if (config.skip && used.has(column.toLowerCase())) continue;
    for(let i=1; used.has(field.toLowerCase()); ++i) field=column+'_'+i;
    used.add(field.toLowerCase());
    fields.push({column,field});
  }
  return fields;
}

export function mergePreview(result,count) {
  const {keys,fields,sourceKeys,matched,unmatched,unused} = result;
  const source = new Set(sourceKeys);
  if (!fields.length || !fields.every(f=>f.values.length===count) ||
      new Set(keys).size!==count || !keys.every(k=>source.has(k)) ||
      !(matched>0) || unmatched<0 || (matched+unmatched)!==count || unused<0)
    throw Error('Incomplete merge result.');
  const first = toolPreview({...fields[0],keys,sourceKeys},count);
  return {...first,apply:{keys,fields},extra:fields.slice(1).map(f=>f.field),
    merge:{matched,unmatched,unused,columns:fields.slice(1)}};
}
