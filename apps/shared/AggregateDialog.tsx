import React,{useState} from 'react';
import {usePlotText} from './locale.tsx';

const methods={count:'Count',avg:'Average',max:'Max',min:'Min',sum:'Sum',median:'Median',stddev:'Std. deviation'};
export function GroupMethod({value,onChange}: { value: string; onChange: (next: string) => void }){
  const t=usePlotText();
  return <>
    <label className="aggregate-compact">{t('Method')}
      <select id="join-aggregate" value={value} onChange={e=>onChange(e.target.value)}>
        {!value&&<option value="" disabled>{t('Choose a method')}</option>}
        {Object.entries(methods).map(([id,label])=><option key={id} value={id}>{t(label)}</option>)}
      </select>
    </label>
    <div className="aggregate-methods tool-wide" role="radiogroup" aria-label={t('Method')}>
      <strong>{t('Method')}</strong>
      {Object.entries(methods).map(([id,label])=><label key={id}>
        <input type="radio" name="aggregate-method" value={id} checked={value===id} onChange={()=>onChange(id)}/>{t(label)}
      </label>)}
    </div>
  </>;
}

export function AggregateDialog({columns,fields,setFields,count}: {
  columns: string[];
  fields: string[];
  setFields: (fields: string[]) => void;
  count: boolean;
}){
  const t=usePlotText();
  const [left,markLeft]=useState<string[]>([]);
  const [right,markRight]=useState<string[]>([]);
  const unused=columns.filter((f: string)=>!fields.includes(f));
  const read=(e: React.SyntheticEvent<HTMLSelectElement>)=>Array.from(e.currentTarget.selectedOptions as HTMLCollectionOf<HTMLOptionElement>,o=>o.value);
  function update(list: string[]){
    setFields(list);
    markLeft([]);
    markRight([]);
  }
  function transfer(items: string[],add: boolean){
    if(count||!items.length)return;
    update(add?[...fields,...items.filter((f: string)=>unused.includes(f))]:fields.filter(f=>!items.includes(f)));
  }
  function list(id: string,label: string,items: string[],active: string[],mark: (value: string[]) => void,add: boolean){
    return <label>{t(label)} · {items.length}
      <select multiple id={'agg-'+id} size={6} aria-label={t(label)} disabled={count}
        value={active} onChange={e=>mark(read(e))}
        onDoubleClick={e=>transfer((e.target as HTMLOptionElement).tagName==='OPTION'?[(e.target as HTMLOptionElement).value]:read(e),add)}
        onKeyDown={e=>{if(e.key==='Enter'&&!e.metaKey&&!e.ctrlKey){
          e.preventDefault();
          transfer(read(e),add);
        }}}>
        {items.map((f: string)=><option key={f} value={f}>{f}</option>)}
      </select>
    </label>;
  }
  function button(id: string,label: string,text: string,items: string[],add: boolean){
    return <button id={'agg-'+id} disabled={count||!items.length} type="button" title={t(label)}
      aria-label={t(label)} onClick={()=>transfer(items,add)}>{text}</button>;
  }
  return <div className="tool-wide aggregate85">

      <div className="agg-fields">
        {list('available','Available variables',unused,left,markLeft,true)}
        <nav aria-label={t('Move variables')}>
          {button('all','Include all','>>',unused,true)}
          {button('add','Include selected','>',left,true)}
          {button('remove','Exclude selected','<',right,false)}
          {button('none','Exclude all','<<',fields,false)}
        </nav>
        {list('included','Selected variables',fields,right,markRight,false)}
      </div>
      <small>{t('Double-click a variable or press Enter to move it. AGG_COUNT includes every source row.')}</small>
      {fields.length>510 && <small role="alert">{t('Choose at most 510 variables.')}</small>}
      {!count&&<details>
        <summary>{t('Quick selection')}</summary>
        <div>
          <label>{t('First variable')}
            <select id="join-column" value={fields[0]||''} onChange={e=>{
              const key=e.target.value;
              update(key?[key,...fields.slice(1).filter(f=>f!==key)]:[]);
            }}>
              <option value="">{t('Select…')}</option>
              {columns.map((f: string)=><option key={f} value={f}>{f}</option>)}
            </select>
          </label>
          <label>{t('Additional variables')}
            <select multiple id="aggregate-more" size={4} style={{height:86}} value={fields.slice(1)}
              disabled={!fields.length} onChange={e=>update([fields[0],...read(e)])}>
              {columns.filter((f: string)=>f!==fields[0]).map((f: string)=><option key={f} value={f}>{f}</option>)}
            </select>
          </label>
        </div>
      </details>}
  </div>;
}
