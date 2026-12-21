import React, { useLayoutEffect, useRef, useState } from 'react';
import { displayValue, typeNames, validateVariable, variableTools } from './Variable17.mjs';
import { formats } from './Calculator17.mjs';
import { InsertPosition } from './Result117.jsx';
import { insertPosition } from './result117.mjs';

import {affectedViews,viewFields} from './view-state.cjs';
const studyTitles={matrix:'Scatter Plot Matrix',conditional:'Conditional Plot',hdbscan30:'HDBSCAN',ward:'Hierarchical',heat30:'Heat Map',dbscan30:'DBSCAN',SCATTER:'Scatter Plot',mapView:'Map',box:'Box Plot',HISTOGRAM:'Histogram',compare:'Compare Maps'};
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

function ConversionPreview({result}){
  if(!result)return <p role="status">Checking all records…</p>;
  if(result.error)return <p role="alert">{result.error}</p>;
  const {valid,missing,invalid,rows,examples,problems}=result;
  const show=value=>typeof value==='string'?JSON.stringify(value):String(value);
  return <div className="full variable-preview" data-invalid={invalid} data-rows={rows} aria-live="polite">
    <strong>Conversion preview</strong>
    <p>{valid} valid · {missing} missing · {invalid} invalid · {rows} total</p>
    {invalid>0&&<p role="alert">{problems[0].reason}. No values were changed.</p>}
    <div className="conversion-list">
      <span>Row key</span><span>Current value</span><span>Converted value</span>
      {[...problems,...examples].map(({key,before,after,reason})=><React.Fragment key={key}>
        <span title={key}>{key}</span>
        <span title={show(before)}>{show(before)}</span>
        <span title={reason||show(after)} data-failed={!!reason}>{reason||show(after)}</span>
      </React.Fragment>)}
    </div>
  </div>;
}

export function VariableDialog({request,page,stats,client,close}) {
  const dialog=useRef(null);
  const fields=page.columns.slice(0,page.sourceColumns);
  const entries=page.variables;
  const action=request.action;
  const cell=action==='cell', drop=action==='dropVariable', add=action==='addVariable';
  const rename=action==='rename', properties=action==='properties', formatOnly=action==='format';
  const start=formatOnly && !isNumeric(entries[request.index]?.format.kind)
    ? entries.findIndex(v=>isNumeric(v.format.kind)) : request.index;
  const [index,setIndex]=useState(Number.isInteger(start) && start>=0 && start<fields.length?start:0);
  const field=fields[index];
  const current=entries[index].format;
  const [name,setName]=useState(add?'':field);
  const [format,setFormat]=useState(add?initialFormat:current);
  const [confirm,setConfirm]=useState('');
  const [position,place]=useState('first');
  const [marked,setMarked]=useState(drop&&!request.context?[]:[index]);
  const targets=marked.map(i=>fields[i]);
  const restore=stats.project?.undoDeletion;
  const required=targets.length>1?'DELETE '+targets.length:targets[0];
  const affectedAxes=targets.filter(f=>f===stats.x||f===stats.y);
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
  const [previewReply,report]=useState(null);
  const options=React.useMemo(()=>converting?{field,format,...(dateInput?{pattern}:{})}:null,
    [converting,field,format,dateInput,pattern,stats.epoch]);
  React.useEffect(()=>{
    if(!options)return;
    let active=true;
    const id=setTimeout(async()=>{
      try{
        const result=await client.conversion({epoch:stats.epoch,options});
        if(active)report({options,result});
      }catch(e){if(active)report({options,result:{error:e.message}});}
    },120);
    return ()=>{active=false;clearTimeout(id)};
  },[options]);
  const result=options===previewReply?.options?previewReply.result:null;
  const incomplete=converting&&(!result||result.invalid!==0);
  const rememberable=validPattern(pattern)&&entries[index].missing<stats.rows;
  const canFormat=isNumeric(format.kind) && !cell && !drop && !rename;
  const preview=page.items.find(r=>r.values[index]!=null)?.values[index];
  const [windows,setWindows]=useState([]);
  const time=stats.time??stats.theme?.time;
  const periods=React.useMemo(()=>new Map(time?.groups.flatMap(group=>group.fields.map((source,i)=>
    [source,[group.name,time.labels[i]]]))),[time]);
  useLayoutEffect(()=>{
    if(!client.dependencies||!(drop||properties||rename))return;
    let mounted=true;
    client.dependencies(stats.epoch).then(v=>{if(mounted)setWindows(v)})
      .catch(e=>{if(mounted)setError(e.message)});
    return ()=>{mounted=false};
  },[stats.epoch]);
  const affected=drop?targets:[field];
  const linked=affectedViews(windows,affected);
  const grouped=affected.filter(f=>periods.has(f));
  const ids=affected.filter(f=>stats.project?.weightFields?.includes(f));
  const active=stats.project?.layers?.findIndex(l=>l.active);
  const associated=affected.filter(f=>stats.project?.associations?.some(a=>
    a.layers.some((layer,i)=>layer===active&&a.fields[i]===f)));
  const incompatible=drop||converting&&!isNumeric(format.kind);
  const blocked=add?'':associated.length?'Clear Highlight Association before changing its key.':ids.length?'Remove the weights that use this ID first.':
    incompatible&&grouped.length?'Ungroup these fields in Time Editor first.':
    incompatible&&linked.length?'Choose a different variable in the linked windows or close them first.':'';
  const problem=drop ? (required&&confirm===required?'':'Confirm the selected variables.') :
    cell ? '' : validateVariable(name,fields,add?undefined:field);
  useLayoutEffect(()=>{
    const el=dialog.current;
    el.showModal();
    if (rename||add) el.querySelector('#variable-name')?.select();
    if (cell) el.querySelector('#variable-input')?.select();
    return ()=>el.close();
  },[]);
  useLayoutEffect(()=>{
    if(properties)dialog.current.querySelector('[data-property-row][aria-pressed=true]')?.scrollIntoView({block:'nearest'});
  },[index,properties]);
  function choose(i) {
    setIndex(i);setName(fields[i]);setFormat(entries[i].format);setConfirm('');setError('');
  }
  function type(kind) {
    setFormat(kind===current.kind && !add ? current : {...initialFormat,kind});
    if (add) setInput(isNumeric(kind)?'0':kind==='datetime'?'2000-01-01 00:00:00':'');
  }
  async function submit(e,undo=false) {
    e.preventDefault();
    if(busy || (undo?!restore:problem||blocked||incomplete)) return;
    const variable=undo?{action:'undrop',fields:restore}:
      drop&&targets.length>1?{action:'dropmany',fields:targets,confirm}:
      cell?{action:'cell',key:request.key,field,input:missing?null:input}:
      add?{action:'add',name,format,initial:input,position:insertPosition(position)}:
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
    <dialog data-properties={properties} id="variable-dialog" className="grid-columns" aria-labelledby="variable-title" ref={dialog}
      onCancel={e=>{e.preventDefault();if(!busy)close();}}>
      <div className="grid-column-title">
        <h1 id="variable-title">{cell?'Edit Cell':variableTools[action]}</h1>
        <span>Table</span>
      </div>
      <form onSubmit={submit} onChange={()=>setError('')}>
        <fieldset disabled={busy}>
          {properties&&<div className="full variable-list" aria-label="Variable properties">
            <div className="variable-head"><b>Variable name</b><b>Type</b><b>Parent group</b><b>Time</b><b>Missing</b></div>
            {fields.map((f,i)=>{
              const [group,period]=periods.get(f)||[];
              return <button type="button" key={f} data-property-row={f} aria-pressed={index===i}
                onClick={()=>choose(i)} title={f}><span>{f}</span><span>{typeNames[entries[i].format.kind]}</span>
                <span>{group||'—'}</span><span>{period||'—'}</span><span>{entries[i].missing}</span></button>
            })}
          </div>}
          {drop&&restore&&<div className="full" style={{padding:10,borderRadius:6,background:'#edf6f6'}}>
            <p>Removed in the last variable edit · {restore.join(', ')}</p>
            <button id="variable-restore" type="button" onClick={e=>submit(e,true)}
              style={{marginTop:6,border:0,borderRadius:6,padding:'6px 10px'}}>Undo Deletion</button>
          </div>}
          {!cell&&!add&&<label className="full" style={properties||rename&&request.context?{display:'none'}:undefined}>{drop?'Variables · Shift or Ctrl / ⌘ to select more':'Variable'}
            <select id="variable-field" value={drop?marked:index} multiple={drop} style={drop?{height:135}:undefined}
              onChange={e=>{
                if(!drop)return choose(Number(e.target.value));
                const selected=Array.from(e.target.selectedOptions,o=>Number(o.value));
                setMarked(selected);
                choose(selected[0]??index);
              }}>
              {fields.map((f,i)=><option value={i} key={i}
                disabled={formatOnly&&!isNumeric(entries[i].format.kind)}>
                {f} · {typeNames[entries[i].format.kind]}
              </option>)}
            </select>
          </label>}
          {!properties&&!add&&!rename && (!drop||targets.length===1) && <p>{cell?'Key '+request.key+' · '+field+' · ':''}{typeNames[current.kind]} · {entries[index].missing} missing of {stats.rows.toLocaleString('en-US')}</p>}
          {(properties || rename || add) && <label className={rename?'full':''}>{rename?'New variable name':'Name'}
            <input id="variable-name" value={name} onChange={e=>setName(e.target.value)}/>
          </label>}
          {(properties || add) && <label>Type
            <select id="variable-type" value={format.kind} onChange={e=>type(e.target.value)}>
              {Object.entries(typeNames).map(([id,text])=>
                (!['unknown','bool'].includes(id) || (!add && current.kind===id)) &&
                <option value={id} key={id}>{text}</option>)}
            </select>
          </label>}
          {!add&&!!(linked.length||grouped.length||ids.length||associated.length)&&
            <div className="full variable-deps" data-variable-dependencies="">
              {grouped.map(f=><p key={f}>{f} · Time Editor · {periods.get(f).join(' / ')}</p>)}
              {!!associated.length&&<p>Highlight Association · {associated.join(', ')}</p>}
              {!!ids.length&&<p>Weights ID · {ids.join(', ')}</p>}
              {!!linked.length&&<p>{linked.map(w=>studyTitles[w.kind]+' · '+viewFields(w).join(' × ')).join('   |   ')}</p>}
              {!drop&&name!==field&&!blocked&&<p>Linked fields will follow the new name.</p>}
              {blocked&&<strong role="alert">{blocked}</strong>}
            </div>}

          {add&&<InsertPosition id="variable-position" fields={fields} position={position} choose={place}/>}
          {(add || cell) && <label className="full">{add?'Initial value':'Value'}
            <input id="variable-input" disabled={cell&&missing} value={input}
              onChange={e=>setInput(e.target.value)}/>
          </label>}
          {cell && <label className="full check"><input type="checkbox" id="variable-null" checked={missing}
            onChange={e=>setMissing(e.target.checked)}/>Undefined (missing)</label>}
          {drop && <>
            <div className="full" id="variable-remove-preview" style={{padding:9,background:'#fff4ed',borderRadius:6}}>
              <strong>{targets.length} selected · {targets.length*stats.rows} cells</strong>
              <p>{targets.join(', ')||'Choose a variable above.'}</p>
              {affectedAxes.length>0&&<p>Plot axes using {affectedAxes.join(', ')} will change.</p>}
            </div>
            {!!required&&<label className="full">Type {required} to confirm removal
              <input id="variable-confirm" autoComplete="off" value={confirm} onChange={e=>setConfirm(e.target.value)}/>
            </label>}
            <p>Use Undo table edit to restore the removed columns in this session.</p>
          </>}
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
          {converting&&<ConversionPreview result={result}/>}
          {!converting && !cell && !add && !rename && (!drop||targets.length===1) && preview!=null && <p>Current sample · {String(preview)}</p>}
          <p>{drop?'Removal affects all rows of this project layer. ':''}
            Save the project to keep changes. Source files and internal row keys stay unchanged.</p>
          {(error || (problem && !drop && name)) && <p role="alert">{error||problem}</p>}
        </fieldset>
        <div className="grid-column-actions">
          <button type="button" id="variable-cancel" disabled={busy} onClick={close}>{add||drop?'Close':'Cancel'}</button>
          <button type="submit" id="variable-apply" data-remove={drop} disabled={busy||!!problem||!!blocked||incomplete}>
            {busy?'Working…':drop?'Delete':add?'Add':rename?'OK':'Apply'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
