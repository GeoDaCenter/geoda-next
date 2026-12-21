import React,{useLayoutEffect,useRef,useState} from 'react';
import {displayValue} from './Variable17.mjs';

const preference='geoda.table.separators';
const defaults={decimal:'.',thousands:','};
const valid=({decimal,thousands})=>['.',','].includes(decimal)&&['.',',',' ',''].includes(thousands)&&decimal!==thousands;
export function readSeparators(){
  try{
    const saved=JSON.parse(localStorage.getItem(preference));
    if(saved&&valid(saved))return saved;
  }catch{}
  return null;
}
export function NumberSeparators({initial,apply,close}){
  const ref=useRef(null);
  const [value,update]=useState(initial||defaults);
  const [error,fail]=useState('');
  useLayoutEffect(()=>{
    const el=ref.current;
    el.showModal();
    return ()=>el.close();
  },[]);
  return <dialog id="table-separators" className="grid-columns" ref={ref} aria-labelledby="separators-title"
    style={{maxWidth:'min(390px,95vw)'}} onCancel={close}>
    <div className="grid-column-title"><h1 id="separators-title">Set Number Separators in Table</h1></div>
    <form onSubmit={e=>{
      e.preventDefault();
      if(!valid(value))return;
      try{localStorage.setItem(preference,JSON.stringify(value))}
      catch{fail('Could not save this preference.');return}
      apply(value);
    }}>
      <fieldset>
        <p>Choose a period or comma for decimals. Leave thousands blank to turn grouping off.</p>
        {['decimal','thousands'].map(key=><label key={key}>{key==='decimal'?'Decimal':'Thousands'}
          <input id={'separator-'+key} value={value[key]} maxLength={1} onFocus={e=>e.target.select()}
            onChange={e=>update({...value,[key]:e.target.value})}/>
        </label>)}
        {valid(value)?<p>Preview · <output>{displayValue(1234.56,{style:'plain',digits:2},value)}</output></p>:
          <p role="alert">Choose different separators. Thousands may also be a space.</p>}
        <p>Applies to plain numeric columns. Custom column formats are preserved.</p>
        {error&&<p role="alert">{error}</p>}
      </fieldset>
      <div className="grid-column-actions">
        <button type="button" onClick={()=>update(defaults)}>Reset to default</button>
        <button type="button" onClick={close}>Cancel</button>
        <button type="submit" disabled={!valid(value)}>OK</button>
      </div>
    </form>
  </dialog>;
}
