import {isStringList} from './guards.ts';
// One expression list for both the non-spatial Table > Aggregate result
// and Tools > Dissolve. Keep stable, ordered key lists for linked selection.
import {ident} from '../sql/query.ts';

const functions = new Map([['count','count'],['avg','avg'],['max','max'],['min','min'],
  ['sum','sum'],['stddev','stddev_pop'],['median','median']]);

function groups({group,aggregate='count',column,additional=[],original=false}:Record<string,unknown>,
  fields:{name:string;type?:string;numeric?:boolean}[],members?:string) {
  const dissolve = members !== undefined;
  const fn = typeof aggregate==='string'&&functions.get(aggregate);
  if (!fn) throw Error('Invalid aggregate.');
  if (!isStringList(additional) || additional.length>509) throw Error('Invalid variable list.');
  if (group && (typeof group!=='string'||!fields.some(f=>f.name===group && !f.type?.startsWith('GEOMETRY') &&
      f.name!=='__geoda_id'))) throw Error('Choose a grouping variable.');
  const measures = aggregate==='count' ? [] : [column,...additional];
  if(!isStringList(measures))throw Error('Choose distinct numeric variables.');
  const used = new Set();
  for (const name of measures) {
    if (!fields.some(c=>c.numeric && c.name===name) || used.has(name.toLowerCase()))
      throw Error('Choose distinct numeric variables.');
    used.add(name.toLowerCase());
  }
  const by=typeof group==='string'&&group?'a.'+ident(group):"'All'";
  // Preserve the established prefixed aliases for SQL clients. Table and
  // Dissolve dialogs use the original GeoDa layout in Figure 3.18.
  const classic=original===true;
  const count=dissolve&&!classic?'source_count':'AGG_COUNT';
  const reserved=new Set(['geometry','__geoda_id','__geoda_ids',count.toLowerCase()]);
  if(members)reserved.add(members.toLowerCase());
  function fresh(name:string){
    while(reserved.has(name.toLowerCase()))name='_'+name;
    reserved.add(name.toLowerCase());
    return name;
  }
  const key=fresh(classic && typeof group==='string' && group ? group : 'group_value');
  const names=measures.map(name=>fresh(classic?name:aggregate+'_'+name));
  const fieldsSql=measures.map((name,i)=>fn+'(a.'+ident(name)+') AS '+ident(names[i]!));
  const sql='SELECT '+[by+' AS '+ident(key),'count(*) AS '+count,...fieldsSql,
    'list(a.__geoda_id ORDER BY a.__geoda_id) AS '+ident(members??'__geoda_ids'),
    ...(dissolve?['ST_Union_Agg(a.geometry ORDER BY a.__geoda_id) AS geometry']:[])
  ].join(', ')+' FROM geoda a GROUP BY 1 ORDER BY 1 NULLS LAST';
  return {sql,key,metrics:names,metric:names[0]??count};
}

export {groups};
