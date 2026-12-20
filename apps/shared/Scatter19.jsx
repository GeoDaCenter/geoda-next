import React,{useState,useEffect,useMemo,useRef} from 'react';
import {Variables40} from './Variables40.jsx';
import {Plot,style} from './Explore.jsx';
import {groupOf,groupedFields} from './time20.mjs';

const initial = {syncX:false,syncY:true,timeScale:false,fixed:true,regimes:true,statistics:true,origin:true,status:true,
  linear:true,lowess:false,standard:false,shape:'rectangle',
  digits:3,axisDigits:1,line:'#7d328e',point:'#427bc6',background:'#ffffff',
  span:.2,iterations:5,delta:.02};
const red='#c63038', blue='#154fbd';
const namesOf={fixed:'Fixed Aspect Ratio Mode',regimes:'Regimes Regression',
  statistics:'Statistics',origin:'Axes Through Origin',status:'Status Bar',
  linear:'Show Linear Smoother',lowess:'Show LOWESS Smoother',standard:'Standardized Data'};

function Options({v,change,close,action,count}) {
  const toggle=id=><label key={id}><input type="checkbox" checked={v[id]} onChange={e=>change(id,e.target.checked)}/>{namesOf[id]}</label>;
  const number=(id,label,min,max,step=1)=><label key={id}>{label}
    <input aria-label={label} type="number" value={v[id]} min={min} max={max} step={step}
      onChange={e=>{if(e.target.value && e.target.validity.valid) change(id,+e.target.value);}}/></label>;
  return <div className="s19-options" aria-label="Scatter Plot Options" role="dialog">
    <header><b>Scatter Plot Options</b><button onClick={close}>Done</button></header>
    <fieldset><legend>Selection Shape</legend>
      {['rectangle','circle','line'].map(s=><button key={s} aria-pressed={v.shape===s}
        onClick={()=>change('shape',s)}>{s[0].toUpperCase()+s.slice(1)}</button>)}
    </fieldset>
    <fieldset><legend>Data</legend>{toggle('standard')}</fieldset>
    <fieldset><legend>Smoother</legend>{toggle('linear')}{toggle('lowess')}
      <details><summary>Edit LOWESS Parameters</summary>
        {number('span','Bandwidth',.01,1,.01)}
        {number('iterations','Iterations',0,10)}
        {number('delta','Delta Factor',.01,1,.01)}
      </details>
    </fieldset>
    <fieldset><legend>View</legend>{number('digits','Set Display Precision',0,10)}
      {number('axisDigits','Set Display Precision on Axes',0,8)}
      {['fixed','regimes','statistics','origin','status'].map(toggle)}
    </fieldset>
    <fieldset><legend>Color</legend>
      {Object.entries({line:'Regression Line',point:'Point',background:'Background'}).map(([id,label])=>
        <label key={id}>{label} Color<input type="color" value={v[id]} onChange={e=>change(id,e.target.value)}/></label>)}
    </fieldset>
    <footer><button onClick={()=>action('selection')} disabled={!count}>Save Selection</button>
      <button onClick={()=>action('copy')}>Copy Image to Clipboard</button>
      <button onClick={()=>action('export')}>Save Image As…</button></footer>
  </div>;
}

function regimes(fit,v){
  return [['All',v.line,fit?.full,fit?.n],...(v.regimes?[
    ['Selected',red,fit?.selected,fit?.marked],['Unselected',blue,fit?.other,fit?fit.n-fit.marked:null]
  ]:[])];
}
function regression(fit,v) {
  return (ctx,{x,y,w,h,dx,dy})=>{
    if(!fit || !v.linear) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x,y,w,h);
    ctx.clip();
    for(const [key,color,model,n] of regimes(fit,v)){
      if(!model || (key!=='All' && n===fit.n))continue;
      const Y=a=>y+h*(dy[1]-model.intercept.value-a*model.slope.value)/(dy[1]-dy[0]);
      ctx.beginPath();
      ctx.moveTo(x,Y(dx[0]));
      ctx.lineTo(x+w,Y(dx[1]));
      ctx.strokeStyle=color;
      ctx.lineWidth=2;
      ctx.stroke();
    }
    ctx.restore();
  };
}

function Statistics({fit,v}) {
  const fmt=(x,n=v.digits)=>Number.isFinite(x)?x.toFixed(n):'—';
  const chow=fit?.chow;
  return <div className="s19-stats">
    <table aria-label="Scatter regression statistics">
      <thead><tr>{['Sample','Obs','R²','Const a','Std err a','t stat a','p value a','Slope b','Std err b','t stat b','p value b'].map(t=><th key={t}>{t}</th>)}</tr></thead>
      <tbody>{regimes(fit,v).map(([label,color,m,n])=>
        <tr key={label} data-regime={label} style={{color}}><th>{label}</th><td>{n??'—'}</td><td>{fmt(m?.r2)}</td>
          {['intercept','slope'].flatMap(k=>['value','se','t','p'].map(prop=>
            <td key={k+prop}>{fmt(m?.[k][prop])}</td>))}
        </tr>)}</tbody>
    </table>
    {v.regimes && <div data-chow="">{chow?
      'Chow test · F(2, '+chow.df+') = '+fmt(chow.f,Math.max(4,v.digits))+' · p = '+fmt(chow.p,Math.max(4,v.digits)):
      'Chow test · Select two estimable groups to compare regressions.'}</div>}
  </div>;
}

export function Scatter19({view,record,data,time,selected,onSelect,onPreview,onCancel,onClose,run,onStatistics}){
  const fields=useMemo(()=>Object.keys(data.columns),[data.columns]);
  const restored=view?.fields.every(f=>fields.includes(f));
  const [sources,setNames]=useState(()=>restored?view.fields:Array.from(new Set([data.x,data.y,...fields].filter(x=>fields.includes(x)))).slice(0,2));
  const [v,set]=useState(()=>({...initial,...view?.options})), [menu,show]=useState(false);
  const names=useMemo(()=>sources.map((field,i)=>{
    const group=groupOf(time,field);
    return group&&(i?v.syncY:v.syncX)?group.fields[time.index]:field;
  }),[sources,time,v.syncX,v.syncY]);
  const [picker,pick]=useState(restored?'':'initial');
  useEffect(()=>{
    if(names.length===2 && picker!=='initial')record?.(names,v);
  },[names,v,picker]);
  const periods=groupedFields(fields,time).map(([key])=>groupOf(time,key)?.name||key);
  function axis(i,value) {
    const group=time?.groups.find(g=>g.name===value);
    const source=group?.fields[time.index]||value;
    if(!group&&groupOf(time,value))change(i?'syncY':'syncX',false);
    setNames(names.map((n,j)=>j===i?source:n));
  }
  function follow(i,enabled){
    setNames(names);
    change(i?'syncY':'syncX',enabled);
  }
  const hasPeriods=names.some(f=>groupOf(time,f));
  const timeLimits=useMemo(()=>{
    if(!v.timeScale||v.standard||!hasPeriods)return null;
    return names.map(f=>{
      let min=Infinity,max=-Infinity;
      for(const col of groupOf(time,f)?.fields||[f])for(const n of data.columns[col]||[]){
        if(Number.isFinite(n)){min=Math.min(min,n);max=Math.max(max,n)}
      }
      return Number.isFinite(min)?[min,max]:null;
    });
  },[names,data.columns,time,v.timeScale,v.standard,hasPeriods]);
  const [computed,update]=useState(null), [smooth,curve]=useState(null),[error,warn]=useState('');
  const queue=useRef(Promise.resolve()), submit=useRef(run), exportPlot=useRef(null);
  submit.current=run;
  const ready=names.length===2;
  const key=JSON.stringify([names,v.standard]);
  const smoothKey=JSON.stringify([names,v.span,v.iterations,v.delta]);
  const fit=computed?.key===key?computed.fit:null;
  const values=smooth?.key===smoothKey?smooth.values:null;
  // Serialize on the view's IPC channel. Pending brushes are coalesced.
  // A new regime fit updates only the overlay, preserving the moving brush.
  useEffect(()=>{
    if(!ready) return;
    let stale=false;
    queue.current=queue.current.then(async()=>{
      if(stale)return;
      const next=await submit.current({model:'scatter',x:names,options:{standard:v.standard,selected:Array.from(selected)}});
      if(!stale){
        update({key,fit:next});
        warn('');
        onStatistics?.(next);
      }
    }).catch(e=>{if(!stale)warn(e.message);});
    return ()=>{stale=true;};
  },[key,ready,selected]);
  useEffect(()=>{
    if(!ready||!v.lowess||values)return;
    let stale=false;
    queue.current=queue.current.then(async()=>{
      if(stale)return;
      const next=await submit.current({model:'lowess',x:names,span:v.span,iterations:v.iterations,delta:v.delta});
      if(!stale)curve({key:smoothKey,values:next});
    }).catch(e=>{if(!stale){set(old=>({...old,lowess:false}));warn(e.message);}});
    return ()=>{stale=true;};
  },[smoothKey,ready,v.lowess,values]);
  const [mx,my,sx,sy]=fit?.scale||[0,0,1,1];
  const options=useMemo(()=>{
    if(!ready)return null;
    const translate=(a,m,s)=>a.map(x=>Number.isFinite(x)?(x-m)/s:null);
    const columns=v.standard?{
      [names[0]]:translate(data.columns[names[0]],mx,sx),
      [names[1]]:translate(data.columns[names[1]],my,sy)
    }:data.columns;
    return {kind:'SCATTER',contextMenu:true,columns,names,timeLimits,shape:v.shape,standard:v.standard,
      curve:v.lowess&&values?translate(values,my,sy):[],point:v.point,origin:v.origin,fixed:v.fixed,axisDigits:v.axisDigits};
  },[ready,names,data.columns,mx,my,sx,sy,v.standard,v.lowess,values,v.point,v.origin,v.fixed,v.axisDigits,v.shape,timeLimits]);
  function change(id,value){set(old=>({...old,[id]:value}));}
  async function action(cmd){
    show(false);
    warn('');
    try{
      if(cmd==='selection'){
        queue.current=queue.current.then(()=>submit.current({model:'plot_selection'})).catch(e=>warn(e.message));
        return;
      }
      const png=exportPlot.current(v.background);
      if(cmd==='copy'){
        if(!navigator.clipboard?.write||!window.ClipboardItem)throw Error('Clipboard unavailable. Use Save Image As.');
        await navigator.clipboard.write([new ClipboardItem({'image/png':png})]);
      }else{
        const a=document.createElement('a');
        a.download='Scatter Plot - '+names.join(' - ')+'.png';
        a.href=URL.createObjectURL(await png);
        a.click();
        setTimeout(()=>URL.revokeObjectURL(a.href),1500);
      }
    }catch(e){warn(e.message);}
  }
  if(!ready)return <div role="status" className="xp-empty">Choose a data set with two numeric columns. <button onClick={onClose}>Close</button></div>;
  return <section className="xp-root s19" data-time-limits={timeLimits?JSON.stringify(timeLimits):undefined} data-curve={v.lowess&&values?values.length:0}
    data-standard={v.standard} data-shape={v.shape} onKeyDown={e=>{if(e.key==='Escape'&&menu){e.stopPropagation();show(false);}}}
    onContextMenu={e=>{e.preventDefault();show(true);}}>
    <style>{style+css}</style>
    {picker&&<div className="m20"><Variables40 kind="SCATTER" data={data} columns={fields} initial={names} time={time}
      apply={next=>{
        setNames(next);
        if(time)set(old=>({...old,
          syncX:old.syncX&&(!groupOf(time,next[0])||groupOf(time,next[0]).fields[time.index]===next[0]),
          syncY:old.syncY&&(!groupOf(time,next[1])||groupOf(time,next[1]).fields[time.index]===next[1])}));
        pick('');
      }} cancel={()=>picker==='initial'?onClose():pick('')}/></div>}
    <header className="xp-row"><b className="xp-title">Scatter Plot</b>
      <button type="button" aria-label="Variable Settings" title="Variable Settings" onClick={()=>pick('edit')}>Variables…</button>
      {names.map((name,i)=>{
        const group=groupOf(time,name),title=i?'Y':'X';
        return <React.Fragment key={i}>
          <label>{title}
            <select aria-label={'Scatter Plot '+title} value={group?.name||name} onChange={e=>axis(i,e.target.value)}>
              {periods.map(n=><option key={n}>{n}</option>)}
            </select>
          </label>
          {group && <label>Time
            <select aria-label={'Scatter Plot '+title+' Time'} value={name} onChange={e=>axis(i,e.target.value)}>
              {group.fields.map((f,j)=><option key={f} value={f}>{time.labels[j]}</option>)}
            </select>
          </label>}
        </React.Fragment>;
      })}
      <button aria-label="Swap X and Y" onClick={()=>{setNames([...names].reverse());set(old=>({...old,syncX:old.syncY,syncY:old.syncX}))}}>⇄</button>
      <span className="xp-count">{selected.length} / {data.keys.length} selected</span>
      <button aria-expanded={menu} onClick={()=>show(!menu)}>Options</button>
      <button onClick={onClose}>Close</button>
    </header>
    {hasPeriods&&<div className="xp-row" data-time-options="">
      <b>Time Variable Options</b>
      {names.map((name,i)=>groupOf(time,name)&&<label key={i}>
        <input type="checkbox" checked={i?v.syncY:v.syncX} onChange={e=>follow(i,e.target.checked)}/>
        Synchronize {i?'Y':'X'} with Time Player</label>)}
      <label title={v.standard?'Use original data for a common scale':undefined}>
        <input type="checkbox" disabled={v.standard} checked={!v.standard&&v.timeScale}
          onChange={e=>change('timeScale',e.target.checked)}/>Fixed scale over time</label>
    </div>}
    {menu&&<Options v={v} change={change} close={()=>show(false)} action={action} count={selected.length}/>}
    {error&&<div role="alert">{error}</div>}
    {fit&&fit.n>0&&!fit.full&&<div role="status">Regression unavailable for constant X or fewer than two complete pairs.</div>}
    <div className="s19-graph" style={{'--paper':v.background}} data-status={v.status} onPointerDown={()=>show(false)}>
      {fit?<Plot options={options} data={{columns:options.columns,keys:data.keys}} probe={!!onStatistics}
        selected={selected} onSelect={onSelect} onPreview={onPreview} onCancel={onCancel}
        exportPlot={exportPlot} overlay={regression(fit,v)}/>:<div className="xp-empty">{error?'Adjust the variables or Data options.':'Fitting…'}</div>}
    </div>
    {v.statistics&&<Statistics fit={fit} v={v}/>}
  </section>;
}
const css=`
.s19{position:relative;overflow:auto}
.s19 .s19-graph{display:flex;flex:1;min-height:185px;flex-direction:column}
.s19 .xp-area{background:var(--paper)}
.s19 [data-status=false] .xp-caption{display:none}
.s19 .s19-stats{overflow:auto;font-size:11px;border-top:1px solid #d5e0e8;padding:6px 12px 10px;flex:none}
.s19 table{width:100%;border-collapse:collapse;text-align:right;font-variant-numeric:tabular-nums}
.s19 td,.s19 th{white-space:nowrap;padding:2px 4px;background:none;color:inherit;text-align:right}
.s19 th:first-child{text-align:left}
.s19 [data-chow]{margin-top:6px;color:#325471}
.s19 [role=alert],.s19 [role=status]{padding:6px 14px;color:#933d10}
.s19 .s19-options{position:absolute;right:10px;top:46px;width:272px;max-height:calc(100% - 56px);overflow:auto;background:white;z-index:9;border:1px solid #bfd1df;border-radius:10px;box-shadow:0 8px 24px #143b5926;padding:0 12px 12px;font-size:12px}
.s19 .s19-options header{position:sticky;top:0;display:flex;align-items:center;justify-content:space-between;background:white;padding:8px 0}
.s19 .s19-options label{width:100%;padding:3px 0}
.s19 fieldset{border:0;border-top:1px solid #dce6ed;padding:6px 0;margin-bottom:7px}
.s19 legend{font-weight:600;padding-right:8px;color:#00796f}
.s19 summary{cursor:pointer;padding:4px}
.s19 input{accent-color:#00796f}
.s19 input[type=number],.s19 input[type=color]{margin-left:auto;width:58px;border:1px solid #b6cbd7;border-radius:3px}
.s19 .s19-options button{max-width:none;margin:2px}
`;
