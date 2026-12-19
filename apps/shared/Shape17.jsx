import React, { useLayoutEffect, useRef, useState } from 'react';
import { coordinateNames, coordinateError, gridProblem, parseGrid } from './Shape17.mjs';
import { CrsOptions } from './Csv.jsx';

// Common Tools > Shape dialog. The active table stays mounted while the
// independent layer is prepared and Rust validates the full dataset.
export function ShapeDialog({kind,stats,page,client,close}) {
  const dialog=useRef(null);
  const points=kind==='points';
  const title=points?'Points from Table':'Create Grid';
  const layers=stats.project.layers;
  const fields=stats.numeric || stats.theme?.columns || [];
  const defaults=coordinateNames(fields,true);
  const [x,setX]=useState(defaults.x),[y,setY]=useState(defaults.y);
  const [epsg,setEpsg]=useState(4326);
  const [skip,setSkip]=useState(false);
  const [rows,setRows]=useState('10'),[columns,setColumns]=useState('5');
  const [bounds,setBounds]=useState(['','','','']);
  const [source,setSource]=useState(()=>{
    const active=layers.findIndex(l=>l.active && l.epsg);
    const first=active<0 ? layers.findIndex(l=>l.epsg) : active;
    return first<0?'manual':String(first);
  });
  const [name,setName]=useState(()=>{
    const root=points?'Points':'Grid';
    let label=root;
    for(let i=2;layers.some(l=>l.name.toLowerCase()===label.toLowerCase());i++) label=root+' '+i;
    return label;
  });
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  const manual=source==='manual';
  const box=manual?bounds.map(s=>s.trim()?Number(s):NaN):null;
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
    points?pointProblem():gridProblem(Number(rows),Number(columns),box);
  useLayoutEffect(()=>{
    const el=dialog.current;
    el.showModal();
    return ()=>el.close();
  },[]);
  async function submit(e) {
    e.preventDefault();
    if (busy || problem) return;
    setBusy(true);
    setError('');
    try {
      const shape=points?{kind,x,y,epsg,skip_missing:skip}:
        {kind,rows:Number(rows),columns:Number(columns),...(manual?{bounds:box}:{layer:Number(source)})};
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
      const data=parseGrid(await file.text());
      setSource('manual');setRows(String(data.rows));setColumns(String(data.columns));
      setBounds(data.bounds.map(String));setError('');
    } catch(e) {setError(e.message);}
    finally {setBusy(false);}
  }
  const variable=(id,label,value,change)=>(
    <label>{label}
      <select id={'shape-'+id} value={value} onChange={e=>change(e.target.value)}>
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
            {variable('x','X coordinates',x,setX)}
            {variable('y','Y coordinates',y,setY)}
            <label className="full">Source CRS
              <select id="shape-epsg" value={epsg} onChange={e=>setEpsg(Number(e.target.value))}>
                <CrsOptions/>
              </select>
            </label>
            {x && y && <table className="full" aria-label="Coordinate preview">
              <thead><tr><th>Key</th><th>X</th><th>Y</th></tr></thead>
              <tbody>{sample.map(row=><tr key={row[0]}>{row.map((v,i)=><td key={i}>{v??'—'}</td>)}</tr>)}</tbody>
            </table>}
            <label className="full check"><input id="shape-skip" type="checkbox" checked={skip}
              onChange={e=>setSkip(e.target.checked)}/>Skip missing coordinate pairs</label>
            <p>Longitude is X, latitude is Y. The new layer keeps source keys and copies the current selection.</p>
          </> : <>
            <label>Number of Rows<input id="shape-rows" type="number" min="1" max="250000"
              value={rows} onChange={e=>setRows(e.target.value)}/></label>
            <label>Number of Columns<input id="shape-columns" type="number" min="1" max="250000"
              value={columns} onChange={e=>setColumns(e.target.value)}/></label>
            <label className="full">Grid Bounding Box
              <select id="shape-source" value={source} onChange={e=>setSource(e.target.value)}>
                {layers.map((layer,i)=>layer.epsg ? <option key={i} value={i}>{layer.name}</option>:null)}
                <option value="manual">Enter bounds or load ASCII file…</option>
              </select>
            </label>
            {manual && <>
              {['Lower-left X','Lower-left Y','Upper-right X','Upper-right Y'].map((label,i)=>(
                <label key={i}>{label}
                  <input id={'shape-bound-'+i} type="number" step="any" value={bounds[i]}
                    onChange={e=>setBounds(bounds.map((v,j)=>i===j?e.target.value:v))}/>
                </label>
              ))}
              <label className="full">ASCII file · rows columns minX minY maxX maxY
                <input type="file" id="shape-ascii" onChange={readFile}/>
              </label>
            </>}
            <p>{!problem && <strong id="shape-count">{count.toLocaleString('en-US')} cells · </strong>}
              WGS 84 bounds. Cells are numbered from the top left, row by row.
              To use another spatial file, add it as a layer first.</p>
          </>}
          <label className="full">New layer name<input id="shape-name" value={name} onChange={e=>setName(e.target.value)}/></label>
          {(error||problem) && <p role="alert">{error||problem}</p>}
        </fieldset>
        <div className="grid-column-actions">
          <button type="button" id="shape-cancel" disabled={busy} onClick={close}>Cancel</button>
          <button type="submit" id="shape-create" disabled={busy || !!problem}>
            {busy?'Creating…':points?'OK':'Create'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
