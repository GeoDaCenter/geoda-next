import React, {useLayoutEffect, useRef, useState} from 'react';
import {parseCRS,wkt,proj4} from './export-crs17.cjs';
import {spatialFiles,vectorFiles} from './DataTools.mjs';
import {readShapeZip} from './archive82.cjs';

const types={
  geojson:'GeoJSON (*.geojson)',
  gml:'Geography Markup Language (*.gml)',
  csv:'Comma Separated Values (*.csv)',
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

export async function writeFile({bytes,extension},name,epoch,rev) {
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

export function Export17({initial,stats,client,close}) {
  const {epoch,rev,selectedSlots,selected,rows,project}=stats;
  const layers=project?.layers || [];
  const source=layers.find(l=>l.active)?.epsg;
  const spatial=!!source;
  const selectedOnly=initial==='export-selected';
  const [name,setName]=useState(stats.name.replace(/[/\\:]/g,'_')+(selectedOnly?' selected':' copy'));
  const [format,setFormat]=useState(spatial?'geojson':'csv');
  const [coordinates,setCoordinates]=useState(false);
  const [version,setVersion]=useState('2');
  const [code,updateCode]=useState(String(source||4326));
  const [definition,setDefinition]=useState(()=>proj4(source||4326));
  function setCode(value){
    updateCode(value);
    try{setDefinition(proj4(parseCRS(value)));}catch{setDefinition('');}
  }
  function setProjection(value){
    setDefinition(value);
    try{updateCode(String(parseCRS(value)));}catch{updateCode('');}
  }
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState('');
  const [error,setError]=useState('');
  const file=useRef();
  const latest=useRef();
  useLayoutEffect(()=>{latest.current=stats;return ()=>{latest.current=null;};},[stats]);
  const count=selectedOnly?selected:rows;
  const enabled=!busy && name.trim() && count>0 && (!selectedOnly || selectedSlots?.length===selected);
  const projected=spatial && (['gpkg','shp','gml'].includes(format) || (format==='csv' && coordinates));
  const request=payload=>client.sql({epoch,op:'tools',request:payload});
  // The desktop host only publishes selected slots while SQL is subscribed.
  // Prime its snapshot for File > Save Selected As opened from a fresh table.
  useLayoutEffect(()=>{
    if (selectedOnly && !selectedSlots) run(()=>request({op:'catalog'}));
  },[epoch,selectedOnly]);
  async function run(task){
    if(busy) return;
    setBusy(true);setError('');setStatus('');
    try {await task();}
    catch(e){setError(e.message || String(e));}
    finally {setBusy(false);}
  }
  function inspect(input){
    run(async()=>{
      let epsg;
      const prj=input.find(f=>/\.prj$/i.test(f.name));
      if(input.length===1 && /\.zip$/i.test(input[0].name)){
        if(input[0].size>64*1024*1024)throw Error('Choose a ZIP up to 64 MiB.');
        const archive=await readShapeZip(new Uint8Array(await input[0].arrayBuffer()));
        if(!archive.prj)throw Error('Copy CRS requires a .prj in the Shapefile ZIP.');
        epsg=parseCRS(new TextDecoder().decode(archive.prj));
      } else if(input.length===1 && prj){
        if (prj.size>65536) throw Error('Choose a projection definition up to 64 KiB.');
        epsg=parseCRS(await prj.text());
      } else {
        const {crs}=await request({op:'inspectCRS',files:await spatialFiles(input)});
        epsg=crs==='OGC:CRS84'?4326:+crs.split(':')[1];
        wkt(epsg);
      }
      setCode(String(epsg));
      setStatus('Copied EPSG:'+epsg);
    });
  }
  function submit(e){
    e.preventDefault();
    if(!enabled) return;
    run(async()=>{
      const base=name.trim();
      if(/[\x00-\x1f\x7f/\\:]/.test(base) || base.startsWith('.') || new TextEncoder().encode(base).length>200)
        throw Error('Choose a file name without a path, up to 200 bytes.');
      const epsg=projected?parseCRS(code||definition):4326;
      const result=await request({
        op:selectedOnly?'exportSelected':'export',format,epsg,
        ...(selectedOnly && {slots:Array.from(selectedSlots)}),
        ...(format==='gml' && {version,layerName:base}),
        coordinates:spatial && format==='csv' && coordinates,
      });
      if (!latest.current || latest.current.epoch!==epoch ||
          (selectedOnly && latest.current.rev!==rev) || result.rows!==count)
        throw Error('Selection or dataset changed. Try again.');
      const message=await writeFile(result,base,epoch,selectedOnly?rev:null);
      setStatus(message);
    });
  }
  return <form id="export-dialog" className="sql-workspace tool-workspace" onSubmit={submit}
      onKeyDown={e=>{if(e.key==='Escape' && !busy) close();}}>
    <header>
      <button id="export-close" type="button" disabled={busy} onClick={close}>‹ Table</button>
      <h1>{selectedOnly?'Save Selected As':'Save As'}</h1>
      <span>{count.toLocaleString('en-US')} of {rows.toLocaleString('en-US')}</span>
    </header>
    <section aria-label="Export data">
      <fieldset disabled={busy} className="tool-grid" onChange={()=>{setError('');setStatus('');}}>
        <label>Output file
          <input id="export-name" value={name} onChange={e=>setName(e.target.value)} />
        </label>
        <label>Format
          <select id="export-format" value={format} onChange={e=>setFormat(e.target.value)}>
            {Object.entries(types).filter(([k])=>spatial || ['csv','dbf'].includes(k))
              .map(([id,label])=><option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        {format==='csv' && spatial && <label className="tool-wide" style={{display:'flex',alignItems:'center'}}>
          <input type="checkbox" id="export-xy" style={{width:15,height:15}} checked={coordinates}
            onChange={e=>setCoordinates(e.target.checked)}/> Include geometry (X / Y for points, WKT for polygons)
        </label>}
        {format==='geojson' && <small className="tool-wide">GeoJSON uses WGS 84. Choose GeoPackage or Shapefile to change the CRS.</small>}
        {format==='gml'&&<>
          <label>GML version
            <select id="export-gml" value={version} onChange={e=>setVersion(e.target.value)}>
              <option value="2">GML 2 · MultiPolygon</option>
              <option value="3.2">GML 3.2 · MultiSurface</option>
            </select>
          </label>
          <small className="tool-wide">Geometry and attributes are written together. Field names are adjusted for XML compatibility.</small>
        </>}
        {format==='shp' && <small className="tool-wide">Open the ZIP directly or extract its files. Includes SHP, SHX, DBF, PRJ, UTF-8 CPG and the field name mapping.</small>}
        {['shp','dbf'].includes(format) && <small className="tool-wide">DBF names shorten to 10 characters, with up to 15 decimal places. Choose GeoPackage for full precision.</small>}
        {projected && <>
          <label>Coordinate reference system
            {source && <small>Source EPSG:{source}</small>}
            <select id="export-crs" value={Object.hasOwn(projections,code)?code:'custom'}
                onChange={e=>setCode(e.target.value==='custom'?'':e.target.value)}>
              {Object.entries(projections).map(([n,text])=><option key={n} value={n}>{text}</option>)}
              <option value="custom">Other WGS 84 UTM zone…</option>
            </select>
          </label>
          <label>EPSG code
            <input id="export-epsg" placeholder="32601–32660 / 32701–32760" value={code}
              onChange={e=>setCode(e.target.value)}/>
          </label>
          <label className="tool-wide">CRS (proj4 format)
            <input id="export-proj4" value={definition} onChange={e=>setProjection(e.target.value)}
              placeholder="Paste PROJ.4 or an EPSG code" spellCheck={false}/>
          </label>
          <div className="tool-open tool-wide" id="export-drop" onDragOver={e=>e.preventDefault()} onDrop={e=>{
            e.preventDefault();
            if(!busy&&e.dataTransfer.files.length)inspect([...e.dataTransfer.files]);
          }}>
            <button type="button" id="export-copy" onClick={()=>file.current.click()}>Copy CRS from file…</button>
            <input type="file" hidden multiple ref={file} accept={vectorFiles+',.zip'} id="export-source"
              onChange={e=>{const files=[...e.target.files];e.target.value='';if(files.length) inspect(files);}} />
            {layers.filter(l=>!l.active && l.epsg).map((l,i)=>
              <button type="button" key={i} onClick={()=>setCode(String(l.epsg))}>Copy from {l.name}</button>)}
          </div>
          <small className="tool-wide">Drop a layer with its sidecars, a Shapefile ZIP or a .prj file on Copy CRS. Coordinates are exported in X, Y order.</small>
        </>}
        {selectedOnly && !count && <small className="tool-wide">Select observations in the map, plot or table first.</small>}
        {status && <p id="export-result" className="tool-wide" role="status">{status}</p>}
      </fieldset>
    </section>
    {error && <div role="alert" className="tool-error">{error}</div>}
    <footer>
      <span>{busy?'Preparing export…':stats.name}</span>
      <button id="export-save" disabled={!enabled} type="submit">Save</button>
    </footer>
  </form>;
}
