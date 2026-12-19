// One expression list for both the non-spatial Table > Aggregate result
// and Tools > Dissolve. Keep stable, ordered key lists for linked selection.
const {ident} = require('../sql/common.cjs');

const functions = new Map([['count','count'],['avg','avg'],['max','max'],['min','min'],
  ['sum','sum'],['stddev','stddev_pop'],['median','median']]);

function groups({group,aggregate='count',column,additional=[]},fields,members) {
  const dissolve = members !== undefined;
  const fn = functions.get(aggregate);
  if (!fn) throw Error('Invalid aggregate.');
  if (!Array.isArray(additional) || additional.length>509) throw Error('Invalid variable list.');
  if (group && !fields.some(f=>f.name===group)) throw Error('Choose a grouping variable.');
  const measures = aggregate==='count' ? [] : [column,...additional];
  const used = new Set();
  for (const name of measures) {
    if (!fields.some(c=>c.numeric && c.name===name) || used.has(name.toLowerCase()))
      throw Error('Choose distinct numeric variables.');
    used.add(name.toLowerCase());
  }
  const by=group?'a.'+ident(group):"'All'";
  const count=dissolve?'source_count':'AGG_COUNT';
  const names=measures.map(name=>aggregate+'_'+name);
  const fieldsSql=measures.map((name,i)=>fn+'(a.'+ident(name)+') AS '+ident(names[i]));
  const sql='SELECT '+[by+' AS group_value','count(*) AS '+count,...fieldsSql,
    'list(a.__geoda_id ORDER BY a.__geoda_id) AS '+ident(members??'__geoda_ids'),
    ...(dissolve?['ST_Union_Agg(a.geometry ORDER BY a.__geoda_id) AS geometry']:[])
  ].join(', ')+' FROM geoda a GROUP BY 1 ORDER BY 1 NULLS LAST';
  return {sql, metrics:names, metric:names[0]??count};
}

module.exports={groups};
