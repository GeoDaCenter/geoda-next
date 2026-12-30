import type {TsneProbabilitiesInspection} from './TsneProbabilities.tsx';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, StudyData, SelectSlots, RunModel} from './types.ts';
import React,{useState} from 'react';
import {TsneProbabilities} from './TsneProbabilities.tsx';
import {neighborCoverage} from './neighbor-coverage.ts';
import {snePresets} from './TsneSettings.tsx';


export type TsneForcesResult = {
  metrics: {rank: number};
  mds: {localFit: TsneForcesLocalFitItem[]};
  inspection: TsneProbabilitiesInspection & {
    theta: number;
    edges: number[][];
    angles: TsneForcesAngleItem[];
    exact: {kl: number; z: number; terms: number};
    attraction: number[];
  };
  points: number[][];
  localFit: TsneForcesLocalFitItem[];
};

type TsneForcesData = {
  rows: {name: string; fit: TsneForcesLocalFitItem[]; rank: number}[];
  between?: ReturnType<typeof neighborCoverage>;
};
type TsneForcesLocalFitItem = {k: number; links: number; coverage: number};
type ForceCell = {center: number[]; half: number[]; mass: number[]; count: number; slots: number[]};

type TsneForcesAngleItem = {
  theta: number;
  kl: number;
  z: number;
  rms: number;
  terms: number;
  cells: ForceCell[];
  force: number[];
  stepGradient: number[];
};

type TsneForcesOther = {
  metrics: {rank: number};
  localFit: TsneForcesLocalFitItem[];
  points: number[][];
};


const fmt=(x: number)=>x.toFixed(6);
const sci=(x: number)=>x.toExponential(4);
const vector=(x: number[])=>x.map(sci).join(', ');

function NeighborCoverage({run,fields,settings,legacy,result,onSelect}: {
  run: RunModel;
  fields: string[];
  settings: Record<string,string|number>;
  legacy?: boolean;
  result: TsneForcesResult;
  onSelect: SelectSlots;
}){
  const [data,show]=useState<TsneForcesData | null>(null),[busy,wait]=useState(false),[error,fail]=useState('');
  const slot=result.inspection.slot;
  const preset=+settings.perplexity===50&&+settings.switch===100?0:3;
  const alternate=snePresets[preset];
  const compare=async()=>{
    wait(true);fail('');
    try{
      const calculate=(method: string,options: LegacyRecord)=>run({model:'cluster_tool',method,x:fields,options:{...options,localFit:true}});
      const rows=[{name:'Current t-SNE',fit:result.localFit,rank:result.metrics.rank}];
      for(const algorithm of ['classic','smacof']){
        const r=await calculate('mds',{algorithm}) as TsneForcesResult;
        rows.push({name:algorithm==='classic'?'Classic MDS':'SMACOF',fit:r.mds.localFit,rank:r.metrics.rank});
      }
      let between;
      if(3*alternate.params.perplexity<result.points.length){
        const other=await calculate('tsne',{...alternate.params,seed:+settings.seed,legacyVp:!!legacy}) as TsneForcesOther;
        rows.push({name:alternate.label,fit:other.localFit,rank:other.metrics.rank});
        between=neighborCoverage(result.points,other.points);
      }
      show({rows,between});
    }catch(e){fail(errorMessage(e))}finally{wait(false)}
  };
  return <section>
    <h3>Compare distance-preserving methods</h3>
    <p>Compare rank correlation and the share of directed neighbors retained from the input variables.
      Higher percentages mean better local agreement. Stress and KL use different scales.</p>
    {!data&&<button type="button" disabled={busy} data-compare-fit="" onClick={compare}>
      {busy?'Computing…':'Compare local fit'}</button>}
    {error&&<p role="alert">{error}</p>}
    {data&&<>
      <div style={{overflowX:'auto'}}><table data-fit-comparison="">
        <thead><tr><th>Method</th><th>Rank</th>{result.localFit.map((v: TsneForcesLocalFitItem)=><th key={v.k}>k = {v.k}</th>)}</tr></thead>
        <tbody>{data.rows.map(({name,fit,rank}: { name: string; fit: TsneForcesLocalFitItem[]; rank: number },i: number)=><tr key={name} data-fit-series={i} data-rank={rank}>
          <th>{name}</th><td>{rank?.toFixed(3)??'—'}</td>
          {fit.map(v=><td key={v.k} data-common={v.links} title={v.links+' of '+v.k*result.points.length+' directed links'}
            style={{background:'linear-gradient(90deg,#c6ecea '+v.coverage+'%, transparent '+v.coverage+'%)'}}>{v.coverage.toFixed(2)}%</td>)}
        </tr>)}</tbody>
      </table></div>
      {data.between&&<p>Between the two t-SNE layouts, k = 6 · <strong data-between={data.between.links}>
        {data.between.links} links ({data.between.coverage.toFixed(2)}%)</strong>{' '}
        <button type="button" data-common-select="" onClick={()=>onSelect([slot,...data.between!.neighbors[slot]],'replace')}>
          Select focal row and {data.between.neighbors[slot].length} common neighbors</button></p>}
    </>}
  </section>;
}

export function TsneForces({result,data,selected,onSelect,run,fields,settings,legacy}: {
  result: TsneForcesResult;
  data: StudyData;
  selected: Set<number>;
  onSelect: SelectSlots;
  run: RunModel;
  fields: string[];
  settings: Record<string,string|number>;
  legacy?: boolean;
}){
  const {points,inspection:d}=result;
  const [angle,setAngle]=useState(d.theta),[cell,pick]=useState(0),[edge,choose]=useState(0);
  const [j,p]=d.edges[edge],i=d.slot;
  const view=d.angles.find((v: TsneForcesAngleItem)=>v.theta===angle)!;
  const cells=view.cells.slice().sort((a,b)=>b.count-a.count);
  const current=cells[cell];
  const delta=points[i].map((v: number,dim: number)=>v-points[j][dim]);
  const q=1/((1+delta[0]**2+delta[1]**2)*view.z);
  const eps=1.1754943508222875e-38;
  const term=p*Math.log((p+eps)/(q+eps));
  const all=points.concat(cells.flatMap(({center,half}: { center: number[]; half: number[] })=>[[center[0]-half[0],center[1]-half[1]],[center[0]+half[0],center[1]+half[1]]]));
  const extent=[0,1].map(dim=>{
    const values=all.map((t: number[])=>t[dim]);
    return [Math.min(...values),Math.max(...values)];
  });
  const scale=300/Math.max(1e-6,...extent.map(([lo,hi])=>hi-lo));
  const px=(x: number,dim: number)=>(dim?160:210)+(x-(extent[dim][0]+extent[dim][1])/2)*scale*(dim?-1:1);
  const center=(a: number[])=>({cx:px(a[0],0),cy:px(a[1],1)});
  function select(k: number){
    pick(k);
    onSelect(cells[k].slots,'replace');
  }
  const heading=(theta: number)=>theta===d.theta?'θ '+theta+' · run':'θ '+theta;
  return <section className="region-audit" data-forces={i}>
    <TsneProbabilities inspection={d} {...{data,selected,onSelect}}/>
    <h3>Cost and Barnes–Hut approximation · ID {data.keys[i]}</h3>
    <p>Hold the final coordinates and sparse P fixed. Select θ to inspect the same embedding under a different approximation.
      The optimizer and its playback stay unchanged.</p>
    <div style={{overflowX:'auto'}}><table>
      <thead><tr><th>Evaluation</th><th>Terms</th><th>Q normalizer</th><th>KL</th><th>Δ KL</th><th>Force RMS error</th></tr></thead>
      <tbody>
        <tr><th>Direct pairs</th><td>{d.exact.terms}</td><td>{fmt(d.exact.z)}</td><td data-direct-kl={d.exact.kl}>{fmt(d.exact.kl)}</td><td>0</td><td>0</td></tr>
        {d.angles.map((v: TsneForcesAngleItem)=><tr key={v.theta} data-cost={v.kl} data-normalizer={v.z} data-rms={v.rms} data-terms={v.terms}
          style={{background:angle===v.theta?'#daf0ee':'white'}}>
          <th><button type="button" data-angle={v.theta} aria-pressed={angle===v.theta}
            onClick={()=>{setAngle(v.theta);pick(0)}}>{heading(v.theta)}</button></th>
          <td>{v.terms}</td><td>{fmt(v.z)}</td><td>{fmt(v.kl)}</td><td>{fmt(v.kl-d.exact.kl)}</td><td>{sci(v.rms)}</td>
        </tr>)}
      </tbody>
    </table></div>
    <p>GeoDa pools an internal cell when its largest half-side divided by distance to its center of mass is below θ.
      θ = 0 opens all internal cells. Coincident points may occupy one leaf.</p>
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%,240px),1fr))',gap:10}}>
      <svg data-boxes={angle} viewBox="0 0 420 320" style={{width:'100%',maxHeight:360,background:'#f8fbff'}} aria-label="Barnes–Hut cells">
        {cells.map(({center:c,half:h,count,slots}: { center: number[]; half: number[]; count: number; slots: number[] },k: number)=>
          <rect key={k} x={px(c[0]-h[0],0)} y={px(c[1]+h[1],1)} width={2*scale*h[0]} height={2*scale*h[1]}
            fill={cell===k?'#a8e2dd':count>1?'#dcebf7':'white'} stroke={cell===k?'#007579':'#84abc7'} strokeWidth=".7"
            style={{cursor:'pointer'}} data-box={k} data-mass={count} onClick={()=>select(k)}>
            <title>{count} observations · IDs {slots.map(z=>data.keys[z]).join(', ')}</title>
          </rect>)}
        <g pointerEvents="none">
          {points.map((v: number[],k: number)=><circle key={k} {...center(v)} r={i===k?4:2} fill={i===k?'#a11c55':selected.has(k)?'#ff6313':'#215069'}/>)}
          {current&&<><line x1={px(points[i][0],0)} y1={px(points[i][1],1)} x2={px(current.mass[0],0)} y2={px(current.mass[1],1)}
            stroke="#8a4263" strokeDasharray="3 2"/><circle {...center(current.mass)} r="4" fill="#007579" stroke="white"/></>}
        </g>
      </svg>
      <div>
        {current&&<>
          <label>Accepted cell
            <select data-cell-index="" value={cell} onChange={e=>select(+e.target.value)}>
              {cells.map((c,k)=><option key={k} value={k}>{k+1} · {c.count} {c.count===1?'point':'points'}</option>)}
            </select>
          </label>
          <button data-select-box="" type="button" onClick={()=>select(cell)}>Select {current.slots.length} observations</button>
          <p>The line joins the focal point to the center of mass. Click a cell to select its members.</p>
        </>}
        <p>Attraction ({vector(d.attraction)})</p>
        <p>Repulsion / Z ({vector(view.force.map((v: number)=>v/view.z))})</p>
        <p>Optimizer step gradient ({vector(view.stepGradient)})</p>
        <small>GeoDa absorbs the factor of four in the textbook derivative into the step size.</small>
      </div>
    </div>
    <h3>KL = Σ pᵢⱼ log(pᵢⱼ / qᵢⱼ)</h3>
    <label>Inspect a sparse input edge from ID {data.keys[i]}
      <select data-edge-choice="" value={edge} onChange={e=>choose(+e.target.value)}>
        {d.edges.map(([slot,value]: number[],k: number)=><option key={slot} value={k}>ID {data.keys[slot]} · p = {sci(value)}</option>)}
      </select>
    </label>
    <p data-target-slot={j} data-edge-p={p} data-edge-q={q} data-edge-term={term}>
      q = {sci(q)} · contribution = {sci(term)}{' '}
      <button type="button" data-edge-select="" onClick={()=>onSelect(i===j?[i]:[i,j],'replace')}>Select endpoints</button>
    </p>
    {settings.transform==='zscore'&&settings.distance==='euclidean'&&<NeighborCoverage {...{run,fields,settings,legacy,result,onSelect}}/>}
  </section>;
}
