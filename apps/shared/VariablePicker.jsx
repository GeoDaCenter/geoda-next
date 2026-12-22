import React,{useState} from 'react';

// Keep the candidate order stable. The numbers show the order passed to the
// analysis, including presets and any explicit coefficient reordering.
import {usePlotText} from "./locale.jsx";
export function VariablePicker({id,title='Select Variables',columns,fields,onChange,labelFor=name=>name,min=1,max=32}){
  const t=usePlotText();
  const [filter,search]=useState('');
  const [selectedOnly,focus]=useState(false);
  const index=new Map(fields.map((name,i)=>[name,i]));
  const term=filter.trim().toLowerCase();
  const selected=selectedOnly&&fields.length>0;
  const visible=(selected?fields:columns).filter(name=>!term||name.toLowerCase().includes(term)||labelFor(name).toLowerCase().includes(term));
  const full=fields.length>=max;
  function change(next){
    if(!next.length)focus(false);
    onChange(next);
  }
  return <div id={id} className="variable-picker" role="group" aria-label={title}>
    <style>{styles}</style>
    <div className="vp-heading">
      <strong>{t(title)}</strong>
      <button type="button" data-clear-variables="" disabled={!fields.length}
        onClick={()=>{search('');change([])}}>{t('Clear')}</button>
    </div>
    <div className="vp-box">
      {columns.length>8&&<input type="search" aria-label={t('Filter variables')} placeholder={t('Filter variables')}
        value={filter} onChange={e=>search(e.target.value)}
        onKeyDown={e=>{if(e.key==='Enter')e.preventDefault()}}/>}
      <div className="vp-switch">
        <button type="button" aria-pressed={!selected} onClick={()=>focus(false)}>{t('All')} ({columns.length})</button>
        <button type="button" aria-pressed={selected} disabled={!fields.length}
          onClick={()=>{focus(true);search('')}}>{t('Selected')} ({fields.length})</button>
      </div>
      <div className="vp-list" key={selected?'chosen':'all'}>
        {visible.map(name=>{
          const chosen=index.has(name),label=labelFor(name);
          return <label key={name} className="vp-row" data-chosen={chosen} title={label}>
            <input type="checkbox" value={name} data-candidate="" data-variable={index.get(name)}
              aria-label={label} checked={chosen} disabled={!chosen&&full}
              onChange={()=>change(chosen?fields.filter(f=>f!==name):[...fields,name])}/>
            <span>{label}</span>
            {chosen&&<b aria-hidden="true">{index.get(name)+1}</b>}
          </label>
        })}
        {!visible.length&&<div className="vp-empty">{t(columns.length?'No matching variables':'No eligible variables')}</div>}
      </div>
    </div>
    <div className="vp-hint" aria-live="polite">
      {fields.length<min?t('Select at least {min} variables.').replace('{min}',min):
       t(full?'Limit reached. Uncheck a variable to add another.':'Click again to deselect.')}
    </div>
  </div>;
}

const styles=`
.variable-picker{font:12px/1.35 system-ui;color:#24435b;margin:0 0 12px;min-width:0}
.variable-picker .vp-heading{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:5px}
.variable-picker .vp-heading strong{font-size:13px;font-weight:650}
.variable-picker .vp-heading button,.variable-picker .vp-switch button{min-height:23px;height:auto;margin:0;border:0;padding:2px 4px;background:transparent;font:600 11.5px system-ui;color:#006d70;cursor:pointer}
.variable-picker .vp-box{background:white;border:1px solid #bccfdb;border-radius:7px;overflow:hidden}
.variable-picker .vp-box input[type=search]{margin:0;border:0;border-radius:0;display:block;width:100%;height:31px;min-height:0;padding:4px 9px;font:12px system-ui;background:white;cursor:text}
.variable-picker .vp-switch{display:flex;border-block:1px solid #d9e4ea;background:#f5f8fb}
.variable-picker .vp-switch button{flex:1 0 auto;padding:5px 3px;font-variant-numeric:tabular-nums;color:#50677c;border-radius:0}
.variable-picker .vp-switch button[aria-pressed=true]{background:#e1f3f1;color:#006462;box-shadow:inset 0 -2px #00837e}
.variable-picker .vp-list{overflow:auto;max-height:clamp(145px,28vh,232px);overscroll-behavior:contain;scrollbar-gutter:stable}
.variable-picker .vp-list label.vp-row{display:flex;align-items:center;gap:8px;min-height:28px;padding:3px 8px;margin:0;font:12.5px system-ui;box-sizing:border-box;cursor:pointer;color:#243f56}
.variable-picker .vp-row input[type=checkbox]{margin:0;padding:0;width:14px;height:14px;min-height:0;flex:none;accent-color:#007672;cursor:pointer}
.variable-picker .vp-row span{overflow-wrap:anywhere;font-size:inherit;color:inherit}
.variable-picker .vp-row b{margin-left:auto;color:#08716c;font-size:11px;font-weight:600}
.variable-picker .vp-list label[data-chosen=true]{background:#e8f6f3;color:#075f5c;font-weight:600}
.variable-picker .vp-list label:hover{background:#eef3f7}
.variable-picker .vp-list label[data-chosen=true]:hover{background:#d4efeb}
.variable-picker .vp-row:has(input:disabled){opacity:.56;cursor:default}
.variable-picker .vp-box :focus-visible{outline:2px solid #087876;outline-offset:-2px}
.variable-picker .vp-hint,.variable-picker .vp-empty{font-size:11.5px;color:#526b7a;margin:5px 0}
.variable-picker .vp-empty{padding:6px 9px}
`;
