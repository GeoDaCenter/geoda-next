import {LinkedStat} from './MapWindow.jsx';
import React,{useState,useMemo,useLayoutEffect,useRef} from 'react';
import {circleLayout} from './statmaps19.mjs';
import {mapLayout} from './geometry18.mjs';

const styles={box15:'Box Map · 1.5',box30:'Box Map · 3.0',percentile:'Percentile Map',
  stddev:'Standard Deviation Map',unique:'Unique Values Map',
  geoquantile:'Quantile Map',geoequal:'Equal Intervals',geojenks:'Natural Breaks'};
const counts=[100,500,1000];
const timed=[[5,5000],[30,10000],[60,20000]];
const nextFrame=()=>new Promise(done=>requestAnimationFrame(done));

function estimate(ms){
  return ms<1000?Math.max(1,Math.ceil(ms))+' ms':(ms/1000).toFixed(1)+' s';
}
function Improve60({ms,start,disabled}){
  return <div className="improve60">
    <div className="stat-row">{counts.map(n=>
      <button type="button" key={n} data-extra={n} disabled={disabled} onClick={()=>start(n)}>
        <b>+{n.toLocaleString('en-US')}</b><small>≈ {estimate(n*ms)}</small>
      </button>)}</div>
    <div className="stat-row">{timed.map(([seconds,cap])=>{
      const n=Math.min(cap,Math.max(1,Math.ceil(1000*seconds/ms)));
      return <button key={seconds} type="button" disabled={disabled} data-seconds={seconds}
        title={'Up to '+cap.toLocaleString('en-US')+' iterations'} onClick={()=>start(cap,seconds)}>
        <b>{seconds} s</b><small>≈ {n.toLocaleString('en-US')}</small>
      </button>;
    })}</div>
  </div>;
}

function Menu60({close,controls,compare,toggle,save,styles,color,change}){
  const dialog=useRef(null);
  useLayoutEffect(()=>{const el=dialog.current;el.showModal();return ()=>el.close()},[]);
  return <dialog className="cart-menu" ref={dialog} aria-label="Cartogram options" onCancel={close}>
    <strong>Improve Cartogram</strong>
    <Improve60 {...controls} start={(...args)=>{close();controls.start(...args)}}/>
    <label>Change Current Map Type<select data-cart-type="" value={color} onChange={e=>{close();change(e.target.value)}}>
      {styles}
    </select></label>
    <button data-compare-cart="" onClick={()=>{close();toggle()}}>{compare?'Hide':'Show'} linked map</button>
    <button data-save-cart="" onClick={()=>{close();save()}}>Save Categories</button>
    <button onClick={close}>Close</button>
  </dialog>;
}

function CartSave({data,meta,query,cancel}){
  const [name,rename]=useState('CATEGORIES');
  const [busy,wait]=useState(false),[error,fail]=useState('');
  const dialog=useRef(null);
  useLayoutEffect(()=>{const el=dialog.current;el.showModal();el.querySelector('input').select();return ()=>el.close()},[]);
  async function apply(e){
    e.preventDefault();
    const field=name.trim();
    if(!field||busy)return;
    if(meta.fields.some(k=>k.toLowerCase()===field.toLowerCase()))return fail('Choose a new variable name.');
    wait(true);
    try{await query({model:'save_cartogram',keys:meta.keys,fields:[{field,values:data.color.codes}]});}
    catch(e){fail(e.message);wait(false)}
  }
  return <dialog ref={dialog} className="cart-menu" aria-label="Save Categories" onCancel={e=>{e.preventDefault();if(!busy)cancel()}}>
    <form onSubmit={apply}>
      <strong>Save Categories</strong>
      <label>New field<input id="cartogram-output" value={name} onChange={e=>rename(e.target.value)}/></label>
      <small>Circle Color classes start at 1. Missing values remain blank.</small>
      {error&&<p role="alert">{error}</p>}
      <div className="stat-row">
        <button type="button" onClick={cancel} disabled={busy}>Cancel</button>
        <button type="submit" className="primary" id="cartogram-apply" disabled={busy||!name.trim()}>OK</button>
      </div>
    </form>
  </dialog>;
}

const css=`
.stat-view .improve60{display:grid;gap:5px}
.stat-view .improve60 button{display:grid;gap:3px;padding:6px 2px}
.stat-view .improve60 small{font-size:11px;white-space:nowrap}
.stat-view .cart-menu{width:min(315px,90vw);padding:15px;border:1px solid #bccddd;border-radius:9px;
  box-shadow:0 15px 44px #0c345838;color:#143350;font:13px/1.4 system-ui}
.stat-view .cart-menu::backdrop{background:#13273a2d}
.stat-view .cart-menu[open],.stat-view .cart-menu form{display:grid;gap:12px}
.stat-view .cart-menu strong{font-size:15px}
.stat-view progress{width:100%;accent-color:#027b71}
.stat-view [data-study-progress]{display:grid;gap:6px}
.stat-view .cart60-grid{min-width:0;overflow:auto}
.stat-view .cart60-grid .stat-panel{min-width:234px}
.stat-view .cart60-grid .stat-panel header span{overflow-wrap:anywhere}
.stat-view .cart60-grid:focus-visible{outline:2px solid #167e7e;outline-offset:-2px}
`;

export function Cartogram60({meta,Panel,sharedStyle,state,owner,send,query,onClose}){
  const n=meta.keys.length;
  const initial=meta.fields.includes('housing')?'housing':meta.fields[0];
  const [spec,setSpec]=useState({size:initial,color:initial,style:'box15',k:5});
  const [data,setData]=useState(null),[outline,setOutline]=useState(null),[compare,pair]=useState(false);
  const [busy,setBusy]=useState('initial'),[goal,target]=useState(0),[ms,measure]=useState(1);
  const [error,fail]=useState(''),[dialog,show]=useState(''),[colors,tint]=useState({});
  const control=useRef({serial:0,active:false,stop:false}),current=useRef();
  current.current={query,send,rev:state.rev};
  const status=control.current;
  const maxBatch=Math.max(1,Math.min(5000,Math.floor(500000000/(n*n))));
  const resetCount=Math.min(100,maxBatch);
  const layout=useMemo(()=>data?circleLayout(data):null,[data?.locations]);
  const selected=new Set(state.selectedSlots||[]);
  const emit=(phase,slots=[],mode='replace')=>{
    status.active=['start','preview'].includes(phase);
    current.current.send({owner,phase,slots,mode,base:current.current.rev});
  };
  const links={
    onPreview:(s,m)=>emit(status.active?'preview':'start',s,m),
    onSelect:(s,m)=>emit(status.active?'finish':'select',s,m),
    onCancel:()=>{if(status.active)emit('cancel')}
  };
  const ask=(method,x,options)=>current.current.query({model:'statmap',method,x,options});
  async function run(next,amount=resetCount,seconds=0,base=null){
    const serial=++status.serial;
    status.stop=false;
    const start=performance.now(),prior=base?.iterations||0;
    let result=base,remaining=amount,average=ms;
    setBusy(base?'improve':'initial');fail('');target(prior+amount);
    try{
      while(remaining>0&&!status.stop&&serial===status.serial){
        const elapsed=performance.now()-start;
        if(seconds&&elapsed>=seconds*1000)break;
        const time=seconds?Math.min(120,seconds*1000-elapsed):120;
        const split=base?Math.max(1,Math.min(Math.ceil(time/average),Math.ceil(amount/2))):resetCount;
        const iterations=Math.min(maxBatch,remaining,split,500);
        const options={style:next.style,k:next.k,iterations};
        if(result){
          const {color,...checkpoint}=result;
          options.resume=checkpoint;
        }
        const before=performance.now();
        result=await ask('cartogram',[next.size,next.color],options);
        if(serial!==status.serial)return;
        const cost=Math.max(.001,(performance.now()-before)/iterations);
        average=remaining===amount?cost:.7*average+.3*cost;
        measure(average);setData(result);
        remaining-=iterations;
        if(remaining>0)await nextFrame();
      }
    }catch(e){if(serial===status.serial)fail(e.message);}
    finally{if(serial===status.serial)setBusy('');}
  }
  useLayoutEffect(()=>{
    run(spec);
    return ()=>{status.serial++;links.onCancel()};
  },[]);
  async function change(patch){
    const next={...spec,...patch};
    if(next.style==='unique'&&!meta.integer.includes(next.color))
      next.color=meta.integer.includes('zika_d')?'zika_d':meta.integer[0];
    if(!next.color)return;
    setSpec(next);fail('');
    if(next.color!==spec.color||next.style!==spec.style||next.k!==spec.k)tint({});
    if(next.size!==spec.size||!data){setData(null);return run(next);}
    setBusy('color');
    try{
      const color=await ask('cart_color',[next.color],{style:next.style,k:next.k});
      setData({...data,color});
    }catch(e){fail(e.message);setSpec(spec);}
    finally{setBusy('');}
  }
  async function toggle(){
    if(outline)return pair(!compare);
    setBusy('map');fail('');
    try{setOutline(mapLayout(await ask('outlines',[],{})));pair(true);}
    catch(e){fail(e.message);}
    finally{setBusy('');}
  }
  const controls={ms,disabled:!!busy||!data,start:(amount,seconds)=>run(spec,amount,seconds,data)};
  const styleOptions=Object.entries(styles).map(([value,name])=>
    <option key={value} value={value} disabled={value==='unique'&&!meta.integer.length}>{name}</option>);
  const key=JSON.stringify([spec.size,spec.color,spec.style,spec.k,data?.color.legend.length]);
  const panel={keys:meta.keys,links,selected,style:data?.color,sharedColors:[colors,tint]};
  const popup=()=>{if(!busy&&data)show('menu')};
  return <div className="stat-view" data-study="cartogram" data-count={selected.size} data-revision={state.rev}>
    <style>{sharedStyle+css}</style>
    <section className="cart60-grid" onContextMenu={e=>{e.preventDefault();popup()}} tabIndex={0}
      onKeyDown={e=>{if(e.key==='ContextMenu'||(e.key==='F10'&&e.shiftKey)){e.preventDefault();popup()}}}>
      {data?<Panel key={key} title={spec.size+' · '+spec.color} values={data.size} {...panel} layout={layout}/>:
        <span role="status">{error?'Check map options.':'Preparing cartogram…'}</span>}
      {compare&&outline&&data&&<LinkedStat role="outline" title={spec.color} keys={meta.keys}
        style={data.color} layout={outline} colors={colors}/>}
    </section>
    <aside>
      <h2>Cartogram</h2><small>{state.name} · {selected.size} selected</small>
      <fieldset disabled={!!busy}>
        {['size','color'].map((k,i)=><label key={k}>{i?'Circle Color':'Circle Size'}
          <select data-stat-field={i} value={spec[k]} onChange={e=>change({[k]:e.target.value})}>
            {(i&&spec.style==='unique'?meta.integer:meta.fields).map(c=><option key={c}>{c}</option>)}
          </select>
        </label>)}
        <label>Map type<select id="cartogram-style" value={spec.style}
          onChange={e=>change({style:e.target.value})}>{styleOptions}</select></label>
        {spec.style.startsWith('geo')&&<label>Classes<select id="cartogram-k" value={spec.k}
          onChange={e=>change({k:+e.target.value})}>
          {Array.from({length:9},(_,i)=><option key={i}>{i+2}</option>)}
        </select></label>}
        <small>Circle area follows GeoDa’s exponential transformation of standardized size. Reclassifying color keeps the layout.</small>
        <label><input type="checkbox" id="cartogram-pair" checked={compare} disabled={!data} onChange={toggle}/> Show linked map</label>
        <p>Improve Cartogram</p>
        <output data-iterations={data?.iterations||0}>{(data?.iterations||0).toLocaleString('en-US')} iterations</output>
        <Improve60 {...controls}/>
        <small>Choose additional iterations or a time budget. Estimates use the latest calculation.</small>
        <div className="stat-row">
          <button id="cartogram-reset" onClick={()=>run(spec)}>Reset</button>
          <button id="cartogram-save" disabled={!data} onClick={()=>show('save')}>Save Categories</button>
        </div>
      </fieldset>
      {busy==='improve'&&<div data-study-progress="" role="status">
        <progress value={data.iterations} max={goal}/>
        <button id="cartogram-stop" onClick={()=>{status.stop=true}}>Stop after current batch</button>
      </div>}
      {error&&<p role="alert">{error}</p>}
      <button style={{marginTop:12}} onClick={onClose}>Close</button>
    </aside>
    {dialog==='menu'&&<Menu60 controls={controls} compare={compare} toggle={toggle} close={()=>show('')}
      styles={styleOptions} color={spec.style} change={style=>change({style})} save={()=>show('save')}/>}
    {dialog==='save'&&<CartSave {...{data,meta,query}} cancel={()=>show('')}/>}
  </div>;
}
