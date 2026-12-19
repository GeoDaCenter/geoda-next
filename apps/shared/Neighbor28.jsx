import React,{useEffect,useMemo,useState} from 'react';
import {Moran24,initial24} from './Moran24.jsx';
import {Plot,style} from './Explore.jsx';
import {layout} from './Connectivity22.jsx';
import {Match84} from './Match84.jsx';
import {useMapBrush} from './Brush.jsx';

const sample=['ChldPvt14','EP_CROWD','EP_UNINSUR'];
const sdoh=data=>sample.every(k=>Object.hasOwn(data.columns,k))&&data.keys.length===791&&data.name==='ChicagoSDOH';
export function initial28(data,time,kind){
  if(sdoh(data))return sample.slice(0,kind==='localBi'?2:3);
  return initial24(data,time,'moranBi');
}
export function geographic(data){
  // The .prj of the original Chicago SDOH Shapefile is Illinois East.
  // Our lightweight GeoJSON copy stores WGS84 vertices.
  return {k:6,metric:'euclidean',epsg:sdoh(data)?3435:data.epsg||4326};
}
export function Knn28({config,change,prefix='lisa28'}){
  const set=patch=>change({...config,...patch});
  return <>
    <label>Number of Neighbors<input id={prefix+'-k'} min={1} type="number" value={config.k||''}
      onChange={e=>set({k:+e.target.value})}/></label>
    <label>Geographic Distance Metric<select id={prefix+'-geo'} value={config.metric} onChange={e=>set({metric:e.target.value})}>
      <option value="euclidean">Euclidean</option><option value="mi">Arc Distance (mi)</option><option value="km">Arc Distance (km)</option>
    </select></label>
    {config.metric==='euclidean'&&<label>EPSG<input id={prefix+'-epsg'} min={1} type="number" value={config.epsg||''}
      onChange={e=>set({epsg:+e.target.value})}/></label>}
  </>;
}
export function Variables28({data,time,kind,fields,onChange}){
  if(kind==='localBi')return <>
    <Moran24 {...{data,time,fields,onChange}} kind="moranBi"/>
    <button id="lisa28-reverse" onClick={()=>onChange(fields.slice().reverse())}>Swap X and Y</button>
  </>;
  return <label>Variables
    <select id="lisa28-fields" multiple size={3} value={fields} onChange={e=>onChange(Array.from(e.target.selectedOptions,o=>o.value))}>
      {Object.keys(data.columns).map(c=><option key={c}>{c}</option>)}
    </select>
    <small>{fields.length} chosen</small>
  </label>;
}
export function Parallel28({data,result,onSelect,onPreview,onCancel,selected,probe}){
  const options=useMemo(()=>({kind:'pcp',columns:data.columns,names:result.fields,standard:true,shape:'rectangle'}),[result.fields,data.columns]);
  return <div className="lisa-panel"><h3>Parallel Coordinate Plot</h3>
    <Plot {...{options,data,selected,onSelect,onPreview,onCancel,probe}}/>
  </div>;
}

const css=`
.nm-root{overflow:auto}
.nm-root .xp-row{flex-shrink:0}
.nm-root input{width:130px;font:inherit;color:inherit;padding:4px 6px;border:1px solid #c3d2de;border-radius:6px}
.nm-root input[type=number]{width:76px}
.nm-root .xp-row select,.nm-root .xp-row button{max-width:196px}
.nm-root .nm-primary{background:#00756e;border-color:#00756e;color:white}
.nm-root fieldset.xp-row{margin:0;border:0;border-bottom:1px solid #dbe6ed}
.nm-root button:disabled{opacity:.5}
.nm-root .nm-work{display:flex;overflow-x:auto;flex:1;min-height:270px}
.nm-root .nm-side{flex:1;min-width:255px;border-right:1px solid #cfdde7;display:flex;flex-direction:column}
.nm-root h3{font-size:14px;margin:8px 14px}
.nm-root svg{min-height:210px;flex:1;width:100%}
.nm-root .nm-key{display:inline-block;vertical-align:middle;width:12px;height:12px;border-radius:3px;margin-right:5px}
.nm-root [role=alert]{color:#982c0b;background:#fff1db;padding:6px 14px}
`;
const palette=['#e6edf2','#ffcc6c','#c94a33','#83417c','#21466e'];
const swatch=n=>palette[Math.min(palette.length-1,n)];
const modes=e=>e.shiftKey?'add':e.altKey?'subtract':e.metaKey||e.ctrlKey?'toggle':'replace';
function MatchMap({result,data,geo,network,selected,onSelect,onPreview,onCancel,view,geary,overlay}){
  const legend=view&&new Map(view.legends.cluster.map(entry=>[entry.i,entry]));
  const brush=useMapBrush(geo.centers,{onSelect,onPreview,onCancel});
  const active=new Set(selected);
  const lines=useMemo(()=>{
    if(view||overlay)return '';
    const strokes=[];
    for(let i=0;i<data.keys.length;i++){
      if(active.size&&!active.has(i))continue;
      for(const j of result[network][i])strokes.push('M'+geo.centers[i]+'L'+geo.centers[j]);
    }
    return strokes.join('');
  },[result,network,geo,selected,view,overlay]);
  return <div className="nm-side" data-match-graph={network}>
    <h3>{overlay?'Geographic and attribute neighbors':{matches:'Cardinality Map',geary:'Multivariate Local Geary',spatial:'Geographic neighbors',attribute:'Attribute neighbors'}[network]}</h3>
    <svg viewBox="0 0 584 370" {...brush.bind} aria-label={'Neighbor links · '+network}>
      {geo.paths.map((d,i)=><path key={i} d={d} data-slot={i} data-marked={active.has(i)} data-group={view?view.cluster[i]:result.card[i]}
        fillRule="evenodd" fill={view?legend.get(view.cluster[i]).color:swatch(result.card[i])}
        stroke={active.has(i)?'#162f45':'white'} strokeWidth={active.has(i)?1.6:.25}
        opacity={active.size&&!active.has(i) ? .48 : 1}>
        <title>{data.keys[i]} · {view?legend.get(view.cluster[i]).label:result.card[i]+' shared'} · Probability {(geary||result).p[i]?.toPrecision(5)||'—'}</title>
      </path>)}
      <path pointerEvents="none" d={lines} stroke={network==='matches'?'#cf271e':'#126980'} opacity={active.size?1:.40}
        strokeWidth={active.size?1.2:.45} fill="none"/>
      {overlay}
      {brush.overlay}
    </svg>
    {view&&<small>{view.legends.cluster.map(item=><span key={item.i}><i className="nm-key" style={{background:item.color}}/>{item.label} ({item.n})　</span>)}</small>}
    {overlay&&<small>Red · both　Blue · geographic　Purple · attribute</small>}
  </div>;
}

export function Neighbor28({data,time,kind,onClose,run,onStatistics,selected,onSelect,onPreview,onCancel}){
  const [fields,choose]=useState(()=>initial28(data,time,kind));
  const [config,configure]=useState(()=>geographic(data));
  const [transform,scale]=useState('standardize'),[distance,metric]=useState('euclidean');
  const [busy,wait]=useState(false),[error,warn]=useState(''),[result,set]=useState(null);
  const [compare,compareWith]=useState(false);
  const [panel,open]=useState(''),[graphs,show]=useState(false),[cutoff,filter]=useState('.001');
  const [name,rename]=useState('Neighbor Match'),[status,message]=useState('');
  const [card,cardName]=useState('card'),[p,pName]=useState('cpval');
  const geo=useMemo(()=>layout(data.geometry),[data.geometry]);
  const groups=useMemo(()=>{
    const groups=new Map();
    result?.card.forEach((count,i)=>{
      if(!groups.has(count))groups.set(count,[]);
      groups.get(count).push(i);
    });
    return [...groups.entries()].sort(([a],[b])=>a-b);
  },[result]);
  useEffect(()=>{
    onStatistics?.(result&&{fields:result.fields,k:result.k,epsg:config.epsg,
      counts:groups.map(([count,slots])=>({count,n:slots.length,p:result.p[slots[0]]}))});
  },[onStatistics,result,groups]);
  function clear(){compareWith(false);set(null);warn('');open('');message('');}
  async function submit(action){
    if(busy)return;
    wait(true);warn('');message('');
    try{
      if(action==='fields'){
        const fields=[{field:card.trim(),values:result.card},{field:p.trim(),values:result.p}];
        if(!card.trim()||!p.trim()||card.trim().toLowerCase()===p.trim().toLowerCase())throw Error('Choose distinct field names.');
        await run({model:'save_lisa',keys:data.keys,fields});
      }else if(action==='weights'){
        await run({model:'weights_edit',edit:{action:'create',id:'__geoda_id',kind:'gal',name:name.trim(),params:{text:result.gal}}});
        message('Saved intersection in Weights Manager · '+name.trim());
      }else{
        const params={fields,geographic:config,distance,transform};
        set(await run({model:'weights22',options:{action:'neighborMatch',params}}));
      }
      open('');
    }catch(e){warn(e.message)}finally{wait(false)}
  }
  return <section className="xp-root nm-root" onContextMenu={e=>{
    if(result&&!e.target.closest('input,select')){e.preventDefault();open('weights');}
  }}>
    <style>{style+css}</style>
    <div className="xp-row"><b className="xp-title">Local Neighbor Match Test</b>
      <span className="xp-count">{selected.length} / {data.keys.length} selected</span>
      <button id="neighbor28-save" disabled={!result||busy} onClick={()=>open(panel==='fields'?'':'fields')}>Save Results…</button>
      <button id="neighbor28-weights" disabled={!result||busy} onClick={()=>open(panel==='weights'?'':'weights')}>Save Weights…</button>
      <button onClick={onClose}>Close</button>
    </div>
    <fieldset className="xp-row xp-controls" disabled={busy}>
      <Variables28 {...{fields,kind,data,time}} onChange={v=>{clear();choose(v)}}/>
      <Knn28 config={config} change={v=>{clear();configure(v)}}/>
      <label>Variable Distance Function<select id="neighbor28-distance" value={distance} onChange={e=>{clear();metric(e.target.value)}}>
        <option value="euclidean">Euclidean</option><option value="manhattan">Manhattan</option>
      </select></label>
      <label>Transformation<select id="neighbor28-transform" value={transform} onChange={e=>{clear();scale(e.target.value)}}>
        {Object.entries({raw:'Raw',demean:'Demean',standardize:'Standardize (Z)',mad:'Standardize (MAD)',rangesd:'Range Adjust',range:'Range Standardize'})
          .map(([k,label])=><option key={k} value={k}>{label}</option>)}
      </select></label>
      <button id="neighbor28-run" className="nm-primary" disabled={!fields.length} onClick={()=>submit('run')}>OK</button>
    </fieldset>
    {error&&<div role="alert">{error}</div>}{status&&<div className="xp-row" role="status">{status}</div>}
    {panel&&<fieldset className="xp-row" disabled={busy}>
      {panel==='fields'?<>
        <label>Cardinality<input value={card} onChange={e=>cardName(e.target.value)}/></label>
        <label>Probability<input value={p} onChange={e=>pName(e.target.value)}/></label>
      </>:<label>Intersection name<input value={name} onChange={e=>rename(e.target.value)}/></label>}
      <button id="neighbor28-commit" onClick={()=>submit(panel)}>{panel==='fields'?'Save to Table':'Add to Weights Manager'}</button>
      <button onClick={()=>open('')}>Cancel</button>
    </fieldset>}
    {result?<>
      <div className="xp-row">
        {groups.map(([n,slots])=><button key={n} data-match-card={n} onClick={e=>onSelect(slots,modes(e))}>
          <i className="nm-key" style={{background:swatch(n)}}/>{n} ({slots.length}) {n>0?'· p = '+result.p[slots[0]].toPrecision(4):''}
        </button>)}
        <button id="neighbor28-graphs" aria-pressed={graphs&&!compare} disabled={busy}
          onClick={()=>{show(compare||!graphs);compareWith(false)}}>Connectivity Graphs</button>
        <button id="compare84" aria-pressed={compare} disabled={busy} onClick={()=>{compareWith(!compare);show(false);warn('')}}>Compare Local Geary</button>
      </div>
      {compare?<Match84 MapPanel={MatchMap} {...{config,run,cutoff,busy,wait,warn,fields,transform,distance,data,result,geo,selected,onSelect,onPreview,onCancel}}/>:
      <div className="nm-work">
        {(graphs?['matches','spatial','attribute']:['matches']).map(network=>
          <MatchMap key={network} {...{network,data,result,geo,selected,onSelect,onPreview,onCancel}}/>)}
      </div>}
      <div className="xp-row">
        <label>Probability ≤<input min={0} max={1} step="any" type="number" value={cutoff} onChange={e=>filter(e.target.value)}/></label>
        <button id="neighbor28-select" disabled={!cutoff||+cutoff<0||+cutoff>1}
          onClick={e=>onSelect(result.p.flatMap((p,i)=>p!=null&&p<=+cutoff?[i]:[]),modes(e))}>Select</button>
        <small>Exact probability of this overlap · No probability is reported for zero matches.</small>
      </div>
    </>:<div className="xp-empty">Choose variables and geographic neighbors, then click OK.</div>}
  </section>;
}
