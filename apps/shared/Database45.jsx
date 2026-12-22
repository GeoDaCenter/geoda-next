import {usePlotText} from './locale.jsx';
import React,{useRef,useState} from 'react';
import {spatialFiles} from './DataTools.mjs';

export function LayerChoice({layers,name,choose,list=false,accept}){
  const t=usePlotText();
  const selected=layers.find(layer=>layer.name===name);
  return <label style={{display:'grid',gap:7,minWidth:0}}>
    {t(list?'Please select the layer name to connect':'Feature table')}
    <select id="database45-layer" value={name} size={list?6:undefined}
      autoFocus={list} onDoubleClick={list?accept:undefined}
      onKeyDown={e=>{if(list&&e.key==='Enter'){e.preventDefault();accept()}}} onChange={e=>choose(e.target.value)}>
      {layers.map(layer=><option key={layer.name} disabled={!layer.crs&&!layer.tableOnly} value={layer.name}>
        {layer.name} · {layer.rows>=0?layer.rows.toLocaleString('en-US')+' '+t('rows')+' · ':''}{layer.tableOnly?t('Attribute table'):layer.crs||t('Unknown CRS')}
      </option>)}
    </select>
    {selected&&<small id="database45-info" data-size={selected.rows} data-crs={selected.crs}>
      {selected.tableOnly?t('No geometry'):<>{selected.geometry} · {selected.crs} → WGS 84</>}
    </small>}
  </label>;
}

export function initialLayer(layers){
  const entry=layers.find(l=>l.crs||l.tableOnly);
  if(!entry)throw Error('No feature tables with a supported EPSG code.');
  return entry.name;
}

export function Database45({onPackage,onClose,dbPreset,onPractice,database}){
  const t=usePlotText();
  const input=useRef(null);
  const [file,setFile]=useState(null),[layers,setLayers]=useState([]),[name,choose]=useState('');
  const [busy,work]=useState(false),[error,fail]=useState('');
  React.useEffect(()=>{
    if(!dbPreset&&!database)return;
    let live=true;
    work(true);
    Promise.resolve().then(async()=>database
      ?database.file||new File([database.bytes],database.name)
      :new File([await onPractice(dbPreset)],dbPreset)).then(source=>{
      if(live)return run(source,null);
    }).catch(e=>{if(live){fail(e.message);work(false)}});
    return ()=>{live=false};
  },[dbPreset,database]);
  async function run(source,layer){
    work(true);fail('');
    try{
      if(layer===null){setLayers([]);setFile(null);choose('');}
      const [{bytes}]=await spatialFiles([source]);
      const result=layer===null&&database?.layers?database:await onPackage(bytes,layer,database?.gdb?'gdb.zip':/\.kml$/i.test(source.name)?'kml':/\.sqlite$/i.test(source.name)?'sqlite':'gpkg');
      if(layer===null){
        const first=initialLayer(result.layers);
        const preferred=database?.layer;
        const found=preferred&&result.layers.some(l=>l.name===preferred&&(l.crs||l.tableOnly));
        setFile(source);setLayers(result.layers);choose(found?preferred:first);
        if(preferred&&!found)fail(t('The requested layer is unavailable. Choose a listed layer.'));
      }else onClose();
    }catch(e){fail(t(e.message||String(e)));}
    finally{work(false);}
  }
  return <fieldset disabled={busy} style={{display:'grid',gap:14,padding:20,margin:0,border:0}}>
    {database?<strong>{database.name||database.file.name}</strong>:<>
    <strong>{t('Local spatial database')}</strong>
    <p style={{margin:0}}>{t('Open a local layer or table. The original database stays unchanged.')}</p>
    <div style={{display:'flex',alignItems:'center',gap:10}}>
      <button type="button" onClick={()=>input.current.click()}>{t('Select database…')}</button>
      <span>{file?.name||'GeoPackage / SQLite · 64 MiB'}</span>
      <input hidden type="file" ref={input} id="database45-file" accept=".gpkg,.sqlite" style={{display:'none'}}
        onChange={e=>{const f=e.target.files[0];e.target.value='';if(f)run(f,null);}}/>
    </div>
    </>}
    {file&&<LayerChoice {...{layers,name,choose}} list={!!database} accept={()=>run(file,name)}/>}
    {error&&<div role="alert" style={{color:'#96330f'}}>{error}</div>}
    <div style={{textAlign:'right'}}>
      {database&&<button onClick={onClose}>{t('Cancel')}</button>}{' '}
      <button id="connect-open" disabled={!file} onClick={()=>run(file,name)}>{t(busy?'Reading…':database?'OK':'Open')}</button>
    </div>
  </fieldset>;
}
