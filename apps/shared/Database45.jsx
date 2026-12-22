import {usePlotText} from './locale.jsx';
import React,{useRef,useState} from 'react';
import {spatialFiles} from './DataTools.mjs';

export function LayerChoice({layers,name,choose}){
  const t=usePlotText();
  const selected=layers.find(layer=>layer.name===name);
  return <label style={{display:'grid',gap:7,minWidth:0}}>
    {t('Feature table')}
    <select id="database45-layer" value={name} onChange={e=>choose(e.target.value)}>
      {layers.map(layer=><option key={layer.name} disabled={!layer.crs} value={layer.name}>
        {layer.name} · {layer.rows>=0?layer.rows.toLocaleString('en-US')+' rows · ':''}{layer.crs||'Unknown CRS'}
      </option>)}
    </select>
    {selected&&<small id="database45-info" data-size={selected.rows} data-crs={selected.crs}>
      {selected.geometry} · {selected.crs} → WGS 84
    </small>}
  </label>;
}

export function initialLayer(layers){
  const entry=layers.find(l=>l.crs);
  if(!entry)throw Error('No feature tables with a supported EPSG code.');
  return entry.name;
}

export function Database45({onPackage,onClose,dbPreset,onPractice}){
  const t=usePlotText();
  const input=useRef(null);
  const [file,setFile]=useState(null),[layers,setLayers]=useState([]),[name,choose]=useState('');
  const [busy,work]=useState(false),[error,fail]=useState('');
  React.useEffect(()=>{
    if(!dbPreset)return;
    let live=true;
    work(true);
    Promise.resolve().then(()=>onPractice(dbPreset)).then(bytes=>{
      if(live)return run(new File([bytes],dbPreset),null);
    }).catch(e=>{if(live){fail(e.message);work(false)}});
    return ()=>{live=false};
  },[dbPreset]);
  async function run(source,layer){
    work(true);fail('');
    try{
      if(layer===null){setLayers([]);setFile(null);choose('');}
      const [{bytes}]=await spatialFiles([source]);
      const result=await onPackage(bytes,layer);
      if(layer===null){
        const first=initialLayer(result.layers);
        setFile(source);setLayers(result.layers);choose(first);
      }else onClose();
    }catch(e){fail(e.message||String(e));}
    finally{work(false);}
  }
  return <fieldset disabled={busy} style={{display:'grid',gap:14,padding:20,margin:0,border:0}}>
    <strong>{t('GeoPackage database')}</strong>
    <p style={{margin:0}}>{t('Open a local feature table. The original database stays unchanged.')}</p>
    <div style={{display:'flex',alignItems:'center',gap:10}}>
      <button type="button" onClick={()=>input.current.click()}>{t('Select database…')}</button>
      <span>{file?.name||'GeoPackage (.gpkg) · up to 64 MiB'}</span>
      <input hidden type="file" ref={input} id="database45-file" accept=".gpkg" style={{display:'none'}}
        onChange={e=>{const f=e.target.files[0];e.target.value='';if(f)run(f,null);}}/>
    </div>
    {file&&<LayerChoice {...{layers,name,choose}}/>}
    {error&&<div role="alert" style={{color:'#96330f'}}>{error}</div>}
    <div style={{textAlign:'right'}}>
      <button id="connect-open" disabled={!file} onClick={()=>run(file,name)}>{t(busy?'Reading…':'Open')}</button>
    </div>
  </fieldset>;
}
