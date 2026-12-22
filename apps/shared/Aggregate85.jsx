import React,{useState} from 'react';
import {usePlotText} from './locale.jsx';

const methods={count:'Count',avg:'Average',max:'Max',min:'Min',sum:'Sum',median:'Median',stddev:'Std. deviation'};
export function GroupMethod({value,onChange}){
  const t=usePlotText();
  return <>
    <label className="aggregate-compact">{t('Method')}
      <select id="join-aggregate" value={value} onChange={e=>onChange(e.target.value)}>
        {!value&&<option value="" disabled>{t('Choose a method')}</option>}
        {Object.entries(methods).map(([id,label])=><option key={id} value={id}>{t(label)}</option>)}
      </select>
    </label>
    <div className="aggregate-methods tool-wide" role="radiogroup" aria-label={t('Method')}>
      <strong>{t('Method')}</strong>
      {Object.entries(methods).map(([id,label])=><label key={id}>
        <input type="radio" name="aggregate-method" value={id} checked={value===id} onChange={()=>onChange(id)}/>{t(label)}
      </label>)}
    </div>
  </>;
}

export function Aggregate85({filePanel,columns,fields,setFields,count,spatial,name,setName,ready,save,status}){
  const t=usePlotText();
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
    return <label>{t(label)} · {items.length}
      <select multiple id={'agg-'+id} size={6} aria-label={t(label)} disabled={count}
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
    return <button id={'agg-'+id} disabled={count||!items.length} type="button" title={t(label)}
      aria-label={t(label)} onClick={()=>transfer(items,add)}>{text}</button>;
  }
  return <div className="tool-wide aggregate85">

      <div className="agg-fields">
        {list('available','Available variables',unused,left,markLeft,true)}
        <nav aria-label={t('Move variables')}>
          {button('all','Include all','>>',unused,true)}
          {button('add','Include selected','>',left,true)}
          {button('remove','Exclude selected','<',right,false)}
          {button('none','Exclude all','<<',fields,false)}
        </nav>
        {list('included','Selected variables',fields,right,markRight,false)}
      </div>
      <small>{t('Double-click a variable or press Enter to move it. AGG_COUNT includes every source row.')}</small>
      {fields.length>510 && <small role="alert">{t('Choose at most 510 variables.')}</small>}
      {!count&&<details>
        <summary>{t('Quick selection')}</summary>
        <div>
          <label>{t('First variable')}
            <select id="join-column" value={fields[0]||''} onChange={e=>{
              const key=e.target.value;
              update(key?[key,...fields.slice(1).filter(f=>f!==key)]:[]);
            }}>
              <option value="">{t('Select…')}</option>
              {columns.map(f=><option key={f} value={f}>{f}</option>)}
            </select>
          </label>
          <label>{t('Additional variables')}
            <select multiple id="aggregate-more" size={4} style={{height:86}} value={fields.slice(1)}
              disabled={!fields.length} onChange={e=>update([fields[0],...read(e)])}>
              {columns.filter(f=>f!==fields[0]).map(f=><option key={f} value={f}>{f}</option>)}
            </select>
          </label>
        </div>
      </details>}
    <details ref={filePanel} onToggle={e=>{
      setShow(e.currentTarget.open);
      if(e.currentTarget.open)e.currentTarget.scrollIntoView({block:'nearest'});
    }}>
      <summary id="aggregate-save-as">{t(spatial?'Save dissolved polygons…':'Save aggregated table…')}</summary>
      <div>
        {!spatial && <label>{t('File name')}<input id="agg-name" value={name} onChange={e=>setName(e.target.value)}/></label>}
        <label>{t('File type')}
          <select id="agg-format" value={spatial?'shp':format} onChange={e=>setFormat(e.target.value)}>
            {spatial?<option value="shp">ESRI Shapefile (.zip) · WGS 84</option>:<>
              <option value="csv">{t('CSV table (.csv)')}</option>
              <option value="dbf">{t('dBASE table (.dbf)')}</option>
            </>}
          </select>
        </label>
        <button type="button" id="agg-save" disabled={!show||!ready||!name.trim()}
          onClick={()=>save(spatial?'shp':format)}>{t(spatial?'Dissolve and Save':'Aggregate and Save')}</button>
      </div>
      {spatial&&<>
        <small>{t('Output projection')} · WGS 84 (EPSG:4326)</small>
        <small>{t('Uses the output layer name. The ZIP includes fields.json for shortened DBF names.')}</small>
        <button type="button" id="dissolve-cancel" onClick={()=>{filePanel.current.open=false}}>{t('Cancel')}</button>
      </>}
      {status&&<output id="agg-saved">{status}</output>}
    </details>
  </div>;
}
