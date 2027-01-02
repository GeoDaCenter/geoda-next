import React,{useState} from 'react';
import {RegIcon} from './RegressionPicker.tsx';

type Props = {
  columns: string[];
  fields: string[];
  fieldLabel: (field: string) => string;
  move: (fields: string[]) => void;
  t: (label: string) => string;
};

// Keep source order stable during assignment. An explicit Y action replaces
// the outcome, while clicking a field name fills the next available role.
export function RegressionVariables({columns,fields,fieldLabel,move,t}:Props){
  const [filter,search]=useState('');
  const [y,...x]=fields;
  const term=filter.trim().toLowerCase();
  const rows=columns.filter(f=>!term||f.toLowerCase().includes(term)||fieldLabel(f).toLowerCase().includes(term));
  const full=x.length>=16;
  function assign(f:string){
    if(f===y)return;
    if(x.includes(f))move(fields.filter(v=>v!==f));
    else if(!full)move([...fields,f]);
  }
  return <aside className="reg-source">
    <div className="reg-line"><strong>{t('Variables')}</strong><small>{rows.length} / {columns.length}</small></div>
    <label className="reg-search"><RegIcon name="search"/>
      <input id="reg-filter" type="search" value={filter} placeholder={t('Filter variables')} aria-label={t('Filter variables')}
        onChange={e=>search(e.target.value)} onKeyDown={e=>{
          if(e.key==='Enter'&&rows.length===1)assign(rows[0]!);
        }}/>
    </label>
    <div id="reg-vars" key={term}>
      {!rows.length&&<p>{t('No matching variables')}</p>}
      {rows.map(f=>{
        const label=fieldLabel(f);
        const chosen=x.includes(f);
        const isY=y===f;
        const action=t(!y?'Dependent Variable':chosen?'Remove covariate':'Add covariate')+' · '+label;
        return <div key={f} className="reg-field" data-assigned={isY?'y':chosen?'x':undefined}>
          <button data-field={f} disabled={isY||(!chosen&&full)} title={label} aria-label={action} onClick={()=>assign(f)}>{label}</button>
          <button data-y={f} aria-pressed={isY} title={t('Dependent Variable')+' · '+label} disabled={isY}
            onClick={()=>move([f,...x.filter(v=>v!==f)])}>Y</button>
          <button data-x={f} aria-pressed={chosen} title={action} disabled={!y||isY||(!chosen&&full)}
            onClick={()=>assign(f)}>{chosen?'✓':'+'} X</button>
        </div>;
      })}
    </div>
    <small>{t('Choose Y first, then click variables to add or remove X.')}</small>
  </aside>;
}
