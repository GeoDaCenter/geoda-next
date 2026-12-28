// One expression list for both the non-spatial Table > Aggregate result
// and Tools > Dissolve. Keep stable, ordered key lists for linked selection.
const {ident} = require('../sql/common.cjs');

const functions = new Map([['count','count'],['avg','avg'],['max','max'],['min','min'],
  ['sum','sum'],['stddev','stddev_pop'],['median','median']]);

/**
 * @param {{group?:string, aggregate?:string, column?:string, additional?:string[], original?:boolean}} options
 * @param {{name:string, type?:string, numeric?:boolean}[]} fields
 * @param {number[][]} [members]
 */
function groups({group,aggregate='count',column,additional=[],original=false},fields,members) {
  const dissolve = members !== undefined;
  const fn = functions.get(aggregate);
  if (!fn) throw Error('Invalid aggregate.');
  if (!Array.isArray(additional) || additional.length>509) throw Error('Invalid variable list.');
  if (group && !fields.some(f=>f.name===group && !f.type?.startsWith('GEOMETRY') &&
      f.name!=='__geoda_id')) throw Error('Choose a grouping variable.');
  const measures = aggregate==='count' ? [] : [column,...additional];
  const used = new Set();
  for (const name of measures) {
    if (!fields.some(c=>c.numeric && c.name===name) || used.has(name.toLowerCase()))
      throw Error('Choose distinct numeric variables.');
    used.add(name.toLowerCase());
  }
  const by=group?'a.'+ident(group):"'All'";
  // Preserve the established prefixed aliases for SQL clients. Table and
  // Dissolve dialogs use the original GeoDa layout in Figure 3.18.
  const classic=original===true;
  const count=dissolve&&!classic?'source_count':'AGG_COUNT';
  const reserved=new Set(['geometry','__geoda_id','__geoda_ids',count.toLowerCase()]);
  if(members)reserved.add(members.toLowerCase());
  function fresh(name){
    while(reserved.has(name.toLowerCase()))name='_'+name;
    reserved.add(name.toLowerCase());
    return name;
  }
  const key=fresh(classic && group ? group : 'group_value');
  const names=measures.map(name=>fresh(classic?name:aggregate+'_'+name));
  const fieldsSql=measures.map((name,i)=>fn+'(a.'+ident(name)+') AS '+ident(names[i]));
  const sql='SELECT '+[by+' AS '+ident(key),'count(*) AS '+count,...fieldsSql,
    'list(a.__geoda_id ORDER BY a.__geoda_id) AS '+ident(members??'__geoda_ids'),
    ...(dissolve?['ST_Union_Agg(a.geometry ORDER BY a.__geoda_id) AS geometry']:[])
  ].join(', ')+' FROM geoda a GROUP BY 1 ORDER BY 1 NULLS LAST';
  return {sql,key,metrics:names,metric:names[0]??count};
}

module.exports={groups};
