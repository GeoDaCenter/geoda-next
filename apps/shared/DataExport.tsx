import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord} from './types.ts';
import {readCsvt} from './DataPreferences.tsx';
import {ExportFieldNames} from './ExportFieldNames.tsx';
import {suggestedNames,outputNames} from './dbf-fields.ts';
import {DatabaseTarget,checkTarget,useDatabaseTarget,writeDatabase} from './DatabaseTarget.tsx';
import {tableFormats} from './geometry-outputs.ts';
import {shapeOutput} from './shape-output.ts';
import {usePlotText} from './locale.tsx';
import React, {useLayoutEffect, useRef, useState} from 'react';
import {parseCRS,wkt,proj4} from './export-crs.ts';
import {spatialFiles,vectorFiles} from './table-preview.ts';
import {readShapeZip} from './archive.ts';

export type DataExportInitial = LegacyRecord &
  Partial<{
    shape: {
      epsg: number;
      kind: string;
      rows?: number;
      columns?: number;
      skip_missing?: boolean;
      bounds?: number[];
    };
    filename: string;
    dbfAliases: [string, string][];
    stackRows: number;
    dissolve: {group: string};
    groupTable: LegacyRecord;
    stackPlan: LegacyRecord;
    selectedOnly: boolean;
    format: string;
    createProject: boolean;
    csvt: boolean;
    coordinates: boolean;
    epsg: number;
    backLabel: string;
  }>;

export type DataExportStats = {
  project: {layers: DataExportLayerItem[]; dbfFields?: import('./export-shapefile.ts').Fields};
  name: string;
  selectedSlots: number[] | Uint32Array;
  rows: number;
  epoch: number | string;
  rev: number | string;
  selected: number;
};

export type DataExportClient = import('./shape-output.ts').ShapeClient & {
  exportProject: (request: {
    epoch: string | number;
    rev: string | number | null;
    spec: {
      model: 'export_project';
      name: string;
      selectedOnly: boolean;
      shape?: DataExportInitial['shape'];
      epsg: number;
    };
  }) => Promise<BlobPart>;
};

type DataExportLayerItem = DataExportFilterItem & {
  active: boolean;
  epsg: number;
};

type DataExportReady = {
  copy: BlobPart;
  base: string;
};

type DataExportLatest = {
  epoch: number | string;
  rev: number | string;
};

type DataExportInputItem = File;

type DataExportArchive = Awaited<ReturnType<typeof readShapeZip>> & {prj?: Uint8Array};

type DataExportTableItem = {
  name: string;
};

type DataExportColumnItem = {
  name: string;
};

type DataExportFilterItem = {
  epsg: number;
  name: string;
};


const types={
  parquet:'GeoParquet (*.parquet)',
  arrow:'GeoArrow (*.arrow)',
  geojson:'GeoJSON (*.geojson)',
  kml:'Keyhole Markup Language (*.kml)',
  ods:'OpenDocument Spreadsheet (*.ods)',
  gml:'Geography Markup Language (*.gml)',
  csv:'Comma Separated Values (*.csv)',
  sqlite:'SQLite (*.sqlite)',
  gdb:'ESRI File Geodatabase (*.gdb · ZIP)',
  tab:'MapInfo Native (*.tab · ZIP)',
  mif:'MapInfo Interchange (*.mif · ZIP)',
  gpkg:'GeoPackage (*.gpkg)',
  shp:'ESRI Shapefile (*.zip)',
  dbf:'dBASE table (*.dbf)',
};
const projections={
  4326:'WGS 84 · longitude / latitude',
  3857:'Web Mercator · meters',
  3435:'NAD83 Illinois East · US survey feet',
  32616:'WGS 84 / UTM zone 16N · meters',
};

export async function writeFile({bytes,extension}: { bytes: BlobPart; extension: string },name: string,epoch?: unknown,rev?: unknown) {
  const filename=name+'.'+extension;
  if(window.geoTable?.saveExport)
    return window.geoTable.saveExport({bytes,extension,name,epoch,rev});
  const url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));
  try {
    const a=document.createElement('a');
    a.href=url;
    a.download=filename;
    a.click();
    return 'Download requested for '+filename;
  } finally {
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
}

export function DataExport({initial,stats,client,close}: {
  initial: string | DataExportInitial;
  stats: DataExportStats;
  client: DataExportClient;
  close: () => void;
}) {
  const t=usePlotText();
  const preset:DataExportInitial=typeof initial==='object'?initial:{};
  const {epoch,rev,selectedSlots,selected,rows,project}=stats;
  const layers=project?.layers || [];
  const shape=preset.shape;
  const {dissolve,groupTable,stackPlan,stackRows}=preset;
  const grouped=dissolve||groupTable;
  const source=shape?.epsg??layers.find((l: DataExportLayerItem)=>l.active)?.epsg;
  const spatial=!groupTable&&!!source;
  const selectedOnly=initial==='export-selected'||preset.selectedOnly;
  const [name,setName]=useState(preset.filename||(stats.name.replace(/[/\\:]/g,'_')+(selectedOnly?' selected':' copy')));
  const [format,setFormat]=useState(preset.format||(spatial?'geojson':'csv'));
  const [aliases,setAliases]=useState(preset.dbfAliases??[]);
  const [review,setReview]=useState<string[] | null>(null);
  const editableNames=!grouped&&!stackPlan&&!shape&&['shp','dbf'].includes(format);
  const database=format==='postgis';
  const create=window.geoTable?.createTable;
  const [target,setTarget]=useDatabaseTarget(database,create);
  const [companion,toggle]=useState(!!preset.createProject);
  const [ready,offer]=useState<DataExportReady | null>(null);
  const [csvt,setCsvt]=useState(()=>preset.csvt??readCsvt());
  const [coordinates,setCoordinates]=useState(!!preset.coordinates);
  const [version,setVersion]=useState('2');
  const initialCRS=preset.epsg||source||4326;
  const [code,updateCode]=useState(String(initialCRS));
  const [definition,setDefinition]=useState(()=>proj4(initialCRS));
  function setCode(value: string){
    updateCode(value);
    try{setDefinition(proj4(parseCRS(value)));}catch{setDefinition('');}
  }
  function setProjection(value: string){
    setDefinition(value);
    try{updateCode(String(parseCRS(value)));}catch{updateCode('');}
  }
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState('');
  const [error,setError]=useState('');
  const file=useRef<HTMLInputElement>(null);
  const latest=useRef<DataExportLatest | null>(undefined);
  useLayoutEffect(()=>{latest.current=stats;return ()=>{latest.current=null;};},[stats]);
  const count=stackPlan?stackRows!:shape?.kind==='grid'?shape.rows!*shape.columns!:selectedOnly?selected:rows;
  const enabled=!busy && (!database||target) && name.trim() && count>0 && (!selectedOnly || selectedSlots?.length===selected);
  const projected=spatial && (['postgis','gpkg','shp','gml','arrow','parquet','sqlite','tab','mif','gdb'].includes(format) || (format==='csv' && coordinates));
  const request=(payload: LegacyRecord)=>client.sql({epoch,op:'tools',request:payload});
  // The desktop host only publishes selected slots while SQL is subscribed.
  // Prime its snapshot for File > Save Selected As opened from a fresh table.
  useLayoutEffect(()=>{
    if (selectedOnly && !selectedSlots) run(()=>request({op:'catalog'}));
  },[epoch,selectedOnly]);
  async function run(task: () => void){
    if(busy) return;
    setBusy(true);setError('');setStatus('');offer(null);
    try {await task();}
    catch(e){setError(t(errorMessage(e) || String(e)));}
    finally {setBusy(false);}
  }
  function inspect(input: DataExportInputItem[]){
    run(async()=>{
      let epsg;
      const prj=input.find((f: DataExportInputItem)=>/\.prj$/i.test(f.name));
      if(input.length===1 && /\.zip$/i.test(input[0].name)){
        if(input[0].size>64*1024*1024)throw Error('Choose a ZIP up to 64 MiB.');
        const archive: DataExportArchive=await readShapeZip(new Uint8Array(await input[0].arrayBuffer()));
        if(!archive.prj)throw Error('Copy CRS requires a .prj in the Shapefile ZIP.');
        epsg=parseCRS(new TextDecoder().decode(archive.prj));
      } else if(input.length===1 && prj){
        if (prj.size>65536) throw Error('Choose a projection definition up to 64 KiB.');
        epsg=parseCRS(await prj.text());
      } else {
        const {crs}=await request({op:'inspectCRS',files:await spatialFiles(input)}) as {crs:string};
        epsg=crs==='OGC:CRS84'?4326:+crs.split(':')[1];
        wkt(epsg);
      }
      setCode(String(epsg));
      setStatus(t('Copied EPSG:')+epsg);
    });
  }
  function reviewNames(){
    run(async()=>{
      const {tables}=await request({op:'catalog'}) as {tables: {name:string;columns:DataExportColumnItem[]}[]};
      const main=tables.find((t: DataExportTableItem)=>t.name==='geoda');
      if(latest.current?.epoch===epoch)
        setReview(main!.columns.map((c: DataExportColumnItem)=>c.name).filter((n: string)=>!['geometry','__geoda_id'].includes(n)));
    });
  }
  function submit(e: React.SubmitEvent<HTMLFormElement>){
    e.preventDefault();
    if(!enabled||review) return;
    run(async()=>{
      const base=name.trim();
      if(/[\x00-\x1f\x7f/\\:]/.test(base) || base.startsWith('.') || new TextEncoder().encode(base).length>200)
        throw Error('Choose a file name without a path, up to 200 bytes.');
      if(database)checkTarget(target,base);
      const epsg=projected?parseCRS(code||definition):4326;
      const settings={
        ...(editableNames&&aliases.length&&{dbfAliases:aliases}),
        ...(['dbf','shp'].includes(format)&&!grouped&&!stackPlan&&(!shape||shape.kind==='points')&&{dbfFields:project?.dbfFields}),
        ...(format==='gml' && {version,layerName:base}),
        ...(format==='csv'&&csvt&&{csvt:true}),
        coordinates:spatial && format==='csv' && coordinates,
      };
      const result=(stackPlan?await request({
        ...settings,op:'stackExport',plan:stackPlan,format,epsg,
      }):grouped?await request({
        ...grouped,...settings,op:'aggregateExport',dissolve:!!dissolve,format,epsg,
      }):shape?await shapeOutput(client,epoch,shape,format,epsg,settings):await request({
        ...settings,op:selectedOnly?'exportSelected':'export',format,epsg,
        ...(selectedOnly && {slots:Array.from(selectedSlots)}),
      })) as {rows:number;batch:Parameters<typeof writeDatabase>[5];bytes:BlobPart;extension:string};
      const copy=companion?await client.exportProject({epoch,rev:selectedOnly?rev:null,
        spec:{model:'export_project',name:base,...(shape&&{shape}),selectedOnly:!!selectedOnly,epsg:spatial?(projected||['geojson','kml'].includes(format)?epsg:source):0}}):null;
      if (!latest.current || latest.current.epoch!==epoch ||
          (selectedOnly && latest.current.rev!==rev) || (grouped||shape?.skip_missing?!(result.rows>0&&result.rows<=count):result.rows!==count))
        throw Error('Selection or dataset changed. Try again.');
      const message=database?t('Created table')+' '+await writeDatabase(create,epoch,selectedOnly?rev:null,target,base,result.batch)+' '+t('rows'):
        await writeFile(result,base,epoch,selectedOnly?rev:null);
      setStatus(message==='Canceled'?t(message):message.replace(/^(Download requested for |Saved )/,(m: string)=>t(m))+
        ((grouped||shape||stackPlan)&&!database?' · '+result.rows+' '+t('rows'):''));
      if(copy&&message!=='Canceled'){
        if(window.geoTable?.saveExport){
          const saved=await writeFile({bytes:copy,extension:'gda'},base,epoch,selectedOnly?rev:null);
          setStatus(previous=>previous+' · '+(saved==='Canceled'?t('Project canceled'):saved.replace(/^Saved /,t('Saved '))));
        }else offer({copy,base});
      }
    });
  }
  if(selectedOnly&&!count)return <section id="export-empty" role="alertdialog" aria-labelledby="export-info"
    style={{padding:24}} onKeyDown={e=>{if(e.key==='Escape')close()}}>
    <p id="export-info">{t('Please select features first.')}</p>
    <button autoFocus onClick={close}>{t('OK')}</button>
  </section>;
  return <form id="export-dialog" className="sql-workspace tool-workspace" onSubmit={submit}
      onKeyDown={e=>{if(e.key==='Escape' && !busy) close();}}>
    <header>
      <button id="export-close" type="button" disabled={busy} onClick={close}>‹ {t(preset.backLabel||(shape?'Shape':'Table'))}</button>
      <h1>{t(selectedOnly?'Save Selected As':'Save As')}</h1>
      <span>{stackPlan?t('Stack')+' · '+count.toLocaleString()+' '+t('rows'):grouped?t(dissolve?'Dissolve':'Aggregate')+' · '+(grouped.group||t('All')):shape?(shape.skip_missing?t('Complete pairs only'):t('Output rows')+' · '+count.toLocaleString()):count.toLocaleString('en-US')+' / '+rows.toLocaleString('en-US')}</span>
    </header>
    <section aria-label={t('Export data')}>
      <fieldset disabled={busy} className="tool-grid" onChange={()=>{setError('');setStatus('');offer(null);}}>
        <div className="tool-wide join61-modes">
          {['File','Database'].map((key,i)=><label key={key}><input name="destination" type="radio" id={'export-'+key.toLowerCase()}
            checked={database===!!i} onChange={()=>setFormat(i?'postgis':spatial?'geojson':'csv')}/>{t(key)}</label>)}
        </div>
        <label>{t(database?'Table Name':'Output file')}
          <input id="export-name" value={name} onChange={e=>setName(e.target.value)} />
        </label>
        {database?<><label>{t('Database Type')}
          <select disabled><option>{t('PostgreSQL/PostGIS Database')}</option></select></label>
          <DatabaseTarget target={target} set={setTarget} create={create}/></>:<label>{t("Format")}
          <select id="export-format" value={format} onChange={e=>setFormat(e.target.value)}>
            {Object.entries(types).filter(([k])=>spatial || tableFormats.includes(k))
              .map(([id,label])=><option key={id} value={id}>{t(!spatial?label.replace(/^Geo(Arrow|Parquet)/,'$1'):label)}</option>)}
          </select>
        </label>}
        {format==='csv'&&<label className="tool-wide" style={{display:'flex',alignItems:'center'}}>
          <input type="checkbox" id="export-csvt" style={{width:15,height:15}} checked={csvt}
            onChange={e=>setCsvt(e.target.checked)}/> {t('Include field types (CSV + CSVT in a ZIP)')}
        </label>}
        {format==='csv' && spatial && <label className="tool-wide" style={{display:'flex',alignItems:'center'}}>
          <input type="checkbox" id="export-xy" style={{width:15,height:15}} checked={coordinates}
            onChange={e=>setCoordinates(e.target.checked)}/> {t("Include geometry (X / Y for points, WKT for polygons)")}
        </label>}
        {!spatial&&!groupTable&&<small className="tool-wide">{t('Saves attributes and row IDs without geometry.')}</small>}
        {groupTable&&<small className="tool-wide">{t('Saves the group, count and summary fields without geometry.')}</small>}
        {spatial&&['arrow','parquet'].includes(format)&&<small className="tool-wide">{t('Stores geometry as WKB with projection metadata and a row ID.')}</small>}
        {['gdb','tab','mif'].includes(format)&&<small className="tool-wide">{t('Extract the ZIP before opening. Keep companion files together. Field names may be adjusted for this format.')}</small>}
        {spatial&&format==='sqlite'&&<small className="tool-wide">{t('Creates an OGR SQLite database with WKB geometry.')}</small>}
        {format==='kml'&&<small className="tool-wide">{t('KML uses WGS 84 longitude and latitude. Attributes are saved as ExtendedData.')}</small>}
        {!grouped&&!stackPlan&&format==='ods'&&<small className="tool-wide">{t('Saves attributes and row IDs to a spreadsheet without geometry.')}</small>}
        {format==='geojson' && <small className="tool-wide">{t("GeoJSON uses WGS 84. Choose GeoPackage or Shapefile to change the CRS.")}</small>}
        {format==='gml'&&<>
          <label>{t("GML version")}
            <select id="export-gml" value={version} onChange={e=>setVersion(e.target.value)}>
              <option value="2">GML 2 · MultiPolygon</option>
              <option value="3.2">GML 3.2 · MultiSurface</option>
            </select>
          </label>
          <small className="tool-wide">{t("Geometry and attributes are written together. Field names are adjusted for XML compatibility.")}</small>
        </>}
        {editableNames&&<button id="export-edit-fields" type="button" onClick={reviewNames}>
          {t('Update Field Name…')}{aliases.length?' ('+aliases.length+')':''}
        </button>}
        {spatial&&['dbf','ods'].includes(format)&&<small className="tool-wide">{t('This file will contain attributes only. Geometry will be omitted.')}</small>}
        {format==='shp' && <small className="tool-wide">{t("Open the ZIP directly or extract its files. Includes SHP, SHX, DBF, PRJ, UTF-8 CPG and the field name mapping.")}</small>}
        {['shp','dbf'].includes(format) && <small className="tool-wide">{t("DBF names shorten to 10 characters, with up to 15 decimal places. Choose GeoPackage for full precision.")}</small>}
        {projected && <>
          <label>{t("Coordinate reference system")}
            {source && <small>{t('Source EPSG:')}{source}</small>}
            <select id="export-crs" value={Object.hasOwn(projections,code)?code:'custom'}
                onChange={e=>setCode(e.target.value==='custom'?'':e.target.value)}>
              {Object.entries(projections).map(([n,text])=><option key={n} value={n}>{t(text)}</option>)}
              <option value="custom">{t("Other WGS 84 UTM zone…")}</option>
            </select>
          </label>
          <label>{t("EPSG code")}
            <input id="export-epsg" placeholder="32601–32660 / 32701–32760" value={code}
              onChange={e=>setCode(e.target.value)}/>
          </label>
          <label className="tool-wide">{t("CRS (proj4 format)")}
            <input id="export-proj4" value={definition} onChange={e=>setProjection(e.target.value)}
              placeholder={t('Paste PROJ.4 or an EPSG code')} spellCheck={false}/>
          </label>
          <div className="tool-open tool-wide" id="export-drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{
            e.preventDefault();
            if(!busy&&e.dataTransfer.files.length)inspect([...e.dataTransfer.files]);
          }}>
            <button type="button" id="export-copy" onClick={()=>file.current?.click()}>{t("Copy CRS from file…")}</button>
            <input type="file" hidden multiple ref={file} accept={vectorFiles+',.zip'} id="export-source"
              onChange={e=>{const files=[...(e.target.files ?? [])];e.target.value='';if(files.length) inspect(files);}} />
            {layers.filter((l: DataExportLayerItem)=>!l.active && l.epsg).map((l: DataExportFilterItem,i: number)=>
              <button type="button" key={i} onClick={()=>setCode(String(l.epsg))}>{t('Copy from')} {l.name}</button>)}
          </div>
          <small className="tool-wide">{t("Drop a layer with its sidecars, a Shapefile ZIP or a .prj file on Copy CRS. Coordinates are exported in X, Y order.")}</small>
        </>}
        {!grouped&&!stackPlan&&<label className="tool-wide export-companion">
          <input id="export-project" type="checkbox" checked={companion}
            onChange={e=>toggle(e.target.checked)}/>{t('Create a project file?')}
        </label>}
        {companion&&<small className="tool-wide">{t(shape?'The separate .gda contains only the generated layer.':'The separate .gda contains these rows of the active layer, with original field names and geometry.')}</small>}
        {ready&&<button id="export-download-project" type="button"
          onClick={()=>writeFile({bytes:ready.copy,extension:'gda'},ready.base).then(()=>offer(null)).catch(e=>setError(e.message))}>
          {t('Download project')} · {ready.base}.gda</button>}
        {status && <p id="export-result" className="tool-wide" role="status">{status}</p>}
      </fieldset>
    </section>
    {review&&<ExportFieldNames fields={review} initial={aliases} t={t} suggest={suggestedNames}
      check={outputNames} close={()=>setReview(null)} apply={next=>{setAliases(next);setReview(null);offer(null);setStatus('');setError('')}}/>}
    {error && <div role="alert" className="tool-error">{error}</div>}
    <footer>
      <span>{busy?t('Preparing export…'):stats.name}</span>
      <button id="export-cancel" disabled={busy} type="button" onClick={close}>{t('Cancel')}</button>
      <button id="export-save" disabled={!enabled} type="submit">{t(database?'Create table':'Save')}</button>
    </footer>
  </form>;
}
