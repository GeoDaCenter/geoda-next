import {errorMessage} from './errorMessage.ts';
import type {StudyData, RunModel} from './types.ts';
import {usePlotText} from './locale.tsx';
import React,{useState} from 'react';

type SaveMoranVariablesData = StudyData & {
  fields: string[];
};


// Save the four columns that are actually plotted, in one table edit. A
// spatial lag of a standardized variable is not a new standardized score.
export function SaveMoranVariables({data,labels,raw,run,cancel}: {
  data: SaveMoranVariablesData;
  labels: string[];
  raw:number[][];
  run: RunModel;
  cancel: () => void;
}) {
  const t=usePlotText();
  const [names,edit]=useState(['Z_FIRST','Z_SECOND','W_FIRST','W_SECOND']);
  const [enabled,choose]=useState([true,true,true,true]);
  const [busy,wait]=useState(false);
  const [error,note]=useState('');
  const fields=names.map((text,i)=>({field:text.trim(),values:raw[i]})).filter((_,i)=>enabled[i]);
  const taken=new Set((data.fields||Object.keys(data.columns)).map((f: string)=>f.toLowerCase()));
  const keys=fields.map(({field})=>field.toLowerCase());
  const warning=!keys.length?'Choose at least one field.':
    keys.includes('')||new Set(keys).size!==keys.length?'Use distinct field names.':
    keys.some(name=>taken.has(name))?'A field with that name already exists.':'';
  async function save(){
    if(busy||warning)return;
    note('');wait(true);
    try{
      await run({model:'save_moran',keys:data.keys,fields});
      cancel();
    }catch(e){note(errorMessage(e)||String(e));}finally{wait(false);}
  }
  return <fieldset id="serial100-save" disabled={busy} style={{border:'1px solid #c2d5da',padding:10,borderRadius:6}}>
    <legend>{t('Save Results')} · {data.keys.length.toLocaleString('en-US')} {t('records')}</legend>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(210px,1fr))',gap:8}}>
      {names.map((name,i)=><div key={i} style={{display:'flex',gap:6,alignItems:'center',justifyContent:'space-between'}}>
        <label><input type="checkbox" checked={enabled[i]} onChange={()=>choose(enabled.map((v,j)=>i===j?!v:v))}/> {labels[i]}</label>
        <input aria-label={t('Field for')+' '+labels[i]} data-save100={i} type="text" disabled={!enabled[i]}
          style={{width:105}} value={name} onChange={e=>edit(names.map((v,j)=>i===j?e.target.value:v))}/>
      </div>)}
    </div>
    <div className="s24-title" style={{marginTop:8}}>
      {error||warning?<span role="alert" style={{color:'#8c370d'}}>{t(warning||error)}</span>:
        <span>{t('Use Regression → Regression to fit these variables.')}</span>}
      <div><button type="button" onClick={cancel}>{t('Cancel')}</button>{' '}
        <button type="button" id="serial100-apply" disabled={!!warning} onClick={save}>{t('Save to Table')}</button></div>
    </div>
  </fieldset>;
}
