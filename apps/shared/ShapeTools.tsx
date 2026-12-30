import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord} from './types.ts';
import React, { useLayoutEffect, useRef, useState } from 'react';
import { coordinateNames, coordinateError, gridProblem, parseGrid } from './shape-input.ts';
import { CrsOptions } from './Csv.tsx';
import { PointPreview } from './PointPreview.tsx';
import {usePlotText} from './locale.tsx';
import {DataExport} from './DataExport.tsx';
import {spatialFiles} from './table-preview.ts';
import {initialLayer} from './DatabaseLayers.tsx';
import type {DatabaseLayersLayerItem} from './DatabaseLayers.tsx';
import { readExtent } from './grid-extent.ts';

export type ShapeToolsPreset = {
  shape: {kind: string; bounds: number[]; epsg: number; rows: number; columns: number};
  reference: {layer: string};
  filename: string;
  format: string;
  createProject: boolean;
};

type ShapeToolsClient = import('./DataExport.tsx').DataExportClient & {
  sql: (request: import('./tableTypes.ts').TableSqlRequest) => Promise<LegacyRecord>;
  apply?: import('./tableTypes.ts').ApplyTableEdit;
};

type ShapeToolsStats = Partial<import('./DataExport.tsx').DataExportStats> & {
  project: {layers: {name: string; active?: boolean; epsg?: number}[]};
  theme?: {columns: string[]};
  numeric?: string[];
  rows: number;
  epoch: number | string;
  empty?: boolean;
  name: string;
};

type ShapeToolsPage = {
  columns: string[];
  items: ShapeRow[];
};

type ShapeToolsLayerItem = DatabaseLayersLayerItem & {
  name: string;
  active: boolean;
  epsg: number;
  crs: string;
};

type ShapeToolsDraft = {
  bounds: string[];
  rows: string;
  columns: string;
  epsg: number;
};

type ShapeToolsDatabase = {
  file: File;
  layers: ShapeToolsLayerItem[];
  layer: string;
};

type ShapeToolsReference = {
  bounds: number[];
  features: number;
  points: number;
  name: string;
  recomputed?: boolean;
  epsg: number | null;
};

type ShapeRow = {
  values: (number | string)[];
  key: string;
};


// Common Tools > Shape dialog. The active table stays mounted while the
// independent layer is prepared and Rust validates the full dataset.
export function StandaloneGrid({epoch='empty',preset,client,close}: {
  epoch?: string;
  preset: ShapeToolsPreset;
  client: ShapeToolsClient;
  close: () => void;
}){
  const stats={epoch,empty:true,rows:0,name:'Grid',project:{layers:[]}};
  return <ShapeDialog kind="grid" page={{columns:[],items:[]}} {...{stats,preset,client,close}}/>;
}

export function ShapeDialog({kind,stats,page,client,close,preset}: {
  kind: string;
  stats: ShapeToolsStats;
  page: ShapeToolsPage;
  client: ShapeToolsClient;
  close: () => void;
  preset: ShapeToolsPreset;
}) {
  const t=usePlotText();
  const [output,setOutput]=useState<import('./DataExport.tsx').DataExportInitial|null>(preset?.shape?preset:null);
  const initial=preset?.shape??preset?.reference;
  const dialog=useRef<HTMLDialogElement>(null);
  const points=kind==='points';
  const title=points?'New Map Coordinates':'Creating Grid';
  const layers=stats.project.layers;
  const fields=stats.numeric || stats.theme?.columns || [];
  const defaults=coordinateNames(fields,true);
  const [x,setX]=useState(defaults.x),[y,setY]=useState(defaults.y);
  // A layer's CRS describes its geometry, not arbitrary numeric columns.
  // Use it for a layer-based grid. For points the user chooses the field CRS.
  const sourceLayer=layers.find((l)=>l.active&&l.epsg) || layers.find((l)=>l.epsg);
  const [epsg,setEpsg]=useState(initial?.epsg||(points?4326:sourceLayer?.epsg||4326));
  const previewed=useRef(false);
  function preview(request: LegacyRecord){
    previewed.current=true;
    return client.sql({epoch:stats.epoch,op:'tools',request});
  }
  const [skip,setSkip]=useState(false);
  const [rows,setRows]=useState(String(initial?.rows??2)),[columns,setColumns]=useState(String(initial?.columns??2));
  const [bounds,setBounds]=useState(()=>initial?.bounds?.map(String)??['0.0','0.0','0.0','0.0']);
  const draft=useRef<ShapeToolsDraft>(null);
  const [source,setSource]=useState(preset?.reference?'file':'manual');
  const [database,setDatabase]=useState<ShapeToolsDatabase | null>(null);
  const [name,setName]=useState(()=>{
    if(preset?.filename)return preset.filename;
    const root=points?'Points':'Grid';
    let label=root;
    for(let i=2;layers.some((l)=>l.name.toLowerCase()===label.toLowerCase());i++) label=root+' '+i;
    return label;
  });
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const manual=source==='manual',external=source==='file',ascii=source==='ascii';
  const [reference,setReference]=useState<ShapeToolsReference | null>(null);
  const [asciiName,setAsciiName]=useState('');
  const box=external?reference?.bounds:(manual||ascii)?bounds.map((s: string)=>s.trim()?Number(s):NaN):null;
  function chooseSource(value: string){
    if(manual)draft.current={bounds,rows,columns,epsg};
    const saved=draft.current;
    setSource(value);setReference(null);setDatabase(null);setAsciiName('');setError('');
    if(saved){
      setBounds(saved.bounds);
      if(ascii||value==='manual'){setRows(saved.rows);setColumns(saved.columns)}
    }
    setEpsg(layers[Number(value)]?.epsg||saved?.epsg||sourceLayer?.epsg||4326);
  }
  async function chooseExtent(file: File,layers: ShapeToolsLayerItem[],layer: string){
    setDatabase({file,layers,layer});
    setReference(null);
    setBusy(true);
    try{
      const extent=await preview({op:'gridExtent',layer,files:await spatialFiles([file])}) as ShapeToolsReference;
      setReference(extent);setEpsg(extent.epsg!);setError('');
    }catch(e){setError(errorMessage(e))}
    finally{setBusy(false)}
  }
  async function referenceFile(e: React.ChangeEvent<HTMLInputElement>){
    const files=Array.from<File>(e.target.files ?? []);e.target.value='';
    if(!files.length)return;
    setBusy(true);setReference(null);setDatabase(null);
    try{
      if(files.length===1&&/\.(gpkg|sqlite|kml)$/i.test(files[0].name)){
        const {layers}=await preview({op:'listLayers',files:await spatialFiles(files)}) as {layers: ShapeToolsLayerItem[]};
        const layer=preset?.reference?.layer??initialLayer(layers);
        if(!layers.some((l)=>l.name===layer&&l.crs)){
          setDatabase({file:files[0],layers,layer:''});
          throw Error('The requested layer is unavailable. Choose a listed layer.');
        }
        await chooseExtent(files[0],layers,layer);
        return;
      }
      const file=await readExtent(files);
      setReference(file);setEpsg(file.epsg||0);setError('');
    }catch(e){setError(errorMessage(e));}
    finally{setBusy(false);}
  }
  const count=Number(rows)*Number(columns);
  const ix=page.columns.indexOf(x),iy=page.columns.indexOf(y);
  const sample=page.items.slice(0,4).map((item: ShapeRow)=>[item.key,item.values[ix],item.values[iy]]);
  function pointProblem() {
    if (!x || !y || x===y) return 'Choose two different numeric fields.';
    for (const [id,a,b] of sample) {
      if (a==null || b==null) {
        if (skip) continue;
        return t('Missing coordinate at')+' '+id+'.';
      }
      const message=coordinateError(a,b,epsg);
      if(message) return id+' · '+t(message);
    }
    return '';
  }
  const problem=!name.trim()?'Enter a new layer name.':
    layers.some((l)=>l.name.toLowerCase()===name.trim().toLowerCase())?'Choose a unique layer name.':
    points?pointProblem():
    external&&!reference?'Choose a spatial data source.':
    !epsg?'Select the source CRS or supply a matching .prj file.':
    ascii&&!asciiName?'Choose an ASCII grid definition.':
    gridProblem(Number(rows),Number(columns),box,epsg);
  useLayoutEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>{
      el.close();
      if(previewed.current&&!stats.empty)Promise.resolve(client.sql({epoch:stats.epoch,op:'close'})).catch(()=>{});
    };
  },[]);
  function plan(){
    return points?{kind,x,y,epsg,skip_missing:skip}:
      {kind,rows:Number(rows),columns:Number(columns),epsg,...(box?{bounds:box}:{layer:Number(source)})};
  }
  function saveGrid(){
    setOutput({shape:plan(),filename:name.trim(),format:preset?.format??'shp',createProject:preset?.createProject});
  }
  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || problem) return;
    if(stats.empty)return saveGrid();
    setBusy(true);
    setError('');
    try {
      await client.apply!({epoch:stats.epoch,name:name.trim(),shape:plan()});
      close();
    } catch (e) {
      setError(errorMessage(e) || String(e));
      setBusy(false);
    }
  }
  async function readFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file=e.target.files?.[0];
    e.target.value='';
    if(!file) return;
    setBusy(true);
    try {
      if (file.size>4096) throw Error('Choose a text file containing six numbers only.');
      const data=parseGrid(await file.text(),epsg);
      setSource('ascii');setAsciiName(file.name);setRows(String(data.rows));setColumns(String(data.columns));
      setBounds(data.bounds.map(String));setError('');
    } catch(e) {setAsciiName('');setBounds(['','','','']);setError(errorMessage(e));}
    finally {setBusy(false);}
  }
  const variable=(id: string,label: string,value: string,change: (name: string) => void)=>(
    <label>{t(label)}
      <select size={8} id={'shape-'+id} value={value} onChange={e=>change(e.target.value)}>
        <option value="">{t('Choose variable…')}</option>
        {fields.map((field: string)=><option key={field}>{field}</option>)}
      </select>
    </label>
  );
  return (
    <dialog id={output?'shape-export':'shape-dialog'} className="grid-columns" aria-label={t(output?'Save As':title)} ref={dialog}
      onCancel={e=>{
        e.preventDefault();
        if(output){if(!dialog.current!.querySelector('#export-cancel:disabled'))setOutput(null)}
        else if(!busy)close();
      }}>
      {output?<DataExport initial={output} stats={stats as React.ComponentProps<typeof DataExport>["stats"]} client={client} close={()=>setOutput(null)}/>:<>
      <div className="grid-column-title">
        <h1 id="shape-title">{t(title)}</h1><span>{t('Tools / Shape')}</span>
      </div>
      <form onSubmit={submit} onChange={()=>setError('')}>
        <fieldset disabled={busy}>
          {points ? <>
            <p>{stats.name} · {stats.rows.toLocaleString('en-US')} {t('records')}</p>
            {variable('x','First Variable (X/Longitude)',x,setX)}
            {variable('y','Second Variable (Y/Latitude)',y,setY)}
            <label className="full">{t('Source CRS')}
              <select id="shape-epsg" value={epsg} onChange={e=>setEpsg(Number(e.target.value))}>
                <CrsOptions/>
              </select>
            </label>
            {x && y && !problem && typeof client.sql==="function" &&
              <PointPreview key={JSON.stringify([stats.epoch,x,y])} {...{x,y,epsg,skip}} request={preview}/>}
            {x && y && <table className="full" aria-label={t('Coordinate preview')}>
              <thead><tr><th>{t('Key')}</th><th>X</th><th>Y</th></tr></thead>
              <tbody>{sample.map((row: (number|string)[])=><tr key={row[0]}>{row.map((v,i)=><td key={i}>{v??'—'}</td>)}</tr>)}</tbody>
            </table>}
            <label className="full check"><input id="shape-skip" type="checkbox" checked={skip}
              onChange={e=>setSkip(e.target.checked)}/>{t('Skip missing coordinate pairs')}</label>
            <p>{t('Longitude is X, latitude is Y. The new layer keeps source keys and copies the current selection.')}</p>
          </> : <>
            <div className="full shape-sources" role="group" aria-label={t('Grid Bounding Box')}>
              <strong>{t('Grid Bounding Box')}</strong>
              <label className="check"><input type="radio" name="shape-source" value="manual" checked={manual}
                onChange={()=>chooseSource('manual')}/>{t('Specify manually')}</label>
              <div className="shape-corners">
                {['Lower-left X','Lower-left Y','Upper-right X','Upper-right Y'].map((label,i)=>(
                  <label key={i}>{t(label)}
                    <input id={'shape-bound-'+i} type="number" step="any" disabled={!manual} readOnly={!manual}
                      value={external&&reference?reference.bounds[i]:bounds[i]}
                      onChange={e=>setBounds(bounds.map((v: string,j: number)=>i===j?e.target.value:v))}/>
                  </label>
                ))}
              </div>
              <label className="check"><input type="radio" name="shape-source" value="ascii" checked={ascii}
                onChange={()=>chooseSource('ascii')}/>{t('Read from an ASCII file')}</label>
              {ascii&&<label>{t('ASCII file · rows columns minX minY maxX maxY')}
                <input type="file" id="shape-ascii" onChange={readFile}/>
                {asciiName&&<small>{asciiName}</small>}
              </label>}
              <label className="check"><input type="radio" name="shape-source" value="file" checked={external}
                onChange={()=>chooseSource('file')}/>{t('Use the bounding box of a shape datasource')}</label>
            {external&&<>
              <label className="full">{t('Reference file · Shapefile, GeoJSON, KML, GeoPackage or SQLite')}
                <input id="shape-ref" type="file" multiple accept=".shp,.prj,.zip,.geojson,.json,.kml,.gpkg,.sqlite" onChange={referenceFile}/>
              </label>
              <p>{t('Choose the .shp with its .prj, a ZIP, or specify the CRS below. Only the extent is used.')}</p>
              {database&&<label className="full">{t(/\.kml$/i.test(database.file.name)?'KML layer':'Feature table')}
                <select id="grid-reference-layer" value={database.layer}
                  onChange={e=>chooseExtent(database.file,database.layers,e.target.value)}>
                  {!database.layer&&<option disabled value="">{t('Choose a layer')}</option>}
                  {database.layers.map((l)=><option key={l.name} value={l.name} disabled={!l.crs}>{l.name} · {l.crs||t('Unknown CRS')}</option>)}
                </select>
              </label>}
              {reference&&<p id="shape-ref-info" data-features={reference.features} data-vertices={reference.points}
                style={{background:'#eff6f6',borderRadius:5,padding:7}}>
                <strong>{reference.name}</strong> · {reference.features.toLocaleString()} {t('features')}
                {reference.recomputed?' · '+t('Stale file bounds recalculated'):''}
              </p>}
            </>}
              <label className="check"><input type="radio" name="shape-source" value="layer"
                checked={!manual&&!ascii&&!external} disabled={!sourceLayer}
                onChange={()=>chooseSource(String(layers.indexOf(sourceLayer!)))}/>{t('Use the bounding box of existing layers')}</label>
              <select id="shape-source" aria-label={t('Choose a layer')} value={source} disabled={manual||ascii||external}
                onChange={e=>chooseSource(e.target.value)}>
                {(manual||ascii||external)&&<option value={source}>{sourceLayer?.name||'—'}</option>}
                {layers.map((layer,i: number)=>layer.epsg?<option key={i} value={i}>{layer.name}</option>:null)}
              </select>
            </div>
            <strong className="full">{t('Grid Size')}</strong>
            <label>{t('Number of Rows')}<input id="shape-rows" disabled={ascii} type="number" min="1" max="250000"
              value={rows} onChange={e=>setRows(e.target.value)}/></label>
            <label>{t('Number of Columns')}<input id="shape-columns" disabled={ascii} type="number" min="1" max="250000"
              value={columns} onChange={e=>setColumns(e.target.value)}/></label>
            <label className="full">{t('Grid CRS')}
              <select id="grid-epsg" value={epsg} disabled={!!reference?.epsg} onChange={e=>{
                setEpsg(Number(e.target.value));
                if(ascii){setAsciiName('');setBounds(['','','','']);}
              }}>
                {external&&!reference?.epsg&&<option value="0">{t('Select coordinate system…')}</option>}
                <CrsOptions/>
              </select>
            </label>
            {(manual||ascii||reference)&&<>
              {!problem&&<p id="grid77-size" data-dx={(box![2]-box![0])/Number(columns)} data-dy={(box![3]-box![1])/Number(rows)}>
                {t('Cell size')} · {Number(((box![2]-box![0])/Number(columns)).toPrecision(7))} × {Number(((box![3]-box![1])/Number(rows)).toPrecision(7))}
                {' '+t(epsg===4326?'degrees':epsg===3435?'US survey feet':'meters')}
              </p>}
            </>}
            <p>{!problem && <strong id="shape-count">{count.toLocaleString('en-US')} {t('cells')} · </strong>}
              {t('Cells are numbered from the top left, row by row.')}</p>
          </>}
          <label className="full">{t('New layer name')}<input id="shape-name" value={name} onChange={e=>setName(e.target.value)}/></label>
          {(error||problem) && <p role={!error&&manual&&!points&&bounds.every((v: string | number)=>v==='0.0')?'status':'alert'}>{t(error||problem)}</p>}
        </fieldset>
        <div className="grid-column-actions">
          <button type="button" id="shape-cancel" disabled={busy} onClick={close}>{t(points?'Cancel':'Close')}</button>
          {stats.empty?<button type="submit" id="shape-save" disabled={busy||!!problem}>{t('Create')}</button>:<>
          <button type="button" id="shape-save" disabled={busy||!!problem} onClick={()=>{
            saveGrid();
          }}>{t('Save As…')}</button>
          <button type="submit" id="shape-create" disabled={busy || !!problem}>
            {t(busy?'Creating…':'Add Layer')}
          </button></>}
        </div>
      </form>
      </>}
    </dialog>
  );
}
