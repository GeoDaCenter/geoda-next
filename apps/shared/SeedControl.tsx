import {errorMessage} from './errorMessage.ts';
import type {RandomizationDraft} from './randomization.ts';
import React,{useRef,useState} from 'react';
import {usePlotText} from './locale.tsx';
import {readRandomization,saveRandomization} from './randomization.ts';

// Explicit UI edits set the profile default. Restoring a saved fit and
// supplying a seed through the tool API never write to the user's profile.
export function SeedControl({fixed,seed,onFixed,onSeed}: {
  fixed: boolean;
  seed: number;
  onFixed: (enabled: boolean) => void;
  onSeed: (index: number) => void;
}){
  const t=usePlotText();
  const dialog=useRef<HTMLDialogElement>(null),input=useRef<HTMLInputElement>(null);
  const [draft,setDraft]=useState(''),[error,fail]=useState('');
  function persist(change: Partial<RandomizationDraft>){
    try{
      fail('');
      return saveRandomization({...readRandomization(),...change});
    }catch(e){fail(errorMessage(e))}
  }
  function toggle(next: boolean){
    if(persist({fixed:next}))onFixed(next);
  }
  function open(){
    fail('');
    setDraft(String(seed));
    dialog.current?.showModal();
    input.current?.focus();
    requestAnimationFrame(()=>{if(dialog.current?.open)input.current?.select()});
  }
  function accept(){
    if(!draft.trim()){dialog.current?.close();return}
    const value=persist({fixed:true,seed:draft.trim()});
    if(!value)return;
    dialog.current?.close();
    if(value.seed!==+seed)onSeed(value.seed);
  }
  const feedback=error&&<p role="alert">{t(error)}</p>;
  return <div className="seed-control" style={{marginBottom:12}}>
    <label style={{display:'flex',alignItems:'center',gap:6,marginBottom:4}}>
      <input type="checkbox" data-seed-check="" style={{width:15,minHeight:15,margin:0}}
        checked={fixed} onChange={e=>toggle(e.target.checked)}/>
      {t('Use Specified Seed')}
    </label>
    <button type="button" data-seed-change="" disabled={!fixed} onClick={open}>
      {t('Change Seed')}…
    </button>
    {fixed&&<output style={{marginLeft:7,fontSize:12}} data-seed-value="">{seed}</output>}
    {!dialog.current?.open&&feedback}
    <dialog ref={dialog} aria-label={t('Enter a seed value')} data-seed-dialog=""
      onClose={e=>{if(!e.currentTarget.open)fail('')}} style={{width:'min(360px,90vw)',padding:20,border:'1px solid #829bad80',borderRadius:10}}
      onKeyDown={e=>{
        e.stopPropagation();
        if(e.key==='Enter'&&e.target===input.current){e.preventDefault();accept()}
      }}>
      <h2>{t('Enter a seed value')}</h2>
      <label>{t('Enter a seed value for random number generator')}
        <input ref={input} data-setting="seed" inputMode="numeric" value={draft}
          onChange={e=>{setDraft(e.target.value);fail('')}}/>
      </label>
      <p>{t('This also sets the default seed in Preferences.')}</p>
      {feedback}
      <div style={{display:'flex',justifyContent:'flex-end',gap:8}}>
        <button type="button" data-seed-cancel="" onClick={()=>dialog.current?.close()}>{t('Cancel')}</button>
        <button type="button" data-seed-ok="" className="primary" onClick={accept}>{t('OK')}</button>
      </div>
    </dialog>
  </div>;
}
