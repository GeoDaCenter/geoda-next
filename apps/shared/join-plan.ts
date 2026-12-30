import {first,type Database,type Description,type Request} from './table-contracts.ts';
import {isRecord,isList,isStringList,safeInteger} from './guards.ts';
type Functions=Map<string,string>;
// Plan all aggregation columns and the optional match report together.
// Each occurrence of a join feature has its own record number, even when
// several features share a numeric value or have identical geometry.
import {ident} from '../sql/query.ts';

function numbered(right:Description) {
  let id='__join_record';
  while(right.columns.some(c=>c.name.toLowerCase()===id)) id+='x';
  return {ref:'b.'+ident(id),
    from:'(SELECT *, row_number() OVER () - 1 AS '+ident(id)+' FROM '+ident(right.name)+') b'};
}

type Metric = {aggregate:string;field:unknown;column?:string};
function operations(request:Request,right:Description,aggregates:Functions):Metric[] {
  const {aggregate,column,field,additional=[],metrics}=request;
  if(typeof aggregate!=='string'||!isStringList(additional)||additional.length>31||
    (additional.length&&['assign','count','mixed'].includes(aggregate))||
    new Set([column,...additional]).size!==additional.length+1)
    throw Error('Choose up to 32 distinct variables.');
  if(aggregate!=='mixed'&&metrics!==undefined)throw Error('Unexpected join operations.');
  if(aggregate==='assign'||aggregate==='count')return [{aggregate,field}];
  const list=aggregate==='mixed'?metrics:[column,...additional].map((column,i)=>
    ({aggregate,column,field:i?aggregate+'_'+column:field}));
  if(!isList(list)||list.length<1||list.length>32)
    throw Error('Add 1–32 join operations.');
  const seen=new Set<string>();
  const validated:Metric[]=[];
  for(const item of list){
    if(!isRecord(item)||typeof item.aggregate!=='string'||typeof item.column!=='string'||!aggregates.has(item.aggregate)||!right.columns.some(c=>c.numeric&&c.name===item.column))
      throw Error('Choose a numeric field and an aggregation.');
    const key=item.aggregate+' '+item.column;
    if(seen.has(key))throw Error('Each variable and operation pair can be added once.');
    seen.add(key);
    validated.push({aggregate:item.aggregate,column:item.column,field:item.field});
  }
  return validated;
}

async function makeJoin(request:Request,{tables,describe,query,aggregates,predicates}:Database&{aggregates:Functions;predicates:Functions}) {
  const {table,predicate,aggregate,column,review=false,recordOrder=false}=request;
  const target=(await tables()).find(t=>t.name===table);
  const fn=typeof predicate==='string'&&predicates.get(predicate);
  if(!target||!fn||typeof table!=='string'||typeof predicate!=='string')throw Error('Choose a spatial table and relationship.');
  const right=await describe(target);
  if(!right.geometry)throw Error('The join table needs geometry.');
  if(typeof review!=='boolean'||typeof recordOrder!=='boolean'||
    (recordOrder&&(aggregate!=='assign'||column!=null||!/^layer_[0-9]+$/.test(table))))
    throw Error('Record order is available for polygon layers in the project.');
  const list=operations(request,right,aggregates);
  const fields=list.map(item=>item.field);
  const g='b.'+ident(right.geometry);
  const on=fn+'(a.geometry,'+g+')';
  const numberedRight=numbered(right);
  if(aggregate==='assign'){
    if((!recordOrder&&(typeof column!=='string'||!right.columns.some(c=>c.name===column&&c.numeric)))||
      !['within','coveredby'].includes(predicate))
      throw Error('Use Within or Covered by and select a unique integer ID variable.');
    const id=recordOrder?numberedRight.ref:'b.'+ident(String(column));
    const from=recordOrder?numberedRight.from:ident(table)+' b';
    const [bad]=first(await query("SELECT count(*) FROM geoda WHERE ST_GeometryType(geometry)::VARCHAR <> 'POINT'"));
    const [valid]=first(await query(`SELECT count(*)=count(distinct ${id})
      AND bool_and(${id}<>-1 AND trunc(${id})=${id} AND abs(${id}::DOUBLE)<=9007199254740991)
      AND bool_and(ST_GeometryType(${g})::VARCHAR IN ('POLYGON','MULTIPOLYGON')) FROM ${from}`));
    if(bad||!valid)throw Error('Use points with polygons having unique integer IDs. −1 is reserved for unmatched points.');
    return {fields,sql:`SELECT a.__geoda_id, CASE WHEN count(${g})>1 THEN error('A point matches multiple polygons.')
      ELSE coalesce(min(${id})::BIGINT,-1) END AS result FROM geoda a
      LEFT JOIN ${from} ON ${on} GROUP BY a.__geoda_id`};
  }
  const columns=[...new Set(list.flatMap(m=>m.column?[m.column]:[]))];
  const result=list.map(({column,aggregate},i)=>{
    const alias=' AS result'+(i||'');
    const count=review?'count(target_row)':'count('+g+')';
    if(aggregate==='count')return count+alias;
    const value=review?'v'+columns.indexOf(column!):'b.'+ident(column!);
    const metric=aggregates.get(aggregate)+'('+value+')';
    // In GeoDa an empty area has zero for the four textbook operations.
    // A nonempty area with only missing measurements has a missing result.
    return (['sum','avg','median','stddev'].includes(aggregate)?
      'CASE WHEN '+count+'=0 THEN 0 ELSE '+metric+' END':metric)+alias;
  }).join(',');
  if(!review)return {fields,sql:`SELECT a.__geoda_id, ${result} FROM geoda a
    LEFT JOIN ${ident(table)} b ON ${on} GROUP BY a.__geoda_id`};

  // The grouped statistics, coverage and duplicate counts refer to exactly
  // the same matched pairs. Neither list of pairs nor geometry crosses IPC.
  const projection=columns.map((c,i)=>',b.'+ident(c)+' AS v'+i).join('');
  return {fields,targets:right.rows,sql:`WITH pairs AS MATERIALIZED (
    SELECT a.__geoda_id, ${numberedRight.ref} AS target_row${projection}
    FROM geoda a LEFT JOIN ${numberedRight.from} ON ${on}
  ), counts AS (
    SELECT target_row,count(*) n FROM pairs WHERE target_row IS NOT NULL GROUP BY target_row
  ), coverage AS (
    SELECT count(*) AS used,count(*) FILTER(WHERE n>1) AS repeated FROM counts
  ), area AS (
    SELECT __geoda_id,${result},count(target_row) AS hits FROM pairs GROUP BY __geoda_id
  ) SELECT area.*,coverage.* FROM area CROSS JOIN coverage`};
}

function coverage(rows:unknown[][],targets:number) {
  const unmatched=[];
  let pairs=0;
  const used=rows[0]?.at(-2)??0, repeated=rows[0]?.at(-1)??0;
  for(const row of rows){
    const hits=row.at(-3);
    if(typeof row[0]!=='string'||!safeInteger(hits)||hits<0||row.at(-2)!==used||row.at(-1)!==repeated)
      throw Error('Inconsistent spatial match counts.');
    if(!hits)unmatched.push(row[0]);
    pairs+=hits;
  }
  if(!safeInteger(used)||!safeInteger(repeated)||![targets,pairs,used,repeated].every(n=>Number.isSafeInteger(n)&&n>=0)||
      used>targets||repeated>used||used+repeated>pairs)
    throw Error('Invalid spatial match totals.');
  return {pairs,used,repeated,unused:targets-used,unmatched};
}
export {makeJoin,coverage};
