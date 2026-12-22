import {useDark} from './Appearance.jsx';
import {usePlotText} from './locale.jsx';
import {pairSpec,pairSummary,pairOptions} from './pairViews.cjs';
import {clusterColors} from './ClusterPages.jsx';
import {AnalysisFrame} from './WindowFrame.jsx';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {read128,observe128,randomSeed128} from './preferences128.mjs';
import {useBrush} from './Brush.jsx';
import {DrawOptions80,DrawReport80,PairDetails80} from './Sampling80.jsx';

const format=(v,d=3)=>v==null?'—':v.toLocaleString('en-US',{maximumFractionDigits:d});
const unique=ids=>Array.from(new Set(ids)).sort((a,b)=>a-b);
const xy=(i,j)=>i+','+j;
const left=61,right=681;
const sx=(d,bound)=>left+d/bound*(right-left);
const mid=b=>(b.lower+b.upper)/2;
const orange='#f5681c',ink='currentColor';
function save(r){
  const csv=r.pairs?['geo_distance,var_distance',...r.pairs.map(p=>p.slice(2).join(','))]:
     ['distance_lower,distance_upper,num_pairs,autocorrelation',...r.bins.map(b=>[b.lower,b.upper,b.count,b.avg].join(','))];
  const url=URL.createObjectURL(new Blob([csv.join('\r\n')+'\r\n'],{type:'text/csv'}));
  const a=document.createElement('a');
  a.href=url;a.download=r.pairs?'distance.csv':'correlogram.csv';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function Axis({lo,hi,top,bottom,bound,units,precision,horizontal=true}){
  const t=usePlotText();
  return <g fill={ink} fontSize={11}>
    {Array.from({length:5},(_,i)=>{
      const y=top+(bottom-top)*i/4;
      return <g key={i}><line x1={left} x2={right} y1={y} y2={y} stroke="#d9e5ed"/>
        <text x={left-9} y={y+4} textAnchor="end">{format(hi-(hi-lo)*i/4,precision)}</text>
      </g>
    })}
    {horizontal&&Array.from({length:6},(_,i)=><text key={i} x={sx(i,5)} y={bottom+19} textAnchor="middle">
      {format(bound*i/5,precision)}
    </text>)}
    {horizontal&&<text x={(left+right)/2} y={bottom+40} fontSize={13} textAnchor="middle">{t('Geographic distance')} ({units})</text>}
  </g>
}

const defaults76={bandwidth:.2,iterations:5,delta:.02};
const palette76={line:'#a72d47',points:'#226499',background:'#ffffff'};
function LowessEditor({current,apply,close,busy}){
  const t=usePlotText();
  return <form className="lowess76" onSubmit={e=>{
    e.preventDefault();
    const values=Object.fromEntries(new FormData(e.currentTarget));
    apply(Object.fromEntries(Object.entries(values).map(([k,v])=>[k,+v])));
  }}>
    <fieldset disabled={busy}>
      <legend>{t('Edit LOWESS Parameters')}</legend>
      <label>{t('Bandwidth')}<input name="bandwidth" type="number" min=".000001" max="1" step="any" defaultValue={current.bandwidth} required/></label>
      <label>{t('Iterations')}<input name="iterations" type="number" min="0" max="10" step="1" defaultValue={current.iterations} required/></label>
      <label>{t('Delta factor')}<input name="delta" type="number" min=".01" max="1" step="any" defaultValue={current.delta} required/></label>
      <button>{t('Apply')}</button><button type="button" onClick={()=>apply(defaults76)}>{t('Defaults')}</button>
      <button type="button" onClick={close}>{t('Cancel')}</button>
    </fieldset>
  </form>
}
function Corr({r,precision,axis,showStatus,statistics,linked,smooth}){
  const t=usePlotText();
  const curveColor=useDark()?'#dc96f0':'#853694';
  const {bins,bound,units}=r;
  const [hover,set]=useState(null);
  const chosen=new Set(linked.selected);
  const values=bins.flatMap((b,i)=>[b.avg??0,r.lowess[i]??0]);
  const lo=Math.min(-1,...values),hi=Math.max(1,...values);
  const y=v=>35+175*(hi-v)/(hi-lo);
  const freq=Math.max(...bins.map(b=>b.count));
  const w=(right-left)/bins.length;
  const bars=bins.map((b,i)=>({...b,x:sx(mid(b),bound),y:b.avg==null?null:y(b.avg),
    h:97*b.count/freq,linked:b.slots.filter(s=>chosen.has(s)).length,i}));
  const brush=useBrush(bins,([l,t,h,b])=>unique(bars.flatMap(p=>
    ((p.y!=null&&l<=p.x&&p.x<=h&&t<=p.y&&p.y<=b)||
       (p.x+w/2>=l&&p.x-w/2<=h&&p.h&&t<=340&&b>=340-p.h))?p.slots:[])),linked,
       (_,i)=>bins[i]?.slots||[]);
  const status=bars[hover]??bars.findLast(b=>b.linked===b.slots.length&&b.linked)??bars[0];
  return <>
    <svg {...brush.bind}
      viewBox="0 0 720 390" className="pair-chart" aria-label="Spatial Correlogram">
      <text x={left} y={19} fill={ink}>{t('Autocorrelation')}</text>
      <Axis {...{lo,hi,bound,units,precision:axis}} top={35} bottom={210} horizontal={false}/>
      <text x={right} textAnchor="end" y={19} fill={curveColor} fontSize={12}>
        {r.lowess.some(v=>v!=null)?'LOWESS · '+t('bandwidth')+' '+smooth.bandwidth+' · '+smooth.iterations+' '+t('iterations')+' · δ '+smooth.delta:t('LOWESS needs two occupied bins')}
      </text>
      <text x={left} y={233} fill={ink}>{t('Number of pairs')}</text>
      <g fill={ink} fontSize={11}>
        <text x={left-9} y={247} textAnchor="end">{format(freq)}</text>
        <text x={left-9} y={344} textAnchor="end">0</text>
        <line x1={left} y1={340} x2={right} y2={340} stroke="#8aa0b1"/>
        {Array.from({length:6},(_,i)=><text key={i} x={sx(i,5)} y={359} textAnchor="middle">{format(bound*i/5,axis)}</text>)}
        <text x={371} y={381} textAnchor="middle" fontSize={13}>{t('Geographic distance')} ({units})</text>
      </g>
      <line x1={left} x2={right} y1={y(0)} y2={y(0)} strokeDasharray="6 3" stroke="#5b6474"/>
      {r.range&&<line x1={sx(r.range.estimate,bound)} x2={sx(r.range.estimate,bound)}
        y1={29} y2={210} stroke="#9a6571" strokeDasharray="3 3"/>}
      <polyline data-lowess76={JSON.stringify(r.lowess)}
        points={r.lowess.flatMap((v,i)=>v==null?[]:[xy(bars[i].x,y(v))]).join(' ')}
        stroke={curveColor} strokeWidth="2.25" fill="none" pointerEvents="none"/>
      {bars.map((b,i)=>{
        const key='bin-'+i;
        return <g key={key} data-bin={i} data-count={b.count} data-linked={b.linked} data-value={b.avg}
          onPointerEnter={()=>set(i)}>
          {b.y!=null&&<circle data-slot={i} cx={b.x} cy={b.y} r={i===hover?5:3.5} fill="white" stroke="#2063ae" strokeWidth="1.6"/>}
          <rect data-slot={i} x={b.x-w/2} y={340-b.h} height={b.h} width={w} fill={clusterColors[i%clusterColors.length]} stroke={i===hover?ink:"none"}/>
          {b.linked>0&&<rect pointerEvents="none" x={b.x-w/2}
            y={340-b.h*b.linked/b.slots.length} height={b.h*b.linked/b.slots.length} width={w} fill={orange} fillOpacity=".35" stroke={orange} strokeWidth="1.3"/>}
        </g>
      })}
      {brush.overlay}
    </svg>
    {showStatus&&<div className="pair-readout" role="status">
      {format(status.lower,precision)} – {format(status.upper,precision)} {units} · {format(status.count)} {t('pairs')}
      {' · '}I = {format(status.avg,precision)} · LOWESS = {format(r.lowess[status.i],precision)} · {status.linked} / {status.slots.length} {t('endpoints selected')}
    </div>}
    {statistics&&<table><thead><tr>{['Bin','Lower','Upper','Pairs','Correlation','Selected IDs'].map(s=><th key={s}>{t(s)}</th>)}</tr></thead>
      <tbody>{bars.map((b,i)=><tr key={i} onPointerEnter={()=>set(i)}>
        <td><button type="button" disabled={!b.count} onClick={()=>linked.onSelect(b.slots,'replace')}>{i+1}</button></td>
        <td>{format(b.lower,precision)}</td><td>{format(b.upper,precision)}</td><td>{format(b.count)}</td>
        <td>{format(b.avg,precision)}</td><td>{b.linked} / {b.slots.length}</td>
      </tr>)}</tbody></table>}
  </>
}

function Scatter({r,points,range,precision,axis,showStatus,palette,linked}){
  const [info,show]=useState('');
  const {pairs,curve,units,max}=r;
  const domain=useMemo(()=>{
    let hi=Math.max(...curve.map(([,v])=>v)),lo=Math.min(0,...curve.map(([,v])=>v));
    for(const p of pairs)hi=Math.max(hi,p[3]);
    return [lo,hi*1.02];
  },[r]);
  const [lo,hi]=range??domain;
  const y=v=>342-305*(v-lo)/(hi-lo);
  const layout=useMemo(()=>pairs.map(([i,j,d,v])=>[i,j,sx(d,max),y(v)]),[r,lo,hi]);
  const {base,active,highlighted}=useMemo(()=>{
    const selected=new Set(linked.selected),rest=[],paint=[];
    for(const [i,j,x,y] of layout){
      if(y<37||y>342)continue;
      const targets=selected.has(i)||selected.has(j)?paint:rest;
      targets.push('M'+xy(x.toFixed(2),y.toFixed(2))+'h.1');
    }
    return {base:rest.join(''),active:paint.join(''),highlighted:paint.length};
  },[layout,linked.selected]);
  function nearest([x,y]){
    let best=49,slot=-1;
    for(let k=0;k<layout.length;k++){
      const [, ,a,b]=layout[k];
      const d=(x-a)**2+(y-b)**2;
      if(b>=37&&b<=342&&d<best){best=d;slot=k}
    }
    return slot;
  }
  const brush=useBrush(layout,([l,t,r,b])=>unique(layout.flatMap(([i,j,x,y])=>
    x>=l&&x<=r&&y>=Math.max(37,t)&&y<=Math.min(342,b)?[i,j]:[])),linked,p=>pairs[nearest(p)]?.slice(0,2)||[]);
  function hover(e){
    brush.bind.onPointerMove(e);
    if(e.buttons||!points||!showStatus)return;
    const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(e.currentTarget.getScreenCTM().inverse());
    const row=pairs[nearest([pt.x,pt.y])];
    show(row?'Distance '+format(row[2],precision)+' '+units+' · Variable distance '+format(row[3],precision):'');
  }
  return <>
    <svg {...brush.bind} viewBox="0 0 720 393" className="pair-chart" data-highlighted={highlighted}
      onPointerMove={hover} aria-label="Distance Scatter Plot">
      <text x={left} y={20} fill={ink}>Variable distance · standardized values</text>
      <rect x={left} y={37} width={right-left} height={305} fill={palette.background}/>
      <Axis {...{lo,hi,units,precision:axis}} top={37} bottom={342} bound={max}/>
      <svg x={left} y={37} width={right-left} height={305} viewBox={left+' 37 '+(right-left)+' 305'} overflow="hidden">
        {points&&<g strokeLinecap="round" fill="none">
          <path strokeOpacity=".3" strokeWidth="2" stroke={palette.points} d={base}/>
          <path strokeOpacity=".82" strokeWidth="2.5" stroke={orange} d={active}/>
        </g>}
        <polyline data-fit={JSON.stringify(curve)} points={curve.map(([d,v])=>xy(sx(d,max),y(v))).join(' ')}
           fill="none" stroke={palette.line} strokeWidth={2.5}/>
      </svg>
      {brush.overlay}
    </svg>
    {showStatus&&<div role="status" className="pair-readout">{(points&&info)||'Drag across distances to select both endpoints of each pair.'}
      {' · '}{format(highlighted)} visible pairs linked</div>}
  </>
}

export function Pairs23({data,kind,onClose,run,view,record,initialFit,...linked}){
  const t=usePlotText();
  const saved=view?.kind===kind?view:null,v=saved?.options;
  const names=Object.keys(data.columns);
  const scatter=kind==='distanceScatter';
  const title=t(scatter?'Distance Scatter Plot':'Spatial Correlogram');
  const example=names.includes('COORD_X')&&names.includes('COORD_Y');
  const [fields,setFields]=useState(saved?.fields??[names.includes('LLP_16')?'LLP_16':names.includes(data.x)?data.x:names[0]]);
  const [o,configure]=useState(()=>({source:example?'xy':'geo',x:example?'COORD_X':names[0],y:example?'COORD_Y':names[1],
    variableDistance:'euclidean',metric:example||data.epsg!==4326?'euclidean':'km',bins:10,
    half:scatter,limit:scatter,cutoff:'',sample:data.keys.length>9000||scatter&&data.keys.length>632,
    size:scatter?Math.min(200000,data.keys.length*(data.keys.length-1)/2):1000000,
    sampling:'distinct',diagonal:false,...samplingSeed(read128()),span:.75,degree:2,family:'gaussian',
    ...v&&{source:v.coordinates.length?'xy':'geo',x:v.coordinates[0]??names[0],y:v.coordinates[1]??names[1],
      metric:v.metric,bins:v.intervals,sample:!!v.sampleSize,size:v.sampleSize||1000000,fixed:true,seed:v.seed,
      sampling:v.pairSampling,limit:!!(v.half||v.cutoff),half:v.half,cutoff:v.cutoff||''}}));
  function samplingSeed({fixed,seed}){return {fixed,seed}}
  useEffect(()=>observe128(next=>configure(prev=>({...prev,...samplingSeed(next)}))),[]);
  const [r,result]=useState(null),[busy,setBusy]=useState(false),[error,note]=useState('');
  const [stats,statistics]=useState(v?.statistics??false),[points,display]=useState(false);
  const [precision,precisionTo]=useState(v?.digits??3),[range,adjust]=useState(null);
  const [smooth,setSmooth]=useState(v?{bandwidth:v.bandwidth,iterations:v.iterations,delta:v.delta}:defaults76),[editor,setEditor]=useState(false);
  const [palette,paint]=useState(palette76),[axis,axisTo]=useState(v?.axisDigits??3),[showStatus,statusTo]=useState(v?.status??true);
  const loessPanel=useRef(null);
  // A native study accepts only one request at a time, including on project restore.
  const queue=useRef(Promise.resolve());
  function query(spec){
    const job=queue.current.then(()=>run(spec));
    queue.current=job.catch(()=>{});
    return job;
  }
  const [bounds,setBounds]=useState(null);
  const location=JSON.stringify({metric:o.metric,fields:o.source==='xy'?[o.x,o.y]:[]});
  const info=bounds?.location===location?bounds:null;
  const n=data.keys.length,total=n*(n-1)/2;
  const extent=info?info.maxDistance-info.minDistance:0;
  const ratio=info&&extent?Math.min(1,Math.max(0,((o.half?info.maxDistance/2:+o.cutoff)-info.minDistance)/extent)):1;
  const position=Math.round(1000*ratio);
  const estimated=o.limit&&info?Math.min(total,Math.trunc(n+(total-n)*position/1000)):total;
  useEffect(()=>{
    if(scatter||!o.limit||info)return;
    let stale=false;
    query({model:'weights22',options:{action:'distance',params:JSON.parse(location)}}).then(b=>{
      if(stale)return;
      setBounds({...b,location});
      configure(prev=>prev.cutoff!==''?prev:{...prev,cutoff:(b.minDistance+b.maxDistance)/2});
    }).catch(err=>{if(!stale)note(err.message)});
    return ()=>{stale=true};
  },[o.limit,location]);
  function recipe(seed){
    return {coordinates:JSON.parse(location).fields,metric:o.metric,half:o.limit&&o.half,
      cutoff:o.limit&&!o.half?+o.cutoff:0,sampleSize:o.sample?+o.size:0,seed,axisDigits:axis,digits:precision,status:showStatus,
      intervals:+o.bins,pairSampling:o.sample?o.sampling:'distinct',...smooth,statistics:stats};
  }
  useEffect(()=>{
    if(!saved)return;
    if(initialFit)result(initialFit);
    else submit();
  },[]);
  useEffect(()=>{
    if(!r||scatter)return;
    record?.(fields,recipe(r.draws?.seed??+o.seed),pairSummary(data.keys,r));
  },[r,axis,showStatus,precision,stats]);
  function reset(){
    if(r&&!scatter)record?.(null,null);
    result(null);note('');setEditor(false)
  }
  async function refit(next){
    setBusy(true);note('');
    try{
      const lowess=await query({model:'pairs',method:'refit',x:fields,options:{...next,bound:r.bound,averages:r.bins.map(b=>b.avg)}});
      result({...r,lowess});
      setSmooth(next);setEditor(false);
    }catch(err){note(err.message)}finally{setBusy(false)}
  }
  function edit(p){reset();configure({...o,...(!scatter&&('source' in p||'metric' in p||'x' in p||'y' in p)?{cutoff:''}:{}),...p})}
  const options=names.map(n=><option key={n}>{n}</option>);
  function pick(k,label,dict){
    return <label>{t(label)}<select aria-label={label} value={o[k]} onChange={e=>edit({[k]:e.target.value})}>
      {dict?Object.entries(dict).map(([s,v])=><option key={s} value={s}>{t(v)}</option>):options}
    </select></label>
  }
  function number(k,label,min,max,step=1){
    return <label>{t(label)}<input type="number" aria-label={label} value={o[k]} min={min} max={max} step={step}
          required onChange={e=>edit({[k]:e.target.value})}/></label>
  }
  function check(label,checked,onChange){
    return <label className="pair-flag"><input type="checkbox" checked={checked} onChange={e=>onChange(e.target.checked)}/>{t(label)}</label>
  }
  async function submit(e){
    e?.preventDefault();reset();setBusy(true);
    const spatial={metric:o.metric,fields:o.source==='xy'?[o.x,o.y]:[]};
    const options={spatial,...smooth,variableDistance:o.variableDistance,bins:+o.bins,
      half:o.limit&&o.half,diagonal:o.limit&&o.diagonal,cutoff:o.limit&&!o.half&&!o.diagonal?+o.cutoff:null,
      sample:o.sample?+o.size:null,sampling:o.sample?o.sampling:'distinct',
      seed:o.sample&&!o.fixed?randomSeed128():+o.seed,degree:+o.degree,family:o.family,span:+o.span};
    try{
      const config=!scatter&&pairOptions(kind,fields,recipe(options.seed));
      if(!scatter&&(!config||o.limit&&!o.half&&!config.cutoff))throw Error(t('Choose valid distance and sampling parameters.'));
      const v=await query(scatter?{model:'pairs',method:'scatter',x:fields,options}:pairSpec({kind,fields,options:config}));
      result(v);
    }catch(err){note(err.message)}finally{setBusy(false)}
  }
  const pairView=<>
    {scatter?<>{check('Show Data Points',points,display)}
      {check('Adjust Value Range of Y-Axis',!!range,b=>{note('');adjust(b?[0,2]:null)})}
      {range&&<form className="pair-range" onSubmit={e=>{
        e.preventDefault();
        const [a,b]=[+e.target.low.value,+e.target.high.value];
        if(a>=b){note('Y maximum must exceed the minimum.');return}
        note('');adjust([a,b]);
      }}>
        <input required name="low" type="number" step="any" aria-label="Y minimum" defaultValue={range[0]}/>
        <input required name="high" type="number" step="any" aria-label="Y maximum" defaultValue={range[1]}/>
        <button>{t('Apply')}</button>
      </form>}
    </>:check('Display Statistics',stats,statistics)}
    <label>{t('Precision')}<select aria-label="Precision" value={precision} onChange={e=>precisionTo(+e.target.value)}>
      {[1,2,3,4,5,6].map(n=><option key={n}>{n}</option>)}</select></label>
      {check('Show Status Bar',showStatus,statusTo)}
      <label>{t('Set Display Precision on Axes')}<select value={axis} onChange={e=>axisTo(+e.target.value)}>
        {[0,1,2,3,4,5,6].map(n=><option key={n}>{n}</option>)}</select></label>
      {scatter&&<details className="colors76"><summary>Color</summary>
        <div>{Object.entries({line:'Regression Line',points:'Data Points',background:'Background'}).map(([k,label])=>
          <label key={k}>{label}<input type="color" name={k} value={palette[k]} onChange={e=>paint({...palette,[k]:e.target.value})}/></label>)}
          <button type="button" onClick={()=>paint(palette76)}>{t('Defaults')}</button></div>
      </details>}
  </>;
  return <AnalysisFrame className="pairs23" pageLabel={t} heading={title+' · '+fields.join(', ')}
    result={r} {...{busy,error,onClose}} selected={linked.selected} rows={data.keys.length} onSelect={linked.onSelect}
    actions={expand=><>
      {scatter?<button type="button" onClick={()=>{expand();loessPanel.current.open=true;
        requestAnimationFrame(()=>loessPanel.current?.querySelector('input')?.focus())}}>LOESS Setup…</button>:
      <button type="button" aria-expanded={editor} onClick={()=>setEditor(!editor)}>{t('Edit LOWESS Parameters')}</button>}
    <button type="button" onClick={()=>save(r)}>{t('Save Results…')}</button>
    </>} pages={{View:pairView}}>
    <style>{style}</style>
    <form onSubmit={submit} className="pair-params">
      <h3>{t(scatter?'Distance Plot Parameters':'Correlogram Parameters')}</h3>
      <fieldset disabled={busy}>
        <label>{t(scatter?'Variables':'Variable')}
          <select aria-label="Variables" multiple={scatter} size={scatter?5:1}
            value={scatter?fields:fields[0]??''}
            onChange={e=>{reset();setFields(Array.from(e.target.selectedOptions,x=>x.value))}}>{options}</select>
        </label>
        {scatter&&pick('variableDistance','Variable Distance',{euclidean:'Euclidean',cityblock:'Manhattan',rootL1:'GeoDa legacy · √Manhattan'})}
        {scatter&&o.variableDistance==='rootL1'&&<small>GeoDa’s original Manhattan option takes the square root of the sum of absolute standardized differences. Choose Manhattan for the sum itself.</small>}
        {pick('source','Coordinates',{geo:'Geometric centroids',xy:'X and Y fields'})}
        {o.source==='xy'&&<div className="pair-xy">{pick('x','X')}{pick('y','Y')}</div>}
        {pick('metric','Geographic Distance',{euclidean:'Euclidean Distance',km:'Arc Distance (km)',mi:'Arc Distance (mi)'})}
        {o.source==='geo'&&o.metric==='euclidean'&&data.epsg===4326&&<small>{t('Coordinates are in degrees. Use Arc Distance for kilometers or miles.')}</small>}
        {!scatter&&number('bins','Number of Bins',2,200)}
        {check('Max Distance',o.limit,limit=>edit({limit}))}
        {o.limit&&<>
          {check('Half of maximum distance',o.half,half=>edit({half,diagonal:false}))}
          {scatter&&check('1/2 diagonal of bounding box',o.diagonal,diagonal=>edit({diagonal,half:false}))}
          {!o.half&&!o.diagonal&&number('cutoff','Distance cutoff',0,undefined,'any')}
        </>}
        {!scatter&&<>
          {o.limit&&info&&<label>
            <input type="range" data-max-distance="" aria-label={t('Max Distance')} min="0" max="1000"
              value={position} disabled={!extent||o.half}
              onChange={e=>edit({cutoff:info.minDistance+extent*+e.target.value/1000})}/>
            <small>{format(info.minDistance)} – {format(info.maxDistance)} {info.units} {!info.exact&&t('Upper bound')}</small>
          </label>}
          {(!o.limit||info)&&!o.sample&&<output data-estimated={estimated}>{t('Estimated Pairs')} · {format(estimated)}</output>}
          <details><summary>{t('Help')}</summary>{t('Choose a distance limit to group pairs into equal-width bins. Estimated pairs use the slider position. Counts after Apply use observed distances.')}</details>
        </>}
        <div className="pair-xy">{[false,true].map(b=><label className="pair-flag" key={String(b)}>
          <input name="sampling" type="radio" checked={o.sample===b} onChange={()=>edit({sample:b})}/>
          {t(b?'Random Sample':'All Pairs')}
        </label>)}</div>
        {o.sample&&<DrawOptions80 {...{o,edit,scatter,number,pick,check}}/>}
        {scatter&&<details ref={loessPanel} open><summary>LOESS Setup</summary>
          {number('span','Span',.01,1,'any')}{pick('degree','Degree',{1:'Linear',2:'Quadratic'})}
          {pick('family','Family',{gaussian:'Gaussian',symmetric:'Symmetric'})}
        </details>}
      </fieldset>
      <div className="pair-launch">
        <button type="submit" disabled={busy||!fields.length}>{t(busy?'Computing…':'Apply')}</button>
        <button type="button" onClick={onClose}>{t('Close')}</button>
      </div>
    </form>
    <article>
      {error&&<p role="alert">{error}</p>}
      {r?<div data-pairs={r.count} data-bound={r.bound}>
        <div className="pair-metrics">
          <div><b>{format(r.count)}</b>{t('pairs of')} {format(r.evaluated)} {t('evaluated')}</div>
          <div><b>{format(r.bound,precision)}</b>{t('distance limit')} · {r.units}</div>
          {scatter?<div><b>{o.span} · {o.degree===1||o.degree==='1'?'Linear':'Quadratic'}</b>span · {o.family}</div>:
            <div data-range={r.range?.estimate}><b>{format(r.range?.estimate,precision)}</b>
              {r.range?t('zero crossing')+' · '+format(r.range.lower,precision)+' – '+format(r.range.upper,precision):t('no zero crossing')}</div>}
        </div>
        {r.draws&&<DrawReport80 r={r}/>}
        {editor&&<LowessEditor current={smooth} apply={refit} busy={busy} close={()=>{setEditor(false);note('')}}/>}
        {scatter?<Scatter {...{r,precision,axis,showStatus,palette,linked,range,points}}/>:
          <Corr {...{r,precision,axis,showStatus,smooth,linked,statistics:stats}}/>}
        {scatter&&<PairDetails80 {...{r,fields,linked,data}} metric={o.variableDistance}/>}
        <small>{format(r.n)} {t('observations')} · {format(r.omitted)} {t('omitted')} · {format(linked.selected.length)} {t('selected')}
          {' · '}{t('observed distances')} {format(r.min,precision)} – {format(r.max,precision)}
        </small>
      </div>:!busy&&<div className="pair-empty">
        <h3>{title}</h3><p>{t(scatter?'Compare standardized attribute differences with geographic distance.':'Estimate spatial autocorrelation across equal distance bands.')}</p>
        <p>{format(data.keys.length*(data.keys.length-1)/2)} {t('possible pairs. Choose parameters and click Apply.')}</p>
      </div>}
    </article>
  </AnalysisFrame>
}

const style=`
.pairs23{display:grid;grid-template-columns:minmax(245px,26%) 1fr;font:13px/1.35 system-ui,sans-serif;background:#f5f8fb;color:#23445f;height:100%;min-height:320px;text-align:left}
.pairs23 form,.pairs23 article{min-width:0}
.pairs23 .pair-params,.pairs23 article{padding:15px;overflow:auto}
.pairs23 article{background:white;border-left:1px solid #cedde7}
.pairs23 fieldset,.pairs23 details[open]{display:grid;gap:9px;border:0;padding:0;margin:0;min-width:0}
.pairs23 details{border-top:1px solid #c6d8e5;padding-top:10px}
.pairs23 summary{cursor:pointer;font-weight:600}
.pairs23 label{display:grid;gap:3px;min-width:0}
.pairs23 select,.pairs23 input,.pairs23 button{font:inherit;min-width:0;max-width:100%;color:#204665;border:1px solid #bbcddd;background:#fff;border-radius:5px;padding:5px 7px;accent-color:#096c72}
.pairs23 select[multiple]{min-height:108px}
.pairs23 button{cursor:pointer}.pairs23 button:hover{background:#e1f3f4}
.pairs23 .pair-flag,.pairs23 .pair-options label{display:flex;align-items:center;gap:5px}
.pairs23 .pair-xy{display:grid;grid-template-columns:1fr 1fr;gap:7px}
.pairs23 .pair-launch{position:sticky;bottom:-15px;padding:12px 0;background:#f5f8fb;display:flex;gap:10px}
.pairs23 .pair-launch button:first-child{flex:1;color:white;background:#076e73;border-color:#076e73}
.pairs23 .pair-launch button:disabled{opacity:.6;cursor:wait}
.pairs23 small,.pairs23 .pair-readout{color:#456477;font-size:12px}
.pairs23 .pair-readout{padding:8px;background:#f1f6f9;border-radius:6px;margin:8px 0}
.pairs23 h3{font-size:15px;color:#173955;margin:0 0 10px;font-weight:680}
.pairs23 header{display:flex;justify-content:space-between;align-items:center;width:100%;gap:8px;margin-bottom:8px}
.pairs23 header h3{margin:0}
.pairs23 .pair-metrics{display:flex;background:#eaf6f6;padding:11px 14px;border-radius:7px;justify-content:space-between;gap:10px;color:#3c5e69;font-size:11px;flex-wrap:wrap}
.pairs23 .pair-metrics b{display:block;font-size:16px;color:#095b62;font-variant-numeric:tabular-nums}
.pairs23 .pair-chart{width:100%;max-height:420px;display:block;font-size:13px;cursor:crosshair}
.pairs23 .seed80{display:flex;justify-content:space-between;gap:6px;align-items:center}
.pairs23 .pair-details80{overflow:auto;padding:8px 0}
.pairs23 .pair-options,.pairs23 .pair-range{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:7px 0;font-size:12px}
.pairs23 .pair-range input,.pairs23 .lowess76 input{width:72px}
.pairs23 .lowess76,.pairs23 details.colors76[open]{flex:1 0 100%;padding:9px;box-sizing:border-box;border-radius:7px;background:#edf5fa}
.pairs23 .lowess76 fieldset,.pairs23 .colors76 div{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.pairs23 .lowess76 legend{font-weight:650;color:#173955;padding-bottom:6px}
.pairs23 .colors76 input{padding:2px;width:37px}
.pairs23 table{width:100%;border-collapse:collapse;font:12px system-ui;font-variant-numeric:tabular-nums}
.pairs23 :is(td,th){text-align:right;border-bottom:1px solid #e2eaf1;padding:3px}
.pairs23 th{background:#f3f7fa}
.pairs23 .pair-empty{margin:20% auto;max-width:350px;color:#4d6d82}
.pairs23 [role=alert]{color:#9a3412}
@media(max-width:660px){.pairs23{grid-template-columns:1fr;overflow:auto}.pairs23 .pair-params,.pairs23 article{overflow:visible}}
`;
