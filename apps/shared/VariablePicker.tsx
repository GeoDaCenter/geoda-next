import type {LegacyRecord} from './types.ts';
import React,{useState} from 'react';

// Keep the candidate order stable. The numbers show the order passed to the
// analysis, including presets and any explicit coefficient reordering.
import {usePlotText} from "./locale.tsx";
export function VariablePicker({id,title='Select Variables',columns,fields,onChange,onDependent,hint,labelFor=(name: string)=>name,min=1,max=32}: {
  id?: string;
  title?: string;
  columns: string[];
  fields: string[];
  onChange: (v: string[]) => void;
  onDependent?: (name:string)=>void;
  hint?:string;
  labelFor?: (v: string) => string;
  min?: number;
  max?: number;
}){
  const t=usePlotText();
  const [overflow,setOverflow]=useState(false);
  const anchor=React.useRef<string>(null);
  const [filter,search]=useState('');
  const [selectedOnly,focus]=useState(false);
  const index=new Map<string,number>(fields.map((name: string,i: number)=>[name,i]));
  const term=filter.trim().toLowerCase();
  const selected=selectedOnly&&fields.length>0;
  const visible=(selected?fields:columns).filter((name: string)=>!term||name.toLowerCase().includes(term)||labelFor(name).toLowerCase().includes(term));
  const full=fields.length>=max;
  function range(start: string,end: string){
    const a=visible.indexOf(start),b=visible.indexOf(end);
    if(a<0||b<0||selected)return false;
    const next=new Set(fields);
    for(let i=Math.min(a,b);i<=Math.max(a,b);i++)next.add(visible[i]);
    if(next.size>max){setOverflow(true);return false;}
    change([...next]);
    return true;
  }
  function toggle(name: string,shift: boolean){
    if(shift&&!selected&&anchor.current&&index.has(anchor.current)&&visible.includes(anchor.current)){
      range(anchor.current,name);
      return;
    }
    anchor.current=index.has(name)?null:name;
    change(index.has(name)?fields.filter((f: string)=>f!==name):[...fields,name]);
  }
  function change(next: string[]){
    setOverflow(false);if(!next.length)focus(false);
    if(onDependent&&filter)search('');
    onChange(next);
  }
  return <div id={id} className="variable-picker" role="group" aria-label={t(title)}>
    <style>{styles}</style>
    <div className="vp-heading">
      <strong>{t(title)}</strong>
      <button type="button" data-clear-variables="" disabled={!fields.length}
        onClick={()=>{anchor.current=null;search('');change([])}}>{t('Clear')}</button>
    </div>
    <div className="vp-box">
      {columns.length>8&&<input type="search" aria-label={t('Filter variables')} placeholder={t('Filter variables')}
        value={filter} onChange={e=>{anchor.current=null;search(e.target.value)}}
        onKeyDown={e=>{
          if(e.key!=='Enter')return;
          e.preventDefault();
          const match=visible[0];
          if(onDependent&&visible.length===1&&match&&(!full||index.has(match)))toggle(match,false);
        }}/>}
      <div className="vp-switch">
        <button type="button" aria-pressed={!selected} onClick={()=>focus(false)}>{t('All')} ({columns.length})</button>
        <button type="button" aria-pressed={selected} disabled={!fields.length}
          onClick={()=>{focus(true);search('')}}>{t('Selected')} ({fields.length})</button>
      </div>
      <div className="vp-list" key={selected?'chosen':'all'}>
        {visible.map((name: string)=>{
          const chosen=index.has(name),label=labelFor(name);
          const field=<label key={name} className="vp-row" data-chosen={chosen} title={label}>
            <input type="checkbox" value={name} data-candidate="" data-variable={index.get(name)}
              aria-label={label} checked={chosen} disabled={!chosen&&full}
              onChange={e=>toggle(name,(e.nativeEvent as MouseEvent).shiftKey)}
              onKeyDown={e=>{
                if(!e.shiftKey||selected||!['ArrowUp','ArrowDown'].includes(e.key))return;
                e.preventDefault();
                const step=e.key==='ArrowUp'?-1:1;
                const target=visible[visible.indexOf(name)+step];
                if(target===undefined||!range(name,target))return;
                anchor.current??=name;
                const row=e.currentTarget.closest(onDependent?'.vp-assignment':'.vp-row')!;
                (step<0?row.previousElementSibling:row.nextElementSibling)?.querySelector('input')?.focus();
              }}/>
            <span data-field={onDependent?name:undefined}>{label}</span>
            {chosen&&<b aria-hidden="true">{index.get(name)!+1}</b>}
          </label>;
          return onDependent?<div className="vp-assignment" key={name}>{field}
            <button type="button" title={t('Dependent Variable')+' · '+label} data-y={name}
              onClick={()=>{search('');onDependent(name)}}>Y</button>
          </div>:field;
        })}
        {!visible.length&&<div className="vp-empty">{t(columns.length?'No matching variables':'No eligible variables')}</div>}
      </div>
    </div>
    <div className="vp-hint" aria-live="polite">
      {overflow?t('Select at most {max} variables.').replace('{max}',String(max)):hint&&!full?hint:fields.length<min?t('Select at least {min} variables.').replace('{min}',String(min)):
       t(full?'Limit reached. Uncheck a variable to add another.':'Click again to deselect.')}
      {!hint&&!selected&&!full&&max>1&&<> {t('Shift-click or use Shift + ↑/↓ to select a range.')}</>}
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
