import React,{useLayoutEffect,useRef,useState} from 'react';
import {usePlotText} from './locale.tsx';
import {projectName} from './project-files.cjs';

export function SaveProject({filename,save,close}: { filename: string; save: (filename?: string) => void; close: () => void }){
  const t=usePlotText();
  const dialog=useRef<HTMLDialogElement>(null);
  const [name,setName]=useState(filename);
  const output=projectName(name);
  useLayoutEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    el.querySelector('input')!.select()!;
    return ()=>el.close();
  },[]);
  return <dialog id="save-project" aria-labelledby="save-project-title" ref={dialog} onCancel={close}>
    <style>{'#save-project{width:min(418px,92vw);box-sizing:border-box;padding:21px;-webkit-app-region:no-drag;user-select:text;border:1px solid #c4d3e4;border-radius:12px;background:#fff;color:#173651;font:14px/1.45 system-ui;text-align:left}'+
      '#save-project::backdrop{background:#12273c40}#save-project h2{margin:0 0 12px;font-size:18px}#save-project input{box-sizing:border-box;margin:6px 0;width:100%;padding:6px 8px;font:inherit;border:1px solid #b7cddd;border-radius:5px}'+
      '#save-project footer{display:flex;gap:8px;justify-content:flex-end;margin-top:16px}#save-project button{width:auto;white-space:nowrap;min-width:76px;border:1px solid #b7cddd;border-radius:6px;padding:6px 17px;font:inherit;cursor:pointer;background:white;color:#174465}#save-project button[type=submit]{background:#007674;color:white;border-color:transparent}#save-project button:disabled{opacity:.45;cursor:default}'}</style>
    <form onSubmit={e=>{e.preventDefault();if(output){save(output);close()}}}>
      <h2 id="save-project-title">{t('Save Project')}</h2>
      <p>{t('The .gda project includes the data, variable order, time groups and open views. Saving leaves the original data source unchanged.')}</p>
      <label>{t('Project filename')}<input value={name} onChange={e=>setName(e.target.value)} aria-invalid={!output} maxLength={204}/></label>
      {!output&&<div role="alert">{t('Enter a project name without a path.')}</div>}
      <footer>
        <button type="button" onClick={close}>{t('Cancel')}</button>
        <button type="submit" disabled={!output}>{t(window.geo?'Choose location…':'Download project')}</button>
      </footer>
    </form>
  </dialog>;
}
