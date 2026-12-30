import type {LegacyRecord} from './types.ts';
import {usePlotText} from './locale.tsx';
import React, {useState} from 'react';
import {include,variables,dbfFields,fieldProblem} from './merge-plan.ts';

type MergeSettingsMain = {
  columns: MergeSettingsVariableItem[];
  spatial: boolean;
};

type MergeSettingsSource = {
  columns: MergeSettingsVariableItem[];
  name: string;
  spatial: boolean;
};

export type MergeSettingsConfig = {
  fields: MergeSettingsFieldItem[];
  mode: string;
  currentKey: string;
  importKey: string;
  skip: boolean;
  stack?: boolean;
  overwrite?: boolean;
  dbf?: boolean;
  name?: string;
};

type MergeSettingsVariableItem = {
  numeric: boolean;
  type: string;
  name: string;
};

type MergeSettingsFieldItem = {
  field: string;
  column: string;
};

type MergeSettingsColumnItem = {
  name: string;
};


export function MergeSettings({main, source, config, update}: {
  main: MergeSettingsMain;
  source: MergeSettingsSource;
  config: MergeSettingsConfig;
  update: (config: MergeSettingsConfig) => void;
}) {
  const t=usePlotText();
  const [left, setLeft] = useState<string[]>([]);
  const [right, setRight] = useState<string[]>([]);
  const {fields,mode,currentKey,importKey,skip,stack=false,overwrite=false,dbf=false,name=''}=config;
  const keyList = (table: MergeSettingsMain) => variables(table).filter((c: MergeSettingsVariableItem)=>c.numeric || c.type==='VARCHAR')
    .map((c: MergeSettingsVariableItem)=><option key={c.name}>{c.name}</option>);
  const included = new Set(fields.map((f: MergeSettingsFieldItem)=>f.column));
  const existing = new Set(main.columns.map((c: MergeSettingsColumnItem)=>c.name.toLowerCase()));
  const conflicts = (name: string) => existing.has(name.toLowerCase());
  const excluded = variables(source).map((c: MergeSettingsVariableItem)=>c.name).filter((n: string)=>!included.has(n) && !(skip && conflicts(n)));
  const selected = (e: React.ChangeEvent<HTMLSelectElement>) => Array.from(e.target.selectedOptions as HTMLCollectionOf<HTMLOptionElement>,o=>o.value);
  function change(patch: LegacyRecord) {update({...config,...patch});}
  function switchMode(patch: LegacyRecord){
    setLeft([]);setRight([]);
    const next: MergeSettingsConfig={...config,skip:false,dbf:false,...patch,fields:[]};
    next.fields=include(main,next,fields.map((f: MergeSettingsFieldItem)=>f.column));
    update(next);
  }
  function move(next: MergeSettingsFieldItem[]) {
    setLeft([]);
    setRight([]);
    change({fields:next});
  }
  function add(names: string[]) { move(include(main,config,names)); }
  function remove(names: string[]) {
    const drop = new Set(names);
    move(fields.filter((f: MergeSettingsFieldItem)=>!drop.has(f.column)));
  }
  function rename(index: number,field: string) {
    change({fields:fields.map((f: MergeSettingsFieldItem,i: number)=>index===i?{...f,field}:f)});
  }
  const problem=fieldProblem(main,config);
  const tooLong=fields.some((f: MergeSettingsFieldItem)=>f.field.length>10);
  const available=!!source.name;
  const byKey=mode==='key';
  return <>
    <fieldset disabled={!available} className="tool-wide merge-options">
      <legend>{t('Parameters')}</legend>
      <div className="merge-method">
        <label><input type="radio" name="merge-mode" id="merge-columns" checked={!stack}
          onChange={()=>switchMode({stack:false,overwrite:false,mode:'key'})}/>{t('Merge')}</label>
        <label><input type="radio" name="merge-mode" id="merge-stack" checked={stack} disabled={!!source.spatial!==!!main.spatial}
          onChange={()=>switchMode({stack:true,overwrite:true,mode:'order',name:name||'Stacked'})}/>{t('Stack')}</label>
      </div>
      {stack&&<label>{t(main.spatial?'New layer':'Output table')}
        <input id="stack45-name" value={name} onChange={e=>change({name:e.target.value})}/>
      </label>}
      <div className="merge-method tool-wide">
        <label><input type="radio" name="merge-by" id="merge-key" checked={byKey}
          onChange={()=>change({mode:'key'})}/>{t('Merge by key values')}</label>
        <label><input type="radio" name="merge-by" id="merge-order" checked={!byKey}
          onChange={()=>change({mode:'order'})}/>{t('Merge by record order')}</label>
      </div>
      <label>{t('Current table key')}
        <select id="merge-current" disabled={!byKey} value={currentKey} onChange={e=>change({currentKey:e.target.value})}>
          {keyList(main)}
        </select>
      </label>
      <label>{t('Import table key')}
        <select id="merge-import" disabled={!byKey} value={importKey} onChange={e=>change({importKey:e.target.value})}>
          {keyList(source)}
        </select>
      </label>
      {available&&<small className="tool-wide">{t(stack
        ? !main.spatial?(byKey?'Stack matching keys or append new records to a separate table.':'Append records to a separate table.')
          : byKey?'New keys add records. Matching keys keep their original geometry.':'Append all records to a new layer.'
        : byKey?'Use unique text or integer IDs. Unmatched rows keep a missing value.':'Pairs rows by file order, ignoring any table sort. Surplus import rows are skipped.')}</small>}
      <div className="tool-wide merge-fields">
        <label>{t('Exclude')} ({excluded.length})
          <select multiple size={5} id="merge-exclude" value={left}
            onDoubleClick={()=>add(left)} onChange={e=>setLeft(selected(e))}>
            {excluded.map((c: string)=><option key={c}>{c}</option>)}
          </select>
        </label>
        <nav>
          <button id="merge-all" type="button" title={t('Include all')} disabled={!excluded.length} onClick={()=>add(excluded)}>&gt;&gt;</button>
          <button id="merge-add" type="button" title={t('Include selected')} disabled={!left.length} onClick={()=>add(left)}>&gt;</button>
          <button id="merge-remove" type="button" title={t('Exclude selected')} disabled={!right.length} onClick={()=>remove(right)}>&lt;</button>
          <button id="merge-none" type="button" title={t('Exclude all')} disabled={!fields.length} onClick={()=>move([])}>&lt;&lt;</button>
        </nav>
        <label>{t('Include')} ({fields.length})
          <select multiple size={5} id="merge-include" value={right}
            onDoubleClick={()=>remove(right)} onChange={e=>setRight(selected(e))}>
            {fields.map((f: MergeSettingsFieldItem)=><option key={f.column} value={f.column}>{f.column}</option>)}
          </select>
        </label>
      </div>
      <div className="merge-method tool-wide">
        <label>
          <input id="stack45-overwrite" type="checkbox" disabled={!stack} checked={overwrite}
            onChange={e=>switchMode({overwrite:e.target.checked})}/>
          {t('Use existing field name')}
        </label>
        {stack&&overwrite&&byKey&&<small>{t('Matching fields on the same key are replaced in the new layer only.')}</small>}
        {!stack&&<>
          <label>
            <input id="merge-skip" type="checkbox" checked={skip}
              onChange={e=>{
                setLeft([]); setRight([]);
                const skip=e.target.checked;
                change({skip,fields:skip?fields.filter((f: MergeSettingsFieldItem)=>!conflicts(f.column)):fields});
              }}/>
            {t('Skip duplicate fields')}
          </label>
          <label>
            <input id="merge-dbf" type="checkbox" checked={dbf}
              onChange={e=>change({dbf:e.target.checked,fields:dbfFields(main,fields,e.target.checked)})}/>
            {t('Use DBF field names · 10 characters')}
          </label>
          {dbf?<small>{t('Review the suggested names below. Uncheck to restore your original names.')}</small>:
            tooLong&&<small>{t('Some names exceed 10 characters. Choose DBF names before saving a Shapefile.')}</small>}
        </>}
      </div>
      {fields.length>0 && <details className="tool-wide"
          open={!!problem||dbf||tooLong||(!(stack&&overwrite)&&fields.some((f: MergeSettingsFieldItem)=>conflicts(f.column)))}>
        <summary>{t('Output field names')} ({fields.length})</summary>
        {fields.map(({column,field}: { column: string; field: string },i: number)=><label key={column}>
          <span>{column}</span>
          <input value={field} data-merge-field={column} onChange={e=>rename(i,e.target.value)}/>
        </label>)}
      </details>}
      {problem && <small role="alert" id="merge-problem" className="tool-wide">{t(problem)}</small>}
    </fieldset>
  </>;
}
