import React,{useEffect,useRef,useState} from 'react';

// Never follow service-provided links. GetFeature always targets the origin
// entered by the user. Read names and titles as text, not markup.
export function wfsLayers(xml){
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  if(doc.documentElement.localName!=='WFS_Capabilities'||doc.querySelector('parsererror'))
    throw Error('Expected WFS capabilities. Check the service URL and version.');
  const entries=new Map();
  for(const feature of doc.getElementsByTagNameNS('*','FeatureType')){
    if(feature.parentNode.localName!=='FeatureTypeList')continue;
    const field=key=>Array.from(feature.children).find(node=>node.localName===key)?.textContent.trim();
    const name=field('Name'),title=field('Title');
    if(!name||name.length>512||/[\s,\x00-\x1f]/.test(name))continue;
    entries.set(name,{name,title:title?.slice(0,256)||name});
    if(entries.size>4096)throw Error('Choose a WFS endpoint with at most 4,096 layers.');
  }
  if(!entries.size)throw Error('No named WFS feature types. Enter a layer name manually.');
  return [...entries.values()];
}

export function Web53({onWeb,onClose}){
  const [kind,choose]=useState('geojson'),[address,edit]=useState('');
  const [layers,list]=useState([]),[version,useVersion]=useState('2.0.0'),[layer,select]=useState('');
  const [result,preview]=useState(null),[error,fail]=useState(''),[busy,wait]=useState(false);
  const pending=useRef(null);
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
  function read(action){
    if(pending.current||busy)return;
    invalidate();
    wait(true);
    try{
      const path=window.geo?'../shared/request53.js':'./request53.js';
      const worker=new Worker(path,{name:'geoda-public-source'});
      const timer=setTimeout(()=>stop('The request timed out. Try a smaller layer.'),30000);
      pending.current=()=>{clearTimeout(timer);worker.terminate();};
      function stop(message){
        cancel();wait(false);
        if(message)fail(message);
      }
      worker.onerror=()=>stop('Cannot start the web data reader.');
      worker.onmessageerror=()=>stop('Unreadable response.');
      worker.onmessage=({data})=>{
        stop(data.error);
        if(data.error)return;
        try{
          if(action==='catalog'){
            const choices=wfsLayers(data.result.catalog);
            list(choices);select(choices[0].name);
          }else preview(data.result);
        }catch(error){fail(error.message);}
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
    }catch(e){fail(e.message||'Could not open these features.');}
    finally{wait(false);}
  }
  return <div style={{margin:'18px 20px'}}>
    <fieldset disabled={busy} style={{border:0,display:'grid',padding:0,margin:0,gap:12,minWidth:0}}>
      <label style={{display:'flex',gap:12,alignItems:'center'}}>Web service
        <select id="source53-type" value={kind} onChange={e=>{reset();choose(e.target.value);}}>
          <option value="geojson">GeoJSON</option>
          <option value="wfs">Web Feature Service (WFS)</option>
        </select>
        {wfs&&<select id="source53-version" aria-label="WFS version" value={version}
          onChange={e=>{reset();useVersion(e.target.value);}}>
          {['2.0.0','1.1.0','1.0.0'].map(v=><option key={v}>{v}</option>)}
        </select>}
      </label>
      <label style={{display:'grid',gap:6}}>URL
        <input id="source53-url" value={address} autoComplete="off" inputMode="url" spellCheck={false}
          style={{cursor:'text',minWidth:0}} onChange={e=>{reset();edit(e.target.value);}}
          placeholder={wfs?'https://example.org/geoserver/wfs':'https://example.org/areas.geojson'}/>
      </label>
      {wfs&&<div style={{display:'flex',gap:10,alignItems:'end'}}>
        <label style={{flex:1,minWidth:0,display:'grid',gap:6}}>Feature type
          {layers.length?<select id="source53-layer" value={layer} onChange={e=>{invalidate();select(e.target.value);}}>
            {layers.map(item=><option key={item.name} value={item.name}>
              {item.title===item.name?item.name:item.title+' · '+item.name}
            </option>)}
          </select>:<input id="source53-layer" value={layer} placeholder="workspace:layer" style={{cursor:'text'}}
            onChange={e=>{invalidate();select(e.target.value);}}/>}
        </label>
        <button type="button" id="source53-list" disabled={!address.trim()} onClick={()=>read('catalog')}>List layers</button>
      </div>}
      <div style={{background:'#f1f6f9',borderRadius:7,color:'#40596b',padding:12}}>
        Public HTTPS only. This browser must have permission to read the response (CORS).
        {' '}Use a direct URL without credentials or redirects. Up to 64 MiB.
        {wfs&&' The service must support GetFeature with GeoJSON output.'}
      </div>
      {result&&<div id="source53-summary" data-count={result.rows} aria-live="polite">
        <strong>{result.rows.toLocaleString('en-US')} features · {result.geometry.join(', ')}</strong>
        {result.fields.join(' · ')}
      </div>}
      {error&&<div id="source53-error" role="alert" style={{color:'#96330f'}}>{error}</div>}
    </fieldset>
    <div style={{marginTop:14,display:'flex',justifyContent:'end',gap:10}}>
      {busy&&pending.current?<button type="button" onClick={()=>{cancel();wait(false);}}>Stop</button>:
        <button id="source53-read" disabled={busy||!address.trim()||(wfs&&!layer.trim())}
          onClick={()=>read(wfs?'features':'geojson')}>Read data</button>}
      <button type="button" id="connect-open" disabled={!result||busy} onClick={open}>Open</button>
    </div>
  </div>;
}
