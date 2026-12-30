import type {StudyGeometry} from './types.ts';
import {errorMessage} from './errorMessage.ts';
import {HttpTimeout,readHttpTimeout,timeoutSeconds} from './DataPreferences.tsx';
import {usePlotText} from './locale.tsx';
import React,{useEffect,useRef,useState} from 'react';

type WebDataSourceEntry = {
  address: string;
  layer: string;
  source: string;
  version: string;
  timeoutSeconds: number;
};

type WebDataSourceResult = {
  rows: number;
  geometry: StudyGeometry[];
  fields: string[];
  bytes: BlobPart;
  numeric: boolean;
};


// Never follow service-provided links. GetFeature always targets the origin
// entered by the user. Read names and titles as text, not markup.
export function wfsLayers(xml: string){
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  if(doc.documentElement.localName!=='WFS_Capabilities'||doc.querySelector('parsererror'))
    throw Error('Expected WFS capabilities. Check the service URL and version.');
  const entries=new Map();
  for(const feature of doc.getElementsByTagNameNS('*','FeatureType')){
    if(feature.parentElement?.localName!=='FeatureTypeList')continue;
    const field=(key: string)=>Array.from(feature.children).find(node=>node.localName===key)?.textContent.trim();
    const name=field('Name'),title=field('Title');
    if(!name||name.length>512||/[\s,\x00-\x1f]/.test(name))continue;
    entries.set(name,{name,title:title?.slice(0,256)||name});
    if(entries.size>4096)throw Error('Choose a WFS endpoint with at most 4,096 layers.');
  }
  if(!entries.size)throw Error('No named WFS feature types. Enter a layer name manually.');
  return [...entries.values()];
}

export function WebDataSource({onWeb,onClose,entry}: { onWeb: (bytes: BlobPart) => void; onClose: () => void; entry: Partial<WebDataSourceEntry> | undefined }){
  const t=usePlotText();
  const [kind,choose]=useState(entry?.source==='wfs'?'wfs':'geojson'),[address,edit]=useState(entry?.address??'');
  const [layers,list]=useState<{name:string;title:string}[]>([]),[version,useVersion]=useState(entry?.version??'2.0.0'),[layer,select]=useState(entry?.layer??'');
  const [result,preview]=useState<WebDataSourceResult | null>(null),[error,fail]=useState(''),[busy,wait]=useState(false);
  const [http,setHttp]=useState(()=>String(entry?.timeoutSeconds??readHttpTimeout()));
  const seconds=timeoutSeconds(http);
  const pending=useRef<() => void>(null);
  const wfs=kind==='wfs';
  function cancel(){
    pending.current?.();
    pending.current=null;
  }
  useEffect(()=>cancel,[]);
  function invalidate(){
    fail('');preview(null);
  }
  function reset(){
    invalidate();list([]);select('');
  }
  function read(action: string){
    if(pending.current||busy)return;
    if(seconds===null)return fail('Enter a whole number of seconds from 0 to 2147483.');
    invalidate();
    wait(true);
    try{
      const path=window.geo||window.geoTable?'../../dist/source-request-worker.js':'./source-request-worker.js';
      const worker=new Worker(path,{name:'geoda-public-source'});
      const timer=seconds===0?null:setTimeout(()=>stop('The request timed out. Increase the timeout or try a smaller layer.'),seconds*1000);
      const dispose=()=>{
        if(timer!==null)clearTimeout(timer);
        worker.onmessage=worker.onerror=worker.onmessageerror=null;
        worker.terminate();
      };
      pending.current=dispose;
      function stop(message: string){
        if(pending.current!==dispose)return;
        cancel();wait(false);
        if(message)fail(message);
      }
      worker.onerror=()=>stop('Cannot start the web data reader.');
      worker.onmessageerror=()=>stop('Unreadable response.');
      worker.onmessage=({data})=>{
        if(pending.current!==dispose)return;
        stop(data.error);
        if(data.error)return;
        try{
          if(action==='catalog'){
            const choices=wfsLayers(data.result.catalog);
            list(choices);select(choices[0].name);
          }else preview(data.result);
        }catch(error){fail(errorMessage(error));}
      };
      worker.postMessage({action,address:address.trim(),version,layer:layer.trim()});
    }catch{
      cancel();wait(false);fail('Cannot start the web data reader.');
    }
  }
  async function open(){
    if(!result||busy)return;
    wait(true);
    try{
      await onWeb(result.bytes);
      onClose();
    }catch(e){fail(errorMessage(e)||'Could not open these features.');}
    finally{wait(false);}
  }
  return <div style={{margin:'18px 20px'}}>
    <fieldset disabled={busy} style={{border:0,display:'grid',padding:0,margin:0,gap:12,minWidth:0}}>
      <label style={{display:'flex',gap:12,alignItems:'center'}}>{t('Web service')}
        <select id="source53-type" value={kind} onChange={e=>{reset();choose(e.target.value);}}>
          <option value="geojson">{t('GeoJSON URL')}</option>
          <option value="wfs">{t('WFS URL')}</option>
        </select>
        {wfs&&<select id="source53-version" aria-label="WFS version" value={version}
          onChange={e=>{reset();useVersion(e.target.value);}}>
          {['2.0.0','1.1.0','1.0.0'].map(v=><option key={v}>{v}</option>)}
        </select>}
      </label>
      <label style={{display:'grid',gap:6}}>URL
        <input id="source53-url" value={address} autoComplete="off" inputMode="url" spellCheck={false}
          style={{cursor:'text',minWidth:0}} onChange={e=>{reset();edit(e.target.value);}}
          onKeyDown={e=>{if(e.key==='Enter'&&!busy){e.preventDefault();read(wfs?layer?'features':'catalog':'geojson')}}}
          placeholder={wfs?'https://example.org/geoserver/wfs':'https://example.org/areas.geojson'}/>
      </label>
      {wfs&&<div style={{display:'flex',gap:10,alignItems:'end'}}>
        <label style={{flex:1,minWidth:0,display:'grid',gap:6}}>{t('Feature type')}
          {layers.length?<select id="source53-layer" value={layer} onChange={e=>{invalidate();select(e.target.value);}}>
            {layers.map(item=><option key={item.name} value={item.name}>
              {item.title===item.name?item.name:item.title+' · '+item.name}
            </option>)}
          </select>:<input id="source53-layer" value={layer} placeholder="workspace:layer" style={{cursor:'text'}}
            onChange={e=>{invalidate();select(e.target.value);}}/>}
        </label>
        <button type="button" id="source53-list" disabled={seconds===null||!address.trim()} onClick={()=>read('catalog')}>{t('List layers')}</button>
      </div>}
      <HttpTimeout id="source53-timeout" value={http} change={v=>{setHttp(v);fail('')}} t={t}/>
      {seconds===null&&<small>{t('Enter a whole number of seconds from 0 to 2147483.')}</small>}
      <div style={{background:'color-mix(in srgb,currentColor 6%,transparent)',borderRadius:7,color:'inherit',padding:12}}>
        {t('Public HTTPS only. Use a direct URL with CORS enabled, without credentials or redirects. Up to 64 MiB.')}
        {wfs&&' '+t('The service must support GetFeature with GeoJSON output.')}
      </div>
      {result&&<div id="source53-summary" data-count={result.rows} aria-live="polite">
        <strong>{result.rows.toLocaleString('en-US')} {t('features')} · {result.geometry.join(', ')}</strong>
        {result.fields.join(' · ')}
        {!result.numeric&&<div data-row-index="">{t('No numeric attributes. A new GDA_ROW index will be added.')}</div>}
      </div>}
      {error&&<div id="source53-error" role="alert" style={{color:'#96330f'}}>{t(error)}</div>}
    </fieldset>
    <div style={{marginTop:14,display:'flex',justifyContent:'end',gap:10}}>
      {busy&&pending.current?<button type="button" onClick={()=>{cancel();wait(false);}}>{t('Stop')}</button>:
        <button id="source53-read" disabled={busy||seconds===null}
          onClick={()=>read(wfs?layer.trim()?'features':'catalog':'geojson')}>{t(result?'Read data':'Connect')}</button>}
      <button type="button" id="connect-open" disabled={!result||busy} onClick={open}>{t('Open')}</button>
    </div>
  </div>;
}
