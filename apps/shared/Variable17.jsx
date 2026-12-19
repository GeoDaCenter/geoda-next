import React, { useLayoutEffect, useRef, useState } from 'react';
import { displayValue, typeNames, validateVariable, variableTools } from './Variable17.mjs';
import { formats } from './Calculator17.mjs';

const historyKey='geoda.datePatterns.v1';
const validPattern=s=>typeof s==='string' && s.length<=128 && /%[Yy]/.test(s) && /%m/.test(s) &&
  /%[de]/.test(s) && /^(?:%[YymdHeIMSp%]|[-/., :])+$/.test(s);
function readPatterns() {
  try {
    return JSON.parse(localStorage.getItem(historyKey)||'[]').filter(validPattern).slice(0,8);
  } catch { return []; }
}
// Store only the pattern, never an input value. Conversion remains usable
// when a browser disallows persistent preferences.
function writePatterns(patterns) {
  try { localStorage.setItem(historyKey,JSON.stringify(patterns)); return true; }
  catch { return false; }
}
const iso='%Y-%m-%d %H:%M:%S';
const initialFormat={kind:'number',style:'plain',digits:null};
const isNumeric=kind=>['integer','number'].includes(kind);

export function VariableDialog({request,page,stats,client,close}) {
  const dialog=useRef(null);
  const fields=page.columns.slice(0,page.sourceColumns);
  const entries=page.variables;
  const action=request.action;
  const cell=action==='cell', drop=action==='dropVariable', add=action==='addVariable';
  const rename=action==='rename', properties=action==='properties', formatOnly=action==='format';
  const start=formatOnly && !isNumeric(entries[request.index]?.format.kind)
    ? entries.findIndex(v=>isNumeric(v.format.kind)) : request.index;
  const [index,setIndex]=useState(start>=0 && start<fields.length?start:0);
  const field=fields[index];
  const current=entries[index].format;
  const [name,setName]=useState(add?'':field);
  const [format,setFormat]=useState(add?initialFormat:current);
  const [confirm,setConfirm]=useState('');
  const [input,setInput]=useState(add?'0':String(request.value??''));
  const [missing,setMissing]=useState(request.value==null);
  const [pattern,setPattern]=useState(Object.keys(formats)[0]);
  const [remember,setRemember]=useState(false);
  const [saved,setSaved]=useState(readPatterns);
  const [persistence]=useState(()=>{ try { return !!localStorage; } catch { return false; } });
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const converting=!add && format.kind!==current.kind;
  const dateInput=converting && format.kind==='datetime';
  const rememberable=validPattern(pattern)&&entries[index].missing<stats.rows;
  const canFormat=isNumeric(format.kind) && !cell && !drop && !rename;
  const preview=page.items.find(r=>r.values[index]!=null)?.values[index];
  const problem=drop ? (confirm===field?'':'Type the variable name below to confirm removal.') :
    cell ? '' : validateVariable(name,fields,add?undefined:field);
  useLayoutEffect(()=>{
    const el=dialog.current;
    el.showModal();
    if (cell) el.querySelector('#variable-input')?.select();
    return ()=>el.close();
  },[]);
  function choose(i) {
    setIndex(i);setName(fields[i]);setFormat(entries[i].format);setConfirm('');setError('');
  }
  function type(kind) {
    setFormat(kind===current.kind && !add ? current : {...initialFormat,kind});
    if (add) setInput(isNumeric(kind)?'0':kind==='datetime'?'2000-01-01 00:00:00':'');
  }
  async function submit(e) {
    e.preventDefault();
    if(problem || busy) return;
    const variable=cell?{action:'cell',key:request.key,field,input:missing?null:input}:
      add?{action:'add',name,format,initial:input}:
      drop?{action:'drop',field,confirm}:
      {action:'set',field,name,format,...(dateInput?{pattern}:{})};
    setBusy(true);
    try {
      await client.apply({epoch:stats.epoch,variable});
      if(dateInput && remember && rememberable)
        writePatterns([pattern,...readPatterns().filter(f=>f!==pattern)].slice(0,8));
      close();
    } catch(e){
      setError(e.message||String(e));
      setBusy(false);
    }
  }
  return (
    <dialog id="variable-dialog" className="grid-columns" aria-labelledby="variable-title" ref={dialog}
      onCancel={e=>{e.preventDefault();if(!busy)close();}}>
      <div className="grid-column-title">
        <h1 id="variable-title">{cell?'Edit Cell':variableTools[action]}</h1>
        <span>Table</span>
      </div>
      <form onSubmit={submit} onChange={()=>setError('')}>
        <fieldset disabled={busy}>
          {!cell&&!add&&<label className="full">Variable
            <select id="variable-field" value={index} onChange={e=>choose(Number(e.target.value))}>
              {fields.map((f,i)=><option value={i} key={i}
                disabled={formatOnly&&!isNumeric(entries[i].format.kind)}>
                {f} · {typeNames[entries[i].format.kind]}
              </option>)}
            </select>
          </label>}
          {!add && <p>{cell?'Key '+request.key+' · '+field+' · ':''}{typeNames[current.kind]} · {entries[index].missing} missing of {stats.rows.toLocaleString('en-US')}</p>}
          {(properties || rename || add) && <label className={rename?'full':''}>Name
            <input id="variable-name" value={name} onChange={e=>setName(e.target.value)}/>
          </label>}
          {(properties || add) && <label>Type
            <select id="variable-type" value={format.kind} onChange={e=>type(e.target.value)}>
              {Object.entries(typeNames).map(([id,text])=>
                (!['unknown','bool'].includes(id) || (!add && current.kind===id)) &&
                <option value={id} key={id}>{text}</option>)}
            </select>
          </label>}
          {(add || cell) && <label className="full">{add?'Initial value':'Value'}
            <input id="variable-input" disabled={cell&&missing} value={input}
              onChange={e=>setInput(e.target.value)}/>
          </label>}
          {cell && <label className="full check"><input type="checkbox" id="variable-null" checked={missing}
            onChange={e=>setMissing(e.target.checked)}/>Undefined (missing)</label>}
          {drop && <label className="full">Type {field} to remove it
            <input id="variable-confirm" value={confirm} onChange={e=>setConfirm(e.target.value)}/>
          </label>}
          {dateInput && saved.length>0 && <label className="full">Saved input formats
            <select id="variable-saved" value={saved.includes(pattern)?pattern:''}
              onChange={e=>setPattern(e.target.value)}>
              <option value="" disabled>Choose a saved format</option>
              {saved.map(p=><option key={p}>{p}</option>)}
            </select>
          </label>}
          {dateInput && <label className="full">Input format
            <input id="variable-pattern" list="variable-patterns" value={pattern} onChange={e=>setPattern(e.target.value)}/>
            <datalist id="variable-patterns">{Object.entries(formats).map(([id,label])=>
              <option value={id} key={id}>{label}</option>)}</datalist>
          </label>}
          {dateInput && persistence && (saved.includes(pattern)?
            <button type="button" id="variable-forget" onClick={()=>{
              const next=readPatterns().filter(f=>f!==pattern);
              if(writePatterns(next)){setSaved(next);setRemember(false);}
              else setError('Could not update saved formats.');
            }}>Forget this format</button>:
            <label className="full check"><input type="checkbox" id="variable-remember" checked={remember&&rememberable}
              disabled={!rememberable} onChange={e=>setRemember(e.target.checked)}/>Remember after successful conversion</label>)}
          {format.kind==='datetime' && !drop && !rename && <p>Stored as {iso} in local calendar time. No time zone conversion.</p>}
          {format.kind==='integer' && (converting || add || cell) && <p>Exact whole numbers only. Numeric conversion removes leading zeros.</p>}
          {canFormat && <>
            <label>Display decimals
              <select id="variable-digits" disabled={format.kind==='integer'} value={format.digits??''}
                onChange={e=>setFormat({...format,digits:e.target.value===''?null:Number(e.target.value)})}>
                <option value="">Automatic</option>
                {Array.from({length:16},(_,i)=><option value={i} key={i}>{i}</option>)}
              </select>
            </label>
            <label>Number format
              <select id="variable-style" value={format.style} onChange={e=>setFormat({...format,style:e.target.value})}>
                <option value="plain">1234.56</option>
                <option value="comma">1,234.56</option>
                <option value="dot">1.234,56</option>
              </select>
            </label>
            <p>Display only · <output id="variable-example">{displayValue(typeof preview==='number' && !add ? preview : 1234.56,format)}</output></p>
          </>}
          {!cell && !add && preview!=null && <p>Current sample · {String(preview)}</p>}
          <p>{drop?'Removal affects all rows of this project layer. ':''}
            Save the project to keep changes. Source files and internal row keys stay unchanged.</p>
          {(error || (problem && !drop && name)) && <p role="alert">{error||problem}</p>}
        </fieldset>
        <div className="grid-column-actions">
          <button type="button" id="variable-cancel" disabled={busy} onClick={close}>Cancel</button>
          <button type="submit" id="variable-apply" data-remove={drop} disabled={busy||!!problem}>
            {busy?'Working…':drop?'Delete':'Apply'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
