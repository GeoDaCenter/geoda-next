import {groupOf,periodLabel,plotPeriods} from './time20.mjs';
import {VariableColumn} from './VariableColumn.jsx';
import {StudySelection} from './ConnectivitySave.jsx';
import {palette,selectionAlpha} from './palette106.mjs';
import {flushSync} from 'react-dom';
import {useMapText,usePlotText} from './locale.jsx';
import {copyPng,legendImage} from './Map33.jsx';
import {LinkedStat} from './MapWindow.jsx';
import {useDark,displayMap} from './Appearance.jsx';
import React,{useState,useMemo,useLayoutEffect,useRef} from 'react';
import {useCartogramNavigation,useSvgNavigation} from './CartogramNavigation.jsx';
import {circleLayout} from './statmaps19.mjs';
import {mapLayout} from './geometry18.mjs';

import {MapCategoryDialog} from './Category18.jsx';
import {ShapeOptions} from './LisaOptions.jsx';
import {styles,cartClasses,cartStyle,automaticCartogram,defaultIterations,improvements} from './cartogram.cjs';

function Variables({time,fields,integer,initial,apply,cancel}){
  const t=useMapText();
  const [size,setSize]=useState(initial.size),[color,setColor]=useState(initial.color);
  const [follow,setFollow]=useState(initial.size===initial.color);
  const eligible=initial.style==='unique'?integer:fields;
  const matched=eligible.includes(size);
  const colorTime=initial.style!=='unique'||!time?time:{...time,groups:time.groups.map(g=>({
    ...g,fields:g.fields.map(f=>eligible.includes(f)?f:'')
  }))};
  return <form className="map-fields cart-fields" aria-label="Cartogram Variables"
    onSubmit={e=>{e.preventDefault();apply({size,color,style:initial.style});}}
    onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();cancel();}}}>
    <h2>{t('Cartogram Variables')}</h2>
    <div className="cart-columns">
      {[['Circle Size',size,f=>{setSize(f);if(follow&&eligible.includes(f))setColor(f);else setFollow(false)}],
        ['Circle Color',color,f=>{setFollow(false);setColor(f)}]].map(([label,value,change],i)=>
        time?.groups.length?<VariableColumn key={label} index={i} label={label} fields={[size,color]}
          columns={(i?eligible:fields).filter(f=>!groupOf(time,f))} time={i?colorTime:time}
          variableId={'cart-field-'+i} periodId={'cart-time-'+i} onChange={next=>change(next[i])}/>:
        <label key={label}>{t(label)}
          <select aria-label={t(label)} size={Math.min(12,Math.max(4,fields.length))} autoFocus={!i}
            value={value} onChange={e=>change(e.target.value)}>
            {(i?eligible:fields).map(f=><option key={f}>{f}</option>)}
          </select>
        </label>)}
    </div>
    {initial.style==='unique'&&<p>{t('Unique Values · Choose an integer Circle Color variable.')}</p>}
    <label><input type="checkbox" disabled={!matched} checked={matched&&follow} onChange={e=>{
      setFollow(e.target.checked);if(e.target.checked)setColor(size);
    }}/> {t('Match color to size')}</label>
    <div className="stat-row">
      <button type="submit" className="primary" data-cart-create="" disabled={!size||!color}>{t('OK')}</button>
      <button type="button" onClick={cancel}>{t('Cancel')}</button>
    </div>
  </form>;
}
const timed=[[5,5000],[30,10000],[60,20000]];
const nextFrame=()=>new Promise(done=>requestAnimationFrame(done));

function estimate(ms){
  return ms<1000?Math.max(1,Math.ceil(ms))+' ms':(ms/1000).toFixed(1)+' s';
}
function Improve60({ms,start,disabled}){
  const t=useMapText();
  return <div className="improve60">
    <div className="stat-row" style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)'}}>{improvements.map(n=>
      <button type="button" key={n} data-extra={n} disabled={disabled} onClick={()=>start(n)}>
        <b>+{n.toLocaleString('en-US')}</b><small>≈ {estimate(n*ms)}</small>
      </button>)}</div>
    <div className="stat-row">{timed.map(([seconds,cap])=>{
      const n=Math.min(cap,Math.max(1,Math.ceil(1000*seconds/ms)));
      return <button key={seconds} type="button" disabled={disabled} data-seconds={seconds}
        title={t('Up to')+' '+cap.toLocaleString('en-US')+' '+t('iterations')} onClick={()=>start(cap,seconds)}>
        <b>{seconds} s</b><small>≈ {n.toLocaleString('en-US')}</small>
      </button>;
    })}</div>
  </div>;
}

function CartSave({data,meta,query,cancel}){
  const t=useMapText();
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
      <strong>{t('Save Categories')}</strong>
      <label>{t('New field')}<input id="cartogram-output" value={name} onChange={e=>rename(e.target.value)}/></label>
      <small>{t('Circle Color classes start at 1. Missing values remain blank.')}</small>
      {error&&<p role="alert">{error}</p>}
      <div className="stat-row">
        <button type="button" onClick={cancel} disabled={busy}>{t('Cancel')}</button>
        <button type="submit" className="primary" id="cartogram-apply" disabled={busy||!name.trim()}>{t('OK')}</button>
      </div>
    </form>
  </dialog>;
}

// Export the displayed camera, brush and ordered legend at 2x resolution.
function cartPng({layout,thematic,ids,fill,selected,camera,title,visual}){
  const style={...visual,order:ids,colors:fill};
  const key=legendImage({...thematic,field:title,mapStyle:style},style);
  const canvas=document.createElement('canvas');
  canvas.width=key.width+1240;
  canvas.height=Math.max(1000,key.height);
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=visual.background;
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(key,0,0);
  ctx.translate(key.width,0);
  ctx.fillStyle=visual.map_background;
  ctx.fillRect(0,0,1240,canvas.height);
  ctx.beginPath();
  ctx.rect(0,0,1240,1000);
  ctx.clip();
  const [x,y,z]=camera;
  ctx.translate(620,500);
  ctx.scale(2*z,2*z);
  ctx.translate(-620*x,-500*y);
  ctx.lineWidth=.55;
  const [chosenAlpha,otherAlpha]=selectionAlpha(visual,true);
  layout.locations.forEach(([cx,cy],i)=>{
    ctx.globalAlpha=selected.size?(selected.has(i)?chosenAlpha:otherAlpha)/255:1;
    ctx.fillStyle=fill[thematic.classes[i]];
    ctx.beginPath();
    ctx.arc(cx,cy,layout.radius[i],0,2*Math.PI);
    ctx.fill();
    if(visual.outlines){
      ctx.strokeStyle=visual.categoryOutlines?.[thematic.classes[i]]||visual.outline;
      ctx.stroke();
    }
  });
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('PNG encoding failed.'))));
}

const css=`
.stat-view .cart60-grid .stat-panel:has(.cart-status){grid-template-rows:auto minmax(0,1fr) auto auto}
.stat-view .cart-status{grid-column:1/-1;padding:4px 10px;background:#f5f9fb;border-top:1px solid #d6e1eb;font-size:12px}
.stat-view .cart-fields{width:min(460px,90%);box-sizing:border-box;box-shadow:0 6px 20px #16355115}
.stat-view .cart-fields h2{font-size:16px;margin:0 0 14px}
.stat-view .cart-fields .cart-columns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.stat-view .cart-fields .cart-columns label{display:grid;min-width:0;font-weight:600}
.stat-view .cart-fields .rate-choice label+label{display:flex;align-items:center;gap:6px;margin-top:6px}
.stat-view .cart-fields .rate-choice label+label select{flex:1;min-width:0}
.stat-view .cart-fields .cart-columns select{width:100%;font-weight:400;max-height:36vh}
.stat-view .cart-fields .stat-row{margin-top:12px;justify-content:flex-end}
.stat-view .cart-fields button{min-width:76px}
.stat-view .improve60{display:grid;gap:5px}
.stat-view .improve60 button{display:grid;gap:3px;padding:6px 2px}
.stat-view .improve60 small{font-size:11px;white-space:nowrap}
.stat-view .cart-menu{width:min(315px,90vw);padding:15px;border:1px solid #bccddd;border-radius:9px;
  box-shadow:0 15px 44px #0c345838;color:#143350;font:13px/1.4 system-ui}
.stat-view .cart-menu::backdrop{background:#13273a2d}
.stat-view .cart-menu[open],.stat-view .cart-menu form{display:grid;gap:12px}
.stat-view .cart-menu strong{font-size:15px}
.stat-view progress{width:100%;accent-color:#027b71}
.stat-view .cart-actions{display:flex;align-items:center;flex-wrap:wrap;gap:4px;flex:none}
.stat-view .cart-actions [data-study-progress]{display:flex;align-items:center;flex:1;gap:6px;font-size:12px;padding:0 6px}
.stat-view .cart-actions progress{min-width:24px;width:0;flex:1}
.stat-view .cart-actions [data-study-progress] button{white-space:nowrap}
.stat-view .cart60-grid{min-width:0;overflow:auto;flex-direction:column}
.stat-view .cart60-grid .stat-panel{min-height:0}
.stat-view .cart-tools{display:flex;gap:3px;background:#f7fafc;padding:3px 9px}
.stat-view .cart-tools button{display:grid;place-items:center;padding:2px;border:1px solid transparent;background:transparent}
.stat-view .cart-tools img{width:22px;height:22px}
.stat-view .cart-tools button:nth-child(2){margin-right:8px}
.stat-view .cart-tools button[aria-pressed=true]{border-color:#52918d;background:#ddf3ef}
.stat-view .cart60-grid .stat-panel{min-width:234px}
.stat-view .cart60-grid .stat-panel header span{overflow-wrap:anywhere}
.stat-view .cart60-grid:focus-visible{outline:2px solid #167e7e;outline-offset:-2px}
`;

// Geographic companion has its own camera and legend. Brushing operates
// on the shared row slots, never on the displaced circle coordinates.
export function CartogramOutline({state,run,model,Panel,selected,links,epoch,owner}){
  const t=usePlotText();
  const [camera,move]=useState([.5,.5,1]);
  const [shape,setShape]=useState('rectangle');
  const [legendWidth,width]=useState();
  const [legendPosition,placeLegend]=useState(null);
  const [appearance,changeAppearance]=useState({});
  const [local,paint]=useState(null);
  const [saving,prompt]=useState(false);
  const {layout,keys,title,style,colors}=model;
  const signature=JSON.stringify([title,style.method,style.legend,colors]);
  const fill=local?.signature===signature?local.colors:colors??{};
  const active=new Set(selected);
  const [generation,redraw]=useState(0);
  const nav=useSvgNavigation(camera,move,layout,()=>
    links.onSelect(keys.flatMap((_,i)=>active.has(i)?[]:[i]),'replace'),
    ()=>redraw(i=>i+1),620,500,'Map tools');
  const tools={t,epoch,owner,legendPosition,placeLegend,legendWidth,
    resizeLegend:(w,p)=>{width(w||undefined);if(p)placeLegend(p)},
    appearance:{outlines:true,outline:'#657e8a',...appearance},changeAppearance,
    actions:<button data-cart-selection="" onClick={()=>prompt(true)}>{t('Save Selection')}</button>,
    pages:{'Selection Shape':<ShapeOptions {...{shape,setShape}}/>}};
  return <div className="stat-view" data-compact="true" data-cart-outline="">
    <style>{css}</style>
    {saving&&<StudySelection {...{state,run}} close={()=>prompt(false)}/>}
    <section className="cart60-grid">
      <div className="cart-actions">{nav.toolbar}</div>
      <Panel key={generation+signature} {...{tools,title,keys,layout}} method={style.method}
        style={{...style,cartogram:false,codes:undefined}} selected={active}
        links={{...links,shape}} values={style.values} compare navigation={nav.bind}
        navigationOverlay={nav.overlay} sharedColors={[fill,next=>paint({signature,colors:next})]}/>
    </section>
  </div>;
}

export function Cartogram60({meta,Panel,sharedStyle,state,owner,send,query,onClose,record}){
  const t=usePlotText();
  const n=meta.keys.length;
  const saved=state.savedView,opts=saved?.options;
  const profiles=state.theme?.profiles??[];
  const initial=meta.fields[0];
  const [choosing,choose]=useState(!saved);
  const [spec,setSpec]=useState({size:saved?.fields[0]??initial,color:saved?.fields[1]??initial,
    style:opts?.style??'box15',k:opts?.k??5,
    naturalBreaks:opts?.naturalBreaks??(opts?.style==='geojenks'?'exact':'classic')});
  const time=state.theme?.time;
  const [syncFields,setSyncFields]=useState(opts?.syncFields??[true,true]);
  const [failedPeriod,setFailedPeriod]=useState();
  const lastPeriod=useRef(time?.index);
  const fields=[spec.size,spec.color];
  const periods=fields.some(f=>groupOf(time,f))?plotPeriods(time,fields,syncFields):null;
  const [sizeLabel,colorLabel]=periods?.axisLabels??fields;
  const naturalBreaks=spec.style==='geojenks'?spec.naturalBreaks:undefined;
  const [order,reorder]=useState(opts?.cartOrder??[]);
  const [data,setData]=useState(null),[outline,setOutline]=useState(null),[compare,pair]=useState(false);
  const [busy,setBusy]=useState('initial'),[goal,target]=useState(0),[ms,measure]=useState(1);
  const [error,fail]=useState(''),[dialog,show]=useState(''),[colors,tint]=useState(()=>({...opts?.cartColors}));
  const control=useRef({serial:0,active:false,stop:false}),current=useRef();
  current.current={query,send,rev:state.rev};
  const status=control.current;
  const maxBatch=Math.max(1,Math.min(5000,Math.floor(500000000/(n*n))));
  const resetCount=Math.min(defaultIterations,maxBatch);
  const [deferred,defer]=useState(!!saved&&!automaticCartogram(n,opts.cartIterations));
  const layout=useMemo(()=>data?circleLayout(data):null,[data?.locations]);
  const selected=new Set(state.selectedSlots||[]);
  const [legendWidth,setLegendWidth]=useState(opts?.legendWidth);
  function resizeLegend(width,position){
    setLegendWidth(width||undefined);
    if(position)placeLegend(position);
  }
  const [legendPosition,placeLegend]=useState(opts?.legendPosition??null);
  const night=useDark();
  const [appearance,changeAppearance]=useState(opts?.appearance??{});
  const [camera,setCamera]=useState(opts?.cartCamera??[.5,.5,1]);
  const emit=(phase,slots=[],mode='replace')=>{
    status.active=['start','preview'].includes(phase);
    current.current.send({owner,phase,slots,mode,base:current.current.rev});
  };
  const [showStatus,setShowStatus]=useState(opts?.status??true);
  const [shape,setShape]=useState(opts?.shape??'rectangle');
  const links={shape,
    onPreview:(s,m)=>emit(status.active?'preview':'start',s,m),
    onSelect:(s,m)=>emit(status.active?'finish':'select',s,m),
    onCancel:()=>{if(status.active)emit('cancel')}
  };
  const nav=useCartogramNavigation(camera,setCamera,layout,()=>
    links.onSelect(meta.keys.flatMap((_,i)=>selected.has(i)?[]:[i]),'replace'),()=>{if(!busy&&data)change({})});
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
        const split=base||amount>resetCount?Math.max(1,Math.min(Math.ceil(time/average),Math.ceil(amount/2))):resetCount;
        const iterations=Math.min(maxBatch,remaining,split,500);
        const options={...cartStyle(next,profiles),iterations};
        if(result){
          const {color,...checkpoint}=result;
          options.resume=checkpoint;
        }
        const before=performance.now();
        result=await ask('cartogram',[next.size,next.color],options);
        if(serial!==status.serial)return;
        const cost=Math.max(.001,(performance.now()-before)/iterations);
        average=remaining===amount?cost:.7*average+.3*cost;
        // Publish this batch before starting the next. The user must be able
        // to stop at the progress shown even on fast, small layers.
        if(base)flushSync(()=>{measure(average);setData(result)});
        else {measure(average);setData(result)}
        remaining-=iterations;
        if(remaining>0)await nextFrame();
      }
    }catch(e){if(serial===status.serial)fail(e.message);}
    finally{if(serial===status.serial)setBusy('');}
  }
  useLayoutEffect(()=>{
    if(saved&&!deferred)restore();
    else setBusy('');
    return ()=>{status.serial++;links.onCancel()};
  },[]);
  async function restore(){
    defer(false);
    await run(spec,opts.cartIterations);
    if(opts.linkedMap&&status.serial===1)await toggle();
  }
  async function change(patch,schemes=profiles){
    const next={...spec,...patch};
    if(next.style==='unique'&&!meta.integer.includes(next.color)){
      choose('unique');
      return;
    }
    if(!next.color)return;
    setFailedPeriod(undefined);setSpec(next);fail('');
    const reclassify=next.color!==spec.color||next.style!==spec.style||next.k!==spec.k||next.naturalBreaks!==spec.naturalBreaks;
    if(reclassify){tint({});reorder([]);changeAppearance(prev=>({...prev,categoryOutlines:undefined}));}
    if(next.size!==spec.size||!data){setCamera([.5,.5,1]);setData(null);return run(next);}
    setBusy('color');
    try{
      const color=await ask('cart_color',[next.color],cartStyle(next,schemes));
      setData({...data,color});
    }catch(e){fail(e.message);setSpec(spec);tint(colors);reorder(order);changeAppearance(appearance);}
    finally{setBusy('');}
  }
  // Serialize against Improve and the variable dialog. A color-only step
  // must preserve the exact circle layout, including improved iterations.
  useLayoutEffect(()=>{
    const index=time?.index;
    if(lastPeriod.current===index||busy||choosing||deferred)return;
    lastPeriod.current=index;
    setFailedPeriod(undefined);
    if(!periods||!data||periods.fields.every((f,i)=>f===fields[i]))return;
    const [size,color]=periods.fields;
    const next={...spec,size,color};
    const serial=++status.serial;
    setBusy('initial');
    async function refresh(){
      try{
        if(next.style==='unique'&&!meta.integer.includes(color))throw Error('Integer color required');
        const style=cartStyle(next,profiles);
        const result=size===spec.size
          ?{...data,color:await ask('cart_color',[color],style)}
          :await ask('cartogram',[size,color],{...style,iterations:resetCount});
        if(serial!==status.serial)return;
        setSpec(next);setData(result);fail('');
      }catch{
        if(serial===status.serial)setFailedPeriod(index);
      }finally{
        if(serial===status.serial)setBusy('');
      }
    }
    refresh();
  },[time?.index,busy,choosing,deferred]);
  async function toggle(){
    if(outline)return pair(!compare);
    setBusy('map');fail('');
    try{setOutline(mapLayout(await ask('outlines',[],{})));pair(true);}
    catch(e){fail(e.message);}
    finally{setBusy('');}
  }
  const controls={ms,disabled:!!busy||!data,start:(amount,seconds)=>run(spec,amount,seconds,data)};
  const styleOptions=<>{Object.entries(styles).map(([value,name])=>
    <option key={value} value={value} disabled={value==='unique'&&!meta.integer.length}>{t(name)}</option>)}
    {!!profiles.length&&<optgroup label={t('Custom Breaks')}>{profiles.map(p=>
      <option key={p.title} value={'custom:'+p.title}>{p.title}</option>)}</optgroup>}</>;
  const key=JSON.stringify([spec.size,spec.color,spec.style,spec.k,naturalBreaks,data?.color.legend.length]);
  const [settings,toggleSettings]=useState(opts?.showSettings??false);
  const compact=choosing||deferred||(!error&&!settings&&!!data);
  const thematic=useMemo(()=>{
    if(!data)return null;
    const quartiles=['','< 25%','25% – 50%','50% – 75%','> 75%'];
    const ramp=naturalBreaks==='classic'&&data.color.breaks.length?palette('sequential',data.color.breaks.length+1):[];
    const legend=data.color.legend.map((l,i)=>ramp[i]?{...l,color:ramp[i]}:spec.style.startsWith('box')&&quartiles[i]?
      {...l,label:quartiles[i]+'  '+l.label}:spec.style.startsWith('box')?
      {...l,label:l.label.replace(/^(Lower|Upper) outlier\b/,s=>t(s))}:l);
    return {...data.color,legend,cartogram:true,method:spec.style,unique:spec.style==='unique',coOrder:order.length===legend.length?order:undefined};
  },[data,spec.style,naturalBreaks,order,t]);
  const legend=thematic?.legend??[];
  const ids=order.length===legend.length?order:legend.map((_,i)=>i);
  const fill=legend.map((item,i)=>item.label==='No data'?item.color:colors[i]??item.color);
  const panel={keys:meta.keys,links,selected,navigation:nav.bind,style:thematic,sharedColors:[colors,tint],
    legendOrder:ids,changeOrder:reorder};
  useLayoutEffect(()=>{
    if(!data||busy){
      if(busy&&busy!=='initial')record?.(null,null);
      return;
    }
    record?.(fields,{...(periods?{syncFields}:{}),shape,status:showStatus,style:spec.style,k:spec.k,naturalBreaks,cartIterations:data.iterations,
      legendWidth,legendPosition,appearance,cartCamera:camera,cartColors:fill,cartOrder:ids,showSettings:settings,linkedMap:compare},
      {...(periods?{inputLabels:periods.axisLabels,missingPeriods:periods.missingPeriods,failedPeriod}:{}),
        iterations:data.iterations,breaks:data.color.breaks,naturalBreaks,
        naturalSeed:naturalBreaks&&cartStyle(spec).naturalSeed,legend:ids.map(id=>({...legend[id],id,color:fill[id]})),
        outputs:n<=1000?{keys:meta.keys,values:data.color.codes,...cartClasses(thematic),circles:data.locations.map(([x,y],i)=>({x,y,radius:data.radius[i]}))}:undefined});
  },[spec,time,syncFields,failedPeriod,data,busy,shape,showStatus,colors,order,settings,compare,camera,legendWidth,legendPosition,appearance]);
  function variables(next){
    choose(false);
    if(!data){const recipe={...spec,...next};setSpec(recipe);run(recipe);}
    else change(next);
  }
  if(choosing||deferred)return <div className="stat-view" data-compact="true" data-study="cartogram">
    <style>{sharedStyle+css}</style><section className="cart60-grid">
    {deferred?<div className="map-fields"><h2>{t('Restore Cartogram')}</h2>
      <p>{n} {t('circles')} · {opts.cartIterations.toLocaleString('en-US')} {t('iterations')}</p>
      <button onClick={restore}>{t('Recompute')}</button> <button onClick={onClose}>{t('Cancel')}</button></div>:
      <Variables time={time} fields={meta.fields} integer={meta.integer}
        initial={choosing==='unique'?{...spec,style:'unique',color:''}:spec} apply={variables} cancel={()=>data?choose(false):onClose()}/>}
    </section></div>;
  const solver=naturalBreaks&&<label>{t('Natural breaks algorithm')}
    <select data-cart-solver="" value={naturalBreaks} onChange={e=>change({naturalBreaks:e.target.value})}>
      <option value="classic">{t('Classic GeoDa')}</option>
      <option value="exact">{t('Exact Jenks')}</option>
    </select></label>;
  const hinge=spec.style==='box15'?'Hinge=1.5':spec.style==='box30'?'Hinge=3.0':styles[spec.style]??spec.style.slice(7);
  const title=t('Size')+': '+sizeLabel+' · '+(spec.style.startsWith('custom:')?hinge:t(hinge))+': '+colorLabel;
  const visual={outlines:true,outline:'#657e8a',...appearance};
  async function image(copy){
    try{
      const png=cartPng({layout,thematic,ids,fill,selected,camera,title,visual:displayMap(visual,night)});
      if(window.study?.saveCartogram){
        const bytes=new Uint8Array(await (await png).arrayBuffer());
        if(copy)return await window.study.copyImage(bytes);
        return await window.study.saveCartogram({bytes,name:'Cartogram',extension:'png',epoch:state.epoch});
      }
      if(copy)return await copyPng(png);
      const a=document.createElement('a');
      a.download='Cartogram - '+spec.color+'.png';
      const url=URL.createObjectURL(await png);
      a.href=url;
      a.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch(e){fail(e.message)}
  }
  const tools={busy,t,epoch:state.epoch,owner,legendWidth,resizeLegend,legendPosition,placeLegend,changeAppearance,
    appearance:visual,status:showStatus,
    actions:<>
    <button data-cart-variables="" onClick={()=>choose(true)}>{t('Cartogram Variables…')}</button>
    <button data-save-cart="" onClick={()=>show('save')}>{t('Save Categories…')}</button>
    <button data-cart-status="" aria-pressed={showStatus} onClick={()=>setShowStatus(!showStatus)}>{t('Show Status Bar')}</button>
    <button data-cart-selection="" onClick={()=>show('selection')}>{t('Save Selection')}</button>
    <button data-cart-copy="" onClick={()=>image(true)}>{t('Copy Image to Clipboard')}</button>
    <button data-cart-image="" onClick={()=>image(false)}>{t('Save Image As…')}</button>
    <button data-compare-cart="" onClick={toggle}>{t(compare?'Hide linked map':'Show linked map')}</button>
    <hr/>
  </>,pages:{
    'Classification Themes':<><label>{t('Map type')}<select data-cart-type="" value={spec.style}
      onChange={e=>change({style:e.target.value})}>{styleOptions}</select></label>
      {spec.style.startsWith('geo')&&<label>{t('Classes')}<select data-cart-classes="" value={spec.k}
        onChange={e=>change({k:Number(e.target.value)})}>
        {Array.from({length:9},(_,i)=><option key={i}>{i+2}</option>)}
      </select></label>}
      {solver}
      <button data-create-custom="" onClick={()=>show('categories')}>{t('Create New Custom…')}</button></>,
    ...(periods?{'Time Variable Options':<div>
      {fields.map((field,i)=>groupOf(time,field)&&<label key={i} style={{display:'grid',gridTemplateColumns:'auto minmax(0,1fr)',alignItems:'center',gap:6,padding:6}}>
        <input type="checkbox" data-cart-follow={i} checked={syncFields[i]} style={{width:'auto'}}
          onChange={e=>{const enabled=e.target.checked;setSyncFields(flags=>flags.map((flag,j)=>i===j?enabled:flag))}}/>
        <span>{t(i?'Circle Color':'Circle Size')} · {periods.axisLabels[i]}<br/>{t('Synchronize with Time Player')}</span>
      </label>)}
    </div>}:{}),
    'Improve Cartogram':<Improve60 {...controls}/>,
    'Selection Shape':<ShapeOptions {...{shape,setShape}}/>,
    'Color':<>
      <button aria-pressed={appearance.outlines!==false} onClick={()=>changeAppearance({...appearance,outlines:appearance.outlines===false})}>{t('Outlines Visible')}</button>
      <label>{t('Background Color')}<input type="color" value={displayMap(visual,night).map_background}
        onChange={e=>changeAppearance({...appearance,map_background:e.target.value})}/></label>
    </>
  }};
  return <div className="stat-view" data-compact={compact} data-study="cartogram" data-count={selected.size} data-revision={state.rev}>
    <style>{sharedStyle+css}</style>
    <section className="cart60-grid">
      {data&&<div className="cart-actions">{nav.toolbar}
        {periods&&failedPeriod!==undefined&&<span role="status">{t('Could not calculate this period. Keeping the previous cartogram.')} · {time.labels[failedPeriod]}</span>}
        {!!periods?.missingPeriods.length&&<span role="status">{t('No variable for this period')} · {periods.missingPeriods.map(
          ({slot,period})=>t(slot?'Circle Color':'Circle Size')+' ('+time.labels[period]+')').join(', ')}</span>}
        {busy==='improve'&&<div data-study-progress="" role="status">
          <progress value={data.iterations} max={goal} aria-label={t('Improve Cartogram')}/>
          <span>{data.iterations.toLocaleString()} / {goal.toLocaleString()}</span>
          <button id="cartogram-stop" onClick={()=>{status.stop=true}}>{t('Stop after current batch')}</button>
        </div>}
      </div>}
      {data?<Panel key={key} title={title} values={data.size} {...panel} layout={layout} tools={tools}
        settingsButton={<button className="map-settings" aria-expanded={!compact} disabled={!!busy}
          onClick={()=>toggleSettings(compact)}>{t(compact?'Map settings':'Hide settings')}</button>}/>:
        <span role="status">{error?'Check map options.':t('Preparing cartogram…')}</span>}
      {compare&&outline&&data&&<LinkedStat role="outline" title={colorLabel} keys={meta.keys}
        style={thematic} layout={outline} colors={colors}/>}
    </section>
    <aside hidden={compact}>
      <h2>{t('Cartogram')}</h2><small>{state.name} · {selected.size} {t('selected')}</small>
      <fieldset disabled={!!busy}>
        {['size','color'].map((k,i)=><label key={k}>{t(i?'Circle Color':'Circle Size')}
          <select data-stat-field={i} value={spec[k]} onChange={e=>change({[k]:e.target.value})}>
            {(i&&spec.style==='unique'?meta.integer:meta.fields).map(c=><option key={c} value={c}>{periodLabel(time,c)}</option>)}
          </select>
        </label>)}
        <label>{t('Map type')}<select id="cartogram-style" value={spec.style}
          onChange={e=>change({style:e.target.value})}>{styleOptions}</select></label>
        {spec.style.startsWith('geo')&&<label>{t('Classes')}<select id="cartogram-k" value={spec.k}
          onChange={e=>change({k:+e.target.value})}>
          {Array.from({length:9},(_,i)=><option key={i}>{i+2}</option>)}
        </select></label>}
        {solver}
        <button type="button" id="cartogram-custom" disabled={!data} onClick={()=>show('categories')}>{t('Create New Custom…')}</button>
        <small>{t('Circle area follows GeoDa’s exponential transformation of standardized size. Reclassifying color keeps the layout.')}</small>
        <label><input type="checkbox" id="cartogram-pair" checked={compare} disabled={!data} onChange={toggle}/> {t('Show linked map')}</label>
        <p>{t('Improve Cartogram')}</p>
        <output data-iterations={data?.iterations||0}>{(data?.iterations||0).toLocaleString('en-US')} {t('iterations')}</output>
        <Improve60 {...controls}/>
        <small>{t('Choose additional iterations or a time budget. Estimates use the latest calculation.')}</small>
        <div className="stat-row">
          <button id="cartogram-reset" onClick={()=>run(spec)}>{t('Reset')}</button>
          <button id="cartogram-save" disabled={!data} onClick={()=>show('save')}>{t('Save Categories')}</button>
        </div>
      </fieldset>

      {error&&<p role="alert">{error}</p>}
      <button style={{marginTop:12}} onClick={onClose}>{t('Close')}</button>
    </aside>
    {dialog==='categories'&&<MapCategoryDialog {...{state,query,owner,send}} method={spec.style} field={spec.color} data={{breaks:data.color.breaks,legend:legend.map((item,i)=>({...item,color:fill[i]}))}} target="Cartogram" close={()=>show('')}
      onStore={async(definition,color,theme)=>{
        show('');
        await change({style:'custom:'+definition.title,color,k:definition.colors.length===1?spec.k:definition.colors.length},theme.profiles);
      }}/>}
    {dialog==='selection'&&<StudySelection state={state} run={query} close={()=>show('')}/>}
    {dialog==='save'&&<CartSave {...{data,meta,query}} cancel={()=>show('')}/>}
  </div>;
}
