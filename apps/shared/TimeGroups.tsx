import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, SelectSlots, RunModel} from './types.ts';
import React,{useEffect,useRef,useState} from 'react';
import {usePlotText} from './locale.tsx';
import {TimeExport} from './TimeExport.tsx';
import {periodDelay,playbackStep,suggestedGroup} from './periods.ts';
import {readTimeGroups,maxXmlBytes} from './legacy-project.ts';
import {SpaceTimeWeights} from './WeightsFile.tsx';

type TimeGroupsState = {
  theme: {time: {groups: TimeGroupsGroupItem[]; labels: string[]; index: number}; columns: string[]};
  selectedSlots: number[];
  hasAnalysis: boolean;
  facet: string;
  activeWeights: string;
  rows: number;
  name: string;
  epoch: number | string;
  rev: number | string;
};

type TimeGroupsDialog =
  | {operation: 'load'; labels: string[]; groups: TimeGroupsGroupItem[]}
  | {operation: 'add'; label: string; fields: (string | null)[]}
  | {operation: 'remove'; index: number};

type TimeGroupsGroupItem = {
  fields: (string | null)[];
  name: string;
};

type TimeGroupsFilterItem = {
  fields: (string | null)[];
  name: string;
};

type TimeGroupsInput = HTMLInputElement;

type TimeGroupsNext = {
  time: {labels: string[]};
};


const style=`
.time20{height:100%;box-sizing:border-box;display:flex;flex-direction:column;overflow:auto;font:13px system-ui;
 color:#193f60;background:#f6f9fb;gap:12px;padding:14px;-webkit-app-region:no-drag;font-variant-numeric:tabular-nums}
.time20 *{box-sizing:border-box}
.time20 .t20-row,.time20 footer{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.time20 .t20-row strong{font-size:18px}
.time20 .t20-columns{display:grid;grid-template-columns:minmax(125px,1fr) 35px minmax(220px,1.45fr) 35px minmax(125px,1fr);
 flex:1;min-height:235px;gap:7px}
.time20 .t20-columns>div{display:flex;flex-direction:column;justify-content:center;gap:8px}
.time20 section{display:flex;flex-direction:column;gap:10px;border-radius:10px;padding:12px;
 background:white;border:1px solid #ccdae5;min-width:0;min-height:0}
.time20 summary{font-weight:650;cursor:pointer}
.time20 summary:after{content:' ?';color:#2d7780}
.time20 details p,.time20 small{font-size:12px;color:#597484}
.time20 button,.time20 input,.time20 select{border:1px solid #b8ccda;border-radius:5px;
 padding:5px 7px;background:white;color:#183e60;font:500 12px system-ui;min-width:0}
.time20 button{cursor:pointer}
.time20 button:hover{border-color:#04786f}
.time20 button:disabled{opacity:.48;cursor:default}
.time20 button.primary{color:white;background:#04786f;border:1px solid #04786f}
.time20 label{display:flex;align-items:center;gap:7px}
.time20 label>input[type=text]{flex:1}
.time20 select[size]{flex:1;padding:2px;min-height:76px}
.time20 select option{padding:4px 7px}
.time20 .t20-list{flex:1;overflow:auto;min-height:65px}
.time20 table{width:100%;border-collapse:collapse;font-size:12px}
.time20 th,.time20 td{padding:4px;text-align:left;white-space:nowrap;border-bottom:1px solid #e0e8ed}
.time20 td input{max-width:95px}
.time20 td button{text-align:left;width:100%;border:none}
.time20 tr[aria-selected=true] td,.time20 tr[aria-selected=true] button{background:#d4efec;color:#035e5e}
.time20 [role=alert]{color:#9c310a;background:#fff1e7;padding:8px 12px;border-radius:7px}
.time20 output{color:#05675f;font-size:13px}
.time20 .t20-playback{margin:auto;width:min(100%,536px);gap:14px;padding:12px}
.time20 .t20-playback select{font-size:16px;font-weight:600;border:0;background:transparent;color:inherit}
.time20 .t20-playback .t20-current,.time20 .t20-playback .t20-row{justify-content:center}
.time20 .t20-playback input[type=range]{padding:0;accent-color:#06847d}
.time20 .t20-playback .t20-track{width:56%;margin:auto}
.time20 .t20-playback label{gap:3px}
.time20 .t20-playback .t20-speed{width:84px}
.time20 .t20-playback button{min-width:35px;font-size:13px;padding:4px}
.time20 .t20-list{position:relative}
.time20 .t20-list tr{cursor:context-menu}
.time20 .t20-period-menu{display:grid;gap:3px;padding:4px}
.time20 .t20-period-menu button{text-align:left}
.time20 .t20-actions{flex-wrap:wrap;display:flex;gap:6px}
.time20 .t20-dialog{padding:14px;display:grid;gap:10px;overflow:auto;max-height:48vh;border:1px solid #98bbc8;border-radius:8px}
.time20 #time-export{flex:none}
.time20 .t20-dialog label{justify-content:space-between}
.time20 .t20-dialog select{min-width:170px;max-width:64%}
.time20 .t20-end{margin-left:auto}
`;

function Editor({state,query,onSelect}: { state: TimeGroupsState; query: RunModel; onSelect: SelectSlots }){
  const t=usePlotText();
  const [dialog,prompt]=useState<TimeGroupsDialog | null>(null),[menu,setMenu]=useState(false);
  const file=useRef<HTMLInputElement>(null);
  const {theme:{time,columns},hasAnalysis}=state;
  const [name,rename]=useState(''),[draft,setDraft]=useState<(string|null)[]>([]);
  const [labels,setLabels]=useState(time?.labels||[]);
  const [left,select]=useState<string[]>([]),[row,mark]=useState(0),[group,pick]=useState('');
  const [editing,editGroup]=useState('');
  const [filter,search]=useState('');
  const [busy,wait]=useState(false),[error,warn]=useState(''),[notice,info]=useState('');
  const [exporting,setExporting]=useState(state.facet==='postgis'?'postgis':false);
  const groups=time?.groups||[];
  const used=new Set([...groups.filter((g: TimeGroupsGroupItem)=>g.name!==editing).flatMap((g: TimeGroupsFilterItem)=>g.fields),...draft]);
  const available=columns.filter((c: string)=>!used.has(c) && c.toLowerCase().includes(filter.trim().toLowerCase()));
  const current=groups.find((g: TimeGroupsGroupItem)=>g.name===group);
  const count=draft.filter(Boolean).length;
  // null = unfinished draft, '' = a deliberate, persistable placeholder.
  const slots=labels.map((_: unknown,i: number)=>draft[i]??null);
  const filled=slots.filter((f)=>f!==null).length;
  const show=(f: string|null)=>f===''?t('<placeholder>'):f;
  const canGroup=!busy && count>0 && labels.length>=2 && filled===labels.length && name.trim();
  const changed=time&&JSON.stringify(labels)!==JSON.stringify(time.labels);
  function add(fields: string[]){
    const next=fields.filter((f)=>available.includes(f));
    if(!next.length)return;
    if(time && count+next.length>labels.length){
      warn(t('Choose exactly one variable for each period.'));
      return;
    }
    warn('');
    if(!name)rename(suggestedGroup(next[0]));
    // Prefer the selected slot if enough empty periods follow it.
    const values=slots.slice(),periods=labels.slice();
    let pos=values.slice(row).filter((f)=>!f).length>=next.length?row:0;
    for(const field of next){
      while(values[pos])pos++;
      if(pos===periods.length)periods.push(newLabel(periods));
      values[pos++]=field;
    }
    setLabels(periods);setDraft(values);select([]);mark(pos-1);
  }
  function newLabel(periods: string[]){
    let n=0;
    while(periods.includes('time '+n))n++;
    return 'time '+n;
  }
  function remove(){
    if(slots[row]==null)return;
    setDraft(slots.map((v,i: number)=>i===row?null:v));
  }
  function move(d: number){
    [slots[row+d],slots[row]]=[slots[row],slots[row+d]];
    setDraft(slots);mark(row+d);
  }
  function discard(){
    editGroup('');rename('');setDraft([]);mark(0);select([]);setLabels(time?.labels||[]);
    warn('');setMenu(false);
  }
  function ungroup(){
    const remaining=groups.filter((g)=>g!==current);
    return define(remaining,()=>{
      pick('');rename(current!.name);setDraft(current!.fields.slice());setLabels(labels);mark(0);select([]);
    });
  }
  function commitGroup(){
    const next={name:name.trim(),fields:slots};
    return define(editing?groups.map((g: TimeGroupsGroupItem)=>g.name===editing?next:g):[...groups,next],()=>{
      pick(next.name);editGroup('');setDraft([]);rename('');mark(0);select([]);
    });
  }
  async function define(nextGroups: TimeGroupsGroupItem[],after: () => void,periods=labels,change: LegacyRecord | null=null){
    wait(true);warn('');info('');
    try{
      const edit=change?{action:'period',before:time,change}:
        {action:'define',before:time,groups:nextGroups,labels:nextGroups.length?periods.map((v: string)=>v.trim()):[]};
      const next=await query({model:'time_edit',edit}) as TimeGroupsNext;
      const afterTime=next.time;
      setLabels(afterTime?.labels||[]);
      after();
      info(nextGroups.length+' '+t('grouped variables · Save Project to keep your changes.'));
    }catch(e){warn(t(errorMessage(e)));}finally{wait(false);}
  }
  const editingDefinition=busy||!!editing||!!count||!!dialog;
  const reset=()=>{prompt(null);select([]);mark(0);pick('');rename('');search('')};
  async function loadTime(input: TimeGroupsInput){
    const source=input.files![0];input.value='';
    if(!source)return;
    wait(true);warn('');info('');
    try{
      if(source.size>maxXmlBytes)throw Error('Use a classic XML project up to 2 MiB.');
      const incoming=readTimeGroups(await source.text());
      const missing=incoming.groups.flatMap(g=>g.fields).filter(f=>f&&!columns.includes(f));
      if(missing.length)throw Error(t('Choose existing numeric fields')+' · '+missing.slice(0,5).join(', '));
      prompt({operation:'load',...incoming});
    }catch(e){warn(t(errorMessage(e)))}finally{wait(false)}
  }
  function period(operation: 'add'|'remove'){
    setMenu(false);warn('');info('');
    if(!time){
      if(operation==='add'){
        setLabels([...labels,newLabel(labels)]);mark(labels.length);
      }else{
        setLabels(labels.filter((_: unknown,i: number)=>i!==row));
        setDraft(slots.filter((_: unknown,i: number)=>i!==row));mark(Math.max(0,row-1));
      }
      return;
    }
    prompt(operation==='remove' ? {operation,index:row} :
      {operation,label:newLabel(labels),fields:groups.map(()=>null)});
  }
  function confirm(){
    if(!dialog)return;
    if(dialog.operation==='load')return define(dialog.groups,reset,dialog.labels);
    return define(groups,()=>{
      prompt(null);select([]);info('');
      if(dialog.operation==='remove'){
        setDraft(count?slots.filter((_: unknown,i: number)=>i!==dialog.index):[]);
        mark(Math.max(0,dialog.index-1));
      }else mark(labels.length);
    },labels,dialog.operation==='remove'?{operation:'remove',index:dialog.index}:
      {operation:'add',label:dialog.label.trim(),fields:dialog.fields});
  }
  return <>
    <div className="t20-columns" inert={!!dialog||!!exporting}>
      <section>
        <details><summary>{t('Ungrouped Variables')}</summary><p>{t('Double-click a numeric variable, or select several and choose the arrow.')}</p></details>
        <input aria-label={t('Find ungrouped variables')} type="search" value={filter} placeholder={t('Find variable')}
          onChange={e=>{search(e.target.value);select([]);}}/>
        <select multiple size={8} aria-label={t('Ungrouped Variables')} value={left}
          onChange={e=>select(Array.from(e.target.selectedOptions,o=>o.value))}
          onDoubleClick={e=>add([e.currentTarget.value])}
          onKeyDown={e=>{if(e.key==='Enter'||e.key==='ArrowRight'){e.preventDefault();add(left);}}}>
          {available.map((field: string)=><option key={field}>{field}</option>)}
        </select>
        <small>{available.length} {t('available')}</small>
      </section>
      <div>
        <button aria-label={t('Include variables')} disabled={!left.length||busy||!!time&&count+left.length>labels.length} onClick={()=>add(left)}>&gt;</button>
        <button aria-label={t('Return variable')} disabled={slots[row]==null||busy} onClick={remove}>&lt;</button>
      </div>
      <section>
        <details><summary>{t(editing?'Edit Group Details':'New Group Details')}</summary><p>{t('Group fields in chronological order. All groups share the same time labels.')}</p></details>
        <label>{t('Group name')}<input id="time-group-name" type="text" aria-label={t('Group name')} value={name} onChange={e=>rename(e.target.value)}/></label>
        <small data-included={filled}>{t('Numeric')} · {filled} / {labels.length} {t('variables to include')}</small>
        <div className="t20-list" onContextMenu={e=>{
          if(busy||dialog||editing||changed)return;
          e.preventDefault();
          const slot=(e.target as HTMLInputElement).closest<HTMLElement>('[data-time-row]');
          if(slot)mark(Number(slot.dataset.timeRow));
          setMenu(true);
        }} onKeyDown={e=>{if(e.key==='Escape')setMenu(false)}}>
          {menu&&<div role="menu" className="t20-period-menu">
            <button role="menuitem" id="time-add" onClick={()=>period('add')}>{t('Add Time')}</button>
            <button role="menuitem" id="time-remove" disabled={labels.length<=(time?2:0)} onClick={()=>period('remove')}>{t('Remove Time')} · {labels[row]}</button>
          </div>}
          <table><thead><tr><th>{t('Time')}</th><th>{t('Name')}</th></tr></thead>
            <tbody>{labels.map((label: string,i: number)=><tr key={i} data-time-row={i} aria-selected={row===i} onClick={()=>{mark(i);setMenu(false)}}>
              <td><input aria-label={t('Time')+' '+i} onDoubleClick={e=>(e.target as HTMLInputElement).select()} value={label}
                onChange={e=>setLabels(labels.map((v: string,j: number)=>i===j?e.target.value:v))}/></td>
              <td><button data-slot={slots[i]??''} data-placeholder={slots[i]===''} onClick={()=>mark(i)}>{show(slots[i])??t('Empty period')}</button></td>
            </tr>)}</tbody>
          </table>
        </div>
        <div className="t20-row">
          <button id="time-up" disabled={busy||!row} onClick={()=>move(-1)}>{t('Move Up')}</button>
          <button id="time-down" disabled={busy||row>=labels.length-1} onClick={()=>move(1)}>{t('Move Down')}</button>
          {!editing&&<button id="time-menu" aria-expanded={menu} disabled={busy||!!dialog||!!changed} onClick={()=>setMenu(!menu)}>{t('Edit periods')}</button>}
          {!editing&&(draft.length>0||!time&&labels.length>0)&&<button id="time-discard" disabled={busy} onClick={discard}>{t('Discard draft')}</button>}
          {time && <button disabled={busy||!changed} onClick={()=>define(groups,()=>{})}>{t('Update Labels')}</button>}
        </div>
      </section>
      <div>
        <button id="time-create" title={filled<labels.length?t('Fill the empty periods before creating the group.'):undefined} aria-label={t(editing?'Update group':'Create group')} className="primary" disabled={!canGroup} onClick={commitGroup}>&gt;</button>
        <button id="time-ungroup" aria-label={t('Ungroup variable')} disabled={!current||busy||!!editing||!!count||!!changed} onClick={ungroup}>&lt;</button>
      </div>
      <section>
        <details><summary>{t('Grouped Variables')}</summary><p>{t('Choose the left arrow to ungroup. This preserves all source fields.')}</p></details>
        <input type="file" ref={file} id="time-source" hidden accept=".gda,.xml" onChange={e=>loadTime(e.target)}/>
        <button id="time-load" title={t('Load time definition from project file.')} disabled={editingDefinition}
          onClick={()=>file.current?.click()}>{t('Load time definition…')}</button>
        <select size={7} aria-label={t('Grouped Variables')} disabled={!!editing} value={group} onChange={e=>pick(e.target.value)}>
          {groups.map((g: TimeGroupsGroupItem)=><option key={g.name}>{g.name}</option>)}
        </select>
        {editing?<div className="t20-row">
          <button disabled={!canGroup} onClick={commitGroup}>{t('Apply changes')}</button>
          <button disabled={busy} onClick={discard}>{t('Cancel')}</button>
        </div>:<button disabled={!current||busy||!!count} onClick={()=>{
          editGroup(current!.name);rename(current!.name);setDraft(current!.fields.slice());select([]);mark(0);
        }}>{t('Edit group…')}</button>}
        {current && <div className="t20-list">
          {current!.fields.map((f,i: number)=><p key={i}><b>{time.labels[i]}</b> · {show(f)}</p>)}
        </div>}
      </section>
    </div>
    {dialog&&<div className="t20-dialog" role="dialog" aria-label={t('Time definition')} onKeyDown={e=>{if(e.key==='Escape'&&!busy)prompt(null)}}>
      {dialog.operation==='load'?<>
        <strong>{t(time?'Replace time groups':'Use these time groups')} · {dialog.labels.join(' / ')}</strong>
        {dialog.groups.map((g: TimeGroupsGroupItem,i: number)=><div key={i}><b>{g.name}</b> · {g.fields.map(show).join(' / ')}</div>)}
      </>:dialog.operation==='remove'?<strong>{t('Remove Time')} · {labels[dialog.index]}</strong>:<>
        <label>{t('Time label')}<input type="text" id="time-new-label" value={dialog.label}
          onChange={e=>prompt({...dialog,label:e.target.value})}/></label>
        {groups.map(({name}: { name: string },i: number)=><label key={name}>{name}<select data-add-field={i} value={dialog.fields[i]===null?'':dialog.fields[i]||' '}
          onChange={e=>prompt({...dialog,fields:dialog.fields.map((v,j: number)=>j===i?(e.target.value===''?null:e.target.value.trim()):v)})}>
          <option value="">{t('Choose a variable')}</option>
          <option value=" ">{t('<placeholder>')}</option>
          {columns.filter((f: string)=>!used.has(f)).map((f: string)=><option key={f} disabled={dialog.fields.includes(f)&&dialog.fields[i]!==f}>{f}</option>)}
        </select></label>)}
        <div className="t20-actions">
          <button id="time-blanks" disabled={!dialog.fields.includes(null)}
            onClick={()=>prompt({...dialog,fields:dialog.fields.map((f)=>f??'')})}>{t('Use placeholders')}</button>
          <small>{t('Empty periods have no values. Choose a variable later in Edit group.')}</small>
        </div>
      </>}
      <small>{t('Original columns will be kept.')}</small>
      <div className="t20-actions">
        <button id="time-apply" className="primary" onClick={confirm} disabled={busy||dialog.operation==='add'&&(!dialog.label.trim()||dialog.fields.includes(null))}>{t('OK')}</button>
        <button onClick={()=>{prompt(null);warn('')}} disabled={busy}>{t('Cancel')}</button>
      </div>
    </div>}
    {error&&<div role="alert">{error}</div>}
    {exporting&&time&&<TimeExport initial={exporting} {...{state,query}} close={()=>setExporting(false)}/>}
    {!dialog&&!exporting&&time&&<SpaceTimeWeights key={JSON.stringify([time.labels,time.groups,state.activeWeights])}
      {...{time,busy,query,onSelect}} setBusy={wait} rows={state.rows}
      active={state.activeWeights||(hasAnalysis?'Analysis weights':'')}/>}
    {!exporting&&<footer>
      <button id="time-export-open" disabled={!time||busy||!!dialog} onClick={()=>{setMenu(false);setExporting(true)}}>{t('Save Space-Time Table/Weights')}</button>
      <output>{busy?t('Working…'):notice}</output>
    </footer>}
  </>;
}

function Player({state,query}: { state: TimeGroupsState; query: RunModel }){
  const t=usePlotText();
  const time=state.theme.time;
  const [playing,play]=useState(false),[reverse,invert]=useState(false),[loop,repeat]=useState(true);
  const [speed,pace]=useState(33),[error,warn]=useState(''),[busy,wait]=useState(false);
  const length=time?.labels.length||0;
  const next=useRef<() => void>(undefined);
  async function seek(index: number){
    if(index==null){play(false);return}
    if(busy||index===time.index)return;
    wait(true);warn('');
    try{await query({model:'time_edit',edit:{action:'seek',index}})}
    catch(e){play(false);warn(t(errorMessage(e)))}
    finally{wait(false)}
  }
  function manual(i: number){play(false);seek(i)}
  function step(backwards: boolean,start=false){
    const {target}=playbackStep(time.index,length,backwards,loop,true);
    play(start);if(target!==null)seek(target);
  }
  next.current=()=>{
    const {target,stop}=playbackStep(time.index,length,reverse,loop,false);
    if(stop)play(false);
    if(target!==null)seek(target);
  };
  useEffect(()=>{
    if(!time){play(false);return}
    if(!playing||busy)return;
    const timer=setTimeout(()=>next.current!(),periodDelay(speed));
    return ()=>clearTimeout(timer);
  },[playing,busy,time?.index,length,reverse,loop,speed]);
  if(!time)return <section className="t20-playback">{t('Create a grouped variable in Time → Time Editor to start playback.')}</section>;
  return <section className="t20-playback" tabIndex={-1} onKeyDown={event=>{
    if(event.altKey||event.shiftKey||event.ctrlKey===event.metaKey||!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();
    event.stopPropagation();
    if(!busy)step(event.key==='ArrowLeft');
  }} data-playing={playing} data-delay={periodDelay(speed)}>
    <label className="t20-current">{t('Current time')}
      <select id="time-current" aria-label={t('Current time')} disabled={busy} value={time.index} onChange={e=>manual(+e.target.value)}>
        {time.labels.map((label: string,i: number)=><option key={i} value={i}>{label}</option>)}
      </select>
    </label>
    {time.groups.some((g: TimeGroupsGroupItem)=>!g.fields[time.index])&&<small role="status">{t('No variable for this period')} · {time.groups.filter((g: TimeGroupsGroupItem)=>!g.fields[time.index]).map((g: TimeGroupsFilterItem)=>g.name).join(', ')}</small>}
    <input id="time-track" className="t20-track" type="range" aria-label={t('Time period')} aria-valuetext={time.labels[time.index]}
      min="0" max={length-1} value={time.index} disabled={busy} onChange={e=>manual(+e.target.value)}/>
    <div className="t20-row">
      <label><input id="time-loop" type="checkbox" checked={loop} onChange={()=>repeat(!loop)}/> {t('Loop')}</label>
      <label><input id="time-reverse" type="checkbox" checked={reverse} onChange={()=>invert(!reverse)}/> {t('Reverse')}</label>
      <button id="time-prev" aria-keyshortcuts="Meta+ArrowLeft Control+ArrowLeft" aria-label={t('Previous period')} disabled={busy} onClick={()=>step(true)}>&lt;&lt;</button>
      <button id="time-play" className="primary" aria-label={t(playing?'Pause':'Play')} disabled={busy&&!playing}
        onClick={()=>playing?play(false):step(reverse,true)}>{playing?'||':'>'}</button>
      <button id="time-next" aria-keyshortcuts="Meta+ArrowRight Control+ArrowRight" aria-label={t('Next period')} disabled={busy} onClick={()=>step(false)}>&gt;&gt;</button>
      <label>{t('Speed')}<input className="t20-speed" type="range" min="0" max="100" value={speed}
        aria-valuetext={periodDelay(speed)+' ms'} title={periodDelay(speed)+' ms'} onChange={e=>pace(+e.target.value)}/></label>
    </div>
    {error&&<div role="alert">{error}</div>}
  </section>;
}

export function TimeGroups({kind,state,query,onClose,owner,send}: {
  kind: string;
  state: TimeGroupsState;
  query: RunModel;
  onClose: () => void;
  owner: number;
  send: (value: LegacyRecord) => void;
}){
  const t=usePlotText();
  const editing=kind==='timeEditor';
  return <div className="time20" data-study={kind} data-count={state.selectedSlots?.length||0} data-time-index={state.theme.time?.index}>
    <style>{style}</style>
    <div className="t20-row" data-window-header="">
      <strong>{t(editing?'Time Editor':'Time Player')}</strong>
      <small>{state.name}</small>
      <button className="t20-end" onClick={onClose}>{t('Close')}</button>
    </div>
    {editing?<Editor key={state.epoch} {...{state,query}}
      onSelect={slots=>send({owner,phase:'select',mode:'replace',slots,base:state.rev})}/>:<Player key={state.epoch} {...{state,query}}/>}
  </div>;
}
