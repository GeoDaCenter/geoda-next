import {isRecord,isList,isStringList} from './guards.ts';
export type TimeGroup = {name:string;fields:string[]};
export type TimeGroups = {groups:TimeGroup[];labels:string[]};

export function groupOf(time: unknown,field: unknown){
  if(typeof field!=='string'||!field||!isRecord(time)||!isList(time.groups))return;
  return time.groups.find((g):g is TimeGroup=>isRecord(g)&&isStringList(g.fields)&&
    g.fields.includes(field)&&typeof g.name==='string');
}
