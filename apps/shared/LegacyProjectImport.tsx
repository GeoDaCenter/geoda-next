import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord} from './types.ts';
import {usePlotText} from './locale.tsx';
import React,{useEffect,useRef,useState} from 'react';
import type {pairLegacyProjectFiles} from './legacy-project.ts';

type ReadyProject=Extract<Awaited<ReturnType<typeof pairLegacyProjectFiles>>,{items:unknown}>;
export function LegacyProjectImport({onOpen,onClose,state}: {
  onOpen: (bytes: Uint8Array<ArrayBuffer>, classic: LegacyRecord) => Promise<unknown>;
  onClose: () => void;
  state: ReadyProject;
}){
  const t=usePlotText();
  const [pos,set]=useState(0);
  const [error,report]=useState(''),[busy,wait]=useState(false);
  const active=useRef(true);
  useEffect(()=>{active.current=true;return ()=>{active.current=false}},[]);
  async function open(){
    const {items,name,file,time,weights}=state;
    wait(true);report('');
    try{
      const bytes=new Uint8Array(await file.arrayBuffer());
      const profiles=items.map(({title,breaks,colors,labels,boundary})=>({title,breaks,colors,labels,boundary}));
      const classic={name,profiles,field:items[pos]?.field??'',active:items.length?pos:null,time,weights};
      if(new TextEncoder().encode(JSON.stringify(classic)).length>256*1024)
        throw Error('Project settings and weights exceed 256 KiB. Use a smaller project.');
      if(!active.current)return;
      await onOpen(bytes,classic);
      if(active.current)onClose();
    }catch(e){report(errorMessage(e))}
    finally{wait(false)}
  }
  return <>
    <p id="classic-name">{state.name} · {state.file.name}</p>
    <div className="co-formats">
      {state.time&&<span id="classic-periods">Time groups · {state.time.groups.length} · {state.time.labels.join(' → ')}</span>}
      {state.weights.map(w=><span key={w.name}>{w.name} ({w.kind.toUpperCase()}){w.primary?' · default':''}</span>)}
      {!!state.items.length&&<label>Apply classification
        <select id="classic-choice" disabled={busy} value={pos} onChange={e=>set(+e.target.value)}>
          {state.items.map((v,i)=><option key={i} value={i}>{v.title} · {v.field||'No variable'}</option>)}
        </select>
      </label>}
      <button id="classic-open" type="button" disabled={busy||!!state.items.length&&!state.items[pos].field} onClick={open}>{t('Open')}</button>
    </div>
    {!!state.items.length&&!state.items[pos].field&&<p>Use the Category Editor to associate this definition with a variable.</p>}
    {error&&<p id="classic-error" role="alert" style={{color:'#96330f'}}>{error}</p>}
  </>;
}
