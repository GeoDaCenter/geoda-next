import {usePlotText} from './locale.tsx';
import React from 'react';

type ConfirmReplacementTime = {
  groups: ConfirmReplacementGroupItem[];
  labels: string[];
};

type ConfirmReplacementGroupItem = {
  fields: string[];
  name: string;
};

export type ConfirmReplacementColumnItem = {
  name: string;
  numeric: boolean;
};

type TimeGroup = {
  fields: string[];
  name: string;
};

type ConfirmReplacementFilterItem = {
  name: string;
};

type ConfirmReplacementReview = import('./replacement.ts').Review;

export function ResultColumnChoice({columns,value,onChange,undo,restore,time}: {
  columns: ConfirmReplacementColumnItem[];
  value: string;
  onChange: (name: string) => void;
  undo?: string;
  restore: () => void;
  time: ConfirmReplacementTime|null;
}){
  const t=usePlotText();
  const groups=time?.groups.filter((g: ConfirmReplacementGroupItem)=>g.fields.every((f: string)=>!f||columns.some((c: ConfirmReplacementColumnItem)=>c.name===f&&c.numeric)))||[];
  const group=groups.find((g: ConfirmReplacementGroupItem)=>g.name===value||g.fields.includes(value)&&value);
  const label=(g: TimeGroup)=>g.name+' ('+(g.name===value||group!==g?t('All Times'):time!.labels[g.fields.indexOf(value)])+')';
  return <div className="tool-wide" style={{display:'flex',gap:8,alignItems:'flex-end',flexWrap:'wrap'}}>
    <label style={{flex:1}}>{t('Result')}
      <select id="calc-target" value={group?.name??value} onChange={e=>onChange(e.target.value)}>
        <option value="">{t('New variable')}</option>
        {!!groups.length&&<optgroup label={t('Time groups')}>
          {groups.map((g: ConfirmReplacementGroupItem)=><option key={g.name} value={g.name}>{label(g)}</option>)}
        </optgroup>}
        <optgroup label={t('Existing numeric variables')}>
          {columns.filter((c: ConfirmReplacementColumnItem)=>c.numeric&&!groups.some((g: ConfirmReplacementGroupItem)=>g.fields.includes(c.name))).map((c: ConfirmReplacementFilterItem)=><option key={c.name}>{c.name}</option>)}
        </optgroup>
      </select>
    </label>
    {group&&<label>{t('Target period')}
      <select id="calc-target-time" value={value} onChange={e=>onChange(e.target.value)}>
        {group.fields.map((f: string,i: number)=><option key={i} value={f} disabled={!f}>{time!.labels[i]}</option>)}
        <option value={group.name}>{t('All Times')}</option>
      </select>
      {group.fields.includes('')&&<small>{t('Empty periods are skipped.')}</small>}
    </label>}
    {!!undo&&<button id="calc-undo" type="button" onClick={restore}>{t('Undo last assignment to')} {undo}</button>}
  </div>;
}

export function ConfirmOverwrite({review,confirm,setConfirm,busy}: {
  review: ConfirmReplacementReview;
  confirm: string;
  setConfirm: (name: string) => void;
  busy: boolean;
}){
  const t=usePlotText();
  const {changed,cleared,filled,missing,field}=review;
  return <div role="group" aria-label={t('Confirm replacement')} style={{background:'#fff3e6',color:'#6c411e',
      fontSize:13,lineHeight:1.5,padding:10,borderRadius:7,margin:'6px 0'}}>
    <strong id="calc-review" data-changed={changed} data-cleared={cleared} data-filled={filled}
      data-missing={missing}>{field} · {changed.toLocaleString('en-US')} {t('changed')} · {cleared} {t('cleared')} · {filled} {t('filled')} · {missing} {t('missing')}</strong>
    <div>{t('Applies to all rows, including unselected rows. The source file stays unchanged.')}
      {t(review.group?'Use Table Undo to restore all periods together.':'Reopen Calculator to undo before another variable edit or project reload.')}
      {review.integer&&<strong> {t('Values in integer fields are truncated toward zero.')}</strong>}</div>
    {!!changed&&<label style={{display:'flex',gap:8,alignItems:'center',marginTop:5}}>{t(review.group?'Type the group name to confirm':'Type the field name to confirm')} · {field}
      <input type="text" id="calc-confirm" value={confirm} autoComplete="off" disabled={busy}
        style={{padding:'5px 8px',background:'white',color:'#193751',minWidth:65,width:134,border:'1px solid #c3aa8a',borderRadius:5}}
        onChange={e=>setConfirm(e.target.value)}/>
    </label>}
  </div>;
}
