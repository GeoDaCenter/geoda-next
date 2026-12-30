import {errorMessage} from './errorMessage.ts';
import type {StudyData} from './types.ts';
import React,{useEffect,useRef,useState} from 'react';
import {validateVariable} from './variable-format.ts';
import {usePlotText} from './locale.tsx';

type WeightsIdData = StudyData & {
  fields: string[];
};


export function WeightsId({data,save,close}: { data: WeightsIdData; save: (name: string) => void; close: () => void }){
  const t=usePlotText(),dialog=useRef<HTMLDialogElement>(null);
  const [name,rename]=useState('POLY_ID');
  const [busy,wait]=useState(false),[error,fail]=useState('');
  const problem=validateVariable(name,data.fields);
  useEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    el.querySelector('input')!.select()!;
    return ()=>el.close();
  },[]);
  async function add(e: React.SubmitEvent<HTMLFormElement>){
    e.preventDefault();
    if(problem||busy)return;
    wait(true);fail('');
    try{await save(name)}
    catch(e){fail(errorMessage(e));wait(false)}
  }
  return <dialog ref={dialog} id="weights-id-dialog" aria-labelledby="weights-id-title" onCancel={e=>{
    e.preventDefault();if(!busy)close();
  }}>
    <form onSubmit={add}>
      <strong id="weights-id-title">{t('Add New ID Variable')}</strong>
      <label>{t('Enter new ID variable name')}
        <input id="weights-id-name" type="text" disabled={busy} value={name} aria-invalid={!!problem}
          onChange={e=>{rename(e.target.value);fail('')}}/>
      </label>
      <label>{t('Existing Variables')}
        <select size={7} id="weights-id-list">{data.fields.map((f: string)=><option key={f}>{f}</option>)}</select>
      </label>
      <small>{t('Integer IDs in source order')} · 1–{data.keys.length.toLocaleString()}</small>
      {(problem||error)&&<div role="alert">{t(problem||error)}</div>}
      <div className="wm-row">
        <button type="button" id="weights-id-cancel" disabled={busy} onClick={close}>{t('Cancel')}</button>
        <button type="submit" id="weights-id-create" className="wm-primary" disabled={busy||!!problem}>{t('Add Variable')}</button>
      </div>
    </form>
  </dialog>;
}
