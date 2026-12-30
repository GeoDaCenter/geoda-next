import type {LegacyRecord} from './types.ts';
import {usePlotText} from './locale.tsx';
import React from 'react';
import {typeNames} from './variable-format.ts';

export function InsertPosition({id,fields,position,choose}: {
  id: string;
  fields: string[];
  position: string;
  choose: (name: string) => void;
}){
  const t=usePlotText();
  return <label className="full tool-wide">{t('Insert before')}
    <select id={id} value={position} onChange={e=>choose(e.target.value)}>
      <option value="first">{t('First column')}</option>
      {fields.map(f=><option key={f} value={'before:'+f}>{f}</option>)}
      <option value="last">{t('Last column · append')}</option>
    </select>
    <small>{t('Uses the source field order in Table. Save the project to keep it.')}</small>
  </label>;
}

export function ResultColumn({fields,field,setField,group,target,choose,random}: {
  fields: string[];
  field: string;
  setField: (name: string) => void;
  group: boolean;
  target: {kind:string;digits:string;position:string} | null;
  choose: (value: typeof target) => void;
  random: boolean;
}){
  const t=usePlotText();
  const current=group?null:target;
  const change=(patch: LegacyRecord)=>choose({...target!,...patch});
  return <>
    <div className="tool-wide" style={{display:'flex',gap:9,alignItems:'flex-end'}}>
      <label style={{flex:1,minWidth:0}}>{group?t('Target · New time group'):t('Result · New field')}
        <input id="calc-field" value={field} onChange={e=>setField(e.target.value)} placeholder={t('Field name')}/>
      </label>
      {!group&&<button id="calc-add" type="button" aria-expanded={!!target} aria-controls="calc-result-fields"
        onClick={()=>{
          choose(target?null:{kind:'number',digits:'',position:'first'});
          if(!target)document.getElementById('calc-field')!.focus()!;
        }}>{current?t('Use quick entry'):t('Add Variable…')}</button>}
    </div>
    {current&&<div className="tool-wide" id="calc-result-fields" style={{display:'grid',gap:9,
        gridTemplateColumns:'repeat(2,minmax(0,1fr))',background:'color-mix(in srgb, currentColor 6%, transparent)',padding:10,borderRadius:7}}>
      <label>{t('Type')}
        <select id="calc-type" value={current.kind}
          onChange={e=>change({kind:e.target.value,digits:''})}>
          {['number','integer','text'].map(k=><option key={k} value={k}>{t(typeNames[k as keyof typeof typeNames])}</option>)}
        </select>
      </label>
      <label>{t('Display decimals')}
        <select id="calc-digits" value={current.digits}
          disabled={current.kind!=='number'} onChange={e=>change({digits:e.target.value})}>
          <option value="">{t('Automatic')}</option>
          {Array.from({length:16},(_,i)=><option key={i} value={i}>{i}</option>)}
        </select>
      </label>
      <InsertPosition id="calc-position" fields={fields} position={current.position} choose={position=>change({position})}/>
      <small className="tool-wide">{current.kind==='integer'?t(random?'Random values in integer fields are truncated toward zero.':'Only exact integers are accepted.'):
        current.kind==='text'?t('The values will be stored as text.'):t('Display precision leaves the calculated values intact.')}
        {' '}{t('The new variable is created when you assign the preview.')}</small>
    </div>}
  </>;
}
