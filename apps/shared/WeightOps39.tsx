import type {LegacyRecord} from './types.ts';
import {matrixOperation} from './matrixOps.mjs';
import {usePlotText} from './locale.tsx';
import React,{useState} from 'react';

type WeightOps39Entry = LegacyRecord & {
  id: string;
  name: string;
};

type WeightOps39Entries = LegacyRecord & {
  id: string;
};

type WeightOps39Params = LegacyRecord & {
  ties?: string;
  tieSeed?: number;
};


const names={intersection:'Intersection',union:'Union',inclusive:'Make Symmetric',mutual:'Make Symmetric'};

// Mirror Weights Manager's selected-row operations without changing the
// active weights when a second (or subsequent) matrix is checked.
export function WeightOperations({entry,entries,busy,create,selected}: {
  entry: WeightOps39Entry;
  entries: WeightOps39Entries[];
  busy: boolean;
  create: (value: LegacyRecord) => void;
  selected: string[];
}){
  const t=usePlotText();
  const [mutual,setMutual]=useState(false),[name,setName]=useState('');
  const invalid=selected.some(n=>entries.find(m=>m.name===n)?.id!==entry.id);
  const multiple=selected.length>0;
  const method=mutual?'mutual':'inclusive';
  const suggested=(operation: string)=>{
    const stem=entry.name+'_'+operation;
    let title=stem;
    for(let i=2;entries.some(m=>m.name===title);i++)title=stem+'_'+i;
    return title;
  };
  function derive(operation: string){
    const settings=matrixOperation(operation,[entry.name,...selected],entries);
    create({action:'create',name:name.trim()||suggested(operation),...settings});
  }
  const action=(id: string,disabled: boolean)=><button id={'ops39-'+id} type="button" disabled={disabled}
      onClick={()=>derive(id)}>{t(names[id as keyof typeof names])}</button>;
  return <fieldset data-weightops39="" disabled={busy}>
    <legend>{t('Weights operations')}</legend>
    {multiple&&<small>{t('Active')} · {entry.name}</small>}
    {invalid&&<small role="alert">{t('Choose matrices with the same ID variable.')}</small>}
    <div className="wm-row">{action('intersection',!multiple||invalid)}{action('union',!multiple||invalid)}</div>
    <div className="wm-row">
      {action(method,multiple)}
      <label><input type="checkbox" id="ops39-mutual" disabled={multiple}
        checked={mutual} onChange={e=>setMutual(e.target.checked)}/>{t('mutual')}</label>
    </div>
    <label className="wm-pick">{t('Save as')}
      <input type="text" value={name} placeholder={t('Automatic name')} id="ops39-name"
        onChange={e=>setName(e.target.value)}/>
    </label>
     <small>{t(multiple?'Use links shared by every matrix, or all links from any selected matrix.':
      mutual?'Keep only reciprocal links. Some observations may become isolated.':
      'A link in either direction creates a pair of reciprocal links.')} {t('Saves a new binary matrix.')}</small>
  </fieldset>;
}

export function TieSettings({params,edit}: { params: WeightOps39Params; edit: (value: LegacyRecord) => void }){
  const t=usePlotText();
  return <>
    <label>{t('Ties at k')}<select id="ties39" value={params.ties||'source'} onChange={e=>edit({ties:e.target.value})}>
      <option value="random">{t('Random · fixed seed')}</option>
      <option value="source">{t('Source order')}</option>
      <option value="all">{t('Include all ties')}</option>
    </select></label>
    {params.ties==='random'&&<label>{t('Seed')}
      <input id="ties39-seed" type="number" min="0" step="1" max="4294967295"
        value={params.tieSeed??123456789} onChange={e=>edit({tieSeed:+e.target.value})}/>
    </label>}
    {params.ties==='all'&&<small>{t('Exactly tied neighbors at the cutoff may increase the number of links beyond k.')}</small>}
  </>;
}
