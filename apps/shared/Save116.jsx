import {outputTypes} from './time-export.mjs';
import {usePlotText} from './locale.jsx';
import React,{useLayoutEffect,useRef,useState} from 'react';

export function Save116({panel,results,close,epoch,revision,write}){
  const t=usePlotText();
  const ref=useRef();
  const [busy,setBusy]=useState(false);
  const [filename,setName]=useState(results?'Diff-in-Diff':'Dummy');
  const [format,setFormat]=useState('csv'),[error,warn]=useState('');
  const base=filename.trim().replace(/\.(csv|tsv|sqlite|ods|dbf|arrow|parquet|zip)$/i,'');
  const valid=base&&!/[\\/:*?"<>|\x00-\x1f]/.test(base)&&!/^\.+$/.test(base);
  useLayoutEffect(()=>{
    const dialog=ref.current;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  async function submit(e){
    e.preventDefault();
    if(!valid||busy)return;
    setBusy(true);warn('');
    try{
      if(format==='csv'||format==='tsv'){
        download(panel.file(format),format);
      }else{
        const {bytes,extension}=await panel.encode(format,write);
        if(!ref.current?.open)return;
        if(window.study?.saveTime){
          const result=await window.study.saveTime({name:base,epoch,rev:revision,bytes,extension});
          if(result==='Canceled')return;
        }else download(new Blob([bytes],{type:'application/octet-stream'}),extension);
      }
      close();
    }catch(e){warn(t(e.message))}finally{setBusy(false)}
  }
  function download(blob,ext){
    const link=document.createElement('a');
    link.download=base+'.'+ext;
    link.href=URL.createObjectURL(blob);
    try{link.click()}finally{setTimeout(()=>URL.revokeObjectURL(link.href),2000)}
  }
  return <dialog ref={ref} data-panel116="" aria-label={t('Save As')} onCancel={close}
    style={{border:'1px solid #bbcedb',borderRadius:9,color:'#193852',maxWidth:'92%',width:750,padding:16}}>
    <style>{'.avg20 [data-panel116]::backdrop{background:#163d5855}.avg20 [data-panel116] th{white-space:nowrap}'}</style>
    <form onSubmit={submit}>
      <h3 style={{margin:'0 0 12px'}}>{t(results?'Save Test Results':'Save Dummy')}</h3>
      <label>{t('File name')}<input data-file116="" disabled={busy} style={{flex:1}} autoFocus value={filename}
        onChange={e=>setName(e.target.value)} maxLength={150}/>.{format==='gdb'?'zip':format}</label>
      <label>{t('File type')}<select data-format116="" disabled={busy} value={format} onChange={e=>setFormat(e.target.value)}>
        <option value="csv">{t('Comma-separated values (.csv)')}</option>
        <option value="tsv">{t('Tab-separated values (.tsv)')}</option>
        {Object.entries(outputTypes).filter(([k])=>k!=='csv').map(([k,label])=><option key={k} value={k}>{t(label)}</option>)}
      </select></label>
      <b>{panel.n.toLocaleString()} {t('observations')} · {panel.columns.length} {t('columns')}</b>
      <div style={{overflow:'auto',maxHeight:210}}>
        <table aria-label="Preview"><thead><tr>{panel.columns.map(c=><th key={c}>{c}</th>)}</tr></thead>
          <tbody>{panel.preview.map(row=><tr key={row[0]}>
            {row.map((v,i)=><td key={i}>{Number.isFinite(v)&&!Number.isInteger(v)?v.toFixed(5):v}</td>)}
          </tr>)}</tbody></table>
      </div>
      <small>{t('STID identifies a panel row. KEY identifies the original observation. The file keeps full precision.')}</small>
      {(error||!valid)&&<p role="alert">{error||t('Enter a file name without path separators or reserved characters.')}</p>}
      <footer style={{display:'flex',justifyContent:'end',gap:10,marginTop:14}}>
        <button type="button" onClick={close}>{t('Cancel')}</button>
        <button type="submit" className="av-primary" disabled={!valid||busy}>{t(busy?'Working…':'Save')}</button>
      </footer>
    </form>
  </dialog>;
}
