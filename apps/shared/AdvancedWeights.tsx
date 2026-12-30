import type {LegacyRecord} from './types.ts';
import React from 'react';
import { DistanceWeights } from './DistanceWeights.tsx';

type AdvancedWeightsParams = import('./DistanceWeights.tsx').DistanceWeightsParams;


const shapes={
  uniform:['Uniform','½'],triangular:['Triangular','1 − z'],
  epanechnikov:['Epanechnikov','¾ (1 − z²)'],quartic:['Quartic','15/16 (1 − z²)²'],
  gaussian:['Gaussian','exp(−z² / 2) / √(2π)']
};
export function AdvancedWeights({params,onChange,...props}: { params: AdvancedWeightsParams; onChange: (value: LegacyRecord) => void; data: React.ComponentProps<typeof DistanceWeights>["data"]; [attribute: string]: unknown }){
  const {data}=props;
  const {family='inverse',kernel='epanechnikov',bandwidth='manual',diagonal=false,power=1}=params;
  const inverse=family==='inverse';
  const k=Math.min(data.keys.length-1,Math.ceil(Math.cbrt(data.keys.length)));
  function patch(changes: LegacyRecord){ onChange({...params,family,...changes}); }
  function switchBand(value: string){
    patch({bandwidth:value,method:value==='manual'?'band':'knn',k:params.k??k});
  }
  const banks=['XKM','YKM','COORD_X','COORD_Y'].every(x=>x in data.columns!);
  return <div style={{display:'grid',gap:9}}>
    <label>Distance function
      <select id="advanced22-family" value={family} onChange={e=>{
        const family=e.target.value;
        if (family==='kernel') patch({family,kernel,bandwidth,method:bandwidth==='manual'?'band':'knn',k});
        else patch({family});
      }}>
        <option value="inverse">Inverse distance</option>
        <option value="kernel">Kernel</option>
      </select>
    </label>
    {banks && <div className="abar">
      <button type="button" id="advanced22-metres" onClick={()=>patch({source:'xy',metric:'euclidean',transform:'raw',fields:['COORD_X','COORD_Y'],threshold:undefined})}>Italy · meters</button>
      <button type="button" id="advanced22-km" onClick={()=>patch({source:'xy',metric:'euclidean',transform:'raw',fields:['XKM','YKM'],threshold:undefined})}>Italy · kilometers</button>
    </div>}
    {inverse ? <>
      <label>Power
        <input id="advanced22-power" type="number" value={power} min={0} step="any" onChange={e=>patch({power:+e.target.value})}/>
      </label>
      <small>Weights = 1 / distanceᵖ. Use 1 for inverse distance or 2 for inverse squared. Units affect the weights.</small>
    </> : <>
      <label>Kernel function
        <select id="advanced22-kernel" value={kernel} onChange={e=>patch({kernel:e.target.value})}>
          {Object.entries(shapes).map(([key,[name]])=><option key={key} value={key}>{name}</option>)}
        </select>
      </label>
      <small>K(z) = {shapes[kernel as keyof typeof shapes][1]} · z = distance / bandwidth</small>
      <label>Diagonal
        <select id="advanced22-diagonal" value={diagonal?'apply':'one'} onChange={e=>patch({diagonal:e.target.value==='apply'})}>
          <option value="one">Diagonal weights = 1</option>
          <option value="apply">Apply kernel to diagonal weights</option>
        </select>
      </label>
      <label>Bandwidth
        <select id="advanced22-bandwidth" value={bandwidth} onChange={e=>switchBand(e.target.value)}>
          <option value="manual">Specify bandwidth</option>
          <option value="adaptive">Adaptive bandwidth</option>
          <option value="maximum">Use max KNN distance as bandwidth</option>
        </select>
      </label>
      {bandwidth!=='manual' && <small>Suggested k = {k} · Each row contains k neighbors plus the observation itself. Zero weights at the boundary are retained.</small>}
    </>}
    <DistanceWeights {...props} advanced params={params} onChange={next=>onChange({...next,family})}/>
  </div>;
}
