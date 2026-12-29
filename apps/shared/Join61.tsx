import React,{useState} from 'react';

import {usePlotText} from './locale.tsx';

type Join61Result = {
  sourceKeys: string[];
  keys: string[];
  coverage: {unmatched: string[]};
  values: number[];
  fields: {field: string; values: number[]}[];
  field: string;
};

type Join61Report = {
  unmatched: number[];
  summary: {unused: number; used: number; repeated: number; pairs: number};
  undefinedFields: {field: string; slots: number[]}[];
};


const format=(n: number)=>n.toLocaleString('en-US');
const operations={sum:'Sum',avg:'Mean',median:'Median',stddev:'Standard Deviation'};

export function invalidNames(metrics: {field: string}[],columns: {name: string}[]){
  const used=new Set(columns.map((c)=>c.name.toLowerCase()));
  return metrics.map(({field}: { field: string })=>{
    const key=field.trim().toLowerCase();
    if(!key||new TextEncoder().encode(key).length>128||/[\x00-\x1f\x7f-\x9f]/.test(key))
      return 'Enter 1–128 bytes without control characters.';
    if(used.has(key)||/^__geoda_ids?$/.test(key))return 'Choose a unique field name.';
    used.add(key);
    return '';
  });
}

export function JoinModes({aggregate,choose}: { aggregate: string; choose: (next: string) => void }){
  const t=usePlotText();
  return <div className="tool-wide join61-modes" role="radiogroup" aria-label={t('Spatial join method')}>
    {Object.entries({count:'Spatial Count',mixed:'Spatial Join',single:'Quick summary'}).map(([id,text])=>
      <label key={id}><input type="radio" name="join61-mode" id={'join61-'+id}
        checked={id==='single'?!['count','mixed'].includes(aggregate):aggregate===id}
        onChange={()=>choose(id==='single'?'sum':id)}/>{t(text)}</label>)}
  </div>;
}

export type JoinMetric = {column: string; aggregate: string; field: string};
export function JoinList({disabled,metrics,change,numeric,problems,existing}: {
  disabled: boolean;
  metrics: JoinMetric[];
  change: (value: JoinMetric[]) => void;
  numeric: {name:string}[];
  problems: string[];
  existing: {name:string}[];
}){
  const [fields,setFields]=useState<string[]>([]);
  const [aggregate,setOperation]=useState('sum');
  const t=usePlotText();
  const duplicates=fields.filter(column=>metrics.some(m=>m.column===column&&m.aggregate===aggregate));
  const full=metrics.length+fields.length>32;
  const warning=duplicates.length?t('Already added')+' · '+duplicates.join(', ')+' · '+t(operations[aggregate as keyof typeof operations]):
    full?t('Add up to 32 operations.'):null;
  function add(){
    if(disabled||warning||!fields.length)return;
    const used=new Set([...existing.map(c=>c.name),...metrics.map(m=>m.field)].map(v=>v.trim().toLowerCase()));
    let n=metrics.length+1;
    const next=fields.map(column=>{
      while(used.has('sj_'+n))n++;
      return {column,aggregate,field:'SJ_'+n++};
    });
    change([...metrics,...next]);
  }
  return <div className="tool-wide join61-picker">
    <div>
      <label>{t('Join Variable')}
        <select size={5} multiple disabled={disabled} id="join61-variable" value={fields}
          aria-describedby="join61-hint" onChange={e=>setFields(Array.from(e.target.selectedOptions,o=>o.value))}>
          {numeric.map(c=><option key={c.name} value={c.name}>{c.name}</option>)}
        </select>
      </label>
      <label>{t('Join Operation')}
        <select disabled={disabled} id="join61-operation" value={aggregate} onChange={e=>setOperation(e.target.value)}>
          {Object.entries(operations).map(([id,caption])=><option key={id} value={id}>{t(caption)}</option>)}
        </select>
      </label>
    </div>
    <button type="button" id="join61-add" disabled={disabled||!fields.length||!!warning} onClick={add}
      aria-label={t('Add operation')+' · '+fields.length} title={warning||t('Add operation')}>&gt;</button>
    <div>
      <b>{t('Variable')} · {t('Operation')} → {t('Output field')} ({metrics.length}/32)</b>
      <div className="join61-plan">
        {metrics.map((m,i)=><div key={i}>
          <div className="join61-item" data-join-column={m.column} data-join-operation={m.aggregate}>
            <button type="button" id={'join61-remove-'+i} disabled={disabled} aria-label={t('Remove operation')+' '+(i+1)}
              onClick={()=>change(metrics.filter((_,j)=>i!==j))}>&lt;</button>
            <span>{m.column} · {t(operations[m.aggregate as keyof typeof operations])}</span>
            <input id={'join61-field-'+i} disabled={disabled} value={m.field} aria-label={t('Output field')+' '+(i+1)}
              aria-invalid={!!problems[i]} onChange={e=>change(metrics.map((item,j)=>
                j===i?{...m,field:e.target.value}:item))}/>
          </div>
          {problems[i]&&<small role="alert">{t(problems[i])}</small>}
        </div>)}
      </div>
    </div>
    {!disabled&&<small id="join61-hint" role="status" className="tool-wide">
      {warning||t('Use Shift or Ctrl / ⌘ to select multiple variables.')}
    </small>}
    {!disabled&&<small className="tool-wide">{t('Missing values are skipped. Empty groups return 0. A group with only missing values stays undefined. Standard deviation uses N.')}</small>}
  </div>;
}

export function SaveJoin({fields,skip,setSkip,busy}: {
  fields: {field: string}[];
  skip: string[];
  setSkip: (value: string[]) => void;
  busy: boolean;
}){
  const t=usePlotText();
  return <fieldset className="join61-save" disabled={busy}>
    <legend>{t('Save Results to Table')}</legend>
    {fields.map(({field}: { field: string })=><label key={field}>
      <input type="checkbox" checked={!skip.includes(field)} data-save-join={field}
        onChange={e=>setSkip(e.target.checked?skip.filter(f=>f!==field):[...skip,field])}/>{field}
    </label>)}
  </fieldset>;
}

// The list is deliberately keyed against the full result, not its 100-row
// preview. Reject unknown, duplicate or missing IDs before enabling Apply.
export function reviewJoin(result: Join61Result){
  const lookup=new Map<string,number>(result.sourceKeys.map((key: string,i: number)=>[key,i]));
  if(lookup.size!==result.keys.length||new Set(result.keys).size!==result.keys.length||
      !result.keys.every((k: string)=>lookup.has(k)))throw Error('The source row keys changed.');
  const positions=(keys: string[])=>keys.map((k)=>lookup.get(k)!).sort((a: number,b: number)=>a-b);
  const unmatched=result.coverage?.unmatched||result.keys.filter((_: unknown,i: number)=>result.values[i]===-1);
  const undefinedFields=(result.fields||[result]).flatMap(({field,values}: { field: string; values: number[] })=>{
    const keys=result.keys.filter((_: unknown,i: number)=>values[i]==null);
    return keys.length?[{field,slots:positions(keys)}]:[];
  });
  return {summary:result.coverage,unmatched:positions(unmatched),undefinedFields};
}

export function MatchReport({report,select,ready}: { report: Join61Report; select: (slots: number[]) => void; ready: boolean }){
  const t=usePlotText();
  const {summary:s,unmatched,undefinedFields}=report;
  return <div className="join61-preview" id="join61-review"
    data-unmatched={unmatched.length} data-unused={s?.unused} data-used={s?.used}
    data-repeated={s?.repeated} data-pairs={s?.pairs}>
    {s&&<div>{format(s.pairs)} {t('matches')} · {format(unmatched.length)} {t('current records without matches')}
      <br/>{format(s.used)} {t('join records used')} · {format(s.unused)} {t("unused")}
      {!!s.repeated&&<b id="join61-warning">{format(s.repeated)} {t('join records counted more than once. Review overlapping areas before saving.')}</b>}
    </div>}
    {!!unmatched.length&&<button id="join61-empty" type="button" disabled={!ready}
      onClick={()=>select(unmatched)}>{t('Select Unmatched')} ({format(unmatched.length)})</button>}
    {undefinedFields.map(({field,slots}: { field: string; slots: number[] })=><button type="button" key={field} data-join61-missing={field}
      disabled={!ready} onClick={()=>select(slots)}>{t('Select undefined')} · {field} ({format(slots.length)})</button>)}
  </div>;
}
