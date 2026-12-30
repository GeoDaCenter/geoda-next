import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, RunModel} from './types.ts';
import React,{useRef,useState} from 'react';
import {usePlotText} from './locale.tsx';

import {DatabaseTarget,checkTarget,useDatabaseTarget,writeDatabase} from './DatabaseTarget.tsx';
import {TimeExportGaps} from './TimeExportGaps.tsx';
import {changed,timeGaps,prepareTime,outputTypes as formats} from './time-export.ts';

type TimeExportState = {
  name: string;
  theme: {time: import('./time-export.ts').ExportTime};
  epoch: number | string;
  rev: number | string;
  activeWeights: string;
  hasAnalysis: boolean;
  rows: number;
};

type TimeExportWeights = {
  bytes: Uint8Array<ArrayBuffer>;
  version: string;
};


export function TimeExport({state,query,close,initial}: {
  state: TimeExportState;
  query: RunModel;
  close: () => void;
  initial: string | boolean;
}){
  const t=usePlotText();
  const {theme:{time},epoch,rev,activeWeights}=state;
  const [name,setName]=useState(()=>state.name.replace(/[/\\:]/g,'_')+' Space-Time');
  const [database,toggle]=useState(initial==='postgis');
  const create=window.study?.createTimeTable;
  const [target,setTarget]=useDatabaseTarget(database,create);
  const [format,choose]=useState('csv'),[busy,wait]=useState(false),[weights,offer]=useState<TimeExportWeights | null>(null);
  const [error,warn]=useState(''),[status,notify]=useState('');
  const current=useRef<string | number | null>(undefined);
  const version=JSON.stringify([epoch,String(rev),time,activeWeights,state.hasAnalysis]);
  current.current=version;
  React.useEffect(()=>()=>{current.current=null},[]);
  const clear=()=>{offer(null);warn('');notify('')};
  async function save(matrix: boolean){
    const base=name.trim();
    const toTable=database&&!matrix;
    if(!toTable&&(!base||base.startsWith('.')||/[\x00-\x1f\x7f/\\:]/.test(base)||new TextEncoder().encode(base).length>200))
      return warn(t('Choose a file name without a path, up to 200 bytes.'));
    wait(true);warn('');notify('');
    try{
      if(toTable)checkTarget(target,base);
      const {extension,bytes,gal,batch}=matrix?{extension:'gal',bytes:weights!.bytes}:
        await prepareTime(query,(params: LegacyRecord)=>window.study?.encodeTime?
          window.study.encodeTime({epoch,params}):query({model:'time_file',params}),toTable?'postgis':format,time,String(rev),activeWeights);
      if(current.current!==version)throw Error(changed);
      if(toTable){
        if(!batch)throw Error(changed);
        const result=await writeDatabase(create,epoch,rev,target,base,batch);
        notify(t('Created table')+' '+result+' '+t('rows'));
        offer(gal?{bytes:gal,version}:null);
        return;
      }
      if(!bytes||!extension)throw Error(changed);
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
    }catch(e){warn(t(errorMessage(e)))}finally{wait(false)}
  }
  return <section id="time-export" className="t20-dialog" role="dialog" aria-label={t('Save As')}
    onKeyDown={e=>{if(e.key==='Escape'&&!busy)close()}}>
    <strong>{t('Save As')} · {t('Space-Time Table')}</strong>
    <div className="t20-row">{['File','Database'].map((k,i)=><label key={k}>
      <input type="radio" id={'time-'+k.toLowerCase()} disabled={busy} checked={database===!!i}
        onChange={()=>{clear();toggle(!!i)}}/>{t(k)}</label>)}</div>
    <label>{t(database?'Table Name':'Output file')}<input id="time-filename" type="text" autoFocus disabled={busy} value={name}
      onChange={e=>{clear();setName(e.target.value)}}/></label>
    {database?<fieldset disabled={busy} style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,300px),1fr))',gap:10,border:0,margin:0,padding:0}}>
      <legend>{t('PostgreSQL/PostGIS Database')}</legend>
      <DatabaseTarget target={target} set={setTarget} create={create}/>
    </fieldset>:<label>{t('Format')}<select id="time-format" disabled={busy} value={format} onChange={e=>{clear();choose(e.target.value)}}>
      {Object.entries<string>(formats).map(([value,label])=><option key={value} value={value}>{t(label)}</option>)}
    </select></label>}
    <small>{t('Output rows')} · {state.rows} × {time.labels.length} = {state.rows*time.labels.length} · {t('Table only · No geometry or CRS')}</small>
    <TimeExportGaps gaps={timeGaps(time)} t={t}/>
    <div className="t20-actions">
      <button disabled={busy} onClick={close}>{t('Close')}</button>
      <button id="time-save" disabled={busy||!name.trim()||database&&!target} className="primary" onClick={()=>save(false)}>{t(database?'Create table':'Save')}</button>
      {weights?.version===version&&<button id="time-gal" disabled={busy} onClick={()=>save(true)}>{t('Save Weights')} (.gal)</button>}
      <output id="time-status">{busy?t('Working…'):status}</output>
    </div>
    {error&&<div role="alert" className="tool-error">{error}</div>}
  </section>;
}
