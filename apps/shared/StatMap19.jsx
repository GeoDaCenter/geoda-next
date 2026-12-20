import {WindowFrame} from './WindowFrame.jsx';
import {VariablePicker} from './VariablePicker.jsx';
import {LinkedStat} from './MapWindow.jsx';
import React,{useState,useEffect,useRef,useMemo} from 'react';
import {useBrush} from './Brush.jsx';
import {inside} from './rectangle.mjs';
import {useWindowBase} from './WindowBase.jsx';
import {Cartogram60} from './Cartogram60.jsx';
import {cutoffFrame,displayValue,movieFrame,manualFrame,nextFrame,matchLegend} from './statmaps19.mjs';
import {moveCategory,transpose} from './legend34.mjs';
import {compactLegend} from './Theme.jsx';
import maps from './statmaps19.json';
import {ClassBars} from './ClassBars73.jsx';
import {MapPeriod,mapPeriods} from './MapPeriods.jsx';
import {PalettePicker} from './PalettePicker.jsx';
import {Choices,Compare34,types73} from './Compare34.jsx';

const format=x=>x==null?'No data':displayValue(x).toLocaleString('en-US',{maximumFractionDigits:6});

export function Panel({title,layout,style,keys,links,selected,values,compare,bars,method,sharedColors,tools,settingsButton,backdrop}){
  const {locations,areas,radius}=layout;
  const {classes,legend}=style;
  const compact=compactLegend(legend);
  const [order,reorder]=useState(()=>legend.map((_,i)=>i));
  const localColors=useState({});
  const [colors,paint]=sharedColors||localColors;
  const [hover,inspect]=useState(null);
  const {bind,overlay}=useBrush(layout,
    box=>locations.flatMap((p,i)=>inside(box,p)?[i]:[]),links,
    (_,slot)=>slot==null?[]:[+slot]);
  const n=legend.map(()=>0);
  selected.forEach(i=>n[classes[i]]++);
  // Cartograms share a palette between circles and polygons, but their
  // legend has no break array. Only the no-data swatch is immutable.
  const fixed=id=>!!sharedColors&&(legend[id].label==='No data'||(style.breaks!=null&&id>style.breaks.length));
  const fill=id=>fixed(id)?legend[id].color:colors[id]||legend[id].color;
  const drag=useRef(null);
  function swap(from,to){
    const next=transpose(order,legend.map((_,i)=>fill(i)),from,to);
    if(next){reorder(next.order);if(style.codes)paint(next.colors)}
  }
  return <WindowFrame className="stat-panel" heading={title+(method?' · '+(types73[method]||method.slice(7)):'')}
    shortcuts={<>
      {hover!=null&&<small className="map-hover">{typeof hover==='string'?hover:keys[hover]+' · '+(values?format(values[hover]):legend[classes[hover]].label)}</small>}
      {backdrop?.controls}{settingsButton}
    </>}
    pages={tools?.pages} locked={tools?.busy} actions={<>
      {tools?.actions}
      <button disabled={!selected.size} onClick={()=>links.onSelect([],'replace')}>Clear Selection</button>
      <button onClick={()=>links.onSelect(keys.map((_,i)=>i).filter(i=>!selected.has(i)),'replace')}>Invert Selection</button>
    </>}>
    {bars?<ClassBars {...{title,style,method,links,selected,keys,inspect}}/>:<svg data-panel={title} viewBox="0 0 620 500" aria-label={title} {...bind}>
      {backdrop?.underlay}
      {locations.map(([cx,cy],i)=>{
        const hit=selected.has(i),props={'data-slot':i,fillOpacity:hit?1:backdrop?.opacity,'data-selected':hit,'data-class':classes[i],
          fill:hit?'#ff6818':fill(classes[i]),onPointerEnter:()=>inspect(i),onPointerLeave:()=>inspect(null),
          stroke:hit?'#ad420b':areas?'#657e8a':'#fff',strokeWidth:hit?1.6:areas?.55:.95};
        return areas?.[i]?<path key={i} d={areas[i]} fillRule="evenodd" {...props}/>:
          <circle key={i} cx={cx} cy={cy} r={radius?radius[i]:3} {...props}/>;
      })}
      {overlay}
    </svg>}
    <div className="stat-legend" aria-label={title+' legend'}>
      {order.map((i,j)=><div key={i} {...(style.codes?moveCategory(drag,i,order,swap):{})}>
        {compare?<span style={{display:'block',width:14,height:14,borderRadius:3,background:fill(i)}}/>:
        <input type="color" aria-label={'Change color of '+legend[i].label}
          value={fill(i).startsWith('#')?fill(i):'#647189'} style={{background:fill(i)}}
          disabled={fixed(i)}
          onChange={e=>paint({...colors,[i]:e.target.value})}/>}
        <button type="button" data-bin={i} data-count={legend[i].count} data-active={n[i]}
          title={legend[i].label} disabled={!legend[i].count}
          onClick={e=>links.onSelect(classes.flatMap((c,index)=>c===i?[index]:[]),e.shiftKey?'add':'replace')}>
          <span>{legend[i].label.replace(/[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?/g,compact)}</span><b>{n[i]?n[i]+'/':''}{legend[i].count}</b>
        </button>
        {!compare&&<><button disabled={!j} aria-label="Move category up" onClick={()=>swap(i,order[j-1])}>↑</button>
        <button disabled={j===order.length-1} aria-label="Move category down" onClick={()=>swap(i,order[j+1])}>↓</button></>}
      </div>)}
    </div>
  </WindowFrame>;
}

function Movie({result,keys,links,fields,descending,selected,rev,opts,record,showSettings,movieRevision}){
  const field=fields[0];
  // Restoring a paused cursor must leave the project's actual selection intact.
  // Only a live command with a matching revision or a user gesture can brush.
  const [position,seek]=useState(()=>({rank:opts?.frame??0,base:movieRevision}));
  const [cumulative,accumulate]=useState(opts?.cumulative??true);
  const [playing,play]=useState(false),[loop,repeat]=useState(opts?.loop??true);
  const [reverse,flip]=useState(opts?.reverse??false),[speed,rate]=useState(opts?.speed??3);
  const [cutoff,typeCutoff]=useState('');
  const {order,left}=result||{},count=order?.length||0;
  const frame=Math.min(position?.rank??0,count);
  const request=useMemo(()=>order?movieFrame(order,frame,cumulative):null,
    [order,position,frame,cumulative]);
  const shown=request&&request.length===selected.size&&request.every(i=>selected.has(i));
  const last=useRef(null),pending=useRef(null);
  useEffect(()=>{
    // One request per revision. A rapid drag keeps only the latest rank
    // while the shared selection is still applying the previous one.
    if(!request||pending.current===rev||(!position.manual&&position.base!==rev))return;
    if(last.current!==request){
      last.current=request;
      if(!shown){
        pending.current=rev;
        links.onSelect(request,'replace');
      }
    }else if(!shown&&playing){
      // A brush in another view takes precedence over the movie timer.
      play(false);
    }
  },[request,shown,rev,links,playing]);
  const show=rank=>seek({rank,manual:true});
  useEffect(()=>{
    if(!result||(!shown&&position.base!==undefined&&position.base===rev))return;
    const slot=order[frame-1];
    record?.(fields,{frame,cumulative,loop,reverse,speed,descending,showSettings},
      {count,linked:!!shown,playing,selectedCount:selected.size,
        ...(frame?{observation:slot+1,key:keys[slot],value:left.values[slot],displayValue:displayValue(left.values[slot])}:{})});
  },[result,position,frame,cumulative,loop,reverse,speed,descending,showSettings,shown,playing,rev]);
  useEffect(()=>{
    if(!playing||!shown)return;
    const next=nextFrame(frame,count,reverse,loop);
    if(next===null){play(false);return;}
    const timer=setTimeout(()=>show(next),1000/speed);
    return ()=>clearTimeout(timer);
  },[playing,request,shown,frame,count,speed,loop,reverse]);
  if(!order)return null;
  const slot=order[frame-1];
  function step(back){
    play(false);
    show(manualFrame(frame,count,back));
  }
  return <div className="movie-tools">
    <form className="movie-seek" onSubmit={e=>{
      e.preventDefault();
      play(false);
      show(cutoffFrame(result,e.currentTarget.elements.cutoff.valueAsNumber,descending));
    }}>
      <label htmlFor="movie-cutoff">{field} {descending?'≥':'≤'}</label>
      <input id="movie-cutoff" name="cutoff" type="number" step="any" required value={cutoff}
        placeholder="Cutoff" title="Include ties at six displayed decimals"
        onChange={e=>typeCutoff(e.target.value)}/>
      <button type="submit" disabled={!cutoff}>Go</button>
    </form>
    <output data-frame={frame} data-linked={!!shown} data-record={frame?slot+1:''}
      data-key={frame?keys[slot]:''} data-value={frame?left.values[slot]:''}>
      {frame?frame+' / '+count+' · Obs. '+(slot+1)+' · ID '+keys[slot]+' · '+format(left.values[slot]):'Ready · '+count+' records'}
    </output>
    <div>
      <input aria-label="Observation" id="movie-frame" type="range" min={0} max={count} value={frame}
        onChange={e=>{play(false);show(+e.target.value);}}/>
      <small className="movie-range">
        <span>{descending?'Max':'Min'} {format(left.values[order[0]])}</span>
        <span>{descending?'Min':'Max'} {format(left.values[order[count-1]])}</span>
      </small>
    </div>
    <div className="stat-row">
      <button id="movie-back" aria-label="Step backward" onClick={()=>step(true)}>◀◀</button>
      <button id="movie-play" aria-pressed={playing} onClick={()=>{
        if(!playing)show(nextFrame(frame,count,reverse,true));
        play(!playing);
      }}>{playing?'Pause':'Play'}</button>
      <button id="movie-next" aria-label="Step forward" onClick={()=>step(false)}>▶▶</button>
    </div>
    <label>Speed · {speed} steps/s<input id="movie-speed" aria-label="Speed" type="range" min={1} max={10} value={speed} onChange={e=>rate(+e.target.value)}/></label>
    <div className="movie-modes">
      <label><input id="movie-loop" type="checkbox" checked={loop} onChange={e=>repeat(e.target.checked)}/> Loop</label>
      <label><input id="movie-reverse" type="checkbox" checked={reverse} onChange={e=>flip(e.target.checked)}/> Reverse</label>
      <label><input id="movie-cumulative" type="checkbox" checked={cumulative} onChange={e=>{accumulate(e.target.checked);if(frame)show(frame);}}/> Cumulative</label>
    </div>
    <button id="movie-reset" onClick={()=>{play(false);show(0);}}>Reset</button>
  </div>;
}

function Tool({record,kind,state,owner,send,query,onClose,meta,outline}){
  const single=kind==='mapView',movie=kind==='movie',match=kind==='colocation',compare=kind==='compare';
  const columns=match?meta.integer:meta.fields;
  const [sources,choose]=useState(()=>{
    if((compare||single||movie)&&state.savedView?.fields.every(f=>columns.includes(f)))return state.savedView.fields;
    if(single)return [columns.includes(state.x)?state.x:columns[0]||''];
    const initial=compare?['pop','popdens']:match?['zika_d','mic_d']:['sanitation','infra'];
    if(match)return [...new Set([...initial.filter(f=>columns.includes(f)),...columns])].slice(0,2);
    return initial.map((f,i)=>columns.includes(f)?f:columns[i]||columns[0]||'');
  });
  const opts=state.savedView?.options;
  const [choosing,setChoosing]=useState(single&&!state.savedView?.fields.every(f=>columns.includes(f)));
  const [colors,paint]=useState(opts?.colors||{});
  const [showSettings,toggleSettings]=useState(opts?.showSettings??movie);
  const [secondary,setSecond]=useState(opts?.secondary||''),[bars,showBars]=useState(opts?.bars??false);
  const [descending,desc]=useState(opts?.descending??false),[style,shade]=useState(opts?.style||(single?'geoquantile':'box15'));
  const time=single||compare?state.theme?.time:undefined;
  const profiles=state.theme?.profiles;
  const [periods,configure]=useState(()=>({sync:opts?.sync??false,syncSecond:opts?.syncSecond??false,
    reference:opts?.reference,secondReference:opts?.secondReference}));
  const change=(key,value)=>configure(p=>({...p,[key]:value}));
  const mapsAtTime=mapPeriods(sources,time,{...periods,style,secondary},profiles);
  const x=mapsAtTime.map(p=>p.field);
  function select(i,field){
    const {syncKey,referenceKey,group}=mapsAtTime[i];
    if(!group?.fields.includes(field)){
      paint({});
      change(referenceKey,undefined);
    }
    change(syncKey,false);
    choose(sources.map((v,j)=>j===i?field:v));
  }
  const settingsKey=JSON.stringify({model:'statmap',method:kind,x,options:{descending,style,
    ...(compare&&secondary?{secondStyle:secondary}:{}),
    ...((compare||single)?{reference:mapsAtTime[0]?.reference,profile:mapsAtTime[0]?.profile,
      secondReference:mapsAtTime[1]?.reference,secondProfile:mapsAtTime[1]?.profile}:{})}});
  // A brush publishes a new theme object. Keep requests stable until a field,
  // a classification or the resolved time period changes.
  const settings=useMemo(()=>JSON.parse(settingsKey),[settingsKey]);
  const [data,display]=useState(null),[error,fail]=useState(''),[busy,wait]=useState(false);
  const live=useRef(),queue=useRef(Promise.resolve());
  live.current={query,send,rev:state.rev};
  const backdrop=useWindowBase({single,outline,opts,state,queue,live});
  useEffect(()=>{
    if((compare||single&&backdrop.ready)&&!choosing&&data?.settings===settings)record?.(x,{...backdrop.options,secondary,bars,descending,style,colors,showSettings,
      sync:mapsAtTime[0].synced,syncSecond:mapsAtTime[1]?.synced,
      reference:mapsAtTime[0].reference,secondReference:mapsAtTime[1]?.reference},
      {background:backdrop.summary,maps:(single?[data]:[data.left,data.right]).map(p=>({breaks:p.breaks,counts:p.legend.map(l=>l.count)}))});
  },[settings,data,bars,colors,choosing,periods,showSettings,backdrop.summary]);
  const [output,rename]=useState('COLOC');
  const active=useRef(false);
  function emit(phase,slots=[],mode='replace'){
    live.current.send({owner,phase,slots,mode,base:live.current.rev});
    active.current=['start','preview'].includes(phase);
  }
  const links={
    onPreview:(s,m)=>emit(active.current?'preview':'start',s,m),
    onSelect:(s,m)=>emit(active.current?'finish':'select',s,m),
    onCancel:()=>{if(active.current)emit('cancel');}
  };
  // Serialize rapid changes: desktop allows one outstanding study per window.
  useEffect(()=>{
    let stale=false;
    display(null);fail('');
    queue.current=queue.current.then(async()=>{
      if(stale)return;
      if(choosing||match&&x.length<2)return;
      if(x.some(v=>!v)||match&&new Set(x).size!==x.length){fail('Select two or more distinct integer fields.');return;}
      try{
        const next=await live.current.query(settings);
        if(!stale)display(movie||single||compare?{...next,settings}:next);
      }catch(e){if(!stale)fail(e.message);}
    });
    return ()=>{stale=true;links.onCancel();};
  },[settings,choosing]);
  const {layout}=backdrop;
  const selected=new Set(state.selectedSlots||[]);
  const fields=['Variable','Compare with'];
  async function save(){
    if(!data||busy||x.length<2)return;
    wait(true);fail('');
    try{await query({model:'save_colocation',keys:meta.keys,fields:[{field:output.trim(),values:data.codes}]});}
    catch(e){fail(e.message);}
    finally{wait(false);}
  }
  const ramp=single&&data?data.legend.slice(0,data.breaks.length+1).map((l,i)=>colors[i]||l.color):[];
  const panels=data?single?[data]:(movie||compare)?[data.left,data.right]:[{...data,legend:matchLegend(data)}]:[];
  const compact=choosing||(!error&&!!data&&!showSettings);
  const sidebar=useRef(null);
  function edit(selector){
    toggleSettings(true);
    requestAnimationFrame(()=>sidebar.current?.querySelector(selector)?.focus());
  }
  const settingsButton=<button type="button" className="map-settings" aria-expanded={!compact}
    onClick={()=>toggleSettings(compact)}>{compact?(movie?'Map Movie':compare?'Comparison':'Map settings'):'Hide settings'}</button>;
  const tools={busy,actions:<>
    <button onClick={()=>edit('select,button')}>{movie?'Map Movie':compare?'Comparison':'Variables'}…</button>
    {single&&<button onClick={()=>edit('[aria-label="Map type"]')}>Change Current Map Type…</button>}
    {ramp.length>=2&&<button onClick={()=>edit('[data-edit-palette] button')}>Color and Palette…</button>}
    {match&&<button onClick={()=>edit('#colocation-name')}>Save Categories…</button>}
    <hr/>
  </>};
  return <div className="stat-view" data-compact={compact} data-study={kind} data-count={selected.size} data-revision={state.rev}>
    <style>{css}</style>
    {backdrop.connection&&<div className="stat-connect">{backdrop.connection}</div>}
    <section data-map-breaks={data&&(compare||single)?JSON.stringify(panels.map(p=>p.breaks)):undefined}>{choosing?<form className="map-fields" onSubmit={e=>{e.preventDefault();setChoosing(false)}}>
      <h2>Variable Settings</h2>
      <select aria-label="Map variable" size={12} autoFocus value={x[0]} onChange={e=>select(0,e.target.value)}
        onDoubleClick={()=>setChoosing(false)}>{columns.map(field=><option key={field}>{field}</option>)}</select>
      <MapPeriod period={mapsAtTime[0]} index={0} time={time} change={change} select={f=>select(0,f)}/>
      <button type="submit" className="primary" disabled={!x[0]}>OK</button> <button type="button" onClick={onClose}>Cancel</button>
    </form>:panels.length?panels.map((p,i)=>i===1&&!(compare&&bars)?
      <LinkedStat key="second" role="second" title={mapsAtTime[i].label} keys={meta.keys} layout={layout}
        style={p} method={compare?(secondary||style):null}/>:<Panel key={i+JSON.stringify(settings)+bars} bars={compare&&i===1&&bars} sharedColors={single?[colors,paint]:undefined} method={compare||single?(i&&secondary||style):null} title={match?x.join(' ∩ '):mapsAtTime[i].label}
      backdrop={backdrop} tools={i===0?tools:undefined} settingsButton={i===0&&settingsButton} style={p} compare={compare} values={p.values} {...{layout,selected,links}} keys={meta.keys}/>):
      <span role="status">{match&&x.length<2?'Select at least two integer variables.':error?'Check map options.':'Preparing map…'}</span>}</section>
    <aside ref={sidebar} hidden={compact}>
      <h2>{single?'Map settings':maps[kind]}</h2><small>{state.name} · {selected.size} selected</small>
      <fieldset disabled={busy}>
        {!match&&!choosing&&x.map((value,i)=><React.Fragment key={i}>
          <label>{fields[i]||'Variable '+(i+1)}
            <select data-stat-field={i} value={value} onChange={e=>select(i,e.target.value)}>
              {columns.map(c=><option key={c}>{c}</option>)}
            </select>
          </label>
          <MapPeriod period={mapsAtTime[i]} index={i} time={time} change={change} select={f=>select(i,f)}/>
        </React.Fragment>)}
        {single&&<label>Map type<select aria-label="Map type" value={style} onChange={e=>{paint({});shade(e.target.value)}}>
          <Choices profiles={profiles}/>
        </select></label>}
        {ramp.length>=2&&<div data-edit-palette="">Palette
          <PalettePicker embedded colors={ramp} onChange={next=>paint({...next})}/>
        </div>}
        {compare&&<Compare34 result={data} onSelect={links.onSelect} {...{x,profiles,selected,style,shade,secondary,setSecond,bars,showBars}}/>}
        {match&&<>
          <VariablePicker title="Integer Variables" columns={columns} fields={x} min={2} max={16}
            onChange={next=>{display(null);choose(next)}}/>
          <small>Matching codes keep their value. Mismatch is saved as {data?.mismatch??'a separate code'}. Missing values remain empty.</small>
          <label>Result variable<input id="colocation-name" value={output} onChange={e=>rename(e.target.value)}/></label>
          <button className="primary" disabled={!data||!output.trim()} id="colocation-save" onClick={save}>Save Categories</button>
        </>}
        {movie&&<><label>Order<select id="movie-order" value={descending?'desc':'asc'} onChange={e=>desc(e.target.value==='desc')}>
          <option value="asc">Ascending</option><option value="desc">Descending</option>
        </select></label>
        <Movie result={data?.settings===settings?data:null} keys={meta.keys} fields={x} rev={state.rev} movieRevision={state.movieRevision}
          {...{links,descending,selected,opts,record,showSettings}}/></>}
        {error&&<div role="alert">{error}</div>}
        <button onClick={onClose}>Close</button>
      </fieldset>
    </aside>
  </div>;
}

export function StatMap(props){
  const [info,load]=useState(null),[error,fail]=useState('');
  const {kind,query}=props;
  useEffect(()=>{
    let stale=false;
    async function open(){
      const request=method=>query({model:'statmap',method});
      const meta=await request('metadata');
      if(stale)return;
      const outline=kind==='cartogram'?null:await request('outlines');
      if(!stale)load({meta,outline});
    }
    open().catch(e=>{if(!stale)fail(e.message);});
    return ()=>{stale=true;};
  },[kind,props.state.epoch]);
  if(error)return <div role="alert">{error} <button onClick={props.onClose}>Close</button></div>;
  if(info&&kind==='cartogram')return <Cartogram60 {...props} meta={info.meta} Panel={Panel} sharedStyle={css}/>;
  return info?<Tool {...props} {...info}/>:<p role="status">Loading map variables…</p>;
}

export const css=`
.stat-view{height:100%;display:grid;grid-template-columns:minmax(0,1fr) minmax(228px,24%);background:#f6f9fc;color:#163551;font:13px system-ui;font-variant-numeric:tabular-nums}
.stat-view .map-period{margin-top:-4px;display:grid;gap:8px;padding:10px;background:#e7f0f5;border-radius:6px}
.stat-view .map-period label{min-width:0;overflow-wrap:anywhere}
.stat-view .map-fields{margin:auto;background:white;border-radius:10px;padding:18px;width:min(340px,90%)}
.stat-view .map-fields select{margin:12px 0}
.stat-view .map-fields option{padding:4px}
.stat-view section{display:flex;gap:1px;background:#d6e1eb;min-height:0}
.stat-panel{display:grid;grid-template-rows:auto minmax(0,1fr) auto;flex:1;min-width:0;background:white}
.stat-panel .map-hover{overflow:hidden;text-overflow:ellipsis;max-width:30%}
.stat-panel svg{width:100%;height:100%;cursor:crosshair}
.stat-view button,.stat-view select,.stat-view input:not([type=checkbox],[type=color],[type=range]){border-radius:6px;font:inherit;color:inherit;background:white;border:1px solid #b8cad8;padding:6px 8px;cursor:pointer}
.stat-view input,.stat-view select{box-sizing:border-box;min-width:0;max-width:100%;accent-color:#006f72}
.stat-view button:enabled:hover{background:#e5f3f3;color:#005a60}
.stat-view button:disabled{opacity:.48;cursor:default}
.stat-view input:not([type=checkbox]),.stat-view select{display:block;margin-top:4px;width:100%}
.stat-view aside{padding:14px;border-left:1px solid #d6e1eb;overflow:auto}
.stat-view h2{font-size:17px;margin:0 0 4px}
.stat-view p{font-size:14px;margin:0;font-weight:650}
.stat-view [role=alert]{color:#912f1e}
.stat-view small{font-size:12px;color:#4c6881;line-height:1.5}
.stat-view fieldset,.movie-tools{min-width:0;border:none;padding:0;display:grid;gap:12px;align-content:start;margin:14px 0 0}
.movie-range,.movie-modes{display:flex;align-items:center;justify-content:space-between;gap:4px;flex-wrap:wrap}
.movie-range{margin-top:3px}
.movie-seek{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:5px;align-items:end}
.movie-seek label{grid-column:1/-1;font-weight:600;overflow-wrap:anywhere}
.stat-view .movie-seek input[type=number]{box-sizing:border-box;min-width:0;margin:0;padding:5px;border:1px solid #bccfda;border-radius:5px}
.movie-modes label{display:flex;align-items:center;gap:2px;cursor:pointer}
.movie-tools{border-top:1px solid #d6e1eb;margin:0;padding-top:14px}
.stat-view output{padding:9px;color:#005e60;background:#ddf1f0;border-radius:5px;font-weight:600}
.stat-row{display:flex;gap:6px}
.stat-row>*{flex:1}
.stat-view #movie-play,.stat-view .primary{background:#006a70;color:white}
.stat-legend{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,200px),1fr));padding:9px;gap:5px;overflow:auto;max-height:152px;border-top:1px solid #dae3eb}
.stat-legend>div{display:flex;gap:2px;align-items:center;min-width:0}
.stat-legend button{border:none;font-size:12px;padding:3px;white-space:nowrap}
.stat-legend button[data-bin]{display:flex;gap:6px;justify-content:space-between;flex:1;min-width:0}
.stat-legend button[data-bin] span{overflow:hidden;text-overflow:ellipsis}
.stat-legend button[data-active]:not([data-active="0"]){background:#ffead8;color:#944216}
.stat-legend button:disabled{opacity:.34}
.stat-legend input[type=color]{height:16px;width:16px;flex:none;margin:0;border:0;border-radius:3px;cursor:pointer;padding:0}
.stat-legend input[type=color]::-webkit-color-swatch-wrapper{opacity:0}
.stat-view[data-study=mapView]{container:singlemap / inline-size;position:relative}
.stat-view[data-compact=true]{grid-template-columns:minmax(0,1fr)}
.stat-view .stat-connect{position:absolute;bottom:0;left:0;max-width:100%;background:white;z-index:1}
.stat-view:has(.stat-connect){padding-bottom:26px;box-sizing:border-box}
.stat-view button.map-settings{font-size:12px;padding:4px 8px}
@container singlemap (width < 580px){
  .stat-view aside{position:absolute;right:0;top:55px;bottom:0;width:min(242px,86%);background:#f6f9fc;
    box-shadow:-4px 6px 15px #1635511a}
  .stat-view .map-fields{z-index:1}
  .stat-view:has(.map-fields) aside{display:none}
  .stat-panel header{padding:8px}
}
.stat-view[data-study=mapView] .stat-legend>div:not(:hover,:focus-within) button[aria-label^="Move category"]{position:absolute;clip-path:inset(100%);pointer-events:none}
@container singlemap (min-width: 900px) {
  .stat-panel{grid-template-columns:clamp(162px,21cqw,222px) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}
  .stat-panel header{grid-column:1/-1;border-bottom:1px solid #dae3eb}
  .stat-panel svg{grid-column:2;grid-row:2}
  .stat-panel .stat-legend{grid-column:1;grid-row:2;align-content:start;max-height:none;border-top:none;
    grid-template-columns:minmax(0,1fr);border-right:1px solid #dae3eb;padding:14px 10px;gap:6px}
  .stat-panel .stat-legend button[data-bin] span{white-space:normal;text-align:left;overflow-wrap:anywhere}
}
`;
