import React,{useEffect,useMemo,useRef,useState} from 'react';
import {randomSeed128} from './preferences128.mjs';
import {useSeed128} from './Preferences128.jsx';
import {Rates132} from './Rates132.jsx';
import {Periods76} from './Periods76.jsx';
import {Boundary72,Interpret72} from './Interpret72.jsx';
import {Inference34} from './Inference34.jsx';
import {Plot,style} from './Explore.jsx';
import {Moran24,initial24,Serial24} from './Moran24.jsx';
import {groupOf} from './time20.mjs';
import commands from './commands.json';

const defaults={linear:true,lowess:false,span:.2,iterations:5,delta:.02,origin:true,fixed:true,
  regimes:false,dynamic:true,shape:'rectangle',digits:4,axisDigits:1};
const format=(n,d=4)=>Number.isFinite(n)?n.toFixed(d):'—';
const palette={full:'#593681',selected:'#b52939',other:'#205ba9'};
const description={full:'All',selected:'Selected',other:'Unselected'};
const quad=['','High–High','Low–Low','Low–High','High–Low'];
const modes=e=>e.shiftKey?'add':e.altKey?'subtract':e.metaKey||e.ctrlKey?'toggle':'replace';
const mainLabels=(kind,fields)=>{
  const x=kind==='moranDiff'?fields.join(' − '):kind==='moranEB'?'EB · '+fields.join(' / '):fields[0];
  return [x,'Lagged '+(kind==='moranBi'?fields[1]:x)];
};
function Panel({panel,fit,axis,settings,data,probe,exportPlot,selected,onSelect,onPreview,onCancel}){
  const {fixed,axisDigits,origin,shape,linear,digits}=settings;
  const color=palette[panel];
  const options=useMemo(()=>fit&&({
    columns:{[axis[0]]:fit.z,[axis[1]]:fit.lag},kind:'SCATTER',standard:true,contextMenu:true,
    fixed,axisDigits,origin,shape,names:axis,curve:fit.curve,point:panel==='full'?'#367ab6':color,
  }),[fit,axis,shape,fixed,axisDigits,origin,panel,color]);
  function line(ctx,{x,y,w,h,dx,dy}){
    if(!linear)return;
    const Y=t=>y+h*(dy[1]-fit.intercept-t*fit.i)/(dy[1]-dy[0]);
    ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
    ctx.beginPath();ctx.moveTo(x,Y(dx[0]));ctx.lineTo(x+w,Y(dx[1]));
    ctx.lineWidth=2;ctx.strokeStyle=color;ctx.stroke();ctx.restore();
  }
  return <div className="mor-panel" data-moran-panel={panel}>
    <header style={{color}}>
      <span>{description[panel]} {fit&&'· '+fit.n}</span>
      <strong data-moran-i={fit?.i}>{panel!=='full'&&!settings.dynamic?'Slope':'Moran’s I'} = {format(fit?.i,digits)}</strong>
    </header>
    {fit?<Plot data={{keys:data.keys,columns:options.columns}} {...{options,probe,exportPlot,onSelect,onPreview,onCancel,selected}} overlay={line}/>:
      <div className="xp-empty">Select at least two distinct values with neighbors in this subset.</div>}
  </div>;
}

function Reference({observed,random}){
  const graph=useMemo(()=>{
    const bins=random.permutations<=10?10:random.permutations<=100?20:random.permutations<=1000?
      Math.floor((random.permutations+1)/4):300;
    let lo=-1,hi=1;
    for(const x of random.values){lo=Math.min(x,lo);hi=Math.max(x,hi)}
    lo=Math.min(lo,observed);hi=Math.max(hi,observed);
    const counts=Array(bins).fill(0);
    const bucket=x=>Math.max(0,Math.min(bins-1,Math.floor((x-lo)/(hi-lo)*bins)));
    for(const value of random.values)counts[bucket(value)]++;
    const mark=bucket(observed);
    const from=Math.max(0,Math.min(mark,counts.findIndex(n=>n))-1);
    const last=Math.min(bins-1,Math.max(mark,counts.findLastIndex(n=>n))+1);
    const edge=i=>lo+i*(hi-lo)/bins;
    return {left:edge(from),right:edge(last+1),mark:mark-from,counts:counts.slice(from,last+1)};
  },[observed,random]);
  const {left,right,mark,counts}=graph;
  const top=Math.max(...counts),step=600/counts.length;
  return <>
    <div className="mor-summary">
      <b data-moran-p={random.p}>Pseudo p-value = {random.p.toFixed(Math.max(3,Math.ceil(Math.log10(random.permutations+1))))}</b>
      <span>{random.permutations} permutations · seed {random.seed}</span>
    </div>
    <svg viewBox="0 0 624 150" aria-label="Permutation reference distribution" role="img">
      {counts.map((v,i)=>{
        const height=112*v/top;
        return <rect x={12+i*step} y={124-height} width={Math.max(1,step-.55)} height={height}
          key={i} fill={i===mark?'#00856c':'#385f8c'}><title>{v} permutations</title></rect>;
      })}
      <path d={'M'+(12+step*(mark+.5))+' 6v118'} stroke="#00856c" strokeWidth={3}/>
      <path d="M12 124H612" stroke="#60798e"/>
      <text x={12} y={143}>{format(left,3)}</text>
      <text x={612} y={143} textAnchor="end">{format(right,3)}</text>
      <text x={312} y={143} textAnchor="middle">Moran’s I · observed in green</text>
    </svg>
    <div className="mor-summary">{Object.entries({'I':observed,'E[I]':random.expected,Mean:random.mean,'Std. dev.':random.sd,z:random.z}).map(([k,v])=>
      <span key={k}>{k} <b>{format(v)}</b></span>)}</div>
  </>;
}

export function Variable({data,time,field,onChange,id='moran23-variable'}){
  const group=groupOf(time,field);
  const choices=Object.keys(data.columns).filter(c=>!groupOf(time,c));
  return <>
    <label>Variable
      <select id={id} value={group?.fields[0]||field} onChange={e=>{
        const next=groupOf(time,e.target.value);
        onChange([next?next.fields[time.index]:e.target.value]);
      }}>
        {time?.groups.map(g=><option key={g.name} value={g.fields[0]}>{g.name}</option>)}
        {choices.map(c=><option key={c}>{c}</option>)}
      </select>
    </label>
    {group&&<label>Time
      <select value={field} onChange={e=>onChange([e.target.value])}>
        {group.fields.map((f,i)=><option key={f} value={f}>{time.labels[i]}</option>)}
      </select>
    </label>}
  </>;
}

const css=`
.mor-root{position:relative;overflow:auto}
.mor-root .xp-row{flex-shrink:0}
.mor-root .xp-row button,.mor-root .xp-row select,.mor-root .mor-popup button,.mor-root #moran24-compare{max-width:185px}
.mor-root input:not([type=checkbox]){min-width:40px;width:105px;padding:4px 6px;border-radius:5px;border:1px solid #bdccd6;color:inherit;background:white}
.mor-root input[type=checkbox]{accent-color:#007971}
.mor-root .mor-panels{flex:1;display:flex;min-height:260px;overflow-x:auto}
.mor-root .mor-panel{display:flex;min-width:216px;flex-direction:column;flex:1;border-left:1px solid #dee8ed}
.mor-root .mor-panel header,.mor-root .mor-summary{display:flex;align-items:center;justify-content:space-between;font-size:12px;gap:8px;padding:10px;flex-wrap:wrap}
.mor-root .mor-panel header strong{font-size:15px}
.mor-root .mor-popup{position:absolute;z-index:7;right:10px;top:54px;width:min(620px,96%);padding:13px;max-height:calc(100% - 64px);overflow:auto;background:white;border:1px solid #bfccd7;box-shadow:0 8px 24px #18365535;border-radius:10px}
.mor-root .mor-popup h3{margin:3px auto 3px 0;font-size:15px}
.mor-root .mor-popup .xp-row{padding:7px 0}
.mor-root .mor-popup input[type=number]{width:86px}
.mor-root .mor-popup input#mor-seed{width:146px}
.mor-root .mor-popup svg{width:100%;font:12px system-ui;fill:#38516a}
.mor-root .mor-popup .mor-summary{background:#eff7fa;border-radius:6px}
.mor-root .mor-popup [data-moran-p]{color:#006e5a;font-size:15px}
.mor-root [role=alert]{padding:9px 15px;background:#fff0e8;color:#912a10}
.mor-root .mor-primary{background:#007970;border-color:#007970;color:white}
.mor-root [disabled]{opacity:.5;cursor:default}
.mor-root .mor-root-title{white-space:nowrap}
`;

export function Moran23({kind,data,time,activeWeights,weightNames=[],selected,onSelect,onPreview,onCancel,onClose,run,onStatistics}){
  const uni=kind==='moran';
  const [fields,choose]=useState(()=>uni?['INCPERCAP' in data.columns?'INCPERCAP':data.x]:initial24(data,time,kind));
  const [name,pick]=useState(activeWeights||'');
  const [settings,set]=useState(defaults);
  const [popup,open]=useState('');
  const [error,warn]=useState('');
  const [busy,wait]=useState(false);
  const [result,accept]=useState(null);
  const [revision,submit]=useState(0);
  const [analysis,analyze]=useState(null);
  const [random,setRandom]=useState(null);
  const [alpha,level]=useState(.05),[kept,keep]=useState([]);
  const [permutations,setPerm]=useState('999');
  const [custom,setCustom]=useState('9999');
  const {fixed:fixedSeed,fix,seed,setSeed:inputSeed}=useSeed128();
  const [periodSeed,periodValue]=useState(null);
  const [saveNames,nameField]=useState(['MORAN_STD','MORAN_LAG']);
  const exportPlot=useRef(null);
  const api=useRef(run),queue=useRef(Promise.resolve());
  api.current=run;
  const schedule=useMemo(()=>spec=>{
    const job=queue.current.then(()=>api.current(spec));
    queue.current=job.catch(()=>{});
    return job;
  },[]);
  const {regimes,dynamic,lowess,span,iterations,delta}=settings;
  const axis=useMemo(()=>mainLabels(kind,fields),[kind,fields]);
  const key=JSON.stringify([kind,fields,name,lowess,span,iterations,delta,revision]);
  const ids=regimes?Array.from(selected):[];
  const mask=ids.join();
  const ready=fields.length===(uni?1:2)&&fields.every(field=>field in data.columns)&&
    (name===''||name==='@rook'||weightNames.includes(name));
  const spec=params=>({model:'weights22',options:{action:'moran',name,params:{kind,fields,...params}}});
  function reset(){submit(0);accept(null);warn('');setRandom(null);analyze(null);open('');}
  function change(v){reset();choose(v);}
  function update(patch){set(old=>({...old,...patch}));}
  function show(view){
    if(view==='Compare Periods'||view==='Compare Rates'){
      const value=random?.seed??(fixedSeed?Number(seed):randomSeed128());
      if(!Number.isSafeInteger(value)||value<0||(!random&&fixedSeed&&!seed)){
        warn('Enter a nonnegative integer seed.');return;
      }
      periodValue(value);
    }
    warn('');open(view===popup?'':view);
  }
  function go(){
    warn('');accept(null);setRandom(null);analyze(null);open('');submit(revision+1);
  }
  useEffect(()=>{
    if(!revision||!ready)return;
    let stale=false;
    // Ignore queued previews superseded by a newer brush. Keep the main
    // display list stable while the two induced graphs are refitted.
    const job=queue.current.then(async()=>{
      if(stale)return;
      const next=await api.current(spec({selected:ids,dynamic,lowess,span,iterations,delta}));
      if(stale)return;
      accept(old=>({...next,key,full:old?.key===key?old.full:next.full}));
    });
    queue.current=job.catch(e=>{if(!stale){warn(e.message);accept(null);}});
    return ()=>{stale=true;};
  },[key,ready,mask,dynamic]);
  useEffect(()=>{
    if(result&&onStatistics)onStatistics({i:result.full.i,n:result.full.n,fields,name,
      selected:result.selected?.i??null,other:result.other?.i??null,
      random:random?{p:random.p,seed:random.seed,mean:random.mean,sd:random.sd,z:random.z,permutations:random.permutations}:null});
  },[result,random]);
  async function task(fn){
    warn('');wait(true);
    try{await fn();}catch(e){warn(e.message);}finally{wait(false);}
  }
  function analytical(){
    show('Analytical Inference');
    if(!analysis)task(async()=>analyze(await schedule(spec({analytical:true}))));
  }
  function simulate(){
    task(async()=>{
      const times=Number(permutations==='other'?custom:permutations);
      if(!Number.isInteger(times)||times<9||times>99999)throw Error('Choose between 9 and 99,999 permutations.');
      const value=fixedSeed?Number(seed):randomSeed128();
      if((fixedSeed&&!seed)||!Number.isSafeInteger(value)||value<0)throw Error('Enter a nonnegative integer seed.');
      if(!fixedSeed)inputSeed(String(value));
      const next=await schedule(spec({seed:value,permutations:times}));
      setRandom(next.random);
    });
  }
  function save(){
    task(async()=>{
      const values=[result.full.z,result.full.lag];
      if(result.save)values.push(result.save[1]);
      const names=saveNames.map(s=>s.trim());
      if(names.some(s=>!s)||new Set(names).size!==names.length)throw Error('Use distinct nonempty names.');
      await schedule({model:'save_moran',keys:data.keys,fields:values.map((v,i)=>({field:names[i],values:v}))});
      open('');
    });
  }
  function action(cmd){
    task(async()=>{
      open('');
      if(cmd==='selection')return schedule({model:'plot_selection'});
      const png=exportPlot.current();
      if(cmd==='copy'){
        if(!navigator.clipboard?.write||!window.ClipboardItem)throw Error('Clipboard unavailable. Use Save Image As.');
        return navigator.clipboard.write([new ClipboardItem({'image/png':png})]);
      }
      const a=document.createElement('a');
      a.download='Moran Scatter Plot - '+fields.join(' - ')+'.png';
      a.href=URL.createObjectURL(await png);
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
    });
  }
  function toggle(k,label){
    return <label><input id={'moran23-'+k} type="checkbox" checked={settings[k]}
      onChange={e=>update({[k]:e.target.checked})}/>{label}</label>;
  }
  function number(k,label,min,max,step=1){
    return <label>{label}<input type="number" aria-label={label} key={k} defaultValue={settings[k]} min={min} max={max} step={step}
      onChange={e=>{if(e.target.value&&e.target.validity.valid)update({[k]:+e.target.value})}}
      onBlur={e=>{e.target.value=settings[k];}}/></label>;
  }
  function savePopup(){nameField(['MORAN_STD','MORAN_LAG',...(result?.save?[result.save[0]]:[])]);show('Save Results');}
  return <section className="xp-root mor-root" onKeyDown={e=>{
    if(e.key==='Escape'&&popup){e.stopPropagation();open('');}
  }} onContextMenu={e=>{if(result){e.preventDefault();open('Options');}}}>
    <style>{style+css}</style>
    <div className="xp-row">
      <b className="xp-title">{commands.Space[kind]}</b>
      <span className="xp-count">{selected.length} / {data.keys.length} selected</span>
      <button id="moran23-random" disabled={!result||busy} onClick={()=>show('Randomization')}>Randomization…</button>
      {uni&&<button id="analytical34" disabled={!result||busy} onClick={analytical}>Analytical Inference…</button>}
      <button id="moran23-save" disabled={!result||busy} onClick={savePopup}>Save Results…</button>
      <button id="moran23-options" disabled={!result||busy} onClick={()=>show('Options')}>Options</button>
      <button onClick={onClose}>Close</button>
    </div>
    <fieldset className="xp-row xp-controls" style={{margin:0,border:'none'}} disabled={busy}>
      <legend>Variable Settings</legend>
      {uni?<Variable data={data} time={time} field={fields[0]} onChange={change}/>:
        <Moran24 {...{data,time,kind,fields}} onChange={change}/>}
      <label>Weights
        <select id="moran23-weights" value={name} onChange={e=>{reset();pick(e.target.value)}}>
          <option value="">Queen · first order</option>
          {!weightNames.includes('@rook')&&<option value="@rook">Rook · first order</option>}
          {weightNames.map(s=><option key={s}>{s}</option>)}
        </select>
      </label>
      <button className="mor-primary" id="moran23-run" disabled={!ready} onClick={go}>OK</button>
    </fieldset>
    {error&&!popup&&<div role="alert">{error}</div>}
    {result?<>
      <div className="xp-row">
        {toggle('regimes','Regimes Regression')}
        {regimes&&toggle('dynamic','Dynamic weights')}
        {toggle('lowess','LOWESS')}
        {lowess&&result.full.curve?.length>0&&<span data-curve={result.full.curve.filter(Number.isFinite).length}>Bandwidth {span.toFixed(2)} · {iterations} iterations</span>}
        <small>{result.full.n} observations · {data.keys.length-result.full.n} missing or isolated</small>
      </div>
      {regimes&&<div style={{height:70,flexShrink:0,overflow:'auto'}}>
        {result.boundary?<Boundary72 boundary={result.boundary} {...{dynamic,onSelect}} mode={modes}/>:
          <div className="xp-row">Brush to compare selected and unselected observations.</div>}
      </div>}
      <div className="mor-panels" onPointerDown={()=>open('')}>
        {(regimes?['selected','full','other']:['full']).map(panel=>
          <Panel key={panel} fit={result[panel]} {...{panel,axis,settings,data,onSelect,onPreview,onCancel,selected}}
            probe={!!onStatistics} exportPlot={panel==='full'?exportPlot:null}/>)}
      </div>
      <div className="xp-row">
        {quad.slice(1).map((label,k)=>{
          const slots=result.full.slots.filter(i=>result.full.quadrant[i]===k+1);
          return <button key={label} disabled={!slots.length} data-moran-quad={k+1} onClick={e=>onSelect(slots,modes(e))}>
            {label} · {slots.length}
          </button>;
        })}
        {kind==='moranEB'&&<button id="rates132" disabled={busy} onClick={()=>show('Compare Rates')}>Compare Rates…</button>}
        {kind==='moranDiff'&&<button id="periods76" disabled={busy} onClick={()=>show('Compare Periods')}>Compare Periods…</button>}
        {kind==='moranBi'&&<Serial24 {...{data,fields,result,selected,onSelect,onPreview,onCancel,name,random}} run={schedule}/>}
      </div>
    </>:<div className="xp-empty">{revision&&!error?'Computing…':'Choose variables and weights, then click OK. Use Tools → Weights Manager for other neighbor definitions.'}</div>}
    {popup&&result&&<div className="mor-popup" role="dialog" aria-label={popup}>
      <div className="xp-row"><h3>{popup}</h3>
        <button id="moran23-done" onClick={()=>open('')}>Done</button></div>
      {error&&<div role="alert">{error}</div>}
      {popup==='Compare Rates'&&<Rates132 {...{data,fields,name,settings,Panel,result,random,selected,onSelect,onPreview,onCancel}}
        run={schedule} seed={periodSeed} permutations={random?.permutations??999} probe={!!onStatistics}/>}
      {popup==='Compare Periods'&&<Periods76 {...{data,fields,name,settings,Panel,selected,onSelect,onPreview,onCancel}}
        run={schedule} seed={periodSeed} permutations={random?.permutations??999}/>}
      {popup==='Analytical Inference'&&(busy?<p>Computing weight moments…</p>:
        <Inference34 value={analysis} keys={data.keys} select={(slots,e)=>onSelect(slots,modes(e))}/>)}
      {popup==='Options'&&<>
        <div className="xp-row"><b>Selection Shape</b>
          {['rectangle','circle','line'].map(shape=><button key={shape} aria-pressed={settings.shape===shape}
            onClick={()=>update({shape})}>{shape[0].toUpperCase()+shape.slice(1)}</button>)}
        </div>
        <div className="xp-row"><b>View</b>
          <label><input type="checkbox" id="mor-regimes-option" checked={regimes}
            onChange={e=>update({regimes:e.target.checked})}/>Regimes Regression</label>
          {toggle('linear','Linear Smoother')}{toggle('origin','Axes Through Origin')}
          {toggle('fixed','Fixed Aspect Ratio Mode')}{number('digits','Display Precision',0,10)}{number('axisDigits','Axis Precision',0,8)}
        </div>
        <div className="xp-row"><b>Edit LOWESS Parameters</b>
          {number('span','Bandwidth',.01,1,.01)}{number('iterations','Iterations',0,10)}{number('delta','Delta Factor',.01,1,.01)}
        </div>
        <div className="xp-row">
          {uni&&<button disabled={busy} onClick={analytical}>Analytical Inference…</button>}
          <button onClick={()=>show('Randomization')}>Randomization…</button><button onClick={savePopup}>Save Results…</button>
          <button disabled={!selected.length} onClick={()=>action('selection')}>Save Selection</button>
          <button onClick={()=>action('copy')}>Copy Image to Clipboard</button>
          <button onClick={()=>action('export')}>Save Image As…</button>
        </div>
      </>}
      {popup==='Save Results'&&<>
        {saveNames.map((field,i)=><div key={i} className="xp-row">
          <label>{['Standardized Data','Spatial Lag',result.save?.[0]][i]}
            <input type="text" value={field} onChange={e=>nameField(saveNames.map((s,j)=>i===j?e.target.value:s))}/>
          </label>
        </div>)}
        <button disabled={busy} id="moran23-apply" className="mor-primary" onClick={save}>Save to Table</button>
      </>}
      {popup==='Randomization'&&<>
        <div className="xp-row">
          <label>Permutations
            <select id="moran23-permutations" value={permutations} onChange={e=>setPerm(e.target.value)}>
              {[99,199,499,999].map(n=><option key={n}>{n}</option>)}<option value="other">Other…</option>
            </select>
          </label>
          {permutations==='other'&&<input aria-label="Other permutations" value={custom} min={9} max={99999} type="number" onChange={e=>setCustom(e.target.value)}/>}
          <label><input type="checkbox" checked={fixedSeed} onChange={e=>fix(e.target.checked)}/>Use Specified Seed</label>
          <label>Seed<input type="number" min={0} id="mor-seed" disabled={!fixedSeed} value={seed} onChange={e=>inputSeed(e.target.value)}/></label>
          <button id="moran23-permute" className="mor-primary" disabled={busy} onClick={simulate}>{busy?'Running…':'Run'}</button>
        </div>
        {random&&<Reference observed={result.full.i} random={random}/>}
        {random&&uni&&<Interpret72 {...{result,random,alpha,level,kept}} update={keep}/>}
      </>}
    </div>}
  </section>;
}
