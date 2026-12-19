import React,{useState} from 'react';
import {Regions} from './Advanced.jsx';
import {counterpart123,cuts123,edgeId123} from './cuts123.mjs';

const mode=e=>e.shiftKey?'add':e.metaKey||e.ctrlKey?'toggle':'replace';

export function TwinTrees123({result:r,options:o,Overlay,data,run,selected,onSelect,onPreview,onCancel}){
  const [pair,view]=useState(null),[busy,wait]=useState(false),[error,fail]=useState('');
  if(!o||o.method!=='redcap'||o.bound>0||o.minSize>1||o.k>20||r.n>512||r.k!==o.k)return null;
  const name=o.linkage==='first'?'SKATER':'SCHC';
  async function compare(){
    if(pair){view(null);return}
    wait(true);fail('');
    try{
      const other=await run(counterpart123(o,r.statistics.fields));
      const cuts=cuts123(r,other);
      const common=new Set(cuts.common.map(([i,j])=>edgeId123(i,j)));
      view({other,cuts,common});
    }catch(e){fail(e.message)}finally{wait(false)}
  }
  function panel(title,fit){
    return <section key={title} data-tree123={title} data-fit={fit.metrics.betweenRatio}>
      <strong>{title}</strong> · {fit.metrics.betweenRatio.toFixed(6)}
      <Regions {...{data,values:fit.values,selected:new Set(selected),onSelect,onPreview,onCancel,mode}}>
        <Overlay result={fit} geometry={data.geometry} complete={true} cuts={pair.common}/>
      </Regions>
    </section>;
  }
  return <section>
    <button type="button" data-compare123="" aria-expanded={!!pair} disabled={busy} onClick={compare}>
      {busy?'Computing…':pair?'Hide tree comparison':'Compare cuts with '+name}
    </button>
    {error&&<p role="alert">{error}</p>}
    {pair&&<section data-common123={pair.cuts.common.length}>
      <p>{r.n-1} shared tree edges · {r.k-1} cuts per partition.
        {name==='SCHC'?' SCHC reverses the last merges. REDCAP splits the tree by reduction in within SS.':
          ' First-order single linkage uses the same minimum spanning tree and pruning rule as SKATER.'}</p>
      <p><strong style={{color:'#126144'}}>Green</strong> marks cuts in both solutions.
        {' '}<strong style={{color:'#ad103c'}}>Red</strong> marks cuts in one solution. Cluster colors use each method’s local labels.</p>
      <div style={{display:'grid',gridTemplateColumns:'repeat(2,minmax(205px,1fr))',gap:4,overflowX:'auto'}}>
        {panel('REDCAP',r)}{panel(name,pair.other)}
      </div>
      <div className="top21">
        <button type="button" data-match123="" disabled={!pair.cuts.matching.length}
          onClick={()=>onSelect(pair.cuts.matching,'replace')}>Select shared cut endpoints · {pair.cuts.matching.length}</button>
        <button type="button" data-differ123="" disabled={!pair.cuts.different.length}
          onClick={()=>onSelect(pair.cuts.different,'replace')}>Select other endpoints · {pair.cuts.different.length}</button>
      </div>
      <details>
        <summary>Cut edges by observation ID</summary>
        {[[pair.cuts.common,'Both'],[pair.cuts.red,'REDCAP only'],[pair.cuts.alternative,name+' only']].map(([ids,label])=>
          <div key={label}><p>{label} · {ids.length}</p>
            {ids.map(([i,j])=><button type="button" key={i+'-'+j}
              onClick={()=>onSelect([i,j],'replace')}>{data.keys[i]} ↔ {data.keys[j]}</button>)}
          </div>)}
      </details>
    </section>}
  </section>;
}
