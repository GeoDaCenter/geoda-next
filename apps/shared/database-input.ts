import {isRecord} from './guards.ts';
export type CreatedTable={error:string}|{table:string;rows:number};
export function createdTable(value:unknown):CreatedTable{
  if(isRecord(value)){
    if(typeof value.error==='string')return {error:value.error};
    if(typeof value.table==='string'&&typeof value.rows==='number'&&Number.isSafeInteger(value.rows)&&value.rows>=0)
      return {table:value.table,rows:value.rows};
  }
  throw Error('Invalid table creation response.');
}
export type Server = {host:string;port:string;create?:boolean};
export type Settings = Server & {database:string;user:string;password:string;layer?:string|undefined;showMetadata?:boolean};
export const local=(host:string)=>host==='127.0.0.1'||host==='localhost';
export function server(host:unknown,port:unknown){
  if(!port)return 'Database port is empty. Please input one.';
  if(typeof port!=='string'||!/^\d{1,5}$/.test(port)||Number(port)<1||Number(port)>65535)return 'Enter a port from 1 to 65535.';
  if(!host)return 'Please input database host.';
  if(typeof host!=='string'||host.length>253||host.split('.').some(p=>!/^([a-z0-9]|[a-z0-9][a-z0-9-]{0,61}[a-z0-9])$/i.test(p)))
    return 'Enter a single database host name.';
}
export function settings(o:unknown):{error:string}|{value:Settings}{
  const text=(s:unknown,n:number):s is string=>typeof s==='string'&&s.length<=n&&!s.includes('\0');
  if(!isRecord(o))return {error:'Check database settings.'};
  const {host,port,database,user,password,layer}=o;
  const issue=server(host,port);
  if(issue||typeof host!=='string'||typeof port!=='string')return {error:issue||'Check database settings.'};
  if(!text(database,255)||!database.trim())return {error:'Enter the database name.'};
  if(!text(user,255)||!user.trim())return {error:'Enter the user name.'};
  if(!text(password,1024)||layer!==undefined&&!text(layer,512))return {error:'Check database settings.'};
  return {value:{host,port,database,user,password,layer,showMetadata:o.showMetadata===true}};
}
export function validate(o:unknown){
  const result=settings(o);
  return 'error' in result?result.error:null;
}
export function tableName(name:unknown){
  if(typeof name!=='string'||!name.trim()||/[\x00-\x1f\x7f]/.test(name)||new TextEncoder().encode(name).length>63)
    return 'Use a PostgreSQL identifier up to 63 bytes.';
}
