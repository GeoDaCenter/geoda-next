import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord} from './types.ts';
import {DatabaseTarget,checkTarget,useDatabaseTarget,writeDatabase} from './DatabaseTarget.tsx';
import {outputTypes} from './time-export.ts';
import {usePlotText} from './locale.tsx';
import React,{useLayoutEffect,useRef,useState} from 'react';

type SaveAveragesPanel = import('./AveragesChart.tsx').AveragesPanel;


export function SaveAverages({preset,panel,results,close,epoch,revision,write}: {
  preset?: boolean;
  panel: SaveAveragesPanel;
  results: boolean;
  close: () => void;
  epoch: number|string;
  revision: number|string;
  write: (value: LegacyRecord) => Promise<LegacyRecord>;
}){
  const t=usePlotText();
  const ref=useRef<HTMLDialogElement>(null);
  const [busy,setBusy]=useState(false);
  const [filename,setName]=useState(results?'Diff-in-Diff':'Dummy');
  const [format,setFormat]=useState('csv'),[error,warn]=useState('');
  const create=window.study?.createTimeTable;
  const [database,toggle]=useState(!!preset),[notice,notify]=useState('');
  const [target,setTarget]=useDatabaseTarget(database,create);
  const base=database?filename.trim():filename.trim().replace(/\.(csv|tsv|sqlite|ods|dbf|arrow|parquet|zip)$/i,'');
  const valid=database?!!(base&&target):base&&!/[\\/:*?"<>|\x00-\x1f]/.test(base)&&!/^\.+$/.test(base);
  useLayoutEffect(()=>{
    const dialog=ref.current!;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  async function submit(e: React.SubmitEvent<HTMLFormElement>){
    e.preventDefault();
    if(!valid||busy||notice)return;
    setBusy(true);warn('');
    try{
      if(database){
        checkTarget(target,base);
        const {batch}=await panel.encode('postgis',write);
        if(!ref.current?.open)return;
        if(!batch)throw Error('Invalid database export.');
        const message=await writeDatabase(create,epoch,revision,target,base,batch);
        setTarget(null);
        notify(t('Created table')+' '+message+' '+t('rows'));
        return;
      }
      if(format==='csv'||format==='tsv'){
        download(panel.file(format),format);
      }else{
        const {bytes,extension}=await panel.encode(format,write);
        if(!bytes||!extension)throw Error('Invalid panel export.');
        if(!ref.current?.open)return;
        if(window.study?.saveTime){
          const result=await window.study.saveTime({name:base,epoch,rev:revision,bytes,extension});
          if(result==='Canceled')return;
        }else download(new Blob([bytes],{type:'application/octet-stream'}),extension);
      }
      close();
    }catch(e){warn(t(errorMessage(e)))}finally{setBusy(false)}
  }
  function download(blob: Blob,ext: string){
    const link=document.createElement('a');
    link.download=base+'.'+ext;
    link.href=URL.createObjectURL(blob);
    try{link.click()}finally{setTimeout(()=>URL.revokeObjectURL(link.href),2000)}
  }
  return <dialog ref={ref} data-panel116="" aria-label={t('Save As')} onCancel={e=>busy?e.preventDefault():close()}
    style={{border:'1px solid #bbcedb',borderRadius:9,color:'#193852',maxWidth:'92%',width:750,padding:16}}>
    <style>{'.avg20 [data-panel116]::backdrop{background:#163d5855}.avg20 [data-panel116] th{white-space:nowrap}'}</style>
    {notice?<div><output data-created116="">{notice}</output> <button type="button" onClick={close}>{t('Close')}</button></div>:
    <form onSubmit={submit} autoComplete="off">
      <h3 style={{margin:'0 0 12px'}}>{t(results?'Save Test Results':'Save Dummy')}</h3>
      <div className="av-group">{['File','Database'].map((key,i)=><label key={key}>
        <input data-destination116={key} type="radio" disabled={busy} checked={database===!!i}
          onChange={()=>{toggle(!!i);warn('')}}/>{t(key)}</label>)}</div>
      <label>{t(database?'Table Name':'File name')}<input data-file116="" disabled={busy} style={{flex:1}} autoFocus value={filename}
        onChange={e=>setName(e.target.value)} maxLength={150}/>{!database&&'.'+(format==='gdb'?'zip':format)}</label>
      {database?<fieldset disabled={busy} style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,310px),1fr))',gap:6,padding:0,margin:'8px 0',border:0}}>
        <legend>{t('PostgreSQL/PostGIS Database')}</legend>
        <DatabaseTarget target={target} set={setTarget} create={create}/>
      </fieldset>:<label>{t('File type')}<select data-format116="" disabled={busy} value={format} onChange={e=>setFormat(e.target.value)}>
        <option value="csv">{t('Comma-separated values (.csv)')}</option>
        <option value="tsv">{t('Tab-separated values (.tsv)')}</option>
        {Object.entries<string>(outputTypes).filter(([k])=>k!=='csv').map(([k,label])=><option key={k} value={k}>{t(label)}</option>)}
      </select></label>}
      <b>{panel.n.toLocaleString()} {t('observations')} · {panel.columns.length} {t('columns')}</b>
      <div style={{overflow:'auto',maxHeight:210}}>
        <table aria-label={t("Preview")}><thead><tr>{panel.columns.map((c: string)=><th key={c}>{c}</th>)}</tr></thead>
          <tbody>{panel.preview.map((row)=><tr key={row[0]}>
            {row.map((v,i)=><td key={i}>{typeof v==='number'&&Number.isFinite(v)&&!Number.isInteger(v)?v.toFixed(5):v}</td>)}
          </tr>)}</tbody></table>
      </div>
      <small>{t('STID identifies a panel row. KEY identifies the original observation. The file keeps full precision.')}</small>
      {(error||!valid&&!database)&&<p role="alert">{error||t('Enter a file name without path separators or reserved characters.')}</p>}
      <footer style={{display:'flex',justifyContent:'end',gap:10,marginTop:14}}>
        <button type="button" disabled={busy} onClick={close}>{t('Cancel')}</button>
        <button type="submit" className="av-primary" disabled={!valid||busy}>{t(busy?'Working…':database?'Create table':'Save')}</button>
      </footer>
    </form>}
  </dialog>;
}
