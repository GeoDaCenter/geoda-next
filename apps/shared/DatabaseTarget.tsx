import type {ModelResult} from './types.ts';
import React,{useEffect,useState} from 'react';
import {usePlotText} from './locale.tsx';
import {request,labels} from './Postgis.tsx';
import {validate,tableName} from './database-input.cjs';

export function useDatabaseTarget(enabled: boolean,create: ModelResult){
  const [target,set]=useState<ModelResult | null>(null);
  useEffect(()=>{
    set(null);
    if(!enabled)return;
    const controller=new AbortController();
    const initial={host:'',port:'',database:'',user:'',password:''};
    if(create)set(initial);
    else if(location.hostname==='127.0.0.1')request(null,controller.signal).then(({host,port,create})=>{
      if(!controller.signal.aborted&&host&&port&&create)set({...initial,host,port});
    }).catch(()=>{});
    return ()=>controller.abort();
  },[enabled,!!create]);
  return [target,set] as const;
}

export function DatabaseTarget({target,set,create}: { target: ModelResult | null; set: (value: ModelResult) => void; create: ModelResult }){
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

export function checkTarget(target: ModelResult | null,table: string){
  if(!target)throw Error('Enable table creation on the local Web launcher.');
  const issue=validate(target)||tableName(table);
  if(issue)throw Error(issue);
}

export async function writeDatabase(create: (value: ModelResult) => void,epoch: number,rev: number,target: ModelResult | null,table: string,batch: ModelResult){
  checkTarget(target,table);
  const input={...target,table,batch};
  let result;
  try{
    result=await (create?create({epoch,rev,input}):request(input,undefined,true));
  }catch{throw Error('Could not confirm table creation. Check permissions and the destination before retrying.')}
  if(result.error)throw Error(result.error);
  if(result.table!==table||result.rows!==batch.rows.length)throw Error('Check database settings.');
  return 'public.'+table+' · '+result.rows;
}
