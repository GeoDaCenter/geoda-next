import React, { useLayoutEffect, useRef, useState } from 'react';
import { Lessons74 } from './Lessons74.jsx';
import { Classic102 } from './Classic102.jsx';
import { Recent } from './Recent.jsx';
import { Web53 } from './Web53.jsx';
import { Database45 } from './Database45.jsx';
import fileTypes from './formats82.cjs';
import {datasetFiles} from './data32.mjs';
import samples from './samples.json';
import book from './book-samples.json';

function normalized(text) {
  return text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
}

export function Connect({entry, onFile, onSample, onClose, onFiles, onPackage, onWeb, onPractice, onRecent}) {
  const [error,warning]=useState('');
  const [over,drag]=useState(false);
  const [format,setFormat]=useState(entry==='project'?'project':'');
  const [pair,setPair]=useState(null);
  function drop(e){
    e.preventDefault();
    drag(false);
    try{
      const inputs=Array.from(e.dataTransfer.files);
      if(onWeb&&inputs.length>1&&inputs.some(f=>/\.gda$/i.test(f.name))){
        setFormat('');setTab('File');warning('');setPair(inputs);
        return;
      }
      const files=datasetFiles(e.dataTransfer.files,Boolean(window.geo?.drop));
      onFiles(files);
      onClose();
    }catch(problem){setTab('File');warning(problem.message)}
  }
  const ref = useRef();
  const [filter, setFilter] = useState('');
  const [volume, setVolume] = useState(0);
  const [chosen, setChosen] = useState('Carjackings');
  const [dbPreset,prepareDb]=useState('');
  async function openExercise(name){
    if(name.endsWith('.gda')){
      try{
        const {source,geo,bytes}=await onPractice(name);
        setPair([new File([bytes],name),new File([geo],source+'.geojson')]);
        setFormat('');warning('');setTab('File');
      }catch(e){setTab('File');warning(e.message)}
    }else if(name.endsWith('.gpkg')){
      prepareDb(name);setTab('Database');
    }else{
      onClose();onPractice(name);
    }
  }
  const [tab, setTab] = useState(entry==='project'?'File':entry==='recent'&&onRecent?'Recent':'Sample Data');
  const term = normalized(filter.trim());
  const ids = Object.keys(book).filter(k => {
    const b = book[k];
    return (!volume || b.volumes.includes(volume)) &&
      normalized([k,samples[k], b.description,b.place,...b.fields].join(' ')).includes(term);
  });
  const id = ids.includes(chosen) ? chosen : ids[0];
  const data = book[id];
  const matching = data?.fields.filter(f=>term && normalized(f).includes(term)) || [];
  useLayoutEffect(() => {
    const dlg=ref.current;
    dlg.showModal();
    dlg.querySelector('input')?.focus();
    return () => dlg.close();
  }, []);
  function open(value) {
    onClose();
    if (value) onSample(value);
    else onFile(format);
  }
  return <dialog id="connect-source" ref={ref} aria-labelledby="connect-title"
    onCancel={onClose} onDrop={drop} onDragOver={e=>{e.preventDefault();drag(true);}}
    onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget))drag(false)}} data-drag={over}>
    <style>{css}</style>
    <div className="co-title"><strong id="connect-title">Connect to Data Source</strong>
      <button aria-label="Close" onClick={onClose}>×</button></div>
    <div className="co-tabs">{['File','Sample Data',...(onRecent?['Recent']:[]),...(onPackage?['Database']:[]),...(onWeb?['Web']:[]),...(onPractice?['Textbook']:[])].map(t=><button key={t} data-source={t} aria-pressed={t===tab}
      onClick={()=>{prepareDb('');setTab(t)}}>{t}</button>)}</div>
    {tab==='Recent'?<Recent action={onRecent} onClose={onClose}/>:tab==='Textbook'?<Lessons74 {...{onSample,onClose}} onPractice={openExercise}/>:tab==='Web'?<Web53 {...{onWeb,onClose}}/>:tab==='Database'?<Database45 key={dbPreset} {...{onPackage,onClose,dbPreset,onPractice}}/>:tab==='File' ? <div className="co-file">
      <strong>Drop files here</strong>
      <p>or select a format to browse for an input file</p>
      <div className="co-formats">
        <label>Input file<select id="input-file82" value={format} onChange={e=>{setFormat(e.target.value);warning('');}}>
          <option value="">All supported files</option>
          {fileTypes.formats.map(([id,label,extensions])=><option key={id} value={id}>{label} ({extensions.map(e=>'*.'+e).join(', ')})</option>)}
        </select></label>
        <button id="connect-file" onClick={()=>open(null)}>Browse…</button>
      </div>
      {(!format||format==='shp')&&<p data-hint82="">
        {window.geo?.drop?'Open a .shp to include its companion files from the same folder.':'Select a .shp with its .dbf and, for projected coordinates, .prj.'}
        {' '}You can also open a ZIP containing a single Shapefile.</p>}
      {(!format||format==='project')&&<p>Open a single GeoDa Next database (.gda) or an earlier .gdan snapshot.</p>}
      {onWeb&&(!format||format==='project')&&<Classic102 files={pair} onOpen={onWeb} onClose={onClose}/>}
      {format==='workbook'&&<p>Save legacy .xls spreadsheets as .xlsx, .ods or CSV before opening.</p>}
      {error&&<p role="alert" style={{color:'#96330f'}}>{error}</p>}
    </div> : <>
      <div className="co-find">
        <input type="search" aria-label="Search sample data" placeholder="Search datasets or variables"
          value={filter} onChange={e=>setFilter(e.target.value)}
          onKeyDown={e=>{if(e.key==='Enter' && id) open(id);}}/>
        <select aria-label="Textbook volume" value={volume} onChange={e=>setVolume(+e.target.value)}>
          <option value={0}>Both volumes</option><option value={1}>Volume 1</option>
          <option value={2}>Volume 2</option>
        </select>
      </div>
      <div className="co-grid">
        <div className="co-items" aria-label="Textbook datasets">
          {ids.map(k=><button key={k} aria-pressed={k===id} data-sample={k}
            onClick={()=>setChosen(k)} onDoubleClick={()=>open(k)}>
            <span>{samples[k]}</span><small>{book[k].place}</small>
            <b>{book[k].rows.toLocaleString('en-US')}</b>
          </button>)}
          {!id && <p>No matching data. Try a different field name or volume.</p>}
        </div>
        {id && <div className="co-detail" data-current={id}>
          <svg viewBox="0 0 250 144" role="img" aria-label="Approximate locations">
            <path d={data.dots} fill="none" stroke="#087b78" strokeWidth={data.rows>500?2:3.6}
              strokeLinecap="round" opacity=".82"/>
          </svg>
          <strong>{samples[id]}</strong>
          <div>{data.description}</div>
          <div>{data.geometry} · {data.rows.toLocaleString('en-US')} rows · {data.fields.length} fields</div>
          <div>{matching.length ? 'Matching fields' : 'Key'} · {matching.length ? matching.join(', ') : data.key}</div>
        </div>}
      </div>
    </>}
    {tab!=='Textbook'&&<div className="co-bottom"><div>{tab==='Sample Data'?'Textbook samples · Available offline':''}</div>
      <button onClick={onClose}>Cancel</button>
      {!['Database','Web','Recent'].includes(tab)&&<button id="connect-open" disabled={tab==='Sample Data' && !id}
        onClick={()=>open(tab==='File' ? null : id)}>Open</button>}
    </div>}
  </dialog>;
}

const css = `
#connect-source{box-sizing:border-box;width:min(730px,96vw);max-height:calc(100dvh - 22px);overflow:auto;
  margin:auto;padding:0;border:1px solid #c7d5e0;border-radius:12px;box-shadow:0 16px 60px #14294033;
  background:white;color:#193750;font:13px/1.45 system-ui;text-align:left;-webkit-app-region:no-drag}
#connect-source::backdrop{background:#132a414a}
#connect-source strong{display:block;font:650 17px/1.3 system-ui;letter-spacing:-.3px;color:#183b59}
#connect-source button,#connect-source select,#connect-source input{display:inline-flex;align-items:center;justify-content:center;
  margin:0;padding:7px 12px;width:auto;height:auto;font:500 13px/1.35 system-ui;border:1px solid #cbd8e3;
  color:#294561;background:white;border-radius:6px;cursor:pointer;box-sizing:border-box}
#connect-source button:hover{background:#edf5f8}
#connect-source :focus-visible{outline:2px solid #00857f;outline-offset:-2px}
#connect-source .co-title,#connect-source .co-tabs,#connect-source .co-bottom,#connect-source .co-find{display:flex;align-items:center;gap:10px;padding:12px 20px}
#connect-source .co-title{justify-content:space-between;padding-bottom:4px}
#connect-source .co-title button{font-size:20px;padding:0 7px;border:0}
#connect-source .co-tabs{padding-block:0;border-bottom:1px solid #d5dfe6}
#connect-source .co-tabs button{border:0;border-bottom:3px solid transparent;border-radius:0;padding:9px 5px}
#connect-source .co-tabs button[aria-pressed=true]{border-color:#087973;color:#086a67;font-weight:650}
#connect-source .co-find input{flex:1;cursor:text;min-width:0}
#connect-source .co-grid{display:grid;grid-template-columns:1.05fr 1fr;gap:18px;margin:0 20px 16px}
#connect-source .co-items,#connect-source .co-detail{max-height:340px;overflow:auto}
#connect-source .co-items button{display:grid;grid-template-columns:1fr auto;gap:1px 8px;text-align:left;padding:5px 10px;
  background:white;width:100%;border:1px solid transparent}
#connect-source .co-items button[aria-pressed=true]{background:#e1f3f1;border-color:#79bbb6}
#connect-source .co-items button:hover{border-color:#508fa4}
#connect-source .co-items span{font:550 13px/1.32 system-ui;color:inherit}
#connect-source .co-items small{font:12px system-ui;color:#587088}
#connect-source .co-items b{grid-column:2;grid-row:1/3;font:500 12px system-ui;font-variant-numeric:tabular-nums}
#connect-source .co-detail{display:flex;flex-direction:column;gap:9px;overflow-wrap:anywhere;color:#425f75}
#connect-source .co-detail svg{width:100%;height:163px;flex:none;background:#f1f6fa;border-radius:7px}
#connect-source .co-formats{display:flex;justify-content:center;align-items:end;gap:10px}
#connect-source .co-formats label{display:grid;text-align:left;gap:5px;color:#315471}
#connect-source .co-formats select{max-width:100%;width:315px;min-height:32px}
#connect-source .co-formats button{background:#096970;color:white;min-height:32px}
#connect-source .co-file p{max-width:470px;margin:12px auto;color:#476478;font-size:13px}
#connect-source .co-file{padding:24px 18px;overflow:auto;margin:16px 20px;border:1px dashed #8aabba;border-radius:8px;text-align:center;background:#f6fafb}
#connect-source[data-drag=true]{outline:3px solid #007d72}
#connect-source[data-drag=true] .co-file{background:#e2f3ef}
#connect-source .co-bottom{border-top:1px solid #dae3ec;background:#f8fafc}
#connect-source .co-bottom div{margin-right:auto;font-size:12px;color:#5d7185}
#connect-source #connect-open{background:#126ba0;color:white;border-color:transparent;min-width:84px}
#connect-source #connect-open:disabled{opacity:.45}
@media(max-width:560px){#connect-source .co-grid{grid-template-columns:1fr}#connect-source .co-items{max-height:160px}#connect-source .co-detail svg{display:none}}
`;
