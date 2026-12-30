import type {Field} from './table-preview.ts';
type Mapping = {column:string;field:string;original?:string};
type Config = {fields:Mapping[];skip?:boolean;stack?:boolean;overwrite?:boolean;dbf?:boolean};
type Table = {columns:{name:string}[]};
type Source = {columns:{name:string;numeric:boolean;type:string}[]};
import {dbfSuggestions,unfit} from './dbf-fields.ts';
import {toolPreview} from './table-preview.ts';

export function variables(table: Source) {
  return table.columns.filter(c=>!c.type.startsWith('GEOMETRY') && !/^__geoda_ids?$/i.test(c.name));
}

export function initialMerge(main: Source, source: Source & {name:string}) {
  const names = (t:Source) => variables(t).filter(c=>c.numeric || c.type==='VARCHAR').map(c=>c.name);
  const left=names(main), right=names(source);
  const currentKey=left.find(n=>n.toLowerCase()==='area_num_1' && right.includes('GEOID'))
    || left.find(n=>right.includes(n)) || left[0] || '';
  const importKey=currentKey.toLowerCase()==='area_num_1' && right.includes('GEOID') ? 'GEOID'
    : (right.find(n=>n===currentKey) || right[0] || '');
  return {table:source.name,mode:'key',currentKey,importKey,skip:false,fields:[] as Mapping[]};
}

// Existing columns never get overwritten. Either propose a free name for
// every conflict, or exclude duplicate imports upon explicit request.
export function include(main: Table, config: Config, columns:string[]) {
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
  if(config.dbf&&!config.stack){
    const aliases=dbfSuggestions(main,fields);
    for(let i=config.fields.length;i<fields.length;i++){
      const item=fields[i]!;
      fields[i]={...item,field:aliases[i]!,original:item.field};
    }
  }
  return fields;
}

export function dbfFields(main: Table,fields: Mapping[],enabled:boolean){
  const aliases=dbfSuggestions(main,fields);
  return fields.map(({column,field,original},i)=>enabled?
    {column,field:aliases[i]!,original:original??field}:
    {column,field:original??field});
}

export function fieldProblem(main:Table,{fields,stack=false,overwrite=false,dbf=false}: Config){
  const existing=new Set(main.columns.map(c=>c.name.toLowerCase()));
  const seen=new Set();
  for(const {field,column} of fields){
    const name=field.trim().toLowerCase();
    if(!name||seen.has(name)||(existing.has(name)&&!(stack&&overwrite&&name===column.toLowerCase())))
      return 'Enter unique new field names.';
    seen.add(name);
  }
  if(dbf&&!stack&&unfit(main,fields))return 'Use at most 10 characters. Begin with a letter or underscore, then use letters, digits or underscores. Avoid existing DBF names.';
  return '';
}

export function mergePreview(result: {keys:string[];fields:Field[];sourceKeys:string[];matched:number;unmatched:number;unused:number;matchedRows:boolean[]},count:number) {
  const {keys,fields,sourceKeys,matched,unmatched,unused,matchedRows} = result;
  const source = new Set(sourceKeys);
  if (!Array.isArray(matchedRows)||matchedRows.length!==count||
      !Array.from(matchedRows).every(v=>typeof v==='boolean')||matchedRows.filter(Boolean).length!==matched||
      !fields.length || !fields.every(f=>f.values.length===count) ||
      new Set(keys).size!==count || !keys.every(k=>source.has(k)) ||
      !(matched>0) || unmatched<0 || (matched+unmatched)!==count || unused<0)
    throw Error('Incomplete merge result.');
  const first = toolPreview({...fields[0],keys,sourceKeys},count);
  return {...first,apply:{keys,fields},extra:fields.slice(1).map(f=>f.field),
    merge:{matched,unmatched,unused,matchedRows,columns:fields.slice(1)}};
}
