import React, { useLayoutEffect, useRef, useState } from 'react';
import { coordinateNames, coordinateError, gridProblem, parseGrid } from './Shape17.mjs';
import { CrsOptions } from './Csv.jsx';
import { PointPreview } from './PointPreview.jsx';
import { readExtent } from './Bounds77.mjs';

// Common Tools > Shape dialog. The active table stays mounted while the
// independent layer is prepared and Rust validates the full dataset.
export function ShapeDialog({kind,stats,page,client,close}) {
  const dialog=useRef(null);
  const points=kind==='points';
  const title=points?'New Map Coordinates':'Creating Grid';
  const layers=stats.project.layers;
  const fields=stats.numeric || stats.theme?.columns || [];
  const defaults=coordinateNames(fields,true);
  const [x,setX]=useState(defaults.x),[y,setY]=useState(defaults.y);
  // A layer's CRS describes its geometry, not arbitrary numeric columns.
  // Use it for a layer-based grid. For points the user chooses the field CRS.
  const sourceLayer=layers.find(l=>l.active&&l.epsg) || layers.find(l=>l.epsg);
  const [epsg,setEpsg]=useState(points?4326:sourceLayer?.epsg||4326);
  const previewed=useRef(false);
  function preview(request){
    previewed.current=true;
    return client.sql({epoch:stats.epoch,op:'tools',request});
  }
  const [skip,setSkip]=useState(false);
  const [rows,setRows]=useState('2'),[columns,setColumns]=useState('2');
  const [bounds,setBounds]=useState(['0.0','0.0','0.0','0.0']);
  const [source,setSource]=useState('manual');
  const [name,setName]=useState(()=>{
    const root=points?'Points':'Grid';
    let label=root;
    for(let i=2;layers.some(l=>l.name.toLowerCase()===label.toLowerCase());i++) label=root+' '+i;
    return label;
  });
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const manual=source==='manual',external=source==='file',ascii=source==='ascii';
  const [reference,setReference]=useState(null);
  const [asciiName,setAsciiName]=useState('');
  const box=external?reference?.bounds:(manual||ascii)?bounds.map(s=>s.trim()?Number(s):NaN):null;
  function chooseSource(value){
    setSource(value);setReference(null);setAsciiName('');setBounds(['0.0','0.0','0.0','0.0']);setEpsg(layers[value]?.epsg||sourceLayer?.epsg||4326);
  }
  async function referenceFile(e){
    const files=Array.from(e.target.files);e.target.value='';
    if(!files.length)return;
    setBusy(true);setReference(null);
    try{
      const file=await readExtent(files);
      setReference(file);setEpsg(file.epsg||0);setError('');
    }catch(e){setError(e.message);}
    finally{setBusy(false);}
  }
  const count=Number(rows)*Number(columns);
  const ix=page.columns.indexOf(x),iy=page.columns.indexOf(y);
  const sample=page.items.slice(0,4).map(item=>[item.key,item.values[ix],item.values[iy]]);
  function pointProblem() {
    if (!x || !y || x===y) return 'Choose two different numeric fields.';
    for (const [id,a,b] of sample) {
      if (a==null || b==null) {
        if (skip) continue;
        return 'Missing coordinate at '+id+'.';
      }
      const message=coordinateError(a,b,epsg);
      if(message) return id+' · '+message;
    }
    return '';
  }
  const problem=!name.trim()?'Enter a new layer name.':
    layers.some(l=>l.name.toLowerCase()===name.trim().toLowerCase())?'Choose a unique layer name.':
    points?pointProblem():
    external&&!reference?'Choose a spatial data source.':
    !epsg?'Select the source CRS or supply a matching .prj file.':
    ascii&&!asciiName?'Choose an ASCII grid definition.':
    gridProblem(Number(rows),Number(columns),box,epsg);
  useLayoutEffect(()=>{
    const el=dialog.current;
    el.showModal();
    return ()=>{
      el.close();
      if(previewed.current)Promise.resolve(client.sql({epoch:stats.epoch,op:'close'})).catch(()=>{});
    };
  },[]);
  async function submit(e) {
    e.preventDefault();
    if (busy || problem) return;
    setBusy(true);
    setError('');
    try {
      const shape=points?{kind,x,y,epsg,skip_missing:skip}:
        {kind,rows:Number(rows),columns:Number(columns),epsg,...(box?{bounds:box}:{layer:Number(source)})};
      await client.apply({epoch:stats.epoch,name:name.trim(),shape});
      close();
    } catch (e) {
      setError(e.message || String(e));
      setBusy(false);
    }
  }
  async function readFile(e) {
    const file=e.target.files[0];
    e.target.value='';
    if(!file) return;
    setBusy(true);
    try {
      if (file.size>4096) throw Error('Choose a text file containing six numbers only.');
      const data=parseGrid(await file.text(),epsg);
      setSource('ascii');setAsciiName(file.name);setRows(String(data.rows));setColumns(String(data.columns));
      setBounds(data.bounds.map(String));setError('');
    } catch(e) {setAsciiName('');setBounds(['','','','']);setError(e.message);}
    finally {setBusy(false);}
  }
  const variable=(id,label,value,change)=>(
    <label>{label}
      <select size={8} style={{height:'auto'}} id={'shape-'+id} value={value} onChange={e=>change(e.target.value)}>
        <option value="">Choose variable…</option>
        {fields.map(field=><option key={field}>{field}</option>)}
      </select>
    </label>
  );
  return (
    <dialog id="shape-dialog" className="grid-columns" aria-labelledby="shape-title" ref={dialog}
      onCancel={e=>{e.preventDefault();if(!busy) close();}}>
      <div className="grid-column-title">
        <h1 id="shape-title">{title}</h1><span>Tools / Shape</span>
      </div>
      <form onSubmit={submit} onChange={()=>setError('')}>
        <fieldset disabled={busy}>
          {points ? <>
            <p>{stats.name} · {stats.rows.toLocaleString('en-US')} records</p>
            {variable('x','First Variable (X/Longitude)',x,setX)}
            {variable('y','Second Variable (Y/Latitude)',y,setY)}
            <label className="full">Source CRS
              <select id="shape-epsg" value={epsg} onChange={e=>setEpsg(Number(e.target.value))}>
                <CrsOptions/>
              </select>
            </label>
            {x && y && !problem && client.sql &&
              <PointPreview key={JSON.stringify([stats.epoch,x,y])} {...{x,y,epsg,skip}} request={preview}/>}
            {x && y && <table className="full" aria-label="Coordinate preview">
              <thead><tr><th>Key</th><th>X</th><th>Y</th></tr></thead>
              <tbody>{sample.map(row=><tr key={row[0]}>{row.map((v,i)=><td key={i}>{v??'—'}</td>)}</tr>)}</tbody>
            </table>}
            <label className="full check"><input id="shape-skip" type="checkbox" checked={skip}
              onChange={e=>setSkip(e.target.checked)}/>Skip missing coordinate pairs</label>
            <p>Longitude is X, latitude is Y. The new layer keeps source keys and copies the current selection.</p>
          </> : <>
            <label>Number of Rows<input id="shape-rows" disabled={ascii} type="number" min="1" max="250000"
              value={rows} onChange={e=>setRows(e.target.value)}/></label>
            <label>Number of Columns<input id="shape-columns" disabled={ascii} type="number" min="1" max="250000"
              value={columns} onChange={e=>setColumns(e.target.value)}/></label>
            <label className="full">Grid Bounding Box
              <select id="shape-source" value={source} onChange={e=>chooseSource(e.target.value)}>
                <option value="manual">Specify manually</option>
                <option value="ascii">Read from an ASCII file</option>
                <option value="file">Use the bounding box of a shape datasource</option>
                <optgroup label="Use the bounding box of existing layers">
                  {layers.map((layer,i)=>layer.epsg?<option key={i} value={i}>{layer.name}</option>:null)}
                </optgroup>
              </select>
            </label>
            {external&&<>
              <label className="full">Reference file · Shapefile or GeoJSON
                <input id="shape-ref" type="file" multiple accept=".shp,.prj,.zip,.geojson,.json" onChange={referenceFile}/>
              </label>
              <p>Choose the .shp with its .prj, a ZIP, or specify the CRS below. Only the extent is used.</p>
              {reference&&<p id="shape-ref-info" data-features={reference.features} data-vertices={reference.points}
                style={{background:'#eff6f6',borderRadius:5,padding:7}}>
                <strong>{reference.name}</strong> · {reference.features.toLocaleString()} features
                {reference.recomputed?' · Stale file bounds recalculated':''}
              </p>}
            </>}
            <label className="full">Grid CRS
              <select id="grid-epsg" value={epsg} disabled={!!reference?.epsg} onChange={e=>{
                setEpsg(Number(e.target.value));
                if(ascii){setAsciiName('');setBounds(['','','','']);}
              }}>
                {external&&!reference?.epsg&&<option value="0">Select coordinate system…</option>}
                <CrsOptions/>
              </select>
            </label>
            {(manual||ascii||reference)&&<>
              {['Lower-left X','Lower-left Y','Upper-right X','Upper-right Y'].map((label,i)=>(
                <label key={i}>{label}
                  <input id={'shape-bound-'+i} type="number" step="any" readOnly={!manual} value={external?reference.bounds[i]:bounds[i]}
                    onChange={e=>setBounds(bounds.map((v,j)=>i===j?e.target.value:v))}/>
                </label>
              ))}
              {(manual||ascii)&&<label className="full">ASCII file · rows columns minX minY maxX maxY
                <input type="file" id="shape-ascii" onChange={readFile}/>
                {asciiName&&<small>{asciiName}</small>}
              </label>}
              {!problem&&<p id="grid77-size" data-dx={(box[2]-box[0])/Number(columns)} data-dy={(box[3]-box[1])/Number(rows)}>
                Cell size · {Number(((box[2]-box[0])/Number(columns)).toPrecision(7))} × {Number(((box[3]-box[1])/Number(rows)).toPrecision(7))}
                {epsg===4326?' degrees':epsg===3435?' US survey feet':' meters'}
              </p>}
            </>}
            <p>{!problem && <strong id="shape-count">{count.toLocaleString('en-US')} cells · </strong>}
              Cells are numbered from the top left, row by row. Use File → Save As… to export this layer.</p>
          </>}
          <label className="full">New layer name<input id="shape-name" value={name} onChange={e=>setName(e.target.value)}/></label>
          {(error||problem) && <p role={!error&&manual&&!points&&bounds.every(v=>v==='0.0')?'status':'alert'}>{error||problem}</p>}
        </fieldset>
        <div className="grid-column-actions">
          <button type="button" id="shape-cancel" disabled={busy} onClick={close}>{points?'Cancel':'Close'}</button>
          <button type="submit" id="shape-create" disabled={busy || !!problem}>
            {busy?'Creating…':points?'OK':'Create'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
