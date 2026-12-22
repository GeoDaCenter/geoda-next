import {usePlotText} from './locale.jsx';
import React,{useLayoutEffect,useRef,useState} from 'react';

export function Save116({panel,results,close}){
  const t=usePlotText();
  const ref=useRef();
  const [filename,setName]=useState(results?'Diff-in-Diff':'Dummy');
  const [format,setFormat]=useState('csv'),[error,warn]=useState('');
  const base=filename.trim().replace(/\.(csv|tsv)$/i,'');
  const valid=base&&!/[\\/:*?"<>|\x00-\x1f]/.test(base)&&!/^\.+$/.test(base);
  useLayoutEffect(()=>{
    const dialog=ref.current;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  function submit(e){
    e.preventDefault();
    if(!valid)return;
    try{
      const link=document.createElement('a');
      link.download=base+'.'+format;
      link.href=URL.createObjectURL(panel.file(format));
      try{link.click()}finally{setTimeout(()=>URL.revokeObjectURL(link.href),2000)}
      close();
    }catch(e){warn(e.message)}
  }
  return <dialog ref={ref} data-panel116="" aria-label="Save As" onCancel={close}
    style={{border:'1px solid #bbcedb',borderRadius:9,color:'#193852',maxWidth:'92%',width:750,padding:16}}>
    <style>{'.avg20 [data-panel116]::backdrop{background:#163d5855}.avg20 [data-panel116] th{white-space:nowrap}'}</style>
    <form onSubmit={submit}>
      <h3 style={{margin:'0 0 12px'}}>{t(results?'Save Test Results':'Save Dummy')}</h3>
      <label>{t('File name')}<input data-file116="" style={{flex:1}} autoFocus value={filename}
        onChange={e=>setName(e.target.value)} maxLength={150}/>.{format}</label>
      <label>{t('File type')}<select data-format116="" value={format} onChange={e=>setFormat(e.target.value)}>
        <option value="csv">{t('Comma-separated values (.csv)')}</option>
        <option value="tsv">{t('Tab-separated values (.tsv)')}</option>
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
        <button type="submit" className="av-primary" disabled={!valid}>{t('Save')}</button>
      </footer>
    </form>
  </dialog>;
}
