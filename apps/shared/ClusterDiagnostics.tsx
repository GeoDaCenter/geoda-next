import type {LegacyRecord, SelectSlots} from './types.ts';
import React,{useState} from 'react';

type ClusterDiagnosticsTrace = LegacyRecord & {
  steps: MedoidTrial[];
  distances: number[][];
  build: {trials: ClusterDiagnosticsTrials[]; chosen: number; minimum: number}[];
};

type MedoidTrial = LegacyRecord & {
  trials: ClusterDiagnosticsTrialItem[];
  choice: number;
  medoids: number[];
  cost: number;
  minimum: number;
};

type ClusterDiagnosticsAction = LegacyRecord & {
  remove: number;
  insert: number;
  delta: number;
};

type ClusterDiagnosticsTrials = LegacyRecord & {
  objective: number;
};

type ClusterDiagnosticsTrialItem = LegacyRecord & {
  remove: number;
  insert: number;
  gain: number;
  penalty: number;
  delta: number;
};

type ClusterDiagnosticsResult = LegacyRecord & {
  graphRow: LegacyRecord & {
    weights: number[];
    degrees: number[];
    embedding: number[][];
    raw: number[];
    normalized: number[];
    slot: number;
  };
  values: number[];
};


const fixed=(x: number)=>+x.toFixed(6);
const pick=(select: (slots: number[], name: string) => void,ids: number[])=>select(ids,'replace');

export function PamTrace48({trace,keys,onSelect,compute}: {
  trace: ClusterDiagnosticsTrace;
  keys: string[];
  onSelect: SelectSlots;
  compute: (event: React.MouseEvent<HTMLButtonElement, MouseEvent>, slots: number[][]) => void;
}){
  const {distances,build,steps}=trace;
  const [idx,setIndex]=useState(0);
  const step=steps[idx]||steps[0];
  const label=(ids: number[])=>ids.map((slot)=>keys[slot]).join(', ');
  const choose=(slot: number)=><button type="button" onClick={()=>pick(onSelect,[slot])}>{keys[slot]}</button>;
  const pairs=steps.slice(0,idx).map((t: MedoidTrial)=>{
    const action=t.trials[t.choice];
    return [action.remove,action.insert];
  });
  const optimal=step.trials[step.minimum];
  const actual=step.trials[step.choice];
  const caption=(action: ClusterDiagnosticsAction)=>keys[action.remove]+' → '+keys[action.insert]+' ('+fixed(action.delta)+')';
  return <section className="region-audit" data-pam-trace="">
    <strong>Classic PAM · BUILD and SWAP</strong>
    <details><summary>Pairwise distances</summary>
      <div style={{overflow:'auto'}}><table>
        <thead><tr><th>ID</th>{keys.map(key=><th key={key}>{key}</th>)}<th>Sum</th></tr></thead>
        <tbody>{distances.map((row: number[],i: number)=><tr key={i}><th>{choose(i)}</th>
          {row.map((v: number,j)=><td key={j}>{fixed(v)}</td>)}
          <td data-pam-sum={row.reduce((s,x: number)=>s+x,0)}>{fixed(row.reduce((s,x: number)=>s+x,0))}</td>
        </tr>)}</tbody>
      </table></div>
    </details>
    <details><summary>BUILD · compare candidates</summary>
      <p>Each column shows the sum of distances to the nearest medoid after adding a candidate. Lower values are better. Ties use row order. A check marks the selected ID.</p>
      <div style={{overflow:'auto'}}><table><thead><tr><th>Candidate</th>
        {build.map((b: unknown,i: number)=><th key={i}>Add {i+1}</th>)}</tr></thead>
        <tbody>{keys.map((key,i)=><tr key={key}><th>{choose(i)}</th>
          {build.map(({trials,chosen,minimum}: { trials: ClusterDiagnosticsTrials[]; chosen: number; minimum: number },g: number)=>{
            const trial=trials.find(v=>v.slot===i);
            return <td key={g} style={{background:i===minimum?'#cbf0ec':''}}>{trial?fixed(trial.objective):'—'} {chosen===i?'✓':''}</td>;
          })}</tr>)}</tbody></table></div>
    </details>
    <p>SWAP · choose a step to inspect current medoids</p>
    <div className="abar">
      {steps.map(({cost}: { cost: number },i: number)=><button type="button" key={i} data-swap-index={i} data-swap-cost={cost}
        aria-pressed={idx===i} onClick={()=>setIndex(i)}>{!i?'Start':i} · {fixed(cost)}</button>)}
    </div>
    <p><button type="button" data-swap-centers={label(step.medoids)}
      onClick={()=>pick(onSelect,step.medoids)}>Medoids {label(step.medoids)}</button>
      {actual?' · '+(idx===steps.length-1?'Iteration limit reached':'Next '+caption(actual)):' · No improving swap'}</p>
    {actual&&idx<steps.length-1&&<p>Largest decrease {caption(optimal)}.
      Select another improving swap to recompute the remaining steps.</p>}
    <div style={{maxHeight:240,overflow:'auto'}}>
      <table><thead><tr><th>Out → In</th><th>Add</th><th>Remove</th><th>Net change</th><th>Action</th></tr></thead>
        <tbody>{step.trials.map((action: ClusterDiagnosticsTrialItem,i: number)=><tr key={i} style={{background:action===actual?'#cbf0ec':''}}>
          <th><button type="button" onClick={()=>pick(onSelect,[action.remove,action.insert])}>
            {keys[action.remove]} → {keys[action.insert]}</button></th>
          <td>{fixed(action.gain)}</td><td>{fixed(action.penalty)}</td><td>{fixed(action.delta)}</td>
          <td>{action===actual?'✓':action.delta< -step.cost*1e-12&&idx<steps.length-1?
            <button type="button" data-apply-swap={keys[action.remove]+'-'+keys[action.insert]}
              onClick={e=>compute(e,[...pairs,[action.remove,action.insert]])}>Use</button>:'—'}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <small>FastPAM shares the gain from adding each candidate across all possible removals. The penalty uses the next closest medoid for rows that lose their representative. Net change = Add + Remove.</small>
  </section>;
}

export function SpectralGraph48({result,keys,onSelect}: { result: ClusterDiagnosticsResult; keys: string[]; onSelect: SelectSlots }){
  const g=result.graphRow;
  const items=g.weights.map((w: unknown,j: number)=>j).filter((j: number)=>j!==g.slot&&g.weights[j]>0)
    .sort((a: number,b: number)=>g.weights[b]-g.weights[a]||a-b);
  const [all,setAll]=useState(false);
  const shown=all?keys.map((_,i)=>i):[g.slot,...items.slice(0,12)];
  return <section data-graph-row="" className="region-audit">
    <strong>Affinity and graph Laplacian · ID {keys[g.slot]}</strong>
    <p>Weighted degree <b data-inspect-degree={g.degrees[g.slot]}>{fixed(g.degrees[g.slot])}</b> · {items.length} adjacent rows</p>
    <div className="abar">
      <button type="button" data-inspect-select="" onClick={()=>pick(onSelect,[g.slot,...items])}>Select ID and neighbors</button>
      <button type="button" onClick={()=>setAll(!all)}>{all?'Show strongest links':'Show all rows'}</button>
    </div>
    <p>W is the edge weight. L = D − W. Normalization divides each off-diagonal entry by the geometric mean of its two degrees. GeoDa uses 1 on the diagonal, including isolated vertices.</p>
    <div style={{maxHeight:240,overflow:'auto'}}><table>
      <thead><tr><th>ID</th><th>W</th><th>Degree</th><th>L</th><th>Normalized L</th><th>Class</th>
        {g.embedding[0].map((_: unknown,j: number)=><th key={j}>V{j+1}</th>)}</tr></thead>
      <tbody>{shown.map(j=><tr key={j} data-graph-slot={j} data-weight={g.weights[j]} data-l={g.raw[j]} data-normal={g.normalized[j]}>
        <td><button type="button" onClick={()=>pick(onSelect,j===g.slot?[j]:[g.slot,j])}>{keys[j]}</button></td>
        {[g.weights[j],g.degrees[j],g.raw[j],g.normalized[j],result.values[j],...g.embedding[j]].map((v,i)=>
          <td key={i} title={String(v)}>{fixed(v)}</td>)}
      </tr>)}</tbody>
    </table></div>
    <small>K-means uses the first {g.embedding[0].length} eigenvectors after each row is divided by its square root degree. Isolates keep their original rows. Click an ID to compare the pair.</small>
  </section>;
}
