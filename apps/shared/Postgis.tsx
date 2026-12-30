import {isRecord,isList} from './guards.ts';
import type {LegacyRecord} from './types.ts';
import React,{useEffect,useRef,useState} from 'react';
import {usePlotText} from './locale.tsx';
import {showPostgisMetadata} from './DataPreferences.tsx';
import {validate} from './database-input.ts';

type PostgisLayerItem = {
  tableOnly?: boolean;
  name: string;
  geometry?: string;
  crs?: string;
};


export const labels={host:'Database Host',port:'Database Port',database:'Database/Instance Name',user:'User name',password:'Password'};
const endpoint='/geoda-database';
export async function request(input: LegacyRecord | null,signal: AbortSignal | undefined,write=false):Promise<LegacyRecord>{
  const response=await fetch(endpoint,{method:input?'POST':'GET',signal,redirect:'error',cache:'no-store',
    credentials:'omit',headers:{...(write&&{'X-GeoDa-Create':'1'}),'X-GeoDa-Source':'1','Content-Type':'application/json'},
    body:input&&JSON.stringify(input)});
  if(!response.ok)throw Error();
  const result:unknown=await response.json();
  if(!isRecord(result))throw Error('Invalid database response.');
  return result;
}

export function Postgis({onWeb,onTable,onClose,query,preferred}: {
  onWeb: (bytes: BlobPart) => void;
  onTable?: (value: BlobPart) => void;
  onClose: () => void;
  query: (input: LegacyRecord) => Promise<LegacyRecord>;
  preferred?: string;
}){
  const t=usePlotText(),active=useRef<AbortController>(null);
  const [enabled,enable]=useState(!!query),[busy,work]=useState(false),[error,warn]=useState('');
  const [form,set]=useState({host:'',port:'',database:'',user:'',password:''});
  const [metadata,show]=useState(()=>!!preferred||showPostgisMetadata());
  const [layers,list]=useState<PostgisLayerItem[] | null>(null),[layer,choose]=useState('');
  useEffect(()=>{
    const controller=new AbortController();
    active.current=controller;
    // Only the dedicated Web launcher on loopback can host this form.
    if(!query&&location.hostname==='127.0.0.1')request(null,controller.signal).then(({host,port})=>{
      if(!controller.signal.aborted&&typeof host==='string'&&typeof port==='string'&&host&&port){
        set(o=>({...o,host,port}));enable(true);
      }
    }).catch(()=>{});
    return ()=>controller.abort();
  },[]);
  async function run(){
    if(busy)return;
    const issue=validate(form);
    if(issue)return warn(issue);
    const {signal}=active.current!;
    work(true);warn('');
    try{
      const input={...form,showMetadata:!!onTable&&metadata,...(layers&&{layer})};
      const reply=await (query?query(input):request(input,signal));
      if(signal.aborted)return;
      if(typeof reply.error==='string')return warn(reply.error);
      if(!layers){
        const layers=reply.layers;
        if(!isList(layers)||!layers.length||!layers.every((item):item is PostgisLayerItem=>
          isRecord(item)&&typeof item.name==='string'&&(item.tableOnly===true||
            typeof item.geometry==='string'&&typeof item.crs==='string')))throw Error('Invalid layer list.');
        const match=metadata&&preferred?layers.find(l=>l.tableOnly&&l.name===preferred):undefined;
        list(layers);
        choose(match?.name??layers[0]!.name);
        if(metadata&&preferred&&!match)warn('The requested metadata table is unavailable. Choose a layer.');
      }else{
        if(typeof reply.csv==='string')await onTable?.(new TextEncoder().encode(reply.csv));
        else if(typeof reply.geojson==='string')await onWeb(new TextEncoder().encode(reply.geojson));
        else throw Error('Invalid database result.');
        if(!signal.aborted)onClose();
      }
    }catch{if(!signal.aborted)warn('Could not read the database. Check connection settings, TLS and layer permissions.')}
    finally{if(!signal.aborted)work(false)}
  }
  if(!enabled)return <div style={{padding:18}}>{t('PostGIS needs the local database launcher.')}<br/>
    <code>node dist/web-database.cjs 127.0.0.1 5432</code></div>;
  const selected=layers?.find((l: PostgisLayerItem)=>l.name===layer);
  return <fieldset disabled={busy} style={{minWidth:0,margin:0,padding:'2px 18px 16px',border:0,display:'grid',gap:10}}
    onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&(e.target as HTMLElement).tagName!=='BUTTON'){e.preventDefault();run()}}}>
    {layers?<><strong>{t('Layer names')}</strong>
      <label style={{display:'grid',gap:6,minWidth:0}}>{t('Please select the layer name to connect')}
        <select autoFocus size={6} style={{width:'100%'}} id="postgis-layer" value={layer}
          onDoubleClick={e=>{if((e.target as HTMLElement).tagName==='OPTION')run()}} onChange={e=>{choose(e.currentTarget.value);warn('')}}>
          {layers.map((l: PostgisLayerItem)=><option key={l.name} value={l.name}>{l.name}</option>)}
        </select>
      </label>
      {selected?.tableOnly?<span>{t('PostGIS metadata table')} · {t('Table only')}</span>:
        <span>{selected?.geometry} · {selected?.crs} → WGS 84</span>}
    </>:<>
      {Object.entries(labels).map(([k,label])=><label key={k} style={{display:'grid',alignItems:'center',gridTemplateColumns:'minmax(100px, 42%) 1fr',gap:6}}>
        {t(label)}<input id={'postgis-'+k} style={{minWidth:0,width:'100%',cursor:'text'}} autoComplete="off" spellCheck={false}
          readOnly={!query&&['host','port'].includes(k)} value={form[k as keyof typeof form]} type={k==='password'?'password':'text'}
          onChange={e=>{set({...form,[k]:e.target.value});warn('')}}/>
      </label>)}
      {onTable&&<label style={{display:'flex',alignItems:'center',gap:6}}>
        <input id="postgis-metadata" type="checkbox" checked={metadata} onChange={e=>show(e.target.checked)}/>
        {t('Show PostGIS metadata tables')}
      </label>}
      <small>{t('Read-only snapshot. Use a trusted server. Remote connections require TLS.')}</small>
    </>}
    {error&&<div role="alert">{t(error)}</div>}
    <div style={{display:'flex',gap:8,justifyContent:'end'}}>
      {layers&&<button id="postgis-back" onClick={()=>{list(null);warn('')}}>{t('Cancel')}</button>}
      <button id="connect-open" onClick={run}>{t(busy?'Reading…':layers?'OK':'Connect')}</button>
    </div>
  </fieldset>;
}
