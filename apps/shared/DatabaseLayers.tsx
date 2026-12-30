import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord} from './types.ts';
import {showSqliteMetadata} from './DataPreferences.tsx';
import {usePlotText} from './locale.tsx';
import React,{useRef,useState} from 'react';
import {spatialFiles} from './table-preview.ts';

export type DatabaseLayersLayerItem = {
  system: boolean;
  crs: string;
  tableOnly: boolean;
  name: string;
  rows: number;
  geometry: string;
};

type DatabaseLayersDatabase = {
  layers: DatabaseLayersLayerItem[];
  file: File;
  bytes: BlobPart;
  name: string;
  gdb: number;
  layer: string;
};


export function LayerChoice({layers,name,choose,list=false,accept}: {
  layers: DatabaseLayersLayerItem[];
  name: string;
  choose: (name: string) => void;
  list?: boolean;
  accept: () => void;
}){
  const t=usePlotText();
  const selected=layers.find(layer=>layer.name===name);
  const [show,setShow]=useState(()=>showSqliteMetadata()||!!selected?.system);
  // An explicit layer hint from Connect/Merge must be visible before confirmation.
  const visible=show||!!selected?.system;
  return <div style={{display:'grid',gap:6,minWidth:0,flex:1}}>
    <label style={{display:'grid',gap:7,minWidth:0}}>
    {t(list?'Please select the layer name to connect':'Feature table')}
    <select id="database45-layer" value={name} size={list?6:undefined}
      autoFocus={list} onDoubleClick={list?accept:undefined}
      onKeyDown={e=>{if(list&&e.key==='Enter'){e.preventDefault();accept()}}} onChange={e=>choose(e.target.value)}>
      {layers.filter(layer=>visible||!layer.system).map(layer=><option key={layer.name} disabled={!layer.crs&&!layer.tableOnly} value={layer.name}>
        {layer.name} · {layer.rows>=0?layer.rows.toLocaleString('en-US')+' '+t('rows')+' · ':''}{layer.system?t('Spatial metadata'):layer.tableOnly?t('Attribute table'):layer.crs||t('Unknown CRS')}
      </option>)}
    </select>
    {selected&&<small id="database45-info" data-size={selected.rows} data-crs={selected.crs}>
      {selected.tableOnly?t('No geometry'):<>{selected.geometry} · {selected.crs} → WGS 84</>}
    </small>}
    </label>
    {layers.some(l=>l.system)&&<label style={{display:'flex',alignItems:'center',gap:6}}>
      <input type="checkbox" id="database45-system" checked={visible} onChange={e=>{
        if(!e.target.checked&&selected?.system)choose(initialLayer(layers));
        setShow(e.target.checked);
      }}/>
      {t('Show SQLite metadata tables')}
    </label>}
  </div>;
}

export function initialLayer(layers: DatabaseLayersLayerItem[]){
  const entry=layers.find((l: DatabaseLayersLayerItem)=>!l.system&&(l.crs||l.tableOnly));
  if(!entry)throw Error('No feature tables with a supported EPSG code.');
  return entry.name;
}

export function DatabaseLayers({onPackage,onClose,dbPreset,onPractice,database}: {
  onPackage: (bytes: Uint8Array<ArrayBuffer>, layer: string | null, kind: string) => Promise<LegacyRecord | void>;
  onClose: () => void;
  dbPreset?: string;
  onPractice?: (name: string) => Promise<LegacyRecord | ArrayBuffer | undefined> | void;
  database?: DatabaseLayersDatabase;
}){
  const t=usePlotText();
  const input=useRef<HTMLInputElement>(null);
  const [file,setFile]=useState<File | null>(null),[layers,setLayers]=useState<DatabaseLayersLayerItem[]>([]),[name,choose]=useState('');
  const [busy,work]=useState(false),[error,fail]=useState('');
  React.useEffect(()=>{
    if(!dbPreset&&!database)return;
    let live=true;
    work(true);
    Promise.resolve().then(async()=>database
      ?database.file||new File([database.bytes],database.name)
      :new File([await (async () => {
          const bytes = await onPractice?.(dbPreset!);
          if (!(bytes instanceof ArrayBuffer)) throw Error('Missing database sample');
          return bytes;
        })()],dbPreset!)).then(source=>{
      if(live)return run(source,null);
    }).catch(e=>{if(live){fail(e.message);work(false)}});
    return ()=>{live=false};
  },[dbPreset,database]);
  async function run(source: File | null,layer: string | null){
    work(true);fail('');
    try{
      if(layer===null){setLayers([]);setFile(null);choose('');}
      if(!source)throw Error('Choose a database file.');
      const [{bytes}]=await spatialFiles([source]);
      const result=(layer===null&&database?.layers?database:await onPackage(bytes,layer,database?.gdb?'gdb.zip':/\.kml$/i.test(source!.name)?'kml':/\.sqlite$/i.test(source!.name)?'sqlite':'gpkg')) as {layers: DatabaseLayersLayerItem[]}|undefined;
      if(layer===null){
        const first=initialLayer(result!.layers);
        const preferred=database?.layer;
        const found=preferred&&result!.layers.some((l: DatabaseLayersLayerItem)=>l.name===preferred&&(l.crs||l.tableOnly));
        setFile(source);setLayers(result!.layers);choose(found?preferred:first);
        if(preferred&&!found)fail(t('The requested layer is unavailable. Choose a listed layer.'));
      }else onClose();
    }catch(e){fail(t(errorMessage(e)||String(e)));}
    finally{work(false);}
  }
  return <fieldset disabled={busy} style={{display:'grid',gap:14,padding:20,margin:0,border:0}}>
    {database?<strong>{database.name||database.file.name}</strong>:<>
    <strong>{t('Local spatial database')}</strong>
    <p style={{margin:0}}>{t('Open a local layer or table. The original database stays unchanged.')}</p>
    <div style={{display:'flex',alignItems:'center',gap:10}}>
      <button type="button" onClick={()=>input.current?.click()}>{t('Select database…')}</button>
      <span>{file?.name||'GeoPackage / SQLite · 64 MiB'}</span>
      <input hidden type="file" ref={input} id="database45-file" accept=".gpkg,.sqlite" style={{display:'none'}}
        onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)run(f,null);}}/>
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
