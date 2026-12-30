import type {SelectSlots} from './types.ts';
import React,{useState} from 'react';

export type ClusterDissimilarityResult = {
  loss: {
    contributions: number[][];
    nearest: number[][][];
    counts: number[];
    metric: string;
    total: number;
    within: number;
    between: number;
    withinSS: number;
  };
  cuts: {k: number; loss: ClusterDissimilarityLoss}[];
  labels: number[];
  k: number;
};

type ClusterDissimilarityLoss = {
  within: number;
  between: number;
  total: number;
};


const fmt=(x: number)=>x.toFixed(4);
export function ClusterDissimilarity({result:r,keys,onCut,onSelect,selected}: {
  result: ClusterDissimilarityResult;
  keys: string[];
  onCut?: (k: number) => void;
  onSelect: SelectSlots;
  selected: Set<number>;
}){
  const [i,pick]=useState(0);
  const {metric,counts,total,within,between,contributions,nearest,withinSS}=r.loss;
  const [w,b]=contributions[i];
  const weak=nearest.flatMap(([a,b]: number[][],i: number)=>a&&b&&b[1]<a[1]?[i]:[]);
  const focus=[...selected][0];
  return <section data-loss-cut={r.k} data-metric103={metric}>
    <h3>Pairwise dissimilarity · {metric==='euclidean'?'Euclidean':'Manhattan'}</h3>
    <p>Each pair counts once. Move the cut on the tree or click a bar to compare within and between distances.</p>
    <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:8,fontVariantNumeric:'tabular-nums'}}>
      {([[total,'T · Total',counts[0]+counts[1]],[within,'W · Within',counts[0]],[between,'B · Between',counts[1]]] as const).map(([v,label,n],j)=>
        <div key={j} data-term={v} data-count103={n} style={{borderTop:'3px solid '+['#486379','#127b83','#b87521'][j],padding:'5px 0'}}>
          {label}<br/><strong>{fmt(v)}</strong><br/>{n} pairs
        </div>)}
    </div>
    <div style={{display:'flex',gap:3,overflowX:'auto'}}>
      {r.cuts.map(({k,loss:l}: { k: number; loss: ClusterDissimilarityLoss })=><button type="button" key={k} disabled={!onCut} aria-pressed={k===r.k} data-loss-k={k}
        title={'k = '+k+' · W '+fmt(l.within)+' · B '+fmt(l.between)} onClick={()=>onCut?.(k)}
        style={{flex:'1 0 24px',padding:2,background:k===r.k?'#cde7ef':'#f2f6f9',color:'#233d57'}}>
          <span style={{display:'block',height:54,background:'#e9b267'}}>
            <span style={{display:'block',background:'#127b83',height:(100*l.within/l.total)+'%'}}/>
          </span>{k}
      </button>)}
    </div>
    <p>Within SS · <b data-wss={withinSS}>{fmt(withinSS)}</b>. Divide each cluster’s sum of squared Euclidean pair distances by its size, then sum across clusters. W above uses unsquared distances.</p>
    <div className="md-line">
      <label>Observation <select data-focal="" value={i} onChange={e=>pick(+e.target.value)}>
        {keys.map((id,j)=><option key={j} value={j}>{id} · C{r.labels[j]}</option>)}
      </select></label>
      <button type="button" disabled={focus==null} onClick={()=>pick(focus)}>Use first selected</button>
    </div>
    <p data-part={w+','+b}>For ID {keys[i]}, half of each distance belongs to this end of the pair.
      {' '}Tᵢ = Wᵢ + Bᵢ = {fmt(w)} + {fmt(b)} = {fmt(w+b)}.</p>
    <div className="md-line">
      {nearest[i].map((entry: number[],j: number)=><button type="button" key={j} data-nearest={j} disabled={!entry}
        data-neighbor={entry?.[0]} data-distance103={entry?.[1]} onClick={()=>onSelect([i,entry[0]],'replace')}>
        {j?'Other clusters':'Same cluster'} · {entry?keys[entry[0]]+' · '+fmt(entry[1]):'Singleton'}
      </button>)}
    </div>
    <p>Click a nearest neighbor to select the pair on the tree and map.</p>
    <button type="button" data-nearer={weak.length} disabled={!weak.length} onClick={()=>onSelect(weak,'replace')}>
      Select observations closer to another cluster · {weak.length}
    </button>
    <small> Compared with each observation’s nearest peer. Singletons are excluded.</small>
  </section>;
}
