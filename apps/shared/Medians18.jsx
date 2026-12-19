import React from 'react';
import { SaveHierarchy } from './Hierarchy18.jsx';

export const pamDefaults=sdoh=>({
  centroid:sdoh?3435:0, initialization:sdoh?'lab':'build', seed:123456789
});
export const pamInput=(base,params)=>({
  ...base,initialization:params.initialization,
  ...(params.centroid?{centroid:params.centroid}:{}),
  ...(params.initialization==='lab'?{seed:params.seed}:{})
});
export function PamSettings({options:o,change}){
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
    <label>Initialization Method
      <select aria-label="Initialization Method" value={o.initialization} onChange={e=>set({initialization:e.target.value})}>
        <option value="lab">LAB · linear approximation</option>
        <option value="build">BUILD · greedy</option>
      </select>
    </label>
    {o.initialization==='lab' && <label>Seed
      <input type="number" min="0" max="4294967295" required value={o.seed} onChange={e=>set({seed:+e.target.value})}/>
    </label>}
  </section>;
}

export function DistanceSummary({d,sizes,labels,selected,onSelect,medoids,keys,points}){
  const f=v=>v.toFixed(6);
  return <section data-distances="">
    {d.betweenRatio!=null && <p>Between / Total SS · <strong>{f(d.betweenRatio)}</strong></p>}
    <p>Within / Total distance · <strong>{f(d.ratio)}</strong>　{f(d.within)} / {f(d.total)}</p>
    {medoids && <p>Black marks identify medoids. Select a key to locate its representative or a cluster to highlight all members.</p>}
    <div style={{overflowX:'auto'}}>
      <table><thead><tr><th>Cluster</th><th>Count</th>{medoids && <th>Medoid</th>}
        {points && <><th>X</th><th>Y</th></>}<th>Distance</th><th>Mean</th>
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
export function PamSummary({data,result:r,run,selected,onSelect}){
  return <>
    <SaveHierarchy {...{data,run}} result={{labels:r.values,model:'pam'}}/>
    <DistanceSummary d={r.distances} sizes={r.metrics.sizes} labels={r.values}
      medoids={r.medoids} points={r.coordinatesOfMedoids} keys={data.keys} {...{selected,onSelect}}/>
  </>;
}
