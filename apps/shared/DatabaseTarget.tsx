import React,{useEffect,useState} from 'react';
import {usePlotText} from './locale.tsx';
import {request,labels} from './Postgis.tsx';
import {validate,tableName,createdTable} from './database-input.ts';

type DatabaseTargetBatch = {
  rows: unknown[][];
};


export function useDatabaseTarget(enabled: boolean,create: typeof window.geoTable.createTable | undefined){
  const [target,set]=useState<Record<string, string> | null>(null);
  useEffect(()=>{
    set(null);
    if(!enabled)return;
    const controller=new AbortController();
    const initial={host:'',port:'',database:'',user:'',password:''};
    if(create)set(initial);
    else if(location.hostname==='127.0.0.1')request(null,controller.signal).then(({host,port,create})=>{
      if(!controller.signal.aborted&&typeof host==='string'&&typeof port==='string'&&create===true)set({...initial,host,port});
    }).catch(()=>{});
    return ()=>controller.abort();
  },[enabled,!!create]);
  return [target,set] as const;
}

export function DatabaseTarget({target,set,create}: { target: Record<string, string> | null; set: (value: Record<string,string>) => void; create: typeof window.geoTable.createTable | undefined }){
  const t=usePlotText();
  return target?<>{Object.entries(labels).map(([key,label])=><label key={key}>
    {t(label)}<input id={'database-'+key} type={key==='password'?'password':'text'}
      autoComplete="off" spellCheck={false} readOnly={!create&&['host','port'].includes(key)}
      value={target[key]} onChange={e=>set({...target,[key]:e.target.value})}/>
  </label>)}
    <small className="tool-wide">{t('Creates a new table in public. Existing tables stay unchanged. Remote connections require TLS.')}</small>
  </>:<div className="tool-wide">{t('Enable table creation on the local Web launcher.')}<br/>
    <code>node dist/web-database.cjs 127.0.0.1 5432 4174 --create-tables</code></div>;
}

export function checkTarget(target: Record<string, string> | null,table: string){
  if(!target)throw Error('Enable table creation on the local Web launcher.');
  const issue=validate(target)||tableName(table);
  if(issue)throw Error(issue);
}

export async function writeDatabase(create: typeof window.geoTable.createTable | undefined,epoch: number|string,rev: number|string|null,target: Record<string, string> | null,table: string,batch: DatabaseTargetBatch){
  checkTarget(target,table);
  const input={...target,table,batch};
  let result;
  try{
    result=createdTable(await (create?create({epoch,rev,input}):request(input,undefined,true)));
  }catch{throw Error('Could not confirm table creation. Check permissions and the destination before retrying.')}
  if('error' in result)throw Error(result.error);
  if(result.table!==table||result.rows!==batch.rows.length)throw Error('Check database settings.');
  return 'public.'+table+' · '+result.rows;
}
