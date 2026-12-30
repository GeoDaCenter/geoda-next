import {isRecord} from './guards.ts';

export type Request = Record<string,unknown>;
export type Table = {name:string;kind?:string;managed?:boolean};
export type Column = {name:string;type:string;numeric:boolean};
export type Description = Table & {
  columns:Column[];rows:number;geometry:string|null;geometryType:string|null;spatial:boolean;
};
export type Plan = {name?:unknown;sql:string};
export type Metadata = {tableOnly?:boolean;members?:string;metrics?:string[];metric?:string;group?:string};
export type Layer = (plan:Plan,meta?:Metadata)=>Promise<{rows:number}>;
export type Database = {
  tables:()=>Promise<Table[]>;
  describe:(table:Table)=>Promise<Description>;
  query:(sql:string,limit?:number)=>Promise<unknown[][]>;
};
export type Helpers = Database & {
  layer:Layer;
  project:(alias:string,name:string,type:string)=>string;
  scalar:(value:unknown,type:string)=>string|number|boolean|null;
  label:(value:unknown,kind:string)=>string;
};

export function mapping(value:unknown):value is {column:string;field:string}{
  return isRecord(value)&&typeof value.column==='string'&&typeof value.field==='string';
}

export function first(rows:unknown[][]):unknown[]{
  if(!rows[0])throw Error('Missing query result.');
  return rows[0];
}
