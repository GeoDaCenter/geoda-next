import React,{useState} from 'react';

export function Aggregate85({columns,fields,setFields,count,spatial,name,setName,ready,save,status}){
  const [left,markLeft]=useState([]);
  const [right,markRight]=useState([]);
  const [format,setFormat]=useState('csv');
  const [show,setShow]=useState(false);
  const unused=columns.filter(f=>!fields.includes(f));
  const read=e=>Array.from(e.target.selectedOptions,o=>o.value);
  function update(list){
    setFields(list);
    markLeft([]);
    markRight([]);
  }
  function transfer(items,add){
    if(count||!items.length)return;
    update(add?[...fields,...items.filter(f=>unused.includes(f))]:fields.filter(f=>!items.includes(f)));
  }
  function list(id,label,items,active,mark,add){
    return <label>{label} · {items.length}
      <select multiple id={'agg-'+id} size={6} aria-label={label} disabled={count}
        value={active} onChange={e=>mark(read(e))}
        onDoubleClick={e=>transfer(e.target.tagName==='OPTION'?[e.target.value]:read(e),add)}
        onKeyDown={e=>{if(e.key==='Enter'&&!e.metaKey&&!e.ctrlKey){
          e.preventDefault();
          transfer(read(e),add);
        }}}>
        {items.map(f=><option key={f} value={f}>{f}</option>)}
      </select>
    </label>;
  }
  function button(id,label,text,items,add){
    return <button id={'agg-'+id} disabled={count||!items.length} type="button" title={label}
      aria-label={label} onClick={()=>transfer(items,add)}>{text}</button>;
  }
  return <div className="tool-wide aggregate85">
    <style>{`
      .aggregate85 {display:grid;gap:9px;min-width:0}
      .aggregate85 .agg-fields {display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:10px}
      .aggregate85 .agg-fields nav {display:grid;gap:4px;align-self:end}
      .aggregate85 .agg-fields button {width:34px;height:29px;padding:0}
      .tool-grid .aggregate85 .agg-fields select {height:128px;padding:3px}
      .aggregate85 .agg-fields option {padding:3px 6px;border-radius:3px}
      .aggregate85 details {background:#f2f7fa;border-radius:6px;padding:8px 10px;min-width:0}
      .aggregate85 summary {font-weight:600;cursor:pointer;color:#1a5773}
      .aggregate85 details>div {display:flex;align-items:end;gap:10px;flex-wrap:wrap;margin-top:8px}
      .aggregate85 details label {flex:1 1 135px}
      .aggregate85 output {display:block;overflow-wrap:anywhere;color:#19634f}
    `}</style>
    {!count && <>
      <div className="agg-fields">
        {list('available','Available variables',unused,left,markLeft,true)}
        <nav aria-label="Move variables">
          {button('add','Include selected','>',left,true)}
          {button('all','Include all','>>',unused,true)}
          {button('remove','Exclude selected','<',right,false)}
          {button('none','Exclude all','<<',fields,false)}
        </nav>
        {list('included','Selected variables',fields,right,markRight,false)}
      </div>
      <small>Double-click a variable or press Enter to move it. AGG_COUNT includes every source row.</small>
      {fields.length>510 && <small role="alert">Choose at most 510 variables.</small>}
      <details>
        <summary>Quick selection</summary>
        <div>
          <label>First variable
            <select id="join-column" value={fields[0]||''} onChange={e=>{
              const key=e.target.value;
              update(key?[key,...fields.slice(1).filter(f=>f!==key)]:[]);
            }}>
              <option value="">Select…</option>
              {columns.map(f=><option key={f} value={f}>{f}</option>)}
            </select>
          </label>
          <label>Additional variables
            <select multiple id="aggregate-more" size={4} style={{height:86}} value={fields.slice(1)}
              disabled={!fields.length} onChange={e=>update([fields[0],...read(e)])}>
              {columns.filter(f=>f!==fields[0]).map(f=><option key={f} value={f}>{f}</option>)}
            </select>
          </label>
        </div>
      </details>
    </>}
    <details onToggle={e=>setShow(e.currentTarget.open)}>
      <summary id="aggregate-save-as">{spatial?'Save dissolved polygons…':'Save aggregated table…'}</summary>
      <div>
        {!spatial && <label>File name<input id="agg-name" value={name} onChange={e=>setName(e.target.value)}/></label>}
        <label>File type
          <select id="agg-format" value={spatial?'shp':format} onChange={e=>setFormat(e.target.value)}>
            {spatial?<option value="shp">ESRI Shapefile (.zip) · WGS 84</option>:<>
              <option value="csv">CSV table (.csv)</option>
              <option value="dbf">dBASE table (.dbf)</option>
            </>}
          </select>
        </label>
        <button type="button" id="agg-save" disabled={!show||!ready||!name.trim()}
          onClick={()=>save(spatial?'shp':format)}>{spatial?'Dissolve and Save':'Aggregate and Save'}</button>
      </div>
      {spatial&&<small>Uses the output layer name. The ZIP includes fields.json for shortened DBF names.</small>}
      {status&&<output id="agg-saved">{status}</output>}
    </details>
  </div>;
}
