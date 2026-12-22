import React,{useEffect,useRef,useState} from 'react';
import {usePlotText} from './locale.jsx';
import {periodDelay,playbackStep,spaceTimeFiles,suggestedGroup} from './time20.mjs';
import {SpaceTime32} from './WeightsFile32.jsx';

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
.time20 .t20-end{margin-left:auto}
`;

function download(blob,name){
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function Editor({state,query,onSelect}){
  const {theme:{time,columns},name:layer,selectedSlots,hasAnalysis}=state;
  const [name,rename]=useState(''),[draft,setDraft]=useState([]);
  const [labels,setLabels]=useState(time?.labels||[]);
  const [left,select]=useState([]),[row,mark]=useState(0),[group,pick]=useState('');
  const [editing,editGroup]=useState('');
  const [filter,search]=useState('');
  const [busy,wait]=useState(false),[error,warn]=useState(''),[notice,info]=useState('');
  const [files,results]=useState();
  const groups=time?.groups||[];
  const used=new Set([...groups.filter(g=>g.name!==editing).flatMap(g=>g.fields),...draft]);
  const available=columns.filter(c=>!used.has(c) && c.toLowerCase().includes(filter.trim().toLowerCase()));
  const current=groups.find(g=>g.name===group);
  const canGroup=!busy && draft.length>=2 && draft.length===labels.length && name.trim();
  function add(fields){
    const next=fields.filter(f=>available.includes(f));
    if(!next.length)return;
    if(time && draft.length+next.length>time.labels.length){
      warn('Choose exactly one variable for each of the '+time.labels.length+' time periods.');
      return;
    }
    warn('');
    if(!name)rename(suggestedGroup(next[0]));
    const values=draft.concat(next);
    if(!time)setLabels(values.map((_,i)=>labels[i]??'time '+i));
    setDraft(values);select([]);mark(values.length-1);
  }
  function remove(){
    if(!draft[row])return;
    setDraft(draft.filter((_,i)=>i!==row));
    if(!time)setLabels(labels.filter((_,i)=>i!==row));
    mark(Math.max(0,row-1));
  }
  function move(d){
    const next=[...draft];
    [next[row+d],next[row]]=[next[row],next[row+d]];
    setDraft(next);mark(row+d);
  }
  function commitGroup(){
    const next={name:name.trim(),fields:draft};
    return define(editing?groups.map(g=>g.name===editing?next:g):[...groups,next],()=>{
      pick(next.name);editGroup('');setDraft([]);rename('');mark(0);select([]);
    });
  }
  async function define(nextGroups,after){
    wait(true);warn('');info('');
    try{
      const next=await query({model:'time_edit',edit:{action:'define',before:time,groups:nextGroups,
        labels:nextGroups.length?labels.map(v=>v.trim()):[]}});
      const afterTime=next.time;
      setLabels(afterTime?.labels||[]);
      results(null);
      after();
      info(nextGroups.length+' grouped variables · Save Project to keep your changes.');
    }catch(e){warn(e.message);}finally{wait(false);}
  }
  async function save(){
    wait(true);warn('');info('');
    try{
      const output=await spaceTimeFiles(query,time,selectedSlots,Boolean(hasAnalysis || state.activeWeights));
      results(output);
      download(output.csv,layer+' Space-Time.csv');
      info(output.total+' rows exported'+(output.gal?' · Download the matching GAL using Save Weights.':'.'));
    }catch(e){warn(e.message);}finally{wait(false);}
  }
  return <>
    <div className="t20-columns">
      <section>
        <details><summary>Ungrouped Variables</summary><p>Double-click a numeric variable, or select several and choose the arrow.</p></details>
        <input aria-label="Find ungrouped variables" type="search" value={filter} placeholder="Find variable"
          onChange={e=>{search(e.target.value);select([]);}}/>
        <select multiple size={8} aria-label="Ungrouped Variables" value={left}
          onChange={e=>select(Array.from(e.target.selectedOptions,o=>o.value))}
          onDoubleClick={e=>add([e.currentTarget.value])}
          onKeyDown={e=>{if(e.key==='Enter'||e.key==='ArrowRight'){e.preventDefault();add(left);}}}>
          {available.map(field=><option key={field}>{field}</option>)}
        </select>
        <small>{available.length} available</small>
      </section>
      <div>
        <button aria-label="Include variables" disabled={!left.length||busy} onClick={()=>add(left)}>&gt;</button>
        <button aria-label="Return variable" disabled={!draft.length||busy} onClick={remove}>&lt;</button>
      </div>
      <section>
        <details><summary>{editing?'Edit Group Details':'New Group Details'}</summary><p>Group fields in chronological order. All groups share the same time labels.</p></details>
        <label>Group name<input type="text" aria-label="Group name" value={name} onChange={e=>rename(e.target.value)}/></label>
        <small>{draft.length}{time?' / '+labels.length:''} variables to include</small>
        <div className="t20-list">
          <table><thead><tr><th>Time</th><th>Name</th></tr></thead>
            <tbody>{labels.map((label,i)=><tr key={i} aria-selected={row===i && Boolean(draft[i])}>
              <td><input aria-label={'Time '+i} value={label}
                onChange={e=>setLabels(labels.map((v,j)=>i===j?e.target.value:v))}/></td>
              <td><button disabled={!draft[i]} onClick={()=>mark(i)}>{draft[i]||'—'}</button></td>
            </tr>)}</tbody>
          </table>
        </div>
        <div className="t20-row">
          <button disabled={busy||!row} onClick={()=>move(-1)}>Move Up</button>
          <button disabled={busy||row>=draft.length-1} onClick={()=>move(1)}>Move Down</button>
          {time && <button disabled={busy||labels.join()===time.labels.join()} onClick={()=>define(groups,()=>{})}>Update Labels</button>}
        </div>
      </section>
      <div>
        <button aria-label={editing?'Update group':'Create group'} className="primary" disabled={!canGroup} onClick={commitGroup}>&gt;</button>
        <button aria-label="Ungroup variable" disabled={!current||busy||!!editing} onClick={()=>define(
          groups.filter(g=>g!==current),()=>{
            pick('');setDraft([]);rename('');mark(0);
          })}>&lt;</button>
      </div>
      <section>
        <details><summary>Grouped Variables</summary><p>Choose the left arrow to ungroup. This preserves all source fields.</p></details>
        <select size={7} aria-label="Grouped Variables" disabled={!!editing} value={group} onChange={e=>pick(e.target.value)}>
          {groups.map(g=><option key={g.name}>{g.name}</option>)}
        </select>
        {editing?<div className="t20-row">
          <button disabled={!canGroup} onClick={commitGroup}>Apply changes</button>
          <button disabled={busy} onClick={()=>{editGroup('');rename('');setDraft([]);mark(0);select([]);setLabels(time.labels)}}>Cancel</button>
        </div>:<button disabled={!current||busy||!!draft.length} onClick={()=>{
          editGroup(current.name);rename(current.name);setDraft(current.fields.slice());select([]);mark(0);
        }}>Edit group…</button>}
        {current && <div className="t20-list">
          {current.fields.map((f,i)=><p key={i}><b>{time.labels[i]}</b> · {f}</p>)}
        </div>}
      </section>
    </div>
    {error&&<div role="alert">{error}</div>}
    {time&&<SpaceTime32 key={JSON.stringify([time.labels,time.groups,state.activeWeights])}
      {...{time,busy,query,onSelect}} setBusy={wait} rows={state.rows}
      active={state.activeWeights||(hasAnalysis?'Analysis weights':'')}/>}
    <footer>
      <button disabled={!time||busy} onClick={save}>Save Space-Time Table/Weights</button>
      {files?.gal&&<button onClick={()=>download(files.gal,layer+' Space-Time.gal')}>Save Weights</button>}
      <output>{busy?'Working…':notice}</output>
    </footer>
  </>;
}

function Player({state,query}){
  const t=usePlotText();
  const time=state.theme.time;
  const [playing,play]=useState(false),[reverse,invert]=useState(false),[loop,repeat]=useState(true);
  const [speed,pace]=useState(33),[error,warn]=useState(''),[busy,wait]=useState(false);
  const length=time?.labels.length||0;
  const next=useRef();
  async function seek(index){
    if(index==null){play(false);return}
    if(busy||index===time.index)return;
    wait(true);warn('');
    try{await query({model:'time_edit',edit:{action:'seek',index}})}
    catch(e){play(false);warn(e.message)}
    finally{wait(false)}
  }
  function manual(i){play(false);seek(i)}
  function step(backwards,start=false){
    const {target}=playbackStep(time.index,length,backwards,loop,true);
    play(start);seek(target);
  }
  next.current=()=>{
    const {target,stop}=playbackStep(time.index,length,reverse,loop,false);
    if(stop)play(false);
    seek(target);
  };
  useEffect(()=>{
    if(!time){play(false);return}
    if(!playing||busy)return;
    const timer=setTimeout(()=>next.current(),periodDelay(speed));
    return ()=>clearTimeout(timer);
  },[playing,busy,time?.index,length,reverse,loop,speed]);
  if(!time)return <section className="t20-playback">{t('Create a grouped variable in Time → Time Editor to start playback.')}</section>;
  return <section className="t20-playback" data-playing={playing} data-delay={periodDelay(speed)}>
    <label className="t20-current">{t('Current time')}
      <select id="time-current" aria-label={t('Current time')} disabled={busy} value={time.index} onChange={e=>manual(+e.target.value)}>
        {time.labels.map((label,i)=><option key={i} value={i}>{label}</option>)}
      </select>
    </label>
    <input id="time-track" className="t20-track" type="range" aria-label={t('Time period')} aria-valuetext={time.labels[time.index]}
      min="0" max={length-1} value={time.index} disabled={busy} onChange={e=>manual(+e.target.value)}/>
    <div className="t20-row">
      <label><input id="time-loop" type="checkbox" checked={loop} onChange={()=>repeat(!loop)}/> {t('Loop')}</label>
      <label><input id="time-reverse" type="checkbox" checked={reverse} onChange={()=>invert(!reverse)}/> {t('Reverse')}</label>
      <button id="time-prev" aria-label={t('Previous period')} disabled={busy} onClick={()=>step(true)}>&lt;&lt;</button>
      <button id="time-play" className="primary" aria-label={t(playing?'Pause':'Play')} disabled={busy&&!playing}
        onClick={()=>playing?play(false):step(reverse,true)}>{playing?'||':'>'}</button>
      <button id="time-next" aria-label={t('Next period')} disabled={busy} onClick={()=>step(false)}>&gt;&gt;</button>
      <label>{t('Speed')}<input className="t20-speed" type="range" min="0" max="100" value={speed}
        aria-valuetext={periodDelay(speed)+' ms'} title={periodDelay(speed)+' ms'} onChange={e=>pace(+e.target.value)}/></label>
    </div>
    {error&&<div role="alert">{error}</div>}
  </section>;
}

export function Time20({kind,state,query,onClose,owner,send}){
  const t=usePlotText();
  const editing=kind==='timeEditor';
  return <div className="time20" data-study={kind} data-count={state.selectedSlots?.length||0} data-time-index={state.theme.time?.index}>
    <style>{style}</style>
    <div className="t20-row">
      <strong>{t(editing?'Time Editor':'Time Player')}</strong>
      <small>{state.name}</small>
      <button className="t20-end" onClick={onClose}>{t('Close')}</button>
    </div>
    {editing?<Editor key={state.epoch} {...{state,query}}
      onSelect={slots=>send({owner,phase:'select',mode:'replace',slots,base:state.rev})}/>:<Player key={state.epoch} {...{state,query}}/>}
  </div>;
}
