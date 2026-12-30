import {errorMessage} from './errorMessage.ts';
import type {StudyData, SelectSlots, RunModel} from './types.ts';
import React,{useState} from 'react';
import {usePlotText} from './locale.tsx';
import {swatch} from './Advanced.tsx';

type SpectralModesResult = {
  modes: {
    groups: number[][];
    minimum: number[];
    ranks: number[];
    multiplicity: number[];
    residual: number[];
    isolates: number[];
    single: boolean;
    embedding: number[][];
  };
  metrics: {eigenvalues: number[]; ncut: number};
  statistics: {ratio: number};
  groups: {slots: number[]}[];
  values: number[];
};


export function SpectralModeControls({choice,change}: { choice: string; change: (name: string) => void }) {
  const t=usePlotText();
  return <section>
    <label>{t('Spectral coordinates')}
      <select data-mode-solver="" value={choice} onChange={e=>change(e.target.value)}>
        <option value="">{t('Standard')}</option>
        <option value="full">{t('Inspect lowest eigenvalues')}</option>
        <option value="single">{t('Compare single-vector projection')}</option>
      </select>
    </label>
    {choice&&<p>Inspect the full spectrum first. If there are more connected components than clusters, compare one direction per distinct eigenvalue. This can reproduce a skipped mode in GeoDa’s iterative solver. It cannot recover every historical partition.</p>}
  </section>;
}

export {spectralModeOptions} from './spectralOptions.ts';

export function spectralModeFields(r: SpectralModesResult,prefix: string){
  const {groups,embedding}=r.modes;
  const components=Array(r.values.length).fill(0);
  groups.forEach((ids: number[],i: number)=>ids.forEach((id)=>components[id]=i+1));
  return [{field:prefix+'Comp',values:components},
    ...r.groups.map((_: unknown,j: number)=>({field:prefix+(j+1),values:embedding.map((row: number[])=>row[j])}))];
}

export function SpectralModes({data,result:r,run,selected,onSelect}: {
  data: StudyData;
  result: SpectralModesResult;
  run: RunModel;
  selected: Set<number>;
  onSelect: SelectSlots;
}) {
  const m=r.modes;
  const {single,groups,isolates,ranks,multiplicity,residual,minimum}=m;
  const [prefix,change]=useState('SP'),[error,fail]=useState(''),[saving,busy]=useState(false);
  const pick=(ids: number[])=>onSelect(ids,'replace');
  const save=async()=>{
    busy(true); fail('');
    try {await run({model:'save_mds',keys:data.keys,fields:spectralModeFields(r,prefix.trim())});}
    catch(e){fail(errorMessage(e));}
    finally{busy(false);}
  };
  const fmt=(v: number)=>Math.abs(v)<1e-12?'0':v.toPrecision(6);
  const active=(ids: number[])=>ids.filter((i)=>selected.has(i)).length;
  const max=Math.max(...groups.map((ids: number[])=>ids.length));
  return <section className="region-audit" data-modes={single?'single':'full'}
      data-ncut={r.metrics.ncut} data-fit={r.statistics.ratio}>
    <strong>{single?'Single-vector projection':'Lowest eigenvalues'} · {groups.length} connected components</strong>
    <p>Each connected component with at least one edge contributes a zero eigenvalue. Isolates have diagonal 1. Rank counts from the bottom of the spectrum.</p>
    {single&&<p>One direction per eigenspace comes from projecting the original solver’s starting vector. This changes the coordinates used for K-Means. The Seed control only changes K-Means.</p>}
    <div style={{overflow:'auto'}}><table>
      <thead><tr><th>Axis</th><th>Lowest λ</th><th>Used λ</th><th>Rank</th><th>Multiplicity</th><th>Residual</th></tr></thead>
      <tbody>{r.metrics.eigenvalues.map((v: number,j: number)=><tr key={j} data-axis-used={v} data-axis-min={minimum[j]}
        data-axis-rank={ranks[j]} data-axis-count={multiplicity[j]} data-axis-error={residual[j]}>
        <th>V{j+1}</th><td>{fmt(minimum[j])}</td>
        <td style={ranks[j]!==j+1?{background:'#fff0c9',fontWeight:700}:undefined}>{fmt(v)}</td>
        <td>{ranks[j]}</td><td>{multiplicity[j]}</td><td>{residual[j].toExponential(1)}</td>
      </tr>)}</tbody>
    </table></div>
    <p>Normalized cut {fmt(r.metrics.ncut)} · Between / Total SS {fmt(r.statistics.ratio)}<br/>
      Each bar shows one component. Click its number for all members or a colored segment for one map cluster.</p>
    <div style={{maxHeight:260,overflow:'auto'}}>{groups.map((ids: number[],j: number)=>{
      const sets=r.groups.map(():number[]=>[]);
      ids.forEach((i)=>sets[r.values[i]-1].push(i));
      return <div key={j} style={{display:'grid',gridTemplateColumns:'94px 1fr',alignItems:'center',gap:8,marginBottom:3}}>
        <button type="button" data-mode-group={j+1} data-members={ids.length} onClick={()=>pick(ids)}
          style={{padding:3}}>#{j+1} · {ids.length}</button>
        <div style={{display:'flex',width:(100*ids.length/max)+'%',minWidth:Math.min(230,sets.filter((g: number[])=>g.length).length*32)}}>
          {sets.map((slots: number[],l: number)=>slots.length?<button key={l} type="button" data-mode-cell={j+1+'-'+(l+1)}
            data-members={slots.length} data-active={active(slots)} onClick={()=>pick(slots)}
            title={'Component '+(j+1)+' × Cluster '+(l+1)+' · '+active(slots)+' of '+slots.length+' selected'}
            style={{background:active(slots)?'#ffcc97':swatch(l),color:active(slots)?'#143355':'white',border:0,
              borderRadius:2,padding:'4px 2px',minWidth:28,flex:slots.length}}>{slots.length}</button>:null)}
        </div>
      </div>;
    })}</div>
    <button type="button" data-mode-isolates={isolates.length} disabled={!isolates.length} onClick={()=>pick(isolates)}>
      Select isolates · {isolates.length}
    </button>
    <p>Save the component number (0 for isolates) and the coordinates used by K-Means.</p>
    <div className="abar">
      <input aria-label="Spectral field prefix" value={prefix} onChange={e=>change(e.target.value)} style={{maxWidth:85}}/>
      <button type="button" data-save-modes="" onClick={save} disabled={saving||!prefix.trim()}>
        Save {prefix.trim()}Comp, {prefix.trim()}1 – {prefix.trim()}{r.groups.length}
      </button>
    </div>
    {error&&<p role="alert">{error}</p>}
  </section>;
}
