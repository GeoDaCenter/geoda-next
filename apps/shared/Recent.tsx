import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord} from './types.ts';
import {usePlotText} from './locale.tsx';
import React,{useEffect,useState} from 'react';

export function Recent({action,onClose}: { action: (action: string, id?: string) => Promise<LegacyRecord[]>; onClose: () => void }){
  const t=usePlotText();
  const [items,setItems]=useState<{id:string;name:string;rows:number;epsg:number}[]>([]);
  const [busy,setBusy]=useState(true);
  const [error,setError]=useState('');
  async function request(op: string,id?: string){
    setBusy(true);setError('');
    try{
      const next=await action(op,id);
      if(op==='open')onClose();
      else setItems(next as typeof items);
    }catch(e){
      setError(errorMessage(e)||String(e));
    }finally{setBusy(false);}
  }
  useEffect(()=>{request('list');},[]);
  return <section id="recent-files" aria-label="Recent files" aria-busy={busy}>
    <style>{css}</style>
    <div className="recent-header">
      <span>{t('Local files from this session · Up to 8')}</span>
      <button id="recent-clear" disabled={busy||!items.length} onClick={()=>request('clear')}>{t('Clear list')}</button>
    </div>
    {!busy&&!items.length&&<p id="recent-empty">{t('No recent files. Open a dataset or project from File.')}</p>}
    {items.map(({id,name,rows,epsg})=><div className="recent-row" key={id}>
      <button type="button" disabled={busy} data-recent={name} data-rows={rows} data-epsg={epsg}
        onClick={()=>request('open',id)} title={'Reopen '+name}>
        <span>{name}</span>
        <small>{rows.toLocaleString('en-US')} {t('rows')} · {epsg?'EPSG:'+epsg:t('Table')}</small>
      </button>
      <button type="button" disabled={busy} aria-label={'Remove '+name+' from Recent'} data-forget={name}
        onClick={()=>request('forget',id)}>{t('Remove')}</button>
    </div>)}
    {error&&<p role="alert">{error}</p>}
    {!!items.length&&<p>{t('Open a file to replace the current workspace. Removing a name only changes this list.')}</p>}
  </section>;
}

const css=`
#recent-files{padding:12px 20px;color:#526983}
#recent-files .recent-header,#recent-files .recent-row{display:flex;gap:10px;align-items:center;justify-content:space-between;padding-bottom:6px}
#recent-files .recent-row button[data-recent]{min-width:0;display:flex;gap:8px;flex:1;justify-content:space-between;padding:10px;text-align:left}
#recent-files [data-recent] span{overflow-wrap:anywhere;color:#123a56}
#recent-files [data-recent] small{white-space:nowrap;color:#086a67}
#recent-files [data-forget]{border-color:transparent;font-size:12px}
#recent-files p{font-size:12px;margin:8px 0}
#recent-files p[role=alert]{color:#95331b}
`;
