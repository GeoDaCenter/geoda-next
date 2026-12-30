import {isRecord,isStringList,isList,safeInteger,finite} from './guards.ts';
import type {Field} from './table-preview.ts';

type Response=Record<string,unknown>;
const field=(v:unknown):v is Field=>isRecord(v)&&typeof v.field==='string'&&isList(v.values);
export function fieldsOf(result:Response) {
  if(result.fields==null)return;
  if(!isList(result.fields)||!result.fields.length||!result.fields.every(field))throw Error('Invalid result fields.');
  return result.fields;
}
export function mergeResult(result:Response){
  const {keys,sourceKeys,matched,unmatched,unused,matchedRows}=result;
  const fields=fieldsOf(result);
  if(!fields||!isStringList(keys)||!isStringList(sourceKeys)||!safeInteger(matched)||!safeInteger(unmatched)||
      !safeInteger(unused)||!isList(matchedRows)||!matchedRows.every(v=>typeof v==='boolean'))throw Error('Invalid merge result.');
  return {keys,sourceKeys,matched,unmatched,unused,matchedRows,fields};
}
export function joinResult(result:Response){
  const {sourceKeys,keys,coverage}=result;
  if(!isStringList(sourceKeys)||!isStringList(keys))throw Error('Invalid join keys.');
  const fields=fieldsOf(result)??(field(result)?[result]:[]);
  if(!fields.length||fields.some(f=>f.values.length!==keys.length))throw Error('Invalid join fields.');
  if(coverage==null)return {sourceKeys,keys,fields,coverage:undefined};
  if(!isRecord(coverage))throw Error('Invalid join summary.');
  const {unused,used,repeated,pairs,unmatched}=coverage;
  if(!safeInteger(unused)||!safeInteger(used)||!safeInteger(repeated)||!safeInteger(pairs)||!isStringList(unmatched))
    throw Error('Invalid join counts.');
  return {sourceKeys,keys,fields,coverage:{unused,used,repeated,pairs,unmatched}};
}
export function calculationResult({sourceKeys,keys,values}:Response){
  if(!isStringList(sourceKeys)||!isStringList(keys)||!isList(values)||!values.every(v=>v===null||finite(v)))
    throw Error('Invalid calculation preview.');
  return {sourceKeys,keys,values};
}
export function stackResult(stack:unknown) {
  if(!isRecord(stack))throw Error('Invalid stack result.');
  const {metrics,matched,appended,existing,tableOnly}=stack;
  if(!isStringList(metrics)||!safeInteger(matched)||!safeInteger(appended)||!safeInteger(existing))
    throw Error('Invalid stack summary.');
  return {metrics,matched,appended,existing,tableOnly:tableOnly===true};
}
type Detail={value?:string|number|boolean|null;extra?:(string|number|boolean|null)[]};
const scalar=(value:unknown)=>value===null||typeof value==='string'||typeof value==='boolean'||finite(value);
export function details(preview:unknown){
  if(!isList(preview)||!preview.every((v):v is Detail=>isRecord(v)&&(v.value===undefined||scalar(v.value))&&
    (v.extra===undefined||isList(v.extra)&&v.extra.every(scalar))))throw Error('Invalid preview details.');
  return preview;
}
