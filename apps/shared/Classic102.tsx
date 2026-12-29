import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord} from './types.ts';
import {usePlotText} from './locale.tsx';
import React,{useEffect,useRef,useState} from 'react';
import {pair102} from './project98.mjs';

export function Classic102({onOpen,onClose,files}: {onOpen: (bytes: Uint8Array<ArrayBuffer>, classic: LegacyRecord) => Promise<unknown>; onClose: () => void; files?: File[] | null}){
  const t=usePlotText();
  const [state,update]=useState<Awaited<ReturnType<typeof pair102>> | null>(null),[pos,set]=useState(0);
  const [error,report]=useState(''),[busy,wait]=useState(false);
  const revision=useRef(0),picker=useRef<HTMLInputElement>(null);
  async function read(files: File[]){
    const token=++revision.current;
    update(null);set(0);report('');wait(true);
    try{
      const result=await pair102(files);
      if(revision.current===token)update(result);
    }catch(e){if(revision.current===token)report(errorMessage(e))}
    finally{if(revision.current===token)wait(false)}
  }
  useEffect(()=>{
    if(files)read(files);
    return ()=>{revision.current++};
  },[files]);
  async function open(){
    if(!state)return;
    const token=++revision.current;
    const {items,name,file,time,weights}=state;
    wait(true);report('');
    try{
      const bytes=new Uint8Array(await file.arrayBuffer());
      const profiles=items.map(({title,breaks,colors,labels,boundary})=>({title,breaks,colors,labels,boundary}));
      if(token!==revision.current)return;
      const classic={name,profiles,field:items[pos]?.field??'',active:items.length?pos:null,time,weights};
      if(new TextEncoder().encode(JSON.stringify(classic)).length>256*1024)
        throw Error('Project settings and weights exceed 256 KiB. Use a smaller project.');
      await onOpen(bytes,classic);
      if(token===revision.current)onClose();
    }catch(e){if(token===revision.current)report(errorMessage(e))}
    finally{if(token===revision.current)wait(false)}
  }
  return <section style={{borderTop:'1px solid #d1dfe9',marginTop:16,paddingTop:12}}>
    <input hidden type="file" multiple accept=".gda,.geojson,.gal,.gwt" id="classic-files" ref={picker}
      onChange={e=>{if(e.target.files?.length)read(Array.from(e.target.files));e.target.value=''}}/>
    <button type="button" disabled={busy} id="classic-browse" onClick={()=>picker.current?.click()}>{t('Legacy XML (.gda) + GeoJSON…')}</button>
    <p>{t('Select the project, its GeoJSON layer and any referenced GAL or GWT files together. Time groups start at the first period.')}</p>
    {state&&<>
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
    </>}
    {error&&<p id="classic-error" role="alert" style={{color:'#96330f'}}>{error}</p>}
  </section>;
}
