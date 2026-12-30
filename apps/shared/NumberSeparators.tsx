import {isRecord} from './guards.ts';
type Separators = ReturnType<typeof systemSeparators>;
import React,{useLayoutEffect,useRef,useState} from 'react';
import {usePlotText} from './locale.tsx';
import {displayValue,validSeparators as valid,systemSeparators} from './variable-format.ts';

const preference='geoda.table.separators';
export function readSeparators():Separators|null{
  try{
    const saved:unknown=JSON.parse(localStorage.getItem(preference)??'null');
    if(saved==='system')return systemSeparators();
    if(isRecord(saved)&&typeof saved.decimal==='string'&&typeof saved.thousands==='string'){
      const value={decimal:saved.decimal,thousands:saved.thousands};
      if(valid(value))return value;
    }
  }catch{}
  return null;
}
export function NumberSeparators({initial,apply,close}: { initial: Separators|null; apply: (value: Separators) => void; close: () => void }){
  const t=usePlotText();
  const ref=useRef<HTMLDialogElement>(null);
  const [value,update]=useState(()=>initial||systemSeparators());
  const [error,fail]=useState('');
  useLayoutEffect(()=>{
    const el=ref.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  function save(next: Separators | 'system'){
    try{localStorage.setItem(preference,JSON.stringify(next))}
    catch{fail(t('Could not save this preference.'));return}
    apply(next==='system'?systemSeparators():next);
  }
  return <dialog id="table-separators" className="grid-columns" ref={ref} aria-labelledby="separators-title"
    style={{maxWidth:'min(390px,95vw)'}} onCancel={close}>
    <div className="grid-column-title"><h1 id="separators-title">{t('Set Number Separators in Table')}</h1></div>
    <form onSubmit={e=>{
      e.preventDefault();
      if(valid(value))save(value);
    }}>
      <fieldset>
        <p>{t('Choose a period or comma for decimals. Leave thousands blank to turn grouping off.')}</p>
        {(['decimal','thousands'] as const).map(key=><label key={key}>{t(key==='decimal'?'Decimal':'Thousands')}
          <input id={'separator-'+key} value={value[key]} maxLength={1} onFocus={e=>e.target.select()}
            onChange={e=>update({...value,[key]:e.target.value})}/>
        </label>)}
        {valid(value)?<p>{t('Preview')} · <output>{displayValue(1234.56,{style:'plain',digits:2},value)}</output></p>:
          <p role="alert">{t('Choose different separators. Thousands may also be a space.')}</p>}
        <p>{t('Applies to plain numeric columns. Custom column formats are preserved.')}</p>
        {error&&<p role="alert">{error}</p>}
      </fieldset>
      <div className="grid-column-actions">
        <button type="button" id="separator-reset" title={t('Apply system separators immediately')} onClick={()=>save('system')}>{t('Reset to default')}</button>
        <button type="button" onClick={close}>{t('Cancel')}</button>
        <button type="submit" disabled={!valid(value)}>{t('OK')}</button>
      </div>
    </form>
  </dialog>;
}
