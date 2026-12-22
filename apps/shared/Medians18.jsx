import {usePlotText} from './locale.jsx';
import React from 'react';
import {PamTrace48} from './Inspect48.jsx';
import { SaveHierarchy } from './Hierarchy18.jsx';

export const pamDefaults=sdoh=>({
  method:'pam',centroid:sdoh?3435:0, initialization:sdoh?'lab':'build', seed:123456789
});
export const pamInput=(base,params)=>({
  ...base,...(params.method==='classic'?{explain:true,seedRows:params.seedRows||[],fastSwap:'off'}:{}),
  ...(params.method==='clarans'?{}:{initialization:params.initialization}),
  ...(params.method==='clara'||params.method==='clarans'?{method:params.method,samples:+params.samples,sampling:+params.sampling,seed:params.seed}:{}),
  ...(params.method==='clara'?{keepMedoids:params.keepMedoids}:{}),
  ...(params.centroid?{centroid:params.centroid}:{}),
  ...(params.initialization==='lab'?{seed:params.seed}:{})
});
export function samplingDefaults(method,n,k){
  return method==='clara'?{method,samples:n<=100?5:10,sampling:Math.min(n,n<=100?40+2*k:80+4*k),keepMedoids:true}:
         method==='clarans'?{method,samples:2,sampling:.025}:{method};
}
export function PamSettings({options:o,change,n,k,keys}){
  const clara=o.method==='clara',clarans=o.method==='clarans';
  const set=patch=>change({...o,...patch});
  return <section aria-label="K-Medoids settings">
    <label>Input Variables
      <select aria-label="Input Variables" value={o.centroid} onChange={e=>set({centroid:+e.target.value})}>
        <option value={0}>Table variables</option>
        <option value={3435}>Centroids · Illinois East (ftUS)</option>
        <option value={32616}>Centroids · UTM 16N (m)</option>
        <option value={3857}>Centroids · Web Mercator (m)</option>
      </select>
    </label>
    {!!o.centroid && <p>X-Centroids · Y-Centroids<br/>EPSG {o.centroid}</p>}
    <label>Method
      <select data-sample-method="" value={o.method} onChange={e=>set(e.target.value==='classic'?
          {method:'classic',initialization:'build',seedRows:[]}:samplingDefaults(e.target.value,n,k))}>
        {keys&&n<=32&&<option value="classic">Classic PAM · Show steps</option>}
        <option value="pam">FastPAM</option><option value="clara">FastCLARA</option>
        <option value="clarans">FastCLARANS</option>
      </select>
    </label>
    {(clara||clarans)&&<>
      <label>{clara?'Number of Samples':'Number of Iterations'}
        <input data-samples="" type="number" min={1} max={100} required value={o.samples}
          onChange={e=>set({samples:e.target.value})}/>
      </label>
      <label>{clara?'Sample Size':'Sample Rate'}
        <input data-sampling="" type="number" min={clara?3*k:.000001} max={clara?n:1} step={clara?1:'any'}
          required value={o.sampling} onChange={e=>set({sampling:e.target.value})}/>
      </label>
      {clara?<label><input type="checkbox" style={{width:'auto'}} checked={o.keepMedoids}
        onChange={e=>set({keepMedoids:e.target.checked})}/> Include Previous Medoids</label>:
        <p>{Math.ceil(+o.sampling*(n-k))} neighbor retries per local search</p>}
    </>}
    {o.method==='classic'&&<>
      <p>Use textbook Manhattan or Euclidean distances and one swap per pass. Set at most 100 iterations. Leave IDs blank to use greedy BUILD.</p>
      <strong>Starting medoids · {o.seedRows.length} of {k}</strong>
      <div className="abar">{keys.map((key,i)=><button type="button" data-pam-id={key} key={key}
        aria-pressed={o.seedRows.includes(i)} style={o.seedRows.includes(i)?{background:'#006d71',color:'white'}:{}}
        disabled={!o.seedRows.includes(i)&&o.seedRows.length>=k}
        onClick={()=>set({seedRows:o.seedRows.includes(i)?o.seedRows.filter(v=>v!==i):[...o.seedRows,i]})}>{key}</button>)}</div>
    </>}
    {!clarans&&o.method!=='classic'&&<label>Initialization Method
      <select aria-label="Initialization Method" value={o.initialization} onChange={e=>set({initialization:e.target.value})}>
        <option value="lab">LAB · linear approximation</option>
        <option value="build">BUILD · greedy</option>
      </select>
    </label>}
    {(clara||clarans||o.initialization==='lab') && <label>Seed
      <input type="number" min="0" max="4294967295" required value={o.seed} onChange={e=>set({seed:+e.target.value})}/>
    </label>}
  </section>;
}

export function DistanceSummary({d,sizes,labels,selected,onSelect,medoids,keys,points}){
  const t=usePlotText();
  const f=v=>v.toFixed(6);
  return <section data-distances="">
    {d.betweenRatio!=null && <p>{t('Between / Total SS')} · <strong>{f(d.betweenRatio)}</strong></p>}
    <p>{t('Within / Total distance')} · <strong>{f(d.ratio)}</strong>　{f(d.within)} / {f(d.total)}</p>
    {medoids && <p>Black marks identify medoids. Select a key to locate its representative or a cluster to highlight all members.</p>}
    <div style={{overflowX:'auto'}}>
      <table><thead><tr><th>{t('Cluster')}</th><th>{t('Count')}</th>{medoids && <th>{t('Medoid')}</th>}
        {points && <><th>X</th><th>Y</th></>}<th>{t('Distance')}</th><th>{t('Mean')}</th>
      </tr></thead><tbody>
        {sizes.map((n,i)=>{
          const slots=labels.flatMap((label,id)=>label===i+1?[id]:[]);
          return <tr key={i}>
            <td><button type="button" data-distance-group={i+1}
              onClick={()=>onSelect(slots,'replace')}>C{i+1}</button></td>
            <td>{selected.size?slots.filter(id=>selected.has(id)).length+' / ':''}{n}</td>
            {medoids && <td><button type="button" data-medoid-slot={medoids[i]}
              onClick={()=>onSelect([medoids[i]],'replace')}>{keys[medoids[i]]}</button></td>}
            {points && points[i].map((v,j)=><td key={j}>{v.toFixed(2)}</td>)}
            <td>{f(d.groups[i])}</td><td>{f(d.groups[i]/n)}</td>
          </tr>
        })}
      </tbody></table>
    </div>
  </section>;
}
export function PamSummary({data,result:r,run,selected,onSelect,compute}){
  return <>
    {r.pamSteps&&<PamTrace48 trace={r.pamSteps} keys={data.keys} {...{onSelect,compute}}/>}
    {r.sampling&&<details data-search-method={r.sampling.method}>
      <summary>{r.sampling.method==='clara'?'FastCLARA':'FastCLARANS'} · {r.sampling.samples} searches</summary>
      {r.sampling.method==='clarans'&&<p>GeoDa’s search score excludes the proposed medoid’s own gain. Final cost and distances use all observations.</p>}
      <p>Search scores · {r.sampling.scores.map(v=>v.toFixed(6)).join(' · ')}</p>
    </details>}
    <SaveHierarchy {...{data,run}} result={{labels:r.values,model:'pam'}}/>
    <DistanceSummary d={r.distances} sizes={r.metrics.sizes} labels={r.values}
      medoids={r.medoids} points={r.coordinatesOfMedoids} keys={data.keys} {...{selected,onSelect}}/>
  </>;
}
