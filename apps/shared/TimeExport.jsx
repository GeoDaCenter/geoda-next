import React,{useRef,useState} from 'react';
import {usePlotText} from './locale.jsx';

import {prepareTime,outputTypes as formats} from './time-export.mjs';

export function TimeExport({state,query,close}){
  const t=usePlotText();
  const {theme:{time},epoch,rev,activeWeights}=state;
  const [name,setName]=useState(()=>state.name.replace(/[/\\:]/g,'_')+' Space-Time');
  const [format,choose]=useState('csv'),[busy,wait]=useState(false),[weights,offer]=useState(null);
  const [error,warn]=useState(''),[status,notify]=useState('');
  const current=useRef();
  const version=JSON.stringify([epoch,String(rev),time,activeWeights,state.hasAnalysis]);
  current.current=version;
  React.useEffect(()=>()=>{current.current=null},[]);
  const clear=()=>{offer(null);warn('');notify('')};
  async function save(matrix){
    const base=name.trim();
    if(!base||base.startsWith('.')||/[\x00-\x1f\x7f/\\:]/.test(base)||new TextEncoder().encode(base).length>200)
      return warn(t('Choose a file name without a path, up to 200 bytes.'));
    wait(true);warn('');notify('');
    try{
      const {extension,bytes,gal}=matrix?{extension:'gal',bytes:weights.bytes}:
        await prepareTime(query,params=>window.study?.encodeTime?
          window.study.encodeTime({epoch,params}):query({model:'time_file',params}),format,time,String(rev),activeWeights);
      if(current.current!==version)throw Error(changed);
      if(bytes.length>96*1024*1024)throw Error('Space-time export exceeds 96 MiB.');
      const filename=base+'.'+extension;
      if(window.study?.saveTime){
        const result=await window.study.saveTime({epoch,name:base,extension,bytes,rev});
        if(result==='Canceled')return;
        notify(t('Saved')+' '+filename);
      }else{
        const a=document.createElement('a');
        a.href=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));a.download=filename;
        try{a.click()}finally{setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
        notify(t('Download requested for')+' '+filename);
      }
      if(!matrix)offer(gal?{bytes:gal,version}:null);
    }catch(e){warn(t(e.message))}finally{wait(false)}
  }
  return <section id="time-export" className="t20-dialog" role="dialog" aria-label={t('Save As')}
    onKeyDown={e=>{if(e.key==='Escape'&&!busy)close()}}>
    <strong>{t('Save As')} · {t('Space-Time Table')}</strong>
    <label>{t('Output file')}<input id="time-filename" type="text" autoFocus disabled={busy} value={name}
      onChange={e=>{clear();setName(e.target.value)}}/></label>
    <label>{t('Format')}<select id="time-format" disabled={busy} value={format} onChange={e=>{clear();choose(e.target.value)}}>
      {Object.entries(formats).map(([value,label])=><option key={value} value={value}>{t(label)}</option>)}
    </select></label>
    <small>{t('Output rows')} · {state.rows} × {time.labels.length} = {state.rows*time.labels.length} · {t('Table only · No geometry or CRS')}</small>
    <div className="t20-actions">
      <button disabled={busy} onClick={close}>{t('Close')}</button>
      <button id="time-save" disabled={busy||!name.trim()} className="primary" onClick={()=>save(false)}>{t('Save')}</button>
      {weights?.version===version&&<button id="time-gal" disabled={busy} onClick={()=>save(true)}>{t('Save Weights')} (.gal)</button>}
      <output id="time-status">{busy?t('Working…'):status}</output>
    </div>
    {error&&<div role="alert" className="tool-error">{error}</div>}
  </section>;
}
