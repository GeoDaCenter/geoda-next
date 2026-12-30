import {errorMessage} from './errorMessage.ts';
import type {SelectSlots, RunModel} from './types.ts';
import React,{useState} from 'react';
import {usePlotText} from './locale.tsx';
import {MatrixRow} from './WeightsPreview.tsx';
import {spaceTimeRow} from './space-time-weights.ts';

type WeightsFileTime = {
  labels: string[];
};

type WeightsFileFile = {
  text: string;
  format: string;
};

type WeightsFileResult = import('./WeightsManager.tsx').WeightsManagerResult;


export function SpaceTimeWeights({time,rows,active,query,onSelect,busy,setBusy}: {
  time: WeightsFileTime;
  rows: number;
  active: string;
  query: RunModel;
  onSelect: SelectSlots;
  busy: boolean;
  setBusy: (enabled: boolean) => void;
}){
  const t=usePlotText();
  const [stid,set]=useState('1'),[row,show]=useState<{stid:number; block:number; slot:number; slots:number[]; neighbors:number[]; csv:string; gal?:string} | null>(null),[error,warn]=useState('');
  async function inspect(id: string){
    warn('');show(null);setBusy(true);set(id);
    try{show(await spaceTimeRow(query,{time,rows,active,stid:Number(id)}));}
    catch(e){warn(errorMessage(e));}
    finally{setBusy(false);}
  }
  return <details style={{padding:'6px 10px',background:'inherit',border:'1px solid #8498a9',borderRadius:7}} data-space32="">
    <summary>{t('Preview Space-Time Table')}{active?' / GAL · '+active:''}</summary>
    <div className="t20-row" style={{margin:'8px 0'}}>
      <label>STID <input id="space32-id" type="number" min={1} max={rows*time.labels.length}
        value={stid} onChange={e=>{set(e.target.value);show(null);warn('');}} style={{width:105}}/></label>
      <button id="space32-read" disabled={busy} onClick={()=>inspect(stid)}>{t('View row')}</button>
      <small>{rows} {t('observations')} × {time.labels.length} {t('periods')} · {rows*time.labels.length} {t('rows')}</small>
    </div>
    {row&&<div data-space32-id={row.stid} data-space32-neighbors={row.neighbors.join(',')}>
      <div className="t20-row">{time.labels.map((year: string,i: number)=>
        <button key={year} disabled={busy} data-space32-block={i} aria-pressed={i===row.block}
          onClick={()=>inspect(String(row.slot+1+i*rows))}>{year} · STID {row.slot+1+i*rows}</button>)}
      </div>
      <pre style={{overflow:'auto',maxHeight:75}}>{row.csv}</pre>
      {row.gal&&<>
        <pre style={{overflow:'auto',maxHeight:75}}>{row.gal}</pre>
        <small>{t('GAL repeats binary adjacency within each period. Distances and kernel weights are omitted.')}</small>
      </>}
      <div className="t20-row" style={{marginTop:6}}>
        <button id="space32-select" onClick={()=>onSelect([row.slot],'replace')}>{t('Select observation')}</button>
        {row.gal&&<button id="space32-neighbors" disabled={!row.slots.length}
          onClick={()=>onSelect(row.slots,'replace')}>{t('Select neighbors')} ({row.slots.length})</button>}
      </div>
    </div>}
    {error&&<div role="alert">{error}</div>}
  </details>;
}

export function WeightsFile({file,result,onSelect,onClose,download,busy}: {
  file: WeightsFileFile;
  result: WeightsFileResult;
  onSelect: SelectSlots;
  onClose: () => void;
  download: () => void;
  busy: boolean;
}){
  const [slot,choose]=useState(0);
  const {entry,ids,matrix}=result;
  const row=matrix.neighbors[slot],values=matrix.values?.[slot];
  const handle=React.useRef<HTMLDialogElement>(null);
  React.useEffect(()=>{
    const dialog=handle.current!;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);
  const limit=128*1024;
  return <dialog ref={handle} aria-label="Weights file" onCancel={onClose}
    style={{width:'min(680px,92vw)',color:'inherit',border:'1px solid #b4c7d6',borderRadius:12,padding:18}}>
    <div className="wm-row">
      <strong>{entry.name}.{file.format}</strong><small>{entry.summary.links} links · {entry.id}</small>
      <button id="weights32-save" disabled={busy} onClick={download}>Save As…</button>
      <button id="weights32-close" onClick={onClose}>Close</button>
    </div>
    <textarea readOnly id="weights32-contents" value={file.text.slice(0,limit)} spellCheck={false}
      aria-label="Weights file contents" wrap="off" rows={8}
      style={{display:'block',width:'100%',margin:'12px 0',font:'12px/1.4 monospace',background:'#f1f6fa',border:'1px solid #d3e0e7',padding:8}}/>
    {file.text.length>limit&&<p>Preview shows the first {limit} characters. Save As writes the complete file.</p>}
    <div className="wm-row">
      <label>Origin<select id="weights32-id" value={slot} onChange={e=>choose(+e.target.value)}>
        {ids.map((id: string,i: number)=><option key={i} value={i}>{id}</option>)}
      </select></label>
      <button onClick={()=>onSelect([slot],'replace')}>Select origin</button>
      <button id="weights32-neighbors" disabled={!row.length} onClick={()=>onSelect(row.filter((j: number)=>j!==slot),'replace')}>Select neighbors</button>
    </div>
    <MatrixRow {...{entry,slot,matrix,ids,onSelect}}/>
    <div style={{maxHeight:170,overflow:'auto',marginTop:10}}>
      <table style={{width:'100%',textAlign:'left',fontVariantNumeric:'tabular-nums'}}>
        <thead><tr><th>Destination</th><th>Weight</th><th>Link</th></tr></thead>
        <tbody>{row.slice(0,200).map((j: number,i: number)=><tr key={j} data-weights32-target={ids[j]}>
          <td><button onClick={()=>onSelect(j===slot?[slot]:[slot,j],'replace')}>{ids[j]}</button></td>
          <td>{values?.[i]??1}</td><td>{j===slot?'Diagonal':values?.[i]===0?'Zero weight':'Neighbor'}</td>
        </tr>)}</tbody>
      </table>
      {row.length>200&&<small>First 200 of {row.length} links</small>}
    </div>
  </dialog>;
}
