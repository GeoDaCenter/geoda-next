import React,{useState,useEffect,useRef,useMemo} from 'react';
import {useBrush} from './Brush.jsx';
import {inside} from './rectangle.mjs';
import {mapLayout} from './geometry18.mjs';
import {movieFrame,nextFrame,circleLayout,matchLegend} from './statmaps19.mjs';
import {moveCategory,transpose} from './legend34.mjs';
import {compactLegend} from './Theme.jsx';
import maps from './statmaps19.json';
import {Compare34} from './Compare34.jsx';

const format=x=>x==null?'No data':Number(x.toFixed(6)).toLocaleString('en-US',{maximumFractionDigits:6});

function Panel({title,layout,style,keys,links,selected,values,compare}){
  const {locations,areas,radius}=layout;
  const {classes,legend}=style;
  const compact=compactLegend(legend);
  const [order,reorder]=useState(()=>legend.map((_,i)=>i));
  const [colors,paint]=useState({});
  const [hover,inspect]=useState(null);
  const {bind,overlay}=useBrush(layout,
    box=>locations.flatMap((p,i)=>inside(box,p)?[i]:[]),links,
    (_,slot)=>slot==null?[]:[+slot]);
  const n=legend.map(()=>0);
  selected.forEach(i=>n[classes[i]]++);
  const fill=id=>colors[id]||legend[id].color;
  const drag=useRef(null);
  function swap(from,to){
    const next=transpose(order,legend.map((_,i)=>fill(i)),from,to);
    if(next){reorder(next.order);if(style.codes)paint(next.colors)}
  }
  return <div className="stat-panel">
    <header><strong>{title}</strong>
      <span>{hover==null?keys.length+' records':keys[hover]+' · '+(values?format(values[hover]):legend[classes[hover]].label)}</span>
    </header>
    <svg data-panel={title} viewBox="0 0 620 500" aria-label={title} {...bind}>
      {locations.map(([cx,cy],i)=>{
        const hit=selected.has(i),props={'data-slot':i,'data-selected':hit,'data-class':classes[i],
          fill:hit?'#ff6818':fill(classes[i]),onPointerEnter:()=>inspect(i),onPointerLeave:()=>inspect(null),
          stroke:hit?'#ad420b':areas?'#657e8a':'#fff',strokeWidth:hit?1.6:areas?.55:.95};
        return areas?.[i]?<path key={i} d={areas[i]} fillRule="evenodd" {...props}/>:
          <circle key={i} cx={cx} cy={cy} r={radius?radius[i]:3} {...props}/>;
      })}
      {overlay}
    </svg>
    <div className="stat-legend" aria-label={title+' legend'}>
      {order.map((i,j)=><div key={i} {...(style.codes?moveCategory(drag,i,order,swap):{})}>
        {compare?<span style={{display:'block',width:14,height:14,borderRadius:3,background:fill(i)}}/>:
        <input type="color" aria-label={'Change color of '+legend[i].label}
          value={fill(i).startsWith('#')?fill(i):'#647189'} style={{background:fill(i)}}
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
  </div>;
}

function Movie({result,keys,links,field}){
  const {order,left}=result;
  const [frame,seek]=useState(0),[cumulative,accumulate]=useState(true);
  const [playing,play]=useState(false),[loop,repeat]=useState(false),[reverse,flip]=useState(false),[speed,rate]=useState(2);
  const selector=useRef();
  selector.current=links.onSelect;
  function show(i,c=cumulative){
    seek(i);
    selector.current(movieFrame(order,i,c),'replace');
  }
  function step(back){
    const next=nextFrame(frame,order.length,back,loop);
    if(next===null){play(false);return;}
    show(next);
  }
  useEffect(()=>{
    if(!playing)return;
    const timer=setTimeout(()=>step(reverse),1000/speed);
    return ()=>clearTimeout(timer);
  },[playing,frame,speed,loop,reverse,cumulative]);
  const slot=order[frame-1];
  return <div className="movie-tools">
    <p>Animation · {field}</p>
    <output data-frame={frame}>{frame?frame+' / '+order.length+' · ID '+keys[slot]+' · '+format(left.values[slot]):'Ready · '+order.length+' records'}</output>
    <input aria-label="Observation" id="movie-frame" type="range" min={0} max={order.length} value={frame}
      onChange={e=>{play(false);show(+e.target.value);}}/>
    <div className="stat-row">
      <button id="movie-back" aria-label="Step backward" onClick={()=>{play(false);step(true);}}>◀◀</button>
      <button id="movie-play" onClick={()=>{
        if(!playing)show(nextFrame(frame,order.length,reverse,true));
        play(!playing);
      }}>{playing?'Pause':'Play'}</button>
      <button id="movie-next" aria-label="Step forward" onClick={()=>{play(false);step(false);}}>▶▶</button>
    </div>
    <label>Speed · {speed} steps/s<input aria-label="Speed" type="range" min={1} max={10} value={speed} onChange={e=>rate(+e.target.value)}/></label>
    <label><input type="checkbox" checked={loop} onChange={e=>repeat(e.target.checked)}/> Loop</label>
    <label><input type="checkbox" checked={reverse} onChange={e=>flip(e.target.checked)}/> Reverse</label>
    <label><input id="movie-cumulative" type="checkbox" checked={cumulative}
      onChange={e=>{accumulate(e.target.checked);if(frame)show(frame,e.target.checked);}}/> Cumulative</label>
    <button onClick={()=>{play(false);show(0);}}>Reset</button>
  </div>;
}

function Tool({kind,state,owner,send,query,onClose,meta,outline}){
  const movie=kind==='movie',cart=kind==='cartogram',match=kind==='colocation',compare=kind==='compare';
  const columns=match?meta.integer:meta.fields;
  const [x,choose]=useState(()=>{
    const initial=compare?['pop','popdens']:match?['zika_d','mic_d']:movie?['sanitation','infra']:['housing','housing'];
    return initial.map((f,i)=>columns.includes(f)?f:columns[i]||columns[0]||'');
  });
  const [descending,desc]=useState(false),[iterations,improve]=useState(100),[style,shade]=useState('box15');
  const [data,display]=useState(null),[error,fail]=useState(''),[busy,wait]=useState(false);
  const [output,rename]=useState('COLOC');
  const live=useRef();
  live.current={query,send,rev:state.rev};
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
  const settings=useMemo(()=>({model:'statmap',method:kind,x,options:{descending,iterations,style}}),
    [kind,x,descending,iterations,style]);
  // Serialize rapid changes: desktop allows one outstanding study per window.
  const queue=useRef(Promise.resolve());
  useEffect(()=>{
    let stale=false;
    display(null);fail('');
    queue.current=queue.current.then(async()=>{
      if(stale)return;
      if(x.some(v=>!v)||match&&new Set(x).size!==x.length){fail('Select two or more distinct integer fields.');return;}
      try{
        const next=await live.current.query(settings);
        if(!stale)display(next);
      }catch(e){if(!stale)fail(e.message);}
    });
    return ()=>{stale=true;links.onCancel();};
  },[settings]);
  const layout=useMemo(()=>outline?mapLayout(outline):data?circleLayout(data):null,[outline,cart&&data]);
  const selected=new Set(state.selectedSlots||[]);
  const fields=match?['Variable 1','Variable 2']:(movie||compare)?['Variable','Compare with']:['Circle Size','Circle Color'];
  async function save(){
    if(!data||busy)return;
    wait(true);fail('');
    try{await query({model:'save_colocation',keys:meta.keys,fields:[{field:output.trim(),values:data.codes}]});}
    catch(e){fail(e.message);}
    finally{wait(false);}
  }
  const panels=data?(movie||compare)?[data.left,data.right]:cart?[data.color]:[{...data,legend:matchLegend(data)}]:[];
  return <div className="stat-view" data-study={kind} data-count={selected.size} data-revision={state.rev}>
    <style>{css}</style>
    <section>{panels.length?panels.map((p,i)=><Panel key={i+JSON.stringify(settings)} title={match?x.join(' ∩ '):cart?x[0]+' · '+x[1]:x[i]}
      style={p} compare={compare} values={cart?data.size:p.values} {...{layout,selected,links}} keys={meta.keys}/>):
      <span role="status">{error?'Check map options.':'Preparing map…'}</span>}</section>
    <aside>
      <h2>{maps[kind]}</h2><small>{state.name} · {selected.size} selected</small>
      <fieldset disabled={busy}>
        {x.map((value,i)=><label key={i}>{fields[i]||'Variable '+(i+1)}
          <select data-stat-field={i} value={value} onChange={e=>{choose(x.map((v,j)=>i===j?e.target.value:v));improve(100);}}>
            {columns.map(c=><option key={c} disabled={match&&x.includes(c)&&c!==value}>{c}</option>)}
          </select></label>)}
        {compare&&<Compare34 result={data} onSelect={links.onSelect} {...{x,selected,style,shade}}/>}
        {match&&<>
          <div className="stat-row">
            <button disabled={x.length>=Math.min(columns.length,16)} onClick={()=>choose([...x,columns.find(c=>!x.includes(c))])}>Add Variable</button>
            <button disabled={x.length<=2} onClick={()=>choose(x.slice(0,-1))}>Remove</button>
          </div>
          <small>Matching codes keep their value. Mismatch is saved as {data?.mismatch??'a separate code'}. Missing values remain empty.</small>
          <label>Result variable<input id="colocation-name" value={output} onChange={e=>rename(e.target.value)}/></label>
          <button className="primary" disabled={!data||!output.trim()} id="colocation-save" onClick={save}>Save Categories</button>
        </>}
        {movie&&<><label>Order<select id="movie-order" value={descending?'desc':'asc'} onChange={e=>desc(e.target.value==='desc')}>
          <option value="asc">Ascending</option><option value="desc">Descending</option>
        </select></label>
        {data&&<Movie key={JSON.stringify(settings)} result={data} keys={meta.keys} links={links} field={x[0]}/>}</>}
        {cart&&<>
          <label>Map type<select id="cartogram-style" value={style} onChange={e=>shade(e.target.value)}>
            <option value="box15">Box Map · 1.5</option><option value="box30">Box Map · 3.0</option>
            <option value="geoquantile">Quantile Map · 5</option><option value="geoequal">Equal Intervals · 5</option>
          </select></label>
          <small>Area uses GeoDa’s exponential transform of standardized circle sizes. Color uses the selected map classification.</small>
          <p>Improve Cartogram</p>
          <output data-iterations={iterations}>{iterations} iterations</output>
          <div className="stat-row">{[10,100,500].map(n=><button key={n} data-extra={n} disabled={!data||iterations+n>5000||(iterations+n)*meta.keys.length**2>5e8}
            onClick={()=>improve(iterations+n)}>+{n}</button>)}</div>
          <button onClick={()=>improve(100)}>Reset</button>
        </>}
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
  return info?<Tool {...props} {...info}/>:<p role="status">Loading map variables…</p>;
}

const css=`
.stat-view{height:100%;display:grid;grid-template-columns:minmax(0,1fr) minmax(228px,24%);background:#f6f9fc;color:#163551;font:13px system-ui;font-variant-numeric:tabular-nums}
.stat-view section{display:flex;gap:1px;background:#d6e1eb;min-height:0}
.stat-panel{display:grid;grid-template-rows:auto minmax(0,1fr) auto;flex:1;min-width:0;background:white}
.stat-panel header{display:flex;flex-wrap:wrap;gap:6px;justify-content:space-between;align-items:center;padding:14px 16px}
.stat-panel header strong{font-size:16px;overflow-wrap:anywhere}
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
.stat-view small,.stat-panel header span{font-size:12px;color:#4c6881;line-height:1.5}
.stat-view fieldset,.movie-tools{min-width:0;border:none;padding:0;display:grid;gap:12px;align-content:start;margin:14px 0 0}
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
`;
