import {VariablePicker} from './VariablePicker.jsx';
import {AnalysisFrame} from './WindowFrame.jsx';
import React,{useState} from 'react';
import {Repair111} from './Repair111.jsx';
import {Features127} from './Features127.jsx';
import {Coordinates99} from './Coordinates99.jsx';
import {Assessment67} from './Assessment67.jsx';
import {Regions,swatch} from './Advanced.jsx';
import {SaveHierarchy} from './Hierarchy18.jsx';

export const cearaFields='mobility environ housing sanitation infra gdpcap'.split(' ');
export const cearaExample=data=>cearaFields.every(c=>Object.hasOwn(data.columns,c));
export const spatialDefaults=(data,kind,method='kmeans')=>({
  mode:kind==='scmeans'||kind==='makespatial'?'repair':'attributes',
  method,k:cearaExample(data)?12:Math.min(3,data.keys.length),epsg:cearaExample(data)?32724:3857,
  weights:'queen',weight:1,indicator:'',starts:150,iterations:1000,seed:method==='pam'?123456789:1,
  neighbors:8,transform:'zscore'
});
const methods={kmeans:'K-Means',kmedians:'K-Medians',pam:'K-Medoids',ward:'Hierarchical · Ward',spectral:'Spectral'};
const modes={attributes:'Attributes only',only:'X-Centroids and Y-Centroids only',
  include:'Append X-Centroids and Y-Centroids',auto:'Auto Weighting',manual:'Weighting',repair:'Make Spatial'};
export const weightsChoices=data=>({queen:'Queen',rook:'Rook',...(data.hasWeights?{active:'Active spatial weights'}:{})});
export const regionStyle=`.region21{display:grid;grid-template-columns:minmax(230px,27%) 1fr;height:100%;min-height:340px;color:#203850;background:#f6f9fb;font:13px/1.35 system-ui,sans-serif}
.region21 form,.region21 article{padding:16px;overflow:auto;min-width:0}.region21 form{background:#fff;border-right:1px solid #d7e1e9}
.region21 fieldset{margin:0;padding:0;border:0;min-width:0}.region21 h2{font-size:17px;margin:0 0 12px}
.region21 label{display:block;margin:7px 0}.region21 select,.region21 input:not([type=checkbox]){box-sizing:border-box;width:100%;border-radius:5px;border:1px solid #b8ccd9;padding:5px;background:white;color:inherit;font:inherit}
.region21 button{background:white;padding:5px 10px;border:1px solid #b4c9d7;color:inherit;font:inherit;border-radius:6px;cursor:pointer}.region21 button:disabled{opacity:.6;cursor:auto}
.region21 button[type=submit]{background:#006c70;color:white;border-color:#006c70}.region21 button:hover:not(:disabled){box-shadow:inset 0 0 0 1px #18838a}
.region21 .top21{display:flex;gap:7px;align-items:center;flex-wrap:wrap}.region21 .top21 strong{margin-right:auto}
.region21 .aplot svg{display:block;max-height:365px;width:100%;background:#fff;margin:10px auto;border-radius:7px}.region21 .aplot [data-slot]{cursor:pointer}
.region21 table{font:12px/1.25 system-ui,sans-serif;font-variant-numeric:tabular-nums;background:white;border-collapse:collapse;width:100%;white-space:nowrap}
.region21 td,.region21 th{padding:5px 7px;border-bottom:1px solid #e1e9ed;text-align:right}.region21 th{background:#eaf1f6}
.region21 details{margin-top:10px}.region21 summary{color:#076d73;cursor:pointer;font-weight:600}.region21 [role=alert]{color:#8f2d12}
.region21 .note21{background:#fff3dc;padding:8px 10px;border-left:3px solid #d58c26}.region21 small{color:#587387}.region21 .changed21{color:#a24a19}`;
export function RegionTable({result:r,selected,onSelect}){
  const s=r.statistics,m=r.metrics;
  return <div style={{overflowX:'auto'}}>
    <table>
      <thead><tr><th>Cluster</th><th>Size</th><th>Components</th><th>Within SS</th>
        {s.fields.map(c=><th key={c}>{c}</th>)}</tr></thead>
      <tbody>{r.groups.map(({slots},i)=><tr key={i}>
        <td><button type="button" data-regional-group={i+1} style={{borderLeft:'6px solid '+swatch(i)}}
          onClick={()=>onSelect(slots,'replace')}>C{i+1}</button></td>
        <td>{selected.size?slots.filter(v=>selected.has(v)).length+' / ':''}{slots.length}</td>
        <td className={m.components[i]>1?'changed21':''}>{m.components[i]}</td>
        <td>{s.within[i].toFixed(4)}</td>
        {s.centers[i].map((v,j)=><td key={j}>{v.toFixed(4)}</td>)}
      </tr>)}</tbody>
    </table>
  </div>
}
export function RegionResults({result:r,data,selected,onSelect,onPreview,onCancel,run,field='spatial',overlay,children}){
  const s=r.spatial;
  const [source,choose]=useState(false);
  const [trial,review]=useState(null);
  const view=trial||r.assessment?.chosen;
  const display=r.assessment?.entries[view]||(source&&s?.before?s.before:r);
  const active=new Set(selected);
  const mode=e=>e.shiftKey?'add':e.metaKey||e.ctrlKey?'toggle':'replace';
  const changed=s?.before?.values.flatMap((v,i)=>v===r.values[i]?[]:[i])||[];
  return <>
    <p>Between / Total SS · <strong data-region-ratio="">{display.metrics.betweenRatio.toFixed(6)}</strong>
      {'　'}Within SS · {display.metrics.withinSS.toFixed(4)}{'　'}Total · {display.metrics.totalSS.toFixed(4)}</p>
    {s?.weight!=null && <>
      <p>Run weighting · <strong data-auto-weight="">{s.weight.toFixed(6)}</strong>　Applied · {s.applied.toFixed(2)}<br/>
        Each coordinate · {(s.applied/2).toFixed(5)}　Each attribute · {((1-s.applied)/r.statistics.fields.length).toFixed(5)}
      </p>
      {s.applied>.5&&<p className="note21">Coordinates carry more weight than the attributes. The reported fit uses the attributes alone.</p>}
      {r.assessment?<Assessment67 result={r} change={review} {...{view,onSelect}}/>:<details>
        <summary>Search history · {s.trace.length} trials</summary>
        <table><thead><tr><th>Weight</th><th>Applied</th><th>Components</th><th>Connected</th></tr></thead>
          <tbody>{s.trace.map((v,i)=><tr key={i}><td>{v.weight.toFixed(6)}</td><td>{v.applied.toFixed(2)}</td>
            <td>{v.components}</td><td>{v.connected?'Yes':'No'}</td></tr>)}</tbody>
        </table>
      </details>}
    </>}
    {s?.before && <div className="top21">
      <button onClick={()=>choose(!source)}>{source?'Show contiguous result':'Show original clusters'}</button>
      <button disabled={!changed.length} onClick={()=>onSelect(changed,'replace')}>Select changed · {changed.length}</button>
      <span>{s.moves.length} component moves</span>
    </div>}
    <p>{display.metrics.components.every(v=>v===1)?'All clusters contiguous':display.metrics.components.filter(v=>v>1).length+' fragmented clusters'}</p>
    {children}
    <Regions {...{data,selected:active,onPreview,onCancel,onSelect,mode,values:display.values}}>{overlay}</Regions>
    {!source && <SaveHierarchy {...{data,run}} result={{labels:display.values,model:field}}/>}
    <h3>Cluster characteristics</h3>
    <RegionTable {...{result:display,selected:active,onSelect}}/>
  </>
}

export function RegionFields({columns,fields,change,min=1,max=32}){
  return <VariablePicker {...{columns,fields,min,max}} onChange={change}/>;
}
export function regionInputs(settings,set,t=s=>s){
  const select=(key,title,choices)=><label>{t(title)}
    <select data-regional-setting={key} value={settings[key]} onChange={e=>set({[key]:key==='epsg'?+e.target.value:e.target.value})}>
      {Object.entries(choices).map(([v,label])=><option key={v} value={v}>{t(label)}</option>)}
    </select>
  </label>;
  const numeric=(key,title,min,max,step=1)=><label>{t(title)}
    <input data-regional-setting={key} type="number" value={settings[key]} min={min} max={max} step={step} required
       onChange={e=>set({[key]:+e.target.value})}/>
  </label>;
  return {select,numeric};
}
export function Spatial21({kind,data,onBack,initial,run,selected,onClose,...link}){
  const cols=Object.keys(data.columns);
  const named=kind==='makespatial';
  const reset=()=>spatialDefaults(data,kind,initial?.method);
  const [o,set]=useState(reset);
  const initFields=()=>cearaExample(data)?cearaFields:initial?.fields||cols.slice(0,3);
  const [fields,choose]=useState(initFields);
  const [pickerKey,resetPicker]=useState(0);
  const [r,show]=useState(null),[busy,wait]=useState(false),[error,fail]=useState('');
  const [view,review]=useState(0);
  const [axis,setAxis]=useState('xy');
  const clear=()=>{show(null);fail('');review(0);setAxis('xy')};
  function patch(changes){
    clear();
    if(changes.mode && changes.mode!=='repair')Object.assign(changes,{indicator:'',traceRepair:false});
    if(changes.mode && changes.mode!=='only')changes.compareScale=false;
    if(changes.mode && !['include','only'].includes(changes.mode))changes.cearaMercator=false;
    if((changes.mode&&changes.mode!=='include')||(changes.transform&&changes.transform!=='zscore'))changes.inspectAxes=false;
    if(changes.method)changes.seed=changes.method==='pam'?123456789:1;
    set({...o,...changes});
  }
  const {select,numeric}=regionInputs(o,patch);
  async function compute(e,settings=o){
    e.preventDefault();if(busy)return;
    clear();wait(true);
    try{show(await run({model:'cluster_tool',method:'spatial21',x:settings.mode==='only'?[]:fields,options:{...settings,weight:+settings.weight}}));}
    catch(err){fail(err.message);}
    finally{wait(false)}
  }
  const modesXY=['auto','manual','include','only'];
  const indicatorOpts=Object.fromEntries(cols.filter(c=>data.columns[c].every(Number.isSafeInteger)).map(c=>[c,c]));
  const checked=['auto','manual'].includes(o.mode);
  const title=named?'Make Spatial':kind==='scmeans'?'SC K Means':'Spatial Clustering';
  return <AnalysisFrame heading={title} result={r} rows={data.keys.length}
    {...{busy,error,onClose,selected}} onSelect={link.onSelect} className="region21" data-chapter="2.09">
    <style>{regionStyle}</style>
    <form onSubmit={compute}>
      <h2>{title} Settings</h2>
      <fieldset disabled={busy}>
        {onBack&&<button type="button" onClick={onBack}>← Classic settings</button>}
        {!named && select('mode','Analysis',modes)}
        {o.mode==='repair'&&select('indicator','Select Cluster Indicator',{'':named?'Select a saved indicator':'Compute initial clusters',...indicatorOpts})}
        {o.mode==='repair'&&data.keys.length<=512&&<label><input type="checkbox" data-trace-repair="" checked={!!o.traceRepair}
          onChange={e=>patch({traceRepair:e.target.checked})}/> Show component moves</label>}
        {!o.indicator&&!named&&select('method','Method',methods)}
        {o.mode!=='only' && <RegionFields max={30} key={pickerKey} {...{fields,columns:cols}} change={v=>{clear();choose(v)}}/>}
        {!named&&<label><input type="checkbox" data-centroids="" checked={checked} onChange={e=>patch({mode:e.target.checked?'auto':'attributes'})}/> Use geometric centroids</label>}
        {['include','only'].includes(o.mode)&&<>
          <label><input type="checkbox" data-ceara-projection="" checked={!!o.cearaMercator}
            onChange={e=>patch({cearaMercator:e.target.checked})}/> Ceará sample projection · Mercator (GRS 80)</label>
          {o.cearaMercator&&<small>Standard parallel 2° S · Central meridian 43° W · False easting 5,000 km · False northing 10,000 km</small>}
          {o.mode==='only'?<label><input type="checkbox" data-compare-scale="" checked={!!o.compareScale}
            onChange={e=>patch({compareScale:e.target.checked})}/> Compare Raw and Standardize (Z)</label>:
            data.keys.length<=512&&<label><input type="checkbox" data-axes127="" checked={!!o.inspectAxes}
              disabled={o.transform!=='zscore'} onChange={e=>patch({inspectAxes:e.target.checked})}/>
              Compare X and Y separately · Standardize (Z)</label>}
        </>}
        {modesXY.includes(o.mode)&&!o.cearaMercator&&select('epsg','Projected coordinates',{32724:'UTM 24S · Ceará',32616:'UTM 16N',3435:'Illinois East (ftUS)',3857:'Web Mercator'})}
        {checked && <div>
          <label><input type="checkbox" data-assess="" checked={!!o.assess}
            onChange={e=>patch({assess:e.target.checked})}/> Compare weights and regional methods</label>
          <button type="button" data-optimize="" disabled={!fields.length} aria-pressed={o.mode==='auto'} onClick={e=>{
            const next={...o,mode:'auto'};
            set(next);compute(e,next);
          }}>Auto Weighting</button>
          <input type="range" aria-label="Weighting slider" step=".01" min="0" max="1"
            value={o.mode==='auto'?r?.spatial.applied??1:o.weight} onChange={e=>patch({mode:'manual',weight:+e.target.value})}/>
          <label>Weighting
            <input type="number" min="0" max="1" step="any" data-regional-setting="weight" required
              value={o.mode==='auto'?r?.spatial.weight?.toFixed(6)??1:o.weight}
              onChange={e=>patch({mode:'manual',weight:e.target.value===''?'':+e.target.value})}/>
          </label>
        </div>}
        {select('weights','Select Spatial Weights',weightsChoices(data))}
        {o.mode==='only'?<p>Raw projected X-Centroids and Y-Centroids</p>:select('transform','Transformation',{zscore:'Standardize (Z)',raw:'Raw',mad:'Standardize (MAD)',range:'Range Standardize',adjust:'Range Adjust',demean:'Demean'})}
        {!o.indicator&&!named&&<>
          {numeric('k','Number of Clusters',2,Math.min(20,data.keys.length))}
          {o.method==='spectral'&&numeric('neighbors','Neighbors',1,data.keys.length-1)}
          {!['ward','pam'].includes(o.method)&&<>
            {numeric('starts','Initialization Re-runs',1,1000)}
            {numeric('iterations','Maximum Iterations',1,10000)}
          </>}
          {o.method!=='ward'&&numeric('seed','Seed',1,2147480000)}
        </>}
        <div className="top21">
          <button type="submit" disabled={(o.mode!=='only'&&!fields.length)||(named&&!o.indicator)}>{busy?'Computing…':o.mode==='auto'?'Run Auto Weighting':'Run'}</button>
          <button type="button" onClick={()=>{clear();set(reset());choose(initFields());resetPicker(n=>n+1)}}>Reset</button>
        </div>
      </fieldset>
    </form>
    <article>
      <div className="top21"><strong>{data.name} · {data.keys.length} observations</strong>
        <output>{selected.length} selected</output><button onClick={onClose}>Close</button></div>
      {error&&<p role="alert">{error}</p>}
      {o.traceRepair&&r?.spatial?.before&&<Repair111 result={r} {...{data,...link}} selected={new Set(selected)}/>}
      {r?.scaled&&<Coordinates99 result={r} unit={o.epsg===3435&&!o.cearaMercator?'ftUS':'m'}
        show={review} {...{view,data,selected,...link}}/>}
      {r?.axesComparison&&<Features127 fits={r.axesComparison} change={setAxis} {...{axis,data,selected,...link}}/>}
      {r?<RegionResults key={r.axesComparison?axis:view} result={view?r.scaled:r.axesComparison?.[axis]??r} {...{data,selected,run,...link}} field={view?'scaled':o.mode==='repair'?'SCkm':'spatial'}/>:
        <p>{named?'Choose a saved cluster field and the variables used to assess fit.':'Compare attributes, projected centroids and spatial weighting. Run Make Spatial to connect separate components.'}</p>}
    </article>
  </AnalysisFrame>;
}
