import React, {useState} from 'react';
import {include,variables,dbfFields,fieldProblem} from './Merge17.mjs';

export function MergeSettings({main, source, config, update}) {
  const [left, setLeft] = useState([]);
  const [right, setRight] = useState([]);
  const {fields,mode,currentKey,importKey,skip,stack=false,overwrite=false,dbf=false,name=''}=config;
  const keyList = table => variables(table).filter(c=>c.numeric || c.type==='VARCHAR')
    .map(c=><option key={c.name}>{c.name}</option>);
  const included = new Set(fields.map(f=>f.column));
  const existing = new Set(main.columns.map(c=>c.name.toLowerCase()));
  const conflicts = name => existing.has(name.toLowerCase());
  const excluded = variables(source).map(c=>c.name).filter(n=>!included.has(n) && !(skip && conflicts(n)));
  const selected = e => Array.from(e.target.selectedOptions,o=>o.value);
  function change(patch) {update({...config,...patch});}
  function switchMode(patch){
    setLeft([]);setRight([]);
    const next={...config,skip:false,dbf:false,...patch,fields:[]};
    next.fields=include(main,next,fields.map(f=>f.column));
    update(next);
  }
  function move(next) {
    setLeft([]);
    setRight([]);
    change({fields:next});
  }
  function add(names) { move(include(main,config,names)); }
  function remove(names) {
    const drop = new Set(names);
    move(fields.filter(f=>!drop.has(f.column)));
  }
  function rename(index,field) {
    change({fields:fields.map((f,i)=>index===i?{...f,field}:f)});
  }
  const problem=fieldProblem(main,config);
  const tooLong=fields.some(f=>f.field.length>10);
  return <>
    <div className="spatial-method" role="group" aria-label="Operation" style={{gridTemplateColumns:'1fr 1fr'}}>
      <button type="button" id="merge-columns" aria-pressed={!stack} onClick={()=>switchMode({stack:false,overwrite:false})}>Merge</button>
      <button type="button" id="merge-stack" aria-pressed={stack} disabled={!source.spatial||!main.spatial}
        title="Add observations from another spatial layer" onClick={()=>switchMode({stack:true,name:name||'Stacked'})}>Stack</button>
    </div>
    {stack&&<label className="tool-wide">New layer
      <input id="stack45-name" value={name} onChange={e=>change({name:e.target.value})}/>
      <small>{mode==='key'?'Keep existing shapes on matching keys. Add observations for new keys.':
        'Append every imported observation after the current records.'} The original layers stay unchanged.</small>
    </label>}
    <div className="spatial-method" role="group" aria-label="Merge by"
        style={{gridTemplateColumns:'1fr 1fr'}}>
      <button type="button" id="merge-key" aria-pressed={mode==='key'} onClick={()=>change({mode:'key'})}>
        Key values
      </button>
      <button type="button" id="merge-order" aria-pressed={mode==='order'} onClick={()=>change({mode:'order'})}>
        Record order
      </button>
    </div>
    {mode==='key' ? <>
      <label>Current table key
        <select id="merge-current" value={currentKey} onChange={e=>change({currentKey:e.target.value})}>
          {keyList(main)}
        </select>
      </label>
      <label>Import table key
        <select id="merge-import" value={importKey} onChange={e=>change({importKey:e.target.value})}>
          {keyList(source)}
        </select>
      </label>
      <small className="tool-wide">Use unique text or integer IDs. Unmatched rows keep a missing value.</small>
    </> :
      <small className="tool-wide">Pairs rows by file order, ignoring any table sort. Surplus import rows are skipped.</small>}
    <div className="tool-wide" style={{display:'grid',gridTemplateColumns:'1fr 40px 1fr',gap:8}}>
      <label>Exclude ({excluded.length})
        <select multiple size={5} id="merge-exclude" style={{height:112}} value={left}
          onDoubleClick={()=>add(left)} onChange={e=>setLeft(selected(e))}>
          {excluded.map(c=><option key={c}>{c}</option>)}
        </select>
      </label>
      <div style={{display:'grid',gap:3,alignSelf:'end'}}>
        <button id="merge-add" type="button" title="Include selected" disabled={!left.length} onClick={()=>add(left)}>&gt;</button>
        <button id="merge-all" type="button" title="Include all" disabled={!excluded.length} onClick={()=>add(excluded)}>&gt;&gt;</button>
        <button id="merge-remove" type="button" title="Exclude selected" disabled={!right.length} onClick={()=>remove(right)}>&lt;</button>
        <button id="merge-none" type="button" title="Exclude all" disabled={!fields.length} onClick={()=>move([])}>&lt;&lt;</button>
      </div>
      <label>Include ({fields.length})
        <select multiple size={5} id="merge-include" style={{height:112}} value={right}
          onDoubleClick={()=>remove(right)} onChange={e=>setRight(selected(e))}>
          {fields.map(f=><option key={f.column} value={f.column}>{f.column}</option>)}
        </select>
      </label>
    </div>
    {stack?<label className="tool-wide" style={{display:'flex',alignItems:'center'}}>
      <input id="stack45-overwrite" type="checkbox" style={{height:15,width:15}} checked={overwrite}
        onChange={e=>switchMode({overwrite:e.target.checked})}/>
      Use matching fields · overwrite matching keys in the new layer
    </label>:<label className="tool-wide" style={{display:'flex',alignItems:'center'}}>
      <input id="merge-skip" type="checkbox" style={{height:15,width:15}} checked={skip}
        onChange={e=>{
          setLeft([]); setRight([]);
          const skip=e.target.checked;
          change({skip,fields:skip?fields.filter(f=>!conflicts(f.column)):fields});
        }}/>
      Use existing field name · skip duplicates
    </label>}
    {!stack&&<div className="tool-wide">
      <label style={{display:'flex',alignItems:'center'}}>
        <input id="merge-dbf" type="checkbox" style={{height:15,width:15}} checked={dbf}
          onChange={e=>change({dbf:e.target.checked,fields:dbfFields(main,fields,e.target.checked)})}/>
        Use DBF field names · 10 characters
      </label>
      {dbf?<small>Review the suggested names below. Uncheck to restore your original names.</small>:
        tooLong&&<small>Some names exceed 10 characters. Choose DBF names before saving a Shapefile.</small>}
    </div>}
    {fields.length>0 && <details className="tool-wide"
        open={!!problem||dbf||tooLong||(!(stack&&overwrite)&&fields.some(f=>conflicts(f.column)))}>
      <summary style={{cursor:'pointer'}}>Output field names ({fields.length})</summary>
      {fields.map(({column,field},i)=><label key={column} style={{
        display:'grid',gridTemplateColumns:'1fr 1fr',alignItems:'center',gap:12,marginTop:4}}>
        <span style={{overflowWrap:'anywhere'}}>{column}</span>
        <input value={field} data-merge-field={column} onChange={e=>rename(i,e.target.value)}/>
      </label>)}
    </details>}
    {problem && <small role="alert" id="merge-problem" className="tool-wide">{problem}</small>}
  </>;
}
