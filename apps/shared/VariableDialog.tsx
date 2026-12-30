type ConversionExample = {key: string; before: unknown; after: unknown; reason: string};
type VariableFormat = {
  kind: string;
  style: string;
  digits: number | null;
  dbf?: {width: number; decimals: number};
};
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord} from './types.ts';
import React, { useLayoutEffect, useRef, useState } from 'react';
import {usePlotText} from './locale.tsx';
import {useTableDigits} from './DataPreferences.tsx';
import { dbfRange, displayValue, typeNames, validateVariable, variableTools } from './variable-format.ts';
import { formats, readDateFormats, readPatterns, writePatterns, validPattern } from './calculator-operations.ts';
import { InsertPosition } from './ResultColumn.tsx';
import { insertPosition } from './result-edit.ts';

import {affectedViews,viewFields} from './view-state.ts';

type VariableDialogResult = {
  problems: ConversionExample[];
  error: string;
  valid: number;
  missing: number;
  invalid: number;
  rows: number;
  examples: ConversionExample[];
};

export type VariableDialogRequest = {
  action: string;
  index: number | null;
  context?: boolean;
  value?: string | number;
  key?: string;
};

type VariableDialogPage = {
  columns: string[];
  variables: VariableDialogEntryItem[];
  items: VariableRow[];
  sourceColumns: number;
};

type VariableDialogStats = {
  project: {
    weightFields?: string[];
    layers: VariableDialogLayerItem[];
    associations: VariableDialogAssociationItem[];
    undoDeletion?: string[];
  };
  theme?: {time: VariableDialogStats['time']};
  time: {groups: VariableDialogGroupItem[]; labels: string[]};
  rows: number;
  x: string;
  y: string;
  epoch: number | string;
};

type VariableDialogClient = {
  dependencies: (epoch: string | number) => Promise<LegacyRecord[]>;
  conversion: (request: {epoch: string | number; options: LegacyRecord}) => Promise<VariableDialogResult>;
  apply: import('./tableTypes.ts').ApplyTableEdit;
};

type VariableDialogEntryItem = {
  format: VariableFormat;
  missing: number;
};

type VariableDialogPreviewReply = {
  result: VariableDialogResult | {error: string; invalid?: never};
  options: LegacyRecord;
};

type VariableRow = {
  values: (string | number)[];
};

type VariableDialogGroupItem = {
  fields: string[];
  name: string;
};

type VariableDialogLayerItem = {
  active: boolean;
};

type VariableDialogAssociationItem = {
  layers: number[];
  fields: string[];
};

type VariableDialogLinkedItem = import('./layer-views.ts').WindowRecipe;

const studyTitles={matrix:'Scatter Plot Matrix',conditional:'Conditional Plot',hdbscan30:'HDBSCAN',ward:'Hierarchical',heat30:'Heat Map',dbscan30:'DBSCAN',SCATTER:'Scatter Plot',mapView:'Map',box:'Box Plot',HISTOGRAM:'Histogram',compare:'Compare Maps'};
const storagePatterns={date:'%Y-%m-%d',time:'%H:%M:%S',datetime:'%Y-%m-%d %H:%M:%S'};
const initialFormat={kind:'number',style:'plain',digits:null};
const isNumeric=(kind: string)=>['integer','number'].includes(kind);

function ConversionPreview({result}: { result: VariableDialogResult }){
  const t=usePlotText();
  if(!result)return <p role="status">{t('Checking all records…')}</p>;
  if(result.error)return <p role="alert">{result.error}</p>;
  const {valid,missing,invalid,rows,examples,problems}=result;
  const show=(value: unknown)=>typeof value==='string'?JSON.stringify(value):String(value);
  return <div className="full variable-preview" data-invalid={invalid} data-rows={rows} aria-live="polite">
    <strong>{t('Conversion preview')}</strong>
    <p>{valid} {t('valid')} · {missing} {t('missing')} · {invalid} {t('invalid')} · {rows} {t('total')}</p>
    {invalid>0&&<p role="alert">{t(problems[0].reason)} · {t('No values were changed.')}</p>}
    <div className="conversion-list">
      <span>{t('Row key')}</span><span>{t('Current value')}</span><span>{t('Converted value')}</span>
      {[...problems,...examples].map(({key,before,after,reason})=><React.Fragment key={key}>
        <span title={key}>{key}</span>
        <span title={show(before)}>{show(before)}</span>
        <span title={reason?t(reason):show(after)} data-failed={!!reason}>{reason?t(reason):show(after)}</span>
      </React.Fragment>)}
    </div>
  </div>;
}

export function VariableDialog({request,page,stats,client,close}: {
  request: VariableDialogRequest;
  page: VariableDialogPage;
  stats: VariableDialogStats;
  client: VariableDialogClient;
  close: () => void;
}) {
  const t=usePlotText();
  const dialog=useRef<HTMLDialogElement>(null);
  const fields=page.columns.slice(0,page.sourceColumns);
  const entries=page.variables;
  const defaultDigits=useTableDigits();
  const automatic=t('Automatic')+' ('+(defaultDigits??t('Full precision'))+')';
  const action=request.action;
  const cell=action==='cell', drop=action==='dropVariable', add=action==='addVariable';
  const rename=action==='rename', properties=action==='properties', formatOnly=action==='format';
  const start=formatOnly && !isNumeric(entries[(request.index??-1)]?.format.kind)
    ? entries.findIndex((v: VariableDialogEntryItem)=>isNumeric(v.format.kind)) : (request.index??-1);
  const [index,setIndex]=useState(Number.isInteger(start) && start>=0 && start<fields.length?start:0);
  const field=fields[index];
  const current=entries[index].format;
  const [name,setName]=useState(add?'':field);
  const [format,setFormat]=useState<VariableFormat>(add?initialFormat:current);
  const [confirm,setConfirm]=useState('');
  const [position,place]=useState('first');
  const [marked,setMarked]=useState(drop&&!request.context?[]:[index]);
  const targets=marked.map(i=>fields[i]);
  const restore=stats.project?.undoDeletion;
  const required=targets.length>1?'DELETE '+targets.length:targets[0];
  const affectedAxes=targets.filter(f=>f===stats.x||f===stats.y);
  const [input,setInput]=useState(add?'0':String(request.value??''));
  const [missing,setMissing]=useState(request.value==null);
  // Keep the same format order from preview through Apply, even if another
  // window changes Preferences while this dialog is open.
  const [patterns]=useState(readDateFormats);
  const [pattern,setPattern]=useState('');
  const [remember,setRemember]=useState(false);
  const [saved,setSaved]=useState(readPatterns);
  const [persistence]=useState(()=>{ try { return !!localStorage; } catch { return false; } });
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const converting=!add && format.kind!==current.kind;
  const dateInput=converting && !!storagePatterns[format.kind as keyof typeof storagePatterns];
  const [previewReply,report]=useState<VariableDialogPreviewReply | null>(null);
  const inputs=React.useMemo(()=>!dateInput?{}:pattern?{pattern}:{patterns},[dateInput,pattern,patterns]);
  const options=React.useMemo(()=>converting?{field,format,...inputs}:null,
    [converting,field,format,inputs,stats.epoch]);
  React.useEffect(()=>{
    if(!options)return;
    let active=true;
    const id=setTimeout(async()=>{
      try{
        const result=await client.conversion({epoch:stats.epoch,options});
        if(active)report({options,result});
      }catch(e){if(active)report({options,result:{error:errorMessage(e)}});}
    },120);
    return ()=>{active=false;clearTimeout(id)};
  },[options]);
  const result=options===previewReply?.options?previewReply.result:null;
  const incomplete=converting&&(!result||result.invalid!==0);
  const rememberable=validPattern(pattern)&&entries[index].missing<stats.rows;
  const canFormat=isNumeric(format.kind) && !cell && !drop && !rename;
  const preview=page.items.find((r: VariableRow)=>r.values[index]!=null)?.values[index];
  const [windows,setWindows]=useState<LegacyRecord[]>([]);
  const time=stats.time??stats.theme?.time;
  const periods=React.useMemo(()=>new Map<string,[string,string]>(time?.groups.flatMap((group: VariableDialogGroupItem)=>group.fields.map((source: string,i: number)=>
    [source,[group.name,time.labels[i]]]))),[time]);
  useLayoutEffect(()=>{
    if(!client.dependencies||!(drop||properties||rename))return;
    let mounted=true;
    client.dependencies(stats.epoch).then((v: LegacyRecord[])=>{if(mounted)setWindows(v)})
      .catch((e: Error)=>{if(mounted)setError(e.message)});
    return ()=>{mounted=false};
  },[stats.epoch]);
  const affected=drop?targets:[field];
  const linked=affectedViews(windows,affected);
  const grouped=affected.filter(f=>periods.has(f));
  const ids=affected.filter(f=>stats.project?.weightFields?.includes(f));
  const active=stats.project?.layers?.findIndex((l: VariableDialogLayerItem)=>l.active);
  const associated=affected.filter(f=>stats.project?.associations?.some((a: VariableDialogAssociationItem)=>
    a.layers.some((layer: number,i: number)=>layer===active&&a.fields[i]===f)));
  const incompatible=drop||converting&&!isNumeric(format.kind);
  const blocked=add?'':associated.length?'Clear Highlight Association before changing its key.':ids.length?'Remove the weights that use this ID first.':
    incompatible&&grouped.length?'Ungroup these fields in Time Editor first.':
    incompatible&&linked.length?'Choose a different variable in the linked windows or close them first.':'';
  const problem=drop ? (required&&confirm===required?'':'Confirm the selected variables.') :
    cell ? '' : validateVariable(name,fields,add?undefined:field);
  useLayoutEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    if (rename||add) el.querySelector<HTMLInputElement>('#variable-name')?.select();
    if (cell) el.querySelector<HTMLInputElement>('#variable-input')?.select();
    return ()=>el.close();
  },[]);
  useLayoutEffect(()=>{
    if(properties)dialog.current!.querySelector('.variable-current')?.scrollIntoView({block:'nearest'});
  },[index,properties]);
  function choose(i: number) {
    setPattern('');setRemember(false);
    setIndex(i);setName(fields[i]);setFormat(entries[i].format);setConfirm('');setError('');
  }
  function type(kind: string) {
    setFormat(kind===current.kind && !add ? current : {...initialFormat,kind});
    if (add) setInput(isNumeric(kind)?'0':({date:'2000-01-01',time:'00:00:00',datetime:'2000-01-01 00:00:00'})[kind]??'');
    else if(storagePatterns[current.kind as keyof typeof storagePatterns])setPattern(storagePatterns[current.kind as keyof typeof storagePatterns]);
  }
  async function submit(e: React.SyntheticEvent,undo=false) {
    e.preventDefault();
    if(busy || (undo?!restore:problem||blocked||incomplete)) return;
    const variable=undo?{action:'undrop',fields:restore}:
      drop&&targets.length>1?{action:'dropmany',fields:targets,confirm}:
      cell?{action:'cell',key:request.key,field,input:missing?null:input}:
      add?{action:'add',name,format,initial:input,position:insertPosition(position)}:
      drop?{action:'drop',field,confirm}:
      {action:'set',field,name,format,...inputs};
    setBusy(true);
    try {
      await client.apply({epoch:stats.epoch,variable});
      if(dateInput && remember && rememberable)
        writePatterns([pattern,...readPatterns().filter((f: string)=>f!==pattern)].slice(0,8));
      close();
    } catch(e){
      setError(errorMessage(e)||String(e));
      setBusy(false);
    }
  }
  const nameInput=<input aria-label={t('Variable name')} id="variable-name" value={name} onChange={e=>setName(e.target.value)}/>;
  const typeInput=<select aria-label={t('Type')} id="variable-type" value={format.kind} onChange={e=>type(e.target.value)}>
    {Object.entries<string>(typeNames).map(([id,text])=>
      (!['unknown','bool'].includes(id) || (!add && current.kind===id)) &&
      <option value={id} key={id}>{t(text)}</option>)}
  </select>;
  const real=format.kind==='number';
  const supportsDbf=real||['integer','text'].includes(format.kind);
  const maxWidth=real?35:format.kind==='integer'?20:254;
  function storage(width: string | number,decimals: number){
    if(width===''){
      const {dbf,...rest}=format;
      setFormat(rest);
      return;
    }
    setFormat({...format,dbf:{width:Number(width),decimals}});
  }
  const range=properties&&dbfRange({kind:format.kind,dbf:format.dbf});
  const dbfInputs=<><input id="variable-width" type="number" min={1} max={maxWidth}
    disabled={!supportsDbf} aria-label={t('DBF byte length')} placeholder={supportsDbf?t('Automatic'):'—'}
    value={format.dbf?.width??''}
    onChange={e=>storage(e.target.value,format.dbf?.decimals??(real?15:0))}
    onBlur={()=>{if(real&&format.dbf&&format.dbf.width<format.dbf.decimals+2)
      storage(format.dbf.decimals+2,format.dbf.decimals)}}/>
    <select id="variable-decimals" disabled={!real} aria-label={t('Storage decimal places')}
      value={real?format.dbf?.decimals??'':''} onChange={e=>{
        const n=Number(e.target.value);
        storage(n?Math.max(n+2,format.dbf?.width??24):'',n);
      }}>
      <option value="">{real?t('Automatic'):'—'}</option>
      {Array.from({length:15},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}
    </select></>;
  const precision=<select aria-label={t('Display decimals')} id="variable-digits" disabled={format.kind!=='number'}
    value={format.digits??''} onChange={e=>setFormat({...format,digits:e.target.value===''?null:Number(e.target.value)})}>
    <option value="">{format.kind==='number'?automatic:'—'}</option>
    {Array.from({length:16},(_,i)=><option value={i} key={i}>{i}</option>)}
  </select>;
  return (
    <dialog data-properties={properties} id="variable-dialog" className="grid-columns" aria-labelledby="variable-title" ref={dialog}
      onCancel={e=>{e.preventDefault();if(!busy)close();}}>
      <div className="grid-column-title">
        <h1 id="variable-title">{t(cell?'Edit Cell':variableTools[action as keyof typeof variableTools])}</h1>
        <span>{t('Table')}</span>
      </div>
      <form onSubmit={submit} onChange={()=>setError('')}>
        <fieldset disabled={busy}>
          {properties&&<div className="full variable-list" aria-label={t('Variable properties')}>
            <div className="variable-head">{['Variable name','Type','Parent group','Time','DBF length','DBF decimals','Display decimals','Missing']
              .map(label=><b key={label}>{t(label)}</b>)}</div>
            {fields.map((f: string,i: number)=>{
              const [group,period]=periods.get(f)||[];
              const {kind,digits}=entries[i].format;
              const context=<><span title={group}>{group||'—'}</span><span title={period}>{period||'—'}</span></>;
              if(index===i)return <div key={f} className="variable-current" data-property-row={f}>
                {nameInput}{typeInput}{context}{dbfInputs}{precision}<span>{entries[i].missing}</span>
              </div>;
              return <button type="button" key={f} data-property-row={f} title={f}
                onClick={e=>{
                  const part=(e.target as HTMLElement).dataset.edit;
                  choose(i);
                  if(part)requestAnimationFrame(()=>dialog.current?.querySelector<HTMLElement>('#variable-'+part)?.focus());
                }}>
                <span data-edit="name">{f}</span><span data-edit="type">{t(typeNames[kind as keyof typeof typeNames])}</span>
                {context}<span data-edit="width">{entries[i].format.dbf?.width??'—'}</span>
                <span data-edit="decimals">{entries[i].format.dbf?.decimals??'—'}</span>
                <span data-edit="digits">{kind==='number'?digits??defaultDigits??t('Full precision'):'—'}</span>
                <span>{entries[i].missing}</span>
              </button>
            })}
          </div>}
          {range&&<small id="variable-range" className="full" aria-live="polite">
            {t('Minimum possible')} <output>{range.minimum}</output> · {t('Maximum possible')} <output>{range.maximum}</output>
          </small>}
          {properties&&supportsDbf&&<small className="full">{t('DBF and Shapefile exports use these byte widths and decimal places. Clear length for automatic sizing. Display precision is independent.')}</small>}
          {drop&&restore&&<div className="full variable-restore">
            <p>{t('Removed in the last variable edit')} · {restore.join(', ')}</p>
            <button id="variable-restore" type="button" onClick={e=>submit(e,true)}
             >{t('Undo Deletion')}</button>
          </div>}
          {!cell&&!add&&<label className="full" hidden={properties||rename&&request.context}>{t(drop?'Variables · Shift or Ctrl / ⌘ to select more':'Variable')}
            <select id="variable-field" value={drop?marked.map(String):index} multiple={drop}
              onChange={e=>{
                if(!drop)return choose(Number(e.target.value));
                const selected=Array.from(e.target.selectedOptions,o=>Number(o.value));
                setMarked(selected);
                choose(selected[0]??index);
              }}>
              {fields.map((f: string,i: number)=><option value={i} key={i}
                disabled={formatOnly&&!isNumeric(entries[i].format.kind)}>
                {f} · {t(typeNames[entries[i].format.kind as keyof typeof typeNames])}
              </option>)}
            </select>
          </label>}
          {!properties&&!add&&!rename && (!drop||targets.length===1) && <p>{cell?'Key '+request.key+' · '+field+' · ':''}{t(typeNames[current.kind as keyof typeof typeNames])} · {entries[index].missing} {t('missing')} / {stats.rows.toLocaleString('en-US')}</p>}
          {(rename || add) && <label className={rename?'full':''}>{t(rename?'New variable name':'Name')}{nameInput}</label>}
          {add && <label>{t('Type')}{typeInput}</label>}
          {!add&&!!(linked.length||grouped.length||ids.length||associated.length)&&
            <div className="full variable-deps" data-variable-dependencies="">
              {grouped.map(f=><p key={f}>{f} · Time Editor · {periods.get(f)!.join(' / ')}</p>)}
              {!!associated.length&&<p>Highlight Association · {associated.join(', ')}</p>}
              {!!ids.length&&<p>Weights ID · {ids.join(', ')}</p>}
              {!!linked.length&&<p>{linked.map((w: VariableDialogLinkedItem)=>studyTitles[w.kind as keyof typeof studyTitles]+' · '+viewFields(w).join(' × ')).join('   |   ')}</p>}
              {!drop&&name!==field&&!blocked&&<p>{t('Linked fields will follow the new name.')}</p>}
              {blocked&&<strong role="alert">{t(blocked)}</strong>}
            </div>}

          {add&&<InsertPosition id="variable-position" fields={fields} position={position} choose={place}/>}
          {(add || cell) && <label className="full">{t(add?'Initial value':'Value')}
            <input id="variable-input" disabled={cell&&missing} value={input}
              onChange={e=>setInput(e.target.value)}/>
          </label>}
          {cell && <label className="full check"><input type="checkbox" id="variable-null" checked={missing}
            onChange={e=>setMissing(e.target.checked)}/>{t('Undefined (missing)')}</label>}
          {drop && <>
            <div className="full" id="variable-remove-preview" >
              <strong>{targets.length} {t('selected')} · {targets.length*stats.rows} {t('cells')}</strong>
              <p>{targets.join(', ')||t('Choose a variable above.')}</p>
              {affectedAxes.length>0&&<p>{t('Plot axes will change')} · {affectedAxes.join(', ')}</p>}
            </div>
            {!!required&&<label className="full">{t('Type to confirm removal')} · {required}
              <input id="variable-confirm" autoComplete="off" value={confirm} onChange={e=>setConfirm(e.target.value)}/>
            </label>}
            <p>{t('Use Undo table edit to restore the removed columns in this session.')}</p>
          </>}
          {dateInput && saved.length>0 && <label className="full">{t('Saved input formats')}
            <select id="variable-saved" value={saved.includes(pattern)?pattern:''}
              onChange={e=>setPattern(e.target.value)}>
              <option value="" disabled>{t('Choose a saved format')}</option>
              {saved.map((p: string)=><option key={p}>{p}</option>)}
            </select>
          </label>}
          {dateInput && <label className="full">{t('Input format')}
            <input id="variable-pattern" list="variable-patterns" value={pattern} maxLength={128}
              placeholder={t('Automatic · Preferences')} title={pattern||patterns.join(', ')}
              onChange={e=>setPattern(e.target.value)}/>
            <datalist id="variable-patterns">{[...new Set([...patterns,...Object.keys(formats)])].map(id=>
              <option value={id} key={id}>{formats[id as keyof typeof formats]||id}</option>)}</datalist>
          </label>}
          {dateInput && !!pattern && persistence && (saved.includes(pattern)?
            <button type="button" id="variable-forget" onClick={()=>{
              const next=readPatterns().filter((f: string)=>f!==pattern);
              if(writePatterns(next)){setSaved(next);setRemember(false);}
              else setError(t('Could not update saved formats.'));
            }}>{t('Forget this format')}</button>:
            <label className="full check"><input type="checkbox" id="variable-remember" checked={remember&&rememberable}
              disabled={!rememberable} onChange={e=>setRemember(e.target.checked)}/>{t('Remember after successful conversion')}</label>)}
          {storagePatterns[format.kind as keyof typeof storagePatterns] && !drop && !rename && <p>{t('Stored as')} {storagePatterns[format.kind as keyof typeof storagePatterns]} · {t('Local calendar time, without time zone conversion.')}</p>}
          {format.kind==='integer' && (converting || add || cell) && <p>{t('Exact whole numbers only. Numeric conversion removes leading zeros.')}</p>}
          {canFormat && <>
            {!properties&&<label>{t('Display decimals')}{precision}</label>}
            <label>{t('Number format')}
              <select id="variable-style" value={format.style} onChange={e=>setFormat({...format,style:e.target.value})}>
                <option value="plain">1234.56</option>
                <option value="comma">1,234.56</option>
                <option value="dot">1.234,56</option>
              </select>
            </label>
            <p>{t('Display only')} · <output id="variable-example">{displayValue(typeof preview==='number' && !add ? preview : 1234.56,format,undefined,defaultDigits)}</output></p>
          </>}
          {converting&&<ConversionPreview result={result as VariableDialogResult}/>}
          {!converting && !cell && !add && !rename && (!drop||targets.length===1) && preview!=null && <p>{t('Current sample')} · {String(preview)}</p>}
          <p>{drop?t('Removal affects all rows of this project layer.')+' ':''}
            {t('Save the project to keep changes. Source files and internal row keys stay unchanged.')}</p>
          {(error || (problem && !drop && name)) && <p role="alert">{t(error||problem)}</p>}
        </fieldset>
        <div className="grid-column-actions">
          <button type="button" id="variable-cancel" disabled={busy} onClick={close}>{t(add||drop?'Close':'Cancel')}</button>
          <button type="submit" id="variable-apply" data-remove={drop} disabled={busy||!!problem||!!blocked||incomplete}>
            {t(busy?'Working…':drop?'Delete':add?'Add':rename?'OK':'Apply')}
          </button>
        </div>
      </form>
    </dialog>
  );
}
