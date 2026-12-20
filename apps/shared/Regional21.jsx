import {AnalysisFrame} from './WindowFrame.jsx';
import React,{useMemo,useState} from 'react';
import {TwinTrees123} from './TwinTrees123.jsx';
import {edgeId123} from './cuts123.mjs';
import {FurtherCuts119} from './FurtherCuts119.jsx';
import {TreeSteps33} from './TreeSteps33.jsx';
import {RegionFields,RegionResults,regionInputs,regionStyle,cearaExample,cearaFields,weightsChoices} from './Spatial21.jsx';
import {transforms,Dendrogram} from './Hierarchy18.jsx';
import {swatch} from './Advanced.jsx';
import {buildGeometry} from './Models.jsx';

const titles={schc:'SCHC',skater:'SKATER',redcap:'REDCAP'};
const links={ward:'Ward’s linkage',single:'Single linkage',complete:'Complete linkage',average:'Average linkage'};
const fullOrder={ward:'FullOrder-WardLinkage',single:'FullOrder-SingleLinkage',complete:'FullOrder-CompleteLinkage',average:'FullOrder-AverageLinkage',first:'FirstOrder-SingleLinkage'};
export function regionalDefaults(kind,data){
  return {method:kind,k:cearaExample(data)?12:Math.min(3,data.keys.length),linkage:kind==='skater'?'first':'ward',
    weights:'queen',distance:'euclidean',transform:'zscore',minSize:1,bound:0,boundField:''};
}
export function regionCut(result,k){
  const row=result.cuts?.find(r=>r.k===k);
  return row?{...result,...row,requested:k}:null;
}
export function treeWeights(data,r,complete){
  const {keys,columns}=data;
  if(keys.some(k=>/[\s"]/.test(k)))throw Error('GWT requires IDs without whitespace or quotation marks.');
  const field=Object.keys(columns).find(c=>columns[c].every((v,i)=>String(v)===String(keys[i])))||'OBS_ID';
  const name=(data.name||'GeoDa').replace(/["\n\r]/g,' ');
  const lines=['0 '+keys.length+' "'+name+'" '+field];
  for(const [i,j,cost] of r.edges){
    if(!complete && r.values[i]!==r.values[j])continue;
    lines.push(keys[i]+' '+keys[j]+' '+cost,keys[j]+' '+keys[i]+' '+cost);
  }
  return lines.join('\n')+'\n';
}
function saveTree(data,r,complete){
  const url=URL.createObjectURL(new Blob([treeWeights(data,r,complete)],{type:'text/plain'}));
  const a=document.createElement('a');
  a.href=url;a.download=(complete?'spanning-tree':'regional-forest')+'.gwt';
  a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}

// Centroids here are only for display. Clustering uses original variables
// and contiguity weights, independent of the map projection.
function anchor(g){
  if(!g || g.type==='Point')return g;
  const polys=g.type==='MultiPolygon'?g.coordinates:[g.coordinates];
  const [x0,y0]=polys[0][0][0];
  let x=0,y=0,w=0;
  for(const poly of polys)poly.forEach((ring,j)=>{
    let sx=0,sy=0,area=0;
    for(let i=1;i<ring.length;i++){
      const a=ring[i-1][0]-x0,b=ring[i-1][1]-y0,c=ring[i][0]-x0,d=ring[i][1]-y0;
      const v=a*d-c*b;
      area+=v;sx+=(a+c)*v;sy+=(b+d)*v;
    }
    const sign=(j?-1:1)*Math.sign(area);
    w+=3*area*sign;x+=sx*sign;y+=sy*sign;
  });
  return {type:'Point',coordinates:w?[x0+x/w,y0+y/w]:[x0,y0]};
}
export function TreeOverlay({geometry,result:r,complete,focus,cuts}){
  const points=useMemo(()=>buildGeometry([...geometry,...geometry.map(anchor)]).slice(geometry.length),[geometry]);
  return <g pointerEvents="none" stroke="#172f49" strokeWidth=".85" data-spanning-tree="">
    {r.edges.map(([i,j],id)=>{
      const cut=r.values[i]!==r.values[j];
      if((cut&&!complete)||!points[i]||!points[j])return null;
      const active=focus&&focus[0]===Math.min(i,j)&&focus[1]===Math.max(i,j);
      const mark=cuts&&cut?(cuts.has(edgeId123(i,j))?'shared':'other'):null;
      const highlight=mark==='shared'?'#14734e':'#b91047';
      return <line data-cut123={mark} data-focus119={active?'true':undefined} strokeWidth={active||mark?3:undefined} key={id} x1={points[i][0]} y1={points[i][1]} x2={points[j][0]} y2={points[j][1]}
        stroke={active||mark?highlight:cut?'#ffd09e':undefined} strokeDasharray={cut&&!mark?'2 1':undefined}/>;
    })}
  </g>;
}
export function TreeResult({result:r,data,kind,selected,onCut,options,...link}){
  const [focus,setFocus]=useState(null);
  const [complete,setComplete]=useState(false),[overlay,draw]=useState(kind!=='schc'),[error,fail]=useState('');
  const edges=complete?r.edges.length:r.n-r.k;
  return <>
    {r.k!==r.requested && <p className="note21" role="status" data-region-shortfall="">
      Requested {r.requested} regions. Only {r.k} were found under these bounds. Reduce the minimum to allow further splits.
    </p>}
    {r.boundSums && <p>Bound totals · {r.boundSums.map(v=>v.toLocaleString()).join(' / ')}</p>}
    <RegionResults {...{result:r,data,selected,...link}} field={kind}
      overlay={overlay&&data.geometry?.length?<TreeOverlay result={r} geometry={data.geometry} focus={focus} complete={complete}/>:null}>
      <div className="top21">
        <label><input type="checkbox" checked={overlay} onChange={e=>draw(e.target.checked)}/> Show tree</label>
        <label><input type="checkbox" checked={complete} onChange={e=>setComplete(e.target.checked)}/> Save Complete Spanning Tree</label>
        <button type="button" onClick={()=>{try{saveTree(data,r,complete);fail('')}catch(e){fail(e.message)}}}>Save Spanning Tree · GWT</button>
        <small>{edges} edges</small>
      </div>
      {kind==='redcap'&&<TwinTrees123 {...{data,result:r,options,...link}} selected={selected} Overlay={TreeOverlay}/>}
      {kind!=='schc'&&<FurtherCuts119 {...{data,result:r,options}} onSelect={link.onSelect}
        onEdge={edge=>{setFocus(edge);if(edge)draw(true)}}/>}
      {error&&<p role="alert">{error}</p>}
    </RegionResults>
    {r.steps&&<TreeSteps33 result={r} keys={data.keys} onSelect={link.onSelect}/>}
    {r.merges && <Dendrogram {...link} result={{...r,labels:r.values}} keys={data.keys} selected={new Set(selected)}
      onCut={onCut} dot={i=>swatch(i-1)} highlight="#e35912" mode={e=>e.shiftKey?'add':e.ctrlKey||e.metaKey?'toggle':'replace'}/>}
    {r.trace.length>0&&<details><summary>Tree cuts · reduction in within SS</summary>
      <table><thead><tr><th>Step</th><th>Cut edge</th><th>Reduction</th></tr></thead>
        <tbody>{r.trace.map(({edge,reduction},i)=>{
          const [a,b]=r.edges[edge];
          return <tr key={edge}><td>{i+1}</td><td><button type="button" onClick={()=>link.onSelect([a,b],'replace')}>
            {data.keys[a]} – {data.keys[b]}</button></td><td>{reduction.toFixed(6)}</td></tr>
        })}</tbody>
      </table>
    </details>}
  </>;
}
export function Regional21({kind,data,run,onClose,selected,...link}){
  const cols=Object.keys(data.columns);
  const defaults=()=>regionalDefaults(kind,data);
  const initial=()=>cearaExample(data)?cearaFields:cols.slice(0,3);
  const [pickerKey,resetPicker]=useState(0);
  const [fields,choose]=useState(initial),[o,set]=useState(defaults);
  const [r,show]=useState(null),[busy,wait]=useState(false),[error,fail]=useState('');
  const clear=()=>{show(null);fail('')};
  function patch(changes){
    if(changes.linkage==='ward')changes.distance='euclidean';
    if(changes.boundField!=null){
      const column=data.columns[changes.boundField];
      changes.bound=column?Math.floor(column.reduce((s,v)=>s+v,0)/10):0;
    }
    if(changes.k&&r?.cuts)show(regionCut(r,changes.k));
    else clear();
    set({...o,...changes});
  }
  const {select,numeric}=regionInputs(o,patch);
  async function compute(e){
    e.preventDefault();if(busy)return;
    clear();wait(true);
    try{show(await run({model:'cluster_tool',method:'regional21',x:fields,options:o}));}
    catch(err){fail(err.message);}
    finally{wait(false)}
  }
  return <AnalysisFrame heading={titles[kind]} result={r} rows={data.keys.length}
    {...{busy,error,onClose,selected}} onSelect={link.onSelect} className="region21" data-chapter="2.10">
    <style>{regionStyle}</style>
    <form onSubmit={compute}>
      <h2>{titles[kind]} Settings</h2>
      <fieldset disabled={busy}>
        <RegionFields key={pickerKey} {...{fields,columns:cols}} change={v=>{clear();choose(v)}}/>
        {select('weights','Select Spatial Weights',weightsChoices(data))}
        {kind!=='skater'&&select('linkage','Method',kind==='schc'?links:fullOrder)}
        {select('transform','Transformation',transforms)}
        {select('distance','Distance Function',o.linkage==='ward'?{euclidean:'Euclidean'}:{euclidean:'Euclidean',manhattan:'Manhattan'})}
        {numeric('k','Number of Clusters',2,Math.min(kind==='schc'?20:64,data.keys.length))}
        {kind!=='schc'&&<>
          {numeric('minSize','Min Region Size',1,data.keys.length)}
          {select('boundField','Minimum Bound',{'':'None',...Object.fromEntries(cols.map(c=>[c,c]))})}
          {o.boundField&&numeric('bound','Minimum Sum',0,undefined,'any')}
        </>}
        {data.keys.length<=32&&<label>
          <input type="checkbox" data-region-explain="" checked={!!o.explain} onChange={e=>patch({explain:e.target.checked})}/>
          Show steps · {kind==='schc'?'linkage matrices':kind==='skater'?'candidate cuts':'tree and candidate cuts'}
        </label>}
        <div className="top21">
          <button type="submit" disabled={!fields.length}>{busy?'Computing…':'Run'}</button>
          <button type="button" onClick={()=>{clear();set(defaults());choose(initial());resetPicker(n=>n+1)}}>Reset</button>
        </div>
      </fieldset>
    </form>
    <article>
      <div className="top21"><strong>{data.name} · {data.keys.length} observations</strong>
        <output>{selected.length} selected</output><button onClick={onClose}>Close</button></div>
      {error&&<p role="alert">{error}</p>}
      {r?<TreeResult result={r} options={o} {...{data,kind,selected,run,...link}} onCut={k=>patch({k})}/>:
        <p>{kind==='schc'?'Only adjacent clusters can merge. Run to explore alternative cuts in the dendrogram.':
        'Build a spanning tree and split it into contiguous regions. Use a minimum bound to restrict eligible cuts.'}</p>}
    </article>
  </AnalysisFrame>;
}
