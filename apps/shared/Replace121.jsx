import {usePlotText} from './locale.jsx';
import React from 'react';

export function ResultChoice121({columns,value,onChange,undo,restore}){
  const t=usePlotText();
  return <div className="tool-wide" style={{display:'flex',gap:8,alignItems:'flex-end',flexWrap:'wrap'}}>
    <label style={{flex:1}}>{t('Result')}
      <select id="calc-target" value={value} onChange={e=>onChange(e.target.value)}>
        <option value="">{t('New variable')}</option>
        <optgroup label={t('Existing numeric variables')}>
          {columns.filter(c=>c.numeric).map(c=><option key={c.name}>{c.name}</option>)}
        </optgroup>
      </select>
    </label>
    {!!undo&&<button id="calc-undo" type="button" onClick={restore}>{t('Undo last assignment to')} {undo}</button>}
  </div>;
}

export function Confirm121({review,confirm,setConfirm,busy}){
  const t=usePlotText();
  const {changed,cleared,filled,missing,field}=review;
  return <div role="group" aria-label={t('Confirm replacement')} style={{background:'#fff3e6',color:'#6c411e',
      fontSize:13,lineHeight:1.5,padding:10,borderRadius:7,margin:'6px 0'}}>
    <strong id="calc-review" data-changed={changed} data-cleared={cleared} data-filled={filled}
      data-missing={missing}>{field} · {changed.toLocaleString('en-US')} {t('changed')} · {cleared} {t('cleared')} · {filled} {t('filled')} · {missing} {t('missing')}</strong>
    <div>{t('Applies to all rows, including unselected rows. The source file stays unchanged.')}
      {t('Reopen Calculator to undo before another variable edit or project reload.')}</div>
    {!!changed&&<label style={{display:'flex',gap:8,alignItems:'center',marginTop:5}}>{t('Type the field name to confirm')} · {field}
      <input type="text" id="calc-confirm" value={confirm} autoComplete="off" disabled={busy}
        style={{padding:'5px 8px',background:'white',color:'#193751',minWidth:65,width:134,border:'1px solid #c3aa8a',borderRadius:5}}
        onChange={e=>setConfirm(e.target.value)}/>
    </label>}
  </div>;
}
