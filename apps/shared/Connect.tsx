import {folder as gdbFolder} from './file-geodatabase.ts';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord} from './types.ts';
import {Appearance} from './Appearance.tsx';
import {usePlotText} from './locale.tsx';
import React, { useLayoutEffect, useRef, useState } from 'react';
import { ClassroomExercises } from './ClassroomExercises.tsx';
import {pairLegacyProjectFiles} from './legacy-project.ts';
import legacyFiles from './legacy-files.ts';
import { LegacyProjectImport } from './LegacyProjectImport.tsx';
import { Recent } from './Recent.tsx';
import { WebDataSource } from './WebDataSource.tsx';
import { Postgis } from './Postgis.tsx';
import { DatabaseLayers } from './DatabaseLayers.tsx';
import fileTypes from './file-formats.ts';
import {datasetFiles} from './datasetFiles.ts';
import {showSamplePanel,saveSamplePanel} from './connectDefaults.ts';
import {SampleBrowser} from './SampleBrowser.tsx';

export type ConnectEntry = LegacyRecord &
  Partial<{
    overlay: boolean;
    database: LegacyRecord;
    layer: string;
    format: string;
    driver: string;
    source: string;
    showSamples: boolean;
  }>;


export function Connect({entry, queryDatabase, onFile, onBrowse, onSample, onClose, onFiles, onPackage, onWeb, onTable, onPractice, onRecent}: {
  entry: ConnectEntry | string;
  queryDatabase?: (input: LegacyRecord) => Promise<LegacyRecord>;
  onFile: (name: string) => void;
  onSample: (name: string) => void;
  onClose: () => void;
  onBrowse: (type: string, receive: (files: File[])=>Promise<void>, pending: boolean)=>Promise<void> | void;
  onFiles: (files: File[]) => void;
  onPackage?: (bytes: Uint8Array<ArrayBuffer>, layer: string | null, kind: string) => Promise<LegacyRecord | void>;
  onWeb?: (bytes: BlobPart, classic?: LegacyRecord) => Promise<unknown>;
  onTable: (bytes: BlobPart) => void;
  onPractice?: (name: string) => Promise<LegacyRecord | ArrayBuffer | undefined> | void;
  onRecent?: (action: string, id?: string) => Promise<LegacyRecord[]>;
}) {
  const t=usePlotText();
  const options=typeof entry === 'string' ? undefined : entry;
  const adding=options?.overlay===true;
  const [error,warning]=useState('');
  const folderInput=useRef<HTMLInputElement>(null);
  const [folder,setFolder]=useState<LegacyRecord | null>(null),[reading,setReading]=useState(false);
  const activeDb=options?.database||folder;
  async function selectFolder(event: React.ChangeEvent<HTMLInputElement>){
    const files=Array.from(event.target.files??[]);
    event.target.value='';
    if(!files.length)return;
    setReading(true);warning('');
    try{
      const db=await gdbFolder(files);
      setFolder({...db,gdb:true,layer:options?.layer});
    }catch(e){warning(t(errorMessage(e)))}
    finally{setReading(false)}
  }
  const [over,drag]=useState(false);
  const [format,setFormat]=useState(entry==='project'?'project':options?.format||'');
  const [pair,setPair]=useState<Awaited<ReturnType<typeof pairLegacyProjectFiles>> | null>(null);
  const revision=useRef(0);
  function resetSelection(){
    revision.current++;
    setPair(null);warning('');
  }
  async function selectFiles(inputs: File[]){
    if(!inputs.length)return;
    const continuing=pair?.missing&&inputs.every(f=>legacyFiles.isCompanion(f.name));
    resetSelection();
    const token=revision.current;
    try{
      if(adding&&inputs.some(f=>/\.gdan?$/i.test(f.name)))throw Error('Open projects separately.');
      const project=inputs.find(f=>/\.gda$/i.test(f.name));
      if(onWeb&&(continuing||project)){
        const legacy=continuing||inputs.length>1||legacyFiles.xmlHeader(new Uint8Array(await project!.slice(0,512).arrayBuffer()));
        if(token!==revision.current)return;
        if(legacy){
          setTab('File');
          if(format!=='project')setFormat('');
          const result=await pairLegacyProjectFiles(continuing?[...pair.files,...inputs]:inputs);
          if(token===revision.current)setPair(result);
          return;
        }
      }
      const files=datasetFiles(inputs,Boolean(window.geo?.drop));
      onFiles(files);
      // SQLite opens a layer picker in place on the web.
      if(window.geo?.drop||!/\.sqlite$/i.test(files[0].name))onClose();
    }catch(problem){
      if(token===revision.current){
        if(continuing)setPair(pair);
        setTab('File');warning(t(errorMessage(problem)));
      }
    }
  }
  function drop(e: React.DragEvent<HTMLElement>){
    e.preventDefault();
    drag(false);
    selectFiles(Array.from(e.dataTransfer.files));
  }
  const ref = useRef<HTMLDialogElement>(null);
  const [filter,setFilter]=useState({query:'',volume:'all',chosen:'Carjackings'});
  const [driver,setDriver]=useState(options?.driver||'local');
  const [dbPreset,prepareDb]=useState('');
  async function openExercise(name: string){
    if(name.endsWith('.gda')){
      try{
        const pair=await onPractice!(name);
        if (!pair || !('geo' in pair)) throw Error('Missing exercise data.');
        const {source,geo,bytes}=pair as {source:string;geo:BlobPart;bytes:BlobPart};
        await selectFiles([new File([bytes],name),new File([geo],source+'.geojson')]);
      }catch(e){setTab('File');warning(errorMessage(e))}
    }else if(name.endsWith('.gpkg')){
      setDriver('local');prepareDb(name);setTab('Database');
    }else{
      onClose();onPractice?.(name);
    }
  }
  const [tab,setTab]=useState(options?.source==='database'?'Database':['geojson','wfs'].includes(options?.source??'')?'Web':'File');
  const [library,setLibrary]=useState((adding||entry==='recent')&&onRecent?'Recent':'Sample Data');
  const [collapsed,collapse]=useState(()=>
    entry!=='recent' && !(options?.showSamples??showSamplePanel()));
  function togglePanel(){
    try{saveSamplePanel(collapsed)}catch(e){warning(t(errorMessage(e)))}
    collapse(!collapsed);
  }
  useLayoutEffect(() => {
    const dlg=ref.current!;
    dlg.showModal();
    (dlg.querySelector<HTMLElement>('#source53-url')||dlg.querySelector<HTMLElement>('input[type=search]')||dlg.querySelector<HTMLElement>('#connect-file'))?.focus();
    const reset=()=>{dlg.style.margin='';dlg.style.left='';dlg.style.top=''};
    window.addEventListener('resize',reset);
    return () => {revision.current++;window.removeEventListener('resize',reset);dlg.close()};
  }, []);
  function moveWindow(e: React.PointerEvent<HTMLElement | SVGElement>){
    if(e.button!==0||(e.target as HTMLElement).closest('button'))return;
    const dlg=ref.current!,bar=e.currentTarget,box=dlg.getBoundingClientRect();
    const dx=e.clientX-box.left,dy=e.clientY-box.top;
    if(e.isTrusted)bar.setPointerCapture(e.pointerId);
    bar.onpointermove=(event)=>{
      if(event.pointerId!==e.pointerId)return;
      const x=Math.max(0,Math.min(event.clientX-dx,innerWidth-dlg.offsetWidth));
      const y=Math.max(0,Math.min(event.clientY-dy,innerHeight-dlg.offsetHeight));
      Object.assign(dlg.style,{margin:'0',top:y+'px',left:x+'px'});
    };
    bar.onpointercancel=bar.onpointerup=bar.onlostpointercapture=()=>{bar.onpointermove=null};
  }
  async function open(value: string | null) {
    if(!value&&format==='gdb'){folderInput.current?.click();return}
    if(value){onClose();onSample(value);return}
    if(!adding&&(!format||format==='project')){
      try{await onBrowse(format,selectFiles,!!pair?.missing)}
      catch(e){if(!pair?.missing)resetSelection();warning(t(errorMessage(e)))}
      return;
    }
    onClose();
    onFile(format);
  }
  return <dialog id="connect-source" ref={ref} aria-labelledby="connect-title"
    data-overlay={!!adding} data-layer-choice={!!activeDb} onCancel={onClose} onDrop={activeDb?e=>e.preventDefault():drop} onDragOver={e=>{e.preventDefault();drag(true);}}
    onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))drag(false)}} data-drag={over}>
    <style>{css}</style>
    <div className="co-title" onPointerDown={moveWindow}><strong id="connect-title">{t(activeDb?'Layer names':adding?'Add Map Layer':'Connect to Data Source')}</strong>
      <button aria-label="Close" onClick={onClose}>×</button></div>
    {activeDb?<DatabaseLayers {...{onPackage:onPackage!,onClose}} database={activeDb as React.ComponentProps<typeof DatabaseLayers>["database"]}/>:<>
    <div className="co-columns" data-single={collapsed||tab==='Textbook'}>
      <section className="co-source" aria-label="Input source">
        <div className="co-tabs">{['File',...(onPackage?['Database']:[]),...(onWeb?['Web']:[]),...(onPractice?['Textbook']:[])].map(label=>
          <button key={label} data-source={label} aria-pressed={label===tab} onClick={()=>{prepareDb('');setTab(label)}}>{t(label)}</button>)}</div>
    {tab==='Textbook'?<ClassroomExercises {...{onSample,onClose}} onPractice={openExercise}/>:tab==='Web'?<WebDataSource {...{onWeb:onWeb!,onClose,entry:options}}/>:tab==='Database'?<>
      <label style={{display:'grid',gap:6,padding:'16px 18px 12px'}}>{t('Database Type')}
        <select id="database-type" value={driver} onChange={e=>{prepareDb('');setDriver(e.target.value)}}>
          <option value="local">GeoPackage / SQLite</option>
          <option value="postgis">{t('PostgreSQL/PostGIS Database')}</option>
        </select>
      </label>
      {driver==='postgis'?<Postgis query={queryDatabase!} preferred={options?.driver==='postgis'?options.layer:undefined}
        onTable={adding?undefined:onTable} {...{onWeb:onWeb!,onClose}}/>:
        <DatabaseLayers key={dbPreset} {...{onPackage:onPackage!,onClose,dbPreset,onPractice}}/>}
    </>:tab==='File' ? <div className="co-file">
      <div className="co-formats">
        <label>{t('Input file')}<select id="input-file82" value={format} onChange={e=>{resetSelection();setFormat(e.target.value);}}>
          <option value="">{t('All supported files')}</option>
          {(fileTypes.formats as [string,string,string[]][]).filter(([id])=>!adding||id!=='project').map(([id,label,extensions])=><option key={id} value={id}>{t(label)} ({extensions.map((e: string)=>'*.'+e).join(', ')})</option>)}
        </select></label>
        <button id="connect-file" disabled={reading} onClick={()=>open(null)}>{t(format==='gdb'?'Choose folder…':'Browse…')}</button>
        {format==='gdb'&&<input id="database209-folder" hidden type="file" multiple webkitdirectory="" ref={folderInput} onChange={selectFolder}/>}
      </div>
      {format==='gdb'?<p>{t(reading?'Reading…':'Select the .gdb folder. Only its database files will be read.')}</p>:<button type="button" className="co-drop" onClick={()=>open(null)}>
        <svg width="42" height="36" viewBox="0 0 42 36" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round">
          <path d="M4 19v11h34V19M21 3v20m-8-8 8 8 8-8"/>
        </svg>
        {t('Drop files here')}
      </button>}
      {!pair&&(!format||format==='shp')&&<p data-hint82="">
        {t(window.geo?.drop?'Open a .shp to include its companion files from the same folder.':'Select a .shp with its .dbf and, for projected coordinates, .prj.')}
        {' '}{t('You can also open a ZIP containing a single Shapefile.')}</p>}
      {adding&&<p data-add-hint>{t('The current map and selection stay active. New layers appear underneath.')}</p>}
      {!adding&&!pair&&(!format||format==='project')&&<p>{t('Open a single GeoDa Next database (.gda) or an earlier .gdan snapshot.')}</p>}
      {pair?.missing?<p role="status" id="project-missing">{t('Drop or browse for the remaining files')} · {pair.missing.join(', ')}</p>:
        pair&&<LegacyProjectImport key={revision.current} state={pair} onOpen={onWeb!} onClose={onClose}/>}
      {format==='mapinfo'&&<p>{t(window.geo?.drop?'Choose the .tab or .mif file. Keep its companion files in the same folder.':'Select .mif and .mid together, or .tab with its .dat, .map and .id files.')}</p>}
      {format==='parquet'&&<p>{t('Open WKB points or polygons with CRS metadata, or a table of scalar values.')}</p>}
      {format==='arrow'&&<p>{t('Open an Arrow IPC file with 2D points, polygons or a table. LZ4 and uncompressed files are supported.')}</p>}
      {['sqlite','gpkg'].includes(format)&&<p>{t('Choose a feature layer or an attribute table after opening the database.')}</p>}
      {format==='kml'&&<p>{t('Open WGS 84 points or polygons. For multiple KML folders, select a layer. External links and lines are unsupported.')}</p>}
      {format==='workbook'&&<p>{t('Read one worksheet from an Excel (.xls, .xlsx) or OpenDocument (.ods) file.')}</p>}
      {error&&<p role="alert" style={{color:'#96330f'}}>{error}</p>}
    </div> : null}
      </section>
      {!collapsed&&tab!=='Textbook'&&<section className="co-library" aria-label="Available data">
        <div className="co-tabs">{[...(onRecent?['Recent']:[]),'Sample Data'].map(label=>
          <button key={label} data-source={label} aria-pressed={label===library} onClick={()=>setLibrary(label)}>{t(label)}</button>)}</div>
        {library==='Recent'?<Recent action={onRecent!} onClose={onClose}/>:
          <SampleBrowser {...{filter,setFilter,open,t}}/>}
      </section>}
    </div>
    {tab!=='Textbook'&&<div className="co-bottom">
      <label><input type="checkbox" id="connect-hide-samples" checked={collapsed} onChange={togglePanel}/> {t('Hide Recent and Sample Data')}</label>
      <Appearance/>
      <button onClick={onClose}>{t('Close')}</button>
      {tab==='File'&&<button id="connect-open" disabled={reading} onClick={()=>open(null)}>{t('Connect…')}</button>}
    </div>}
    </>}
  </dialog>;
}

const css = `
#connect-source{box-sizing:border-box;width:min(1010px,96vw);max-height:calc(100dvh - 22px);overflow:auto;
  margin:auto;padding:0;border:1px solid #c7d5e0;border-radius:12px;box-shadow:0 16px 60px #14294033;
  background:white;color:#193750;font:13px/1.45 system-ui;text-align:left;-webkit-app-region:no-drag}
#connect-source[data-layer-choice=true]{width:min(465px,96vw)}
/* Only the main picker has a direct footer. Textbook and layer choice scroll as a whole. */
#connect-source[open]:has(> .co-bottom){display:flex;flex-direction:column}
#connect-source > :is(.co-title,.co-bottom){flex:none}
#connect-source:has(> .co-bottom) > .co-columns{flex:auto;overflow:auto}
#connect-source::backdrop{background:#132a414a}
#connect-source strong{display:block;font:650 17px/1.3 system-ui;letter-spacing:-.3px;color:#183b59}
#connect-source button,#connect-source select,#connect-source input{display:inline-flex;align-items:center;justify-content:center;
  margin:0;padding:7px 12px;width:auto;height:auto;font:500 13px/1.35 system-ui;border:1px solid #cbd8e3;
  color:#294561;background:white;border-radius:6px;cursor:pointer;box-sizing:border-box}
#connect-source button{flex-direction:row}
#connect-source input[hidden]{display:none}
#connect-source button:hover{background:#edf5f8}
#connect-source :focus-visible{outline:2px solid #00857f;outline-offset:-2px}
#connect-source .co-title,#connect-source .co-tabs,#connect-source .co-bottom,#connect-source .co-find{display:flex;align-items:center;gap:10px;padding:12px 20px}
#connect-source .co-title{cursor:move;user-select:none;touch-action:none;justify-content:space-between;padding-bottom:4px}
#connect-source .co-title button{font-size:20px;padding:0 7px;border:0}
#connect-source .co-tabs{padding-block:0;border-bottom:1px solid #d5dfe6}
#connect-source .co-tabs button{border:0;border-bottom:3px solid transparent;border-radius:0;padding:9px 5px}
#connect-source .co-tabs button[aria-pressed=true]{border-color:#087973;color:#086a67;font-weight:650}
#connect-source .co-find input{flex:1;cursor:text;min-width:0}
#connect-source .co-columns{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:12px;padding:10px 16px 14px}
#connect-source .co-columns[data-single=true]{grid-template-columns:minmax(0,1fr)}
#connect-source .co-columns>section{min-width:0;border:1px solid #d5e0ea;border-radius:9px;overflow:auto}
#connect-source .co-tabs{justify-content:center;background:#f6f9fb;flex-wrap:wrap}
#connect-source .co-grid{display:grid;gap:9px;margin:0 14px 12px}
#connect-source .co-items{height:clamp(180px,40vh,314px);overflow:auto}
#connect-source .co-items button{display:grid;grid-template-columns:100px minmax(0,1fr);gap:2px 12px;text-align:left;padding:7px 8px;
  background:white;width:100%;border:1px solid transparent;white-space:normal}
#connect-source .co-items button:is(:focus,:hover){background:#eef9f8;border-color:#79bbb6}
#connect-source .co-items span{white-space:normal;font:600 14px/1.32 system-ui;color:inherit;align-self:end}
#connect-source .co-items small{font:12px system-ui;color:#587088;align-self:start}
#connect-source .co-items img{grid-column:1;grid-row:1/3;width:100px;height:74px;object-fit:contain;border-radius:5px}
#connect-source .co-detail{min-height:48px;overflow-wrap:anywhere;color:#425f75;border-top:1px solid #d5e0ea;padding-top:7px}
#connect-source .co-detail small{font:12px system-ui}
#connect-source .co-formats{display:flex;justify-content:center;align-items:end;gap:10px}
#connect-source .co-formats label{display:grid;text-align:left;gap:5px;color:#315471}
#connect-source .co-formats select{max-width:100%;width:315px;min-height:32px}
#connect-source .co-formats button{background:#096970;color:white;min-height:32px}
#connect-source .co-file p{overflow-wrap:anywhere;max-width:470px;margin:12px auto;color:#476478;font-size:13px}
#connect-source .co-file{padding:16px;text-align:center}
#connect-source .co-formats:has(#classic-open){flex-wrap:wrap}
#connect-source .co-formats label{min-width:0}
#connect-source .co-formats select{width:100%;min-width:0}
#connect-source button.co-drop{display:flex;flex-direction:column;width:100%;height:clamp(105px,22vh,168px);
  border:2px dashed #90b0bf;border-radius:9px;margin-top:16px;color:#497189;background:#f7fafc;font-size:17px;gap:10px}
#connect-source button.co-drop:hover{border-color:#0b766e;background:#effaf7}
#connect-source .co-source fieldset{min-width:0}
#connect-source[data-drag=true]{outline:3px solid #007d72}
#connect-source[data-drag=true] .co-file{background:#e2f3ef}
#connect-source .appearance-choice select{min-height:28px;border:1px solid #c2d2de;border-radius:5px;font:inherit;padding-inline:5px}
#connect-source .co-bottom{flex-wrap:wrap;border-top:1px solid #dae3ec;background:#f8fafc}
#connect-source .co-bottom label{margin-right:auto;display:flex;align-items:center;gap:6px;font-size:12px;color:#5d7185}
#connect-source #connect-open{background:#126ba0;color:white;border-color:transparent;min-width:84px}
#connect-source #connect-open:disabled{opacity:.45}
@media(max-width:800px){
  #connect-source .co-columns{grid-template-columns:minmax(0,1fr);grid-auto-rows:minmax(max-content,auto)}
  #connect-source .co-items{height:204px}
  #connect-source .co-find{padding:10px}
}
@media(max-width:600px){
  #connect-source > .co-bottom{gap:6px;padding:8px 12px}
  #connect-source > .co-bottom label:first-child{flex-basis:100%}
  #connect-source > .co-bottom button{padding-inline:8px}
}
`;
