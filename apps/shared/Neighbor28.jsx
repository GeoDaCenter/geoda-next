import {usePlotText} from './locale.jsx';
import {WindowFrame} from './WindowFrame.jsx';
import React,{useEffect,useMemo,useState} from 'react';
import {Moran24,initial24} from './Moran24.jsx';
import {Plot,style} from './Explore.jsx';
import {layout} from './Connectivity22.jsx';
import {Match84} from './Match84.jsx';
import {VariablePicker} from './VariablePicker.jsx';
import {autoRestore,matchOperators,matchPlan,matchDefaults,lisaStyle} from './view-state.cjs';
import {registerLisaMap} from './lisa-image.mjs';
import {screen,matchReference,matchGroups} from './lisa26.mjs';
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
  const t=usePlotText();
  const set=patch=>change({...config,...patch});
  return <>
    <label>{t('Number of Neighbors')}<input id={prefix+'-k'} min={1} type="number" value={config.k||''}
      onChange={e=>set({k:+e.target.value})}/></label>
    <label>{t('Geographic Distance Metric')}<select id={prefix+'-geo'} value={config.metric} onChange={e=>set({metric:e.target.value})}>
      <option value="euclidean">{t('Euclidean')}</option><option value="mi">{t('Arc Distance (mi)')}</option><option value="km">{t('Arc Distance (km)')}</option>
    </select></label>
    {config.metric==='euclidean'&&<label>EPSG<input id={prefix+'-epsg'} min={1} type="number" value={config.epsg||''}
      onChange={e=>set({epsg:+e.target.value})}/></label>}
  </>;
}
export function Variables28({data,time,kind,fields,onChange,expanded=false}){
  const t=usePlotText();
  if(kind==='localBi')return <>
    <Moran24 {...{data,time,fields,onChange}} kind="moranBi"/>
    <button id="lisa28-reverse" onClick={()=>onChange(fields.slice().reverse())}>{t('Swap X and Y')}</button>
  </>;
  const picker=<VariablePicker id="lisa28-fields" columns={Object.keys(data.columns)} min={kind==='gearyMulti'?2:1} {...{fields,onChange}}/>;
  if(expanded)return picker;
  return <details className="vars28" onKeyDown={e=>{if(e.key==='Escape')e.currentTarget.open=false}}
    onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))e.currentTarget.open=false}}>
    <style>{`
      .vars28{position:relative}
      .vars28 summary{cursor:pointer;border:1px solid #bdccd6;background:white;padding:6px 9px;border-radius:6px;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .vars28 .variable-picker{position:absolute;z-index:25;top:100%;left:0;background:white;border:1px solid #c4d5df;border-radius:8px;padding:10px;width:252px;box-shadow:0 6px 18px #17354d25}
      .xp-root .vars28 .vp-row{display:flex;flex-direction:row;align-items:center}
      .xp-root .vars28 input[type=checkbox]{width:14px;padding:0}
      .xp-root .vars28 .vp-list{max-height:28vh}
    `}</style>
    <summary title={fields.join(', ')}>{t('Variables')} ({fields.length}) · {fields.join(', ')||t('Choose…')}</summary>
    {picker}
  </details>;
}
export function Parallel28({data,result,onSelect,onPreview,onCancel,selected,probe}){
  const t=usePlotText();
  const options=useMemo(()=>({kind:'pcp',t,columns:data.columns,names:result.fields,standard:true,shape:'rectangle'}),[result.fields,data.columns,t]);
  return <div className="lisa-panel"><h3>{t('Parallel Coordinate Plot')}</h3>
    <Plot {...{options,data,selected,onSelect,onPreview,onCancel,probe}}/>
  </div>;
}

import {MapWindow} from './MapWindow.jsx';
export const css=`
.nm-root{overflow:auto}
.nm-root .xp-row{flex-shrink:0}
.nm-root input{width:130px;font:inherit;color:inherit;padding:4px 6px;border:1px solid #c3d2de;border-radius:6px}
.nm-root input[type=number]{width:76px}
.nm-root .xp-row select,.nm-root .xp-row button{max-width:196px}
.nm-root .nm-primary{background:#00756e;border-color:#00756e;color:white}
.nm-root fieldset.xp-row{margin:0;border:0;border-bottom:1px solid #dbe6ed}
.nm-root .xp-row{padding-block:6px}
.nm-root button:disabled{opacity:.5}
.nm-root input.nm-seed{width:128px}
.nm-root .nm-inspect{flex-wrap:nowrap;overflow-x:auto}
.nm-root .nm-inspect>*{flex-shrink:0}
.nm-root .nm-work{display:flex;overflow-x:auto;flex:1;min-height:270px}
.nm-root .nm-side{flex:1;min-width:255px;border-right:1px solid #cfdde7;display:flex;flex-direction:column}
.nm-root h3{font-size:14px;margin:8px 14px}
.nm-root svg{min-height:210px;flex:1;width:100%}
.nm-root .nm-key{display:inline-block;vertical-align:middle;width:12px;height:12px;border-radius:3px;margin-right:5px}
.nm-root [role=alert]{color:#982c0b;background:#fff1db;padding:6px 14px}
`;
const palette=['#e6f4fa','#82c9bd','#2ba465','#14774a','#075136'];
const swatch=n=>palette[Math.min(palette.length-1,n)];
const modes=e=>e.shiftKey?'add':e.altKey?'subtract':e.metaKey||e.ctrlKey?'toggle':'replace';
export function MatchMap({result,data,geo,network,selected,onSelect,onPreview,onCancel,view,geary,overlay}){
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
    <h3>{overlay?'Geographic and attribute neighbors':view?view.title:{matches:'Cardinality Map',spatial:'Geographic neighbors',attribute:'Attribute neighbors'}[network]}</h3>
    <svg viewBox={geo.bounds.join(' ')} {...brush.bind} aria-label={'Neighbor links · '+network}>
      {geo.paths.map((d,i)=><path key={i} d={d} data-slot={i} data-marked={active.has(i)} data-group={view?view.cluster[i]:result.card[i]}
        fillRule="evenodd" fill={view?legend.get(view.cluster[i]).color:swatch(result.card[i])}
        stroke={active.has(i)?'#162f45':'white'} strokeWidth={active.has(i)?1.6:.25}
        opacity={active.size&&!active.has(i) ? .73 : 1}>
        <title>{data.keys[i]} · {view?legend.get(view.cluster[i]).label:result.card[i]+' shared'}{(!view||geary)&&' · Probability '+((geary||result).p[i]?.toPrecision(5)||'—')}</title>
      </path>)}
      <path pointerEvents="none" d={lines} stroke={network==='matches'?'#cf271e':'#126980'} opacity={active.size?1:.40}
        strokeWidth={active.size?1.2:.45} fill="none"/>
      {overlay}
      {brush.overlay}
    </svg>
    {view&&<div className="xp-row">{view.legends.cluster.map(item=>
      <button key={item.i} onClick={e=>onSelect(view.cluster.flatMap((v,i)=>v===item.i?[i]:[]),
        e.shiftKey?'add':e.altKey?'subtract':e.metaKey||e.ctrlKey?'toggle':'replace')}>
        <i className="nm-key" style={{background:item.color}}/>{item.label} ({item.n})
      </button>)}</div>}
    {overlay&&<small>Red · both　Blue · geographic　Purple · attribute</small>}
  </div>;
}

export function Neighbor28({data,time,kind,onClose,run,onStatistics,selected,onSelect,onPreview,onCancel,owner,epoch,view:restored,initialResult,record}){
  const [initial]=useState(restored);
  const saved=initial?.options;
  const [fields,choose]=useState(()=>initial?.fields??initial28(data,time,kind));
  const [config,configure]=useState(()=>saved?{k:saved.neighborCount,metric:saved.metric,epsg:saved.epsg}:geographic(data));
  const [transform,scale]=useState(saved?.matchTransform??'standardize'),[distance,metric]=useState(saved?.distance??'euclidean');
  const [busy,wait]=useState(false),[error,warn]=useState(''),[result,set]=useState(initialResult?.match??null);
  const [mode,show]=useState(saved?.matchPanel??'cardinality');
  const graphs=mode==='graphs',compare=!graphs&&mode!=='cardinality',isGeary=mode==='gearyMulti';
  const [reference,pin]=useState(saved?.matchKeys??[]);
  const [field,selectField]=useState(saved?.compareField??fields[0]??Object.keys(data.columns)[0]);
  const [operator,setOperator]=useState(saved?.matchOperator??'eq');
  const [limit,setLimit]=useState(String(saved?.matchValue??1));
  // Web provides typed row slots. Convert before mapping to string keys.
  const snapshot=()=>pin(Array.from(selected,i=>data.keys[i]));
  function changeMode(next){
    if(next==='selection'&&selected.length&&selected.length<=1000)snapshot();
    show(next);warn('');
  }
  const [settings,showSettings]=useState(false);
  const [pending,defer]=useState(!initialResult&&saved?.matchPermutations>9999?saved.matchPermutations:0);
  const [geary,setGeary]=useState(initialResult?.geary??null),[adjust,correct]=useState(saved?.bonferroni??false);
  const [panel,open]=useState(''),[cutoff,filter]=useState(String(saved?.threshold??.001));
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
  const referenceOptions=useMemo(()=>mode==='selection'?{matchKeys:reference}:mode==='field'?
    {compareField:field,matchOperator:operator,matchValue:limit===''?null:Number(limit)}:{},[mode,reference,field,operator,limit]);
  const view=useMemo(()=>{
    if(!isGeary){
      const v=matchReference(data,{matchPanel:mode,...referenceOptions});
      if(v&&mode==='field')v.title+=' '+matchOperators[operator]+' '+limit;
      return v;
    }
    if(!geary)return null;
    const v=screen(geary,adjust?geary.inference.bonferroni:.01);
    for(const entry of v.legends.cluster)if(entry.i>=0)entry.color=lisaStyle('gearyMulti').clusterColors[entry.i];
    return {...v,title:'Multivariate Local Geary'};
  },[mode,data,referenceOptions,geary,adjust]);
  const validCut=cutoff!==''&&+cutoff>=0&&+cutoff<=1;
  const ready=validCut&&(mode!=='field'||!!view)&&(mode!=='selection'||!reference.length||!!view);
  const sites=useMemo(()=>result&&matchGroups(result,+cutoff,view),[view,result,cutoff]);
  React.useLayoutEffect(()=>{
    if(!result)return;
    if(!ready){record?.(null,null);return}
    const settings={neighborCount:config.k,epsg:config.epsg,metric:config.metric,distance,matchTransform:transform,
      matchPanel:mode,...referenceOptions,threshold:+cutoff,bonferroni:isGeary&&adjust,
      matchPermutations:isGeary?(geary?.permutations??pending):0,seed:geary?.seed??saved?.seed??matchDefaults.seed,
      ranges:geary?.ranges??saved?.ranges??matchDefaults.ranges};
    record?.(fields,settings,{counts:groups.map(([card,slots])=>({card,n:slots.length})),
      matches:sites.all.length,...(view?{both:sites.both.length,matchOnly:sites.only.length,referenceOnly:sites.reference.length,
        omittedMatches:sites.omitted.length,...(isGeary?{gearyOnly:sites.reference.length}:{})}:{} )});
  },[result,config,fields,distance,transform,mode,referenceOptions,cutoff,adjust,geary,view,sites,groups,pending,ready]);
  React.useLayoutEffect(()=>{
    if(!result||!ready)return;
    const keys=data.keys,marked=new Set(selected);
    return registerLisaMap(epoch+'/'+owner,'neighbors',{async read({key,group,page=0,cardinality}){
      const meta={fields,k:config.k,total:keys.length,threshold:+cutoff,matchPanel:mode,gearyCutoff:view?.cutoff??null};
      if(key!==undefined){
        const slot=keys.indexOf(key);
        if(slot<0)throw Error('Unknown row key');
        const params={fields,geographic:config,distance,transform,inspect:slot};
        const {rows,slot:_,...detail}=await run({model:'weights22',options:{action:'neighborMatch',params}});
        return {...meta,key,...detail,rows:rows.map(({slot,...row})=>({key:keys[slot],...row}))};
      }
      if(cardinality>config.k)throw Error('Cardinality exceeds k');
      if(group==='gearyOnly'&&!isGeary)throw Error('Use referenceOnly for this comparison');
      const source=group?sites[{matches:'all',both:'both',matchOnly:'only',referenceOnly:'reference',gearyOnly:'reference'}[group]]:keys.map((_,i)=>i);
      if(!source)throw Error('Choose a comparison reference before reading overlap groups');
      const slots=source.filter(i=>cardinality===undefined||cardinality===result.card[i]);
      const pages=Math.max(1,Math.ceil(slots.length/100));
      if(page>=pages)throw Error('Invalid result page');
      return {...meta,matches:slots.length,page,pages,rows:slots.slice(page*100,page*100+100).map(i=>({
        key:keys[i],selected:marked.has(i),cardinality:result.card[i],p:result.p[i],shared:result.matches[i].map(j=>keys[j]),
        ...(view?{cluster:view.cluster[i],inReference:view.cluster[i]<0?null:view.cluster[i]>0}:{}),
        ...(isGeary&&view?{local:geary.local[i],gearyP:geary.p[i]}:{})}))};
    }});
  },[owner,epoch,sites,selected,ready,mode]);
  useEffect(()=>{
    if(!initial||initialResult)return;
    if(!autoRestore(initial,data)||config.k>=data.keys.length){warn('Review the variables and neighbor count before running.');return}
    submit('restore');
  },[]);
  function acceptGeary(value){defer(0);setGeary(value)}
  function clear(){defer(0);record?.(null,null);show('cardinality');setGeary(null);set(null);warn('');open('');message('');}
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
        const plan=action==='restore'?matchPlan(fields,saved):null;
        const params=plan?.match??{fields,geographic:config,distance,transform};
        const next=await run({model:'weights22',options:{action:'neighborMatch',params}});
        set(next);showSettings(false);
        if(plan?.geary&&plan.geary.permutations<=9999){
          setGeary(await run({model:'weights22',options:{action:'lisa',name:'',params:plan.geary}}));
        }
      }
      open('');
    }catch(e){warn(e.message)}finally{wait(false)}
  }
  return <WindowFrame as="section" className="xp-root nm-root" heading="Local Neighbor Match Test"
    count={selected.length} onClose={onClose} locked={busy||!result||!!panel}
    shortcuts={<>
      {result&&<label>Linked map<select id="compare84" disabled={busy} value={compare?mode:'cardinality'} onChange={e=>changeMode(e.target.value)}>
          <option value="cardinality">None</option>
          <option value="selection">Current selection</option>
          <option value="field">Table variable</option>
          <option value="gearyMulti">Multivariate Local Geary</option>
        </select></label>}
    </>}
    actions={<>
      {result&&<button id="neighbor28-settings" aria-expanded={settings}
        title={fields.join(', ')+' · '+config.k+'-NN'} onClick={()=>showSettings(!settings)}>Variables &amp; Weights</button>}
        <button id="neighbor28-graphs" aria-pressed={graphs&&!compare} disabled={busy}
          onClick={()=>changeMode(graphs?'cardinality':'graphs')}>Connectivity Graphs</button>
      <hr/>
      <button id="neighbor28-save" disabled={!result||busy} onClick={()=>open(panel==='fields'?'':'fields')}>Save Results…</button>
      <button id="neighbor28-weights" disabled={!result||busy} onClick={()=>open(panel==='weights'?'':'weights')}>Save Local Match Weights…</button>
    </>}
    pages={{
      'Select by Probability':result&&<>
        <label>Probability ≤<input min={0} max={1} step="any" type="number" value={cutoff} onChange={e=>filter(e.target.value)}/></label>
        <button id="neighbor28-select" disabled={!validCut}
          onClick={e=>onSelect(sites.all,modes(e))}>Select</button>
        <small>Exact probability of this overlap · No probability is reported for zero matches.</small>
      </>
    }}>
    <style>{style+css}</style>
    <fieldset className="xp-row xp-controls" disabled={busy} style={result&&!settings?{display:'none'}:undefined}>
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
    {pending>0&&result&&isGeary&&<div className="xp-row" role="status">Review the saved permutation count, then click Multivariate Local Geary.</div>}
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
          <i className="nm-key" style={{background:swatch(n)}}/>{n||'No Match'} ({slots.length}) {n>0?'· p = '+result.p[slots[0]].toPrecision(4):''}
        </button>)}
      </div>
      {mode==='selection'&&<div className="xp-row">
        <button id="pin84" disabled={busy||!selected.length||selected.length>1000} onClick={snapshot}>Use current selection ({selected.length})</button>
        {reference.length&&!view?<span role="alert">Reference rows unavailable. Choose a new selection.</span>:
          <small>{selected.length>1000?'Choose up to 1,000 rows.':reference.length?
            reference.length+' reference rows · Brushing changes the selection and keeps this reference fixed.':
            'Select rows in any linked view, then use that selection here.'}</small>}
      </div>}
      {mode==='field'&&<fieldset className="xp-row" disabled={busy}>
        <label>Variable<select id="match-field" value={field} onChange={e=>selectField(e.target.value)}>
          {Object.keys(data.columns).map(f=><option key={f}>{f}</option>)}
        </select></label>
        <select aria-label="Comparison operator" value={operator} onChange={e=>setOperator(e.target.value)}>
          {Object.entries(matchOperators).map(([op,symbol])=><option value={op} key={op}>{symbol}</option>)}
        </select>
        <input aria-label="Comparison value" type="number" step="any" value={limit} onChange={e=>setLimit(e.target.value)}/>
        {!view&&<span role="alert">Choose a numeric field and value.</span>}
      </fieldset>}
      {graphs?<div className="nm-work">
        <MatchMap network="matches" {...{data,result,geo,selected,onSelect,onPreview,onCancel}}/>
        {['spatial','attribute'].map(network=>
          <MapWindow key={network} role={network} track={[result,geo]} model={{renderer:'neighbor',network,
            title:network==='spatial'?'Geographic neighbors':'Attribute neighbors',keys:data.keys,geo,result}}/>)}
      </div>:<Match84 key={mode} MapPanel={MatchMap} setGeary={acceptGeary} geary={isGeary?geary:null}
        {...{isGeary,saved,sites,view,adjust,correct,config,run,cutoff,busy,wait,warn,fields,transform,distance,data,result,geo,selected,onSelect,onPreview,onCancel}}/>}
    </>:<div className="xp-empty">Choose variables and geographic neighbors, then click OK.</div>}
  </WindowFrame>;
}
