import {errorMessage} from './errorMessage.ts';
import type {StudyData, SelectSlots, RunModel} from './types.ts';
import React,{useState} from 'react';
import {spiralAffinity,classicSpecs,compareSpiralClusters} from './spiral-clustering.ts';

type SpectralMethodsFit = {
  crossing: number[][];
  labels: number[];
  slots: number[][];
  ratio: number;
  volumes: number[];
  ncut: number;
  endpoints: number[];
  cut: number;
  name: string;
};

type SpectralMethodsResult = {
  statistics: {fields: string[]};
  groups: {slots: number[]}[];
};


type SpectralMethodsModel = {
  fits: SpectralMethodsFit[];
  edges: number;
  points: number[][];
};

const titles={kmeans:'K-Means',pam:'K-Medoids',spectral:'Spectral'};
const color=['#136d8a','#8448a3'];
function plot(points: number[][]){
  const x=points.map((p)=>p[0]),y=points.map((p)=>p[1]);
  const lo=Math.min(...x),hi=Math.max(...x),bottom=Math.min(...y),top=Math.max(...y);
  const scale=172/Math.max(hi-lo,top-bottom,1e-12);
  return points.map(([a,b]: number[])=>[94+(a-(lo+hi)/2)*scale,94-(b-(top+bottom)/2)*scale]);
}

function Partition({fit:r,points,selected,onSelect,ari}: {
  fit: SpectralMethodsFit;
  points: number[][];
  selected: Set<number>;
  onSelect: SelectSlots;
  ari?: number;
}){
  const {labels,volumes,cut,crossing,endpoints,slots,ncut,name,ratio}=r;
  const select=(slots: number[])=>onSelect(slots,'replace');
  return <section data-fit115={name} data-measures={JSON.stringify({volumes,cut,ncut,ratio,ari})}
    style={{border:'1px solid #d5dee7',borderRadius:6,padding:6}}>
    <strong>{titles[name as keyof typeof titles]}</strong>
    <svg viewBox="0 0 188 188" width="100%" role="img" aria-label={titles[name as keyof typeof titles]+' assignments and cut edges'}>
      {crossing.map(([i,j,w]: number[])=><line key={i+'-'+j} x1={points[i][0]} y1={points[i][1]}
        x2={points[j][0]} y2={points[j][1]} stroke="#b12633" strokeWidth={1+w}
        strokeDasharray={w===1?undefined:'2 2'}/>)}
      {points.map(([x,y]: number[],i)=><circle key={i} cx={x} cy={y} r={selected.has(i)?3:2.3}
        style={{cursor:'pointer'}} onClick={()=>select([i])} fill={selected.has(i)?'#ff6313':color[labels[i]-1]}
        opacity={selected.size&&!selected.has(i) ? .48 : 1}><title>Row {i+1} · C{labels[i]}</title></circle>)}
    </svg>
    <div style={{display:'flex',gap:3,flexWrap:'wrap'}}>
      {slots.map((ids: number[],g: number)=><button type="button" data-group115={g+1} key={g} onClick={()=>select(ids)}
        style={{color:color[g]}}>C{g+1} · {ids.length}</button>)}
    </div>
    <p>Between / Total SS <b>{ratio.toFixed(6)}</b>
      {ari!=null&&<><br/>ARI vs cl <b>{ari.toFixed(6)}</b></>}</p>
    <div>Cut weight {cut}<br/>Volumes {volumes.join(' · ')}<br/>Ncut <b>{ncut.toFixed(6)}</b></div>
    <button type="button" data-cut115={endpoints.length} disabled={!endpoints.length}
      onClick={()=>select(endpoints)}>{endpoints.length?'Select '+endpoints.length+' endpoints':'No cut edges'}</button>
  </section>;
}

export function SpectralMethods({data,result:r,params,run,selected,onSelect,agreement}: {
  data: StudyData;
  result: SpectralMethodsResult;
  params: Record<string,string|number>;
  run: RunModel;
  selected: Set<number>;
  onSelect: SelectSlots;
  agreement?: (value: number[]) => number;
}){
  const [model,show]=useState<SpectralMethodsModel | null>(null),[error,fail]=useState(''),[busy,pending]=useState(false);
  const fields=r.statistics.fields;
  if(!params||data.keys.length>512||r.groups.length!==2||fields.length!==2||
    !['knn','mutual'].includes(String(params.affinity))||!['raw','zscore'].includes(String(params.transform)))return null;
  async function compare(){
    pending(true);fail('');
    try{
      const graph=spiralAffinity(data.keys.map((_,i)=>fields.map((f: string)=>data.columns[f][i])),params as Parameters<typeof spiralAffinity>[1]);
      const specs=classicSpecs(fields,String(params.transform));
      const kmeans=await run(specs.kmeans),pam=await run(specs.pam);
      show({fits:compareSpiralClusters(graph,{kmeans,pam,spectral:r}),points:plot(graph.points),edges:graph.edges.length});
    }catch(e){fail(errorMessage(e))}finally{pending(false)}
  }
  return <section aria-label="Compare two-group partitions">
    <button type="button" data-compare115="" disabled={busy} aria-expanded={Boolean(model)}
      onClick={()=>model?show(null):compare()}>{busy?'Fitting…':model?'Hide comparison':'Compare with K-Means and K-Medoids'}</button>
    {error&&<p role="alert">{error}</p>}
    {model&&<>
      <p>{fields.join(' × ')} · {params.transform==='raw'?'Raw':'Standardize (Z)'} · {params.neighbors} neighbors · {model.edges} undirected edges.
        Select a cluster or the endpoints of red edges to compare the same observations in all three plots.</p>
      <div style={{display:'grid',gridTemplateColumns:'repeat(3,minmax(156px,1fr))',gap:7,overflowX:'auto'}}>
        {model.fits.map((fit: SpectralMethodsFit)=><Partition key={fit.name} {...{fit,selected,onSelect}} points={model.points}
          ari={agreement?.(fit.labels)}/>)}
      </div>
      <details>
        <summary>How to read these cuts</summary>
        <p>Between / Total SS favors compact groups. Ncut rewards keeping neighbors together.
          A low Ncut can reveal a curved pattern even when the centers almost coincide.</p>
        <p>Cut weight counts edges between groups once. A dashed link contributes ½.
          Each volume sums the degrees in one group. Ncut = cut / volume 1 + cut / volume 2.</p>
        <p>K-Means++ uses Euclidean distances, 150 starts and seed 1.
          FastPAM uses Manhattan distances, LAB initialization and seed 123456789.
          Both comparisons use the active variables and the same graph as the spectral solution.</p>
      </details>
    </>}
  </section>;
}
