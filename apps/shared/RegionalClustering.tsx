import type {TreeStepsResult} from './TreeSteps.tsx';
import type {RegionFit} from './SpatialClustering.tsx';
import type {StudyGeometry} from './types.ts';
import {errorMessage} from './errorMessage.ts';
import type {SelectSlots, LegacyRecord, StudyData, RunModel, RecordView} from './types.ts';
import {AnalysisFrame} from './WindowFrame.tsx';
import {usePlotText} from './locale.tsx';
import {autoRestore} from './view-state.ts';
import {treeDefaults,regionSpec,regionKinds,treeWeights,treePayload} from './regionalViews.ts';
import React,{useMemo,useState,useEffect,useRef} from 'react';
import {TreeComparison} from './TreeComparison.tsx';
import {treeEdgeId} from './tree-comparison.ts';
import {TreeCutOptions} from './TreeCutOptions.tsx';
import {TreeSteps} from './TreeSteps.tsx';
import {expandedColumns,periodLabel} from './periods.ts';
import {ReportTextArea} from './TextReport.tsx';
import {regionalText} from './PartitionClustering.tsx';
import {weightsChoices,RegionWeights,RegionalBound,RegionFields,RegionResults,regionInputs,regionalPages,regionalSummary,regionStyle,cearaExample,cearaFields} from './SpatialClustering.tsx';
import {transforms,Dendrogram} from './HierarchicalClustering.tsx';
import {clusterSwatch as swatch} from './clusterViews.ts';
import {buildGeometry} from './Models.tsx';

type RegionalClusteringData = StudyData & {
  geometry: StudyGeometry[];
};

export type RegionalClusteringResult = RegionFit &
  TreeStepsResult & {
    cuts: RegionalClusteringCutItem[];
    k: number;
    requested: number;
    boundSums: number[];
    merges: number[][];
    n: number;
  };
type RegionalClusteringCutItem = {metrics: RegionFit['metrics']; k: number};
type RegionalClusteringOptions = ReturnType<typeof regionalDefaults> & {
  regionPage?: string;
  treeOrientation?: string;
  completeTree?: boolean;
  showTree?: boolean;
  explain?: boolean;
  shape?: string;
  background?: string;
};
type RegionalClusteringView = {options: RegionalClusteringOptions; fields: string[]; kind: string};
type RegionalClusteringChanges = Partial<RegionalClusteringOptions>;


const titles={schc:'SCHC',skater:'SKATER',redcap:'REDCAP'};
const links={ward:'Ward’s linkage',single:'Single linkage',complete:'Complete linkage',average:'Average linkage'};
const fullOrder={first:'FirstOrder-SingleLinkage',ward:'FullOrder-WardLinkage',average:'FullOrder-AverageLinkage',
  complete:'FullOrder-CompleteLinkage',single:'FullOrder-SingleLinkage'};
export function regionalDefaults(kind: string,data: RegionalClusteringData,activeWeights: string){
  return {method:kind,...treeDefaults(kind,data.keys.length,activeWeights),...(cearaExample(data)?{k:12}:{}),
    minSize:1,bound:0,boundField:''};
}
function treeMessage(error: string,t: (label: string) => string){
  const counts=error.match(/Weights graph is disconnected\. Components: (\d+)\. Isolates: (\d+)\./);
  if(!counts)return error.includes('Use symmetric weights for contiguity.')?t('Use symmetric weights for contiguity.'):error;
  return [t('Weights graph is disconnected.'),t('Connected parts'),counts[1],'·',t('Isolates'),counts[2],
    t('Choose connected spatial weights.')].join(' ');
}
export function regionCut(result: RegionalClusteringResult,k: number){
  const row=result.cuts?.find((r: RegionalClusteringCutItem)=>r.k===k);
  return row?{...result,...row,requested:k}:null;
}
export {treeWeights};
function saveTree(data: RegionalClusteringData,r: RegionalClusteringResult,complete: boolean){
  const url=URL.createObjectURL(new Blob([treeWeights(data,r,complete)],{type:'text/plain'}));
  const a=document.createElement('a');
  a.href=url;a.download=(complete?'spanning-tree':'regional-forest')+'.gwt';
  a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}

// Centroids here are only for display. Clustering uses original variables
// and contiguity weights, independent of the map projection.
function anchor(g: StudyGeometry): StudyGeometry{
  if(!g || g.type==='Point')return g;
  const polys=g.type==='MultiPolygon'?g.coordinates:[g.coordinates];
  const [x0,y0]=polys[0][0][0];
  let x=0,y=0,w=0;
  for(const poly of polys)poly.forEach((ring: number[][],j: number)=>{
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
export function TreeOverlay({geometry,result:r,complete,focus,cuts}: {
  geometry: StudyGeometry[];
  result: Pick<RegionalClusteringResult,'edges'|'values'>;
  complete: boolean;
  focus?: number[] | null;
  cuts?: Set<string>;
}){
  const points=useMemo(()=>buildGeometry([...geometry,...geometry.map(anchor)]).slice(geometry.length),[geometry]);
  return <g pointerEvents="none" stroke="#172f49" strokeWidth=".85" data-spanning-tree="">
    {r.edges.map(([i,j]: number[],id: number)=>{
      const cut=r.values[i]!==r.values[j];
      if((cut&&!complete)||!points[i]||!points[j])return null;
      const active=focus&&focus[0]===Math.min(i,j)&&focus[1]===Math.max(i,j);
      const mark=cuts&&cut?(cuts.has(treeEdgeId(i,j))?'shared':'other'):null;
      const highlight=mark==='shared'?'#14734e':'#b91047';
      return <line data-cut123={mark} data-focus119={active?'true':undefined} strokeWidth={active||mark?3:undefined} key={id} x1={points[i][0]} y1={points[i][1]} x2={points[j][0]} y2={points[j][1]}
        stroke={active||mark?highlight:cut?'#ffd09e':undefined} strokeDasharray={cut&&!mark?'2 1':undefined}/>;
    })}
  </g>;
}
export function TreeResult({labelFor=f=>f,result:r,data,kind,selected,onCut,options,output,update,...link}: {
  labelFor?: (field: string) => string;
  result: RegionalClusteringResult;
  data: RegionalClusteringData;
  kind: string;
  selected: number[];
  onCut: (k: number) => void;
  options: RegionalClusteringOptions;
  output?: [string, (value: string) => void];
  update?: (value: LegacyRecord) => void;
  onSelect: SelectSlots; run: RunModel; [attribute: string]: unknown;
}){
  const t=usePlotText();
  const page=update?options.regionPage:undefined;
  const display=page?{page,leafIds:data.keys.length<=20,orientation:options.treeOrientation??"right",orient:(treeOrientation: string)=>update?.({treeOrientation})}:null;
  const [compare,setCompare]=useState(false);
  const [focus,setFocus]=useState<number[] | null>(null);
  const [local,setLocal]=useState({completeTree:false,showTree:kind!=='schc'}),[error,fail]=useState('');
  const {completeTree:complete=false,showTree:overlay}=update?options:local;
  const change=update??(p=>setLocal({...local,...p}));
  const draw=(showTree: boolean)=>change({showTree});
  const edges=complete?r.edges.length:r.n-r.k;
  return <>
    {r.k!==r.requested && <p className="note21" role="status" data-region-shortfall="">
      {t('Requested regions')} · {r.requested}　{t('Actual regions')} · {r.k}　{t('Reduce the minimum to allow further splits.')}
    </p>}
    {r.boundSums && <p data-bound-totals="">{t('Bound totals')} {options?.boundField&&labelFor(options.boundField)} · {r.boundSums.map((v: number)=>v.toLocaleString()).join(' / ')}</p>}
    <div hidden={!!page&&page!=='map'&&page!=='summary'}>
    <RegionResults labelFor={labelFor} onSaveError={()=>update?.({regionPage:'map'})} hideMap={compare} {...{result:r,data,selected,...link,output}} field={kind} page={page} style={update?options:undefined}
      overlay={overlay&&data.geometry?.length?<TreeOverlay result={r} geometry={data.geometry} focus={focus} complete={complete}/>:null}>
      <div className="top21" hidden={compare||page==='summary'}>
        <label><input type="checkbox" data-show-tree="" checked={overlay} onChange={e=>draw(e.target.checked)}/> {t('Show tree')}</label>
        {kind==='schc'&&<label><input type="checkbox" data-complete-tree="" checked={complete} onChange={e=>change({completeTree:e.target.checked})}/> {t('Save Complete Spanning Tree')}</label>}
        <button type="button" onClick={()=>{try{saveTree(data,r,complete);fail('')}catch(e){fail(errorMessage(e))}}}>{t('Save Spanning Tree · GWT')}</button>
        <small>{edges} {t('edges')}</small>
      </div>
      {kind==='redcap'&&<div hidden={page!=='map'}><TreeComparison {...{data,result:r,options,...link}} onCompare={setCompare} selected={selected} Overlay={TreeOverlay}/></div>}
      {kind!=='schc'&&<TreeCutOptions {...{data,result:r,options}} onSelect={link.onSelect}
        onEdge={edge=>{setFocus(edge);if(edge)draw(true)}}/>}
      {error&&<p role="alert">{error}</p>}
    </RegionResults>
    </div>
    {r.steps&&<div hidden={!!page&&page!=='steps'}><TreeSteps result={r} keys={data.keys} onSelect={link.onSelect}/></div>}
    {r.merges && <Dendrogram display={display} {...link} result={{...r,labels:r.values}} keys={data.keys} selected={new Set(selected)}
      onCut={onCut} dot={(i: number)=>swatch(i-1)} highlight="#e35912" mode={(e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>)=>e.shiftKey?'add':e.ctrlKey||e.metaKey?'toggle':'replace'}/>}
    {r.trace.length>0&&<details><summary>{t('Tree cuts · reduction in within SS')}</summary>
      <table><thead><tr><th>{t('Step')}</th><th>{t('Cut edge')}</th><th>{t('Reduction')}</th></tr></thead>
        <tbody>{r.trace.map(({edge,reduction}: { edge: number; reduction: number },i: number)=>{
          const [a,b]=r.edges[edge];
          return <tr key={edge}><td>{i+1}</td><td><button type="button" onClick={()=>link.onSelect([a,b],'replace')}>
            {data.keys[a]} – {data.keys[b]}</button></td><td>{reduction.toFixed(6)}</td></tr>
        })}</tbody>
      </table>
    </details>}
  </>;
}
export function RegionalClustering({kind,time,data,activeWeights,run,onClose,selected,record,view,initialFit,epoch,...link}: {
  kind: string;
  time: LegacyRecord;
  data: RegionalClusteringData;
  activeWeights: string;
  run: RunModel;
  onClose: () => void;
  selected: number[];
  record: RecordView;
  view: RegionalClusteringView;
  initialFit?: LegacyRecord;
  epoch: number|string;
  onSelect: SelectSlots; [attribute: string]: unknown;
}){
  const t=usePlotText(),article=useRef<HTMLElement>(null),output=useState('CL');
  const connected=regionKinds.includes(kind),restore=connected&&view?.kind===kind?view:null;
  const cols=expandedColumns(Object.keys(data.columns),time);
  const labelFor=(f: string)=>periodLabel(time,f);
  const defaults=()=>({...regionalDefaults(kind,data,activeWeights),...(connected?{showTree:kind!=='schc',completeTree:false,
    regionPage:kind==='schc'?'tree':'map',treeOrientation:'right'}:{})});
  const initial=()=>cearaExample(data)?cearaFields:cols.slice(0,3);
  const [pickerKey,resetPicker]=useState(0);
  const [fields,choose]=useState(()=>restore?.fields??initial()),[o,set]=useState<RegionalClusteringOptions>(()=>restore?.options??defaults());
  const [r,show]=useState<RegionalClusteringResult | null>(null),[busy,wait]=useState(false),[error,fail]=useState('');
  const clear=()=>{if(r&&connected)record?.(null,null);show(null);fail('')};
  const update=(p: LegacyRecord)=>set(prev=>({...prev,...p}));
  function patch(changes: RegionalClusteringChanges){
    if(changes.linkage==='ward')changes.distance='euclidean';
    const cut=changes.k&&r?.cuts&&regionCut(r,changes.k);
    if(cut)show(cut);
    else clear();
    if(changes.explain===false&&o.regionPage==='steps')changes.regionPage=kind==='schc'?'tree':'map';
    set({...o,...changes});
  }
  const message=treeMessage(error,t);
  const {select,numeric}=regionInputs(o,patch,t);
  async function compute(e?: React.FormEvent){
    e?.preventDefault();if(busy)return;
    clear();wait(true);
    try{show(await run(regionSpec({kind,fields,options:o})) as RegionalClusteringResult);}
    catch(err){fail(errorMessage(err));}
    finally{wait(false)}
  }
  useEffect(()=>{
    if(!restore)return;
    if(initialFit)show(initialFit as RegionalClusteringResult);
    else if(autoRestore(restore,data))compute();
    else fail(t('Review settings and run again.'));
  },[]);
  const text=useMemo(()=>connected&&r?.statistics?.rawCenters?
    regionalText(data,o,titles[kind as keyof typeof titles],kind==='schc'?links[o.linkage as keyof typeof links]:kind==='redcap'?fullOrder[o.linkage as keyof typeof fullOrder]:null,
      (weightsChoices(data) as Record<string,string>)[o.weights]??o.weights,r,labelFor,t):null,[connected,r,o,kind,data,time,t]);
  useEffect(()=>{
    if(!connected||!r)return;
    const summary: ReturnType<typeof regionalSummary> & {members?:{tree?:ReturnType<typeof treePayload>}}=regionalSummary(data.keys,r);
    if(summary.members)summary.members.tree=treePayload(data,r);
    record?.(fields,o,{...summary,...(text?{outputs:{partitionReport:text}}:{}),...(time?{inputLabels:fields.map(labelFor),
      ...(o.boundField?{boundLabel:labelFor(o.boundField)}:{})}:{}),k:r.k,requested:r.requested,boundSums:r.boundSums,
      cuts:r.cuts?.map((row: RegionalClusteringCutItem)=>({k:row.k,ratio:row.metrics.betweenRatio,sizes:row.metrics.sizes})),
      merges:r.merges,trace:r.trace.map(({edge,reduction}: { edge: number; reduction: number })=>({edge:r.edges[edge].slice(0,2).map((i: number)=>data.keys[i]),reduction}))});
  },[o,r,time,text]);
  const page=(regionPage: string)=>{update({regionPage});article.current!.scrollTop=0;};
  const tabs={...(kind==='schc'?{tree:'Dendrogram'}:{}),summary:'Summary',map:'Cluster Map',...(r?.steps?{steps:'Step by step'}:{})};
  const pages=regionalPages({r:connected&&o.regionPage==='map'&&r,article,style:{shape:o.shape,background:o.background},update,
    epoch,fail,title:titles[kind as keyof typeof titles],t});
  return <AnalysisFrame pageLabel={t} pages={pages} keepSettings={connected}
    shortcuts={connected&&r&&Object.entries(tabs).map(([id,name])=><button key={id} data-region-tab={id}
      aria-pressed={id===o.regionPage} onClick={()=>page(id)}>{t(name)}</button>)}
    actions={connected&&r&&<>
      <button onClick={()=>{page('map');requestAnimationFrame(()=>article.current!.querySelector<HTMLElement>('#hierarchy-field')?.focus())}}>{kind==='redcap'?'REDCAP · ':''}{t('Save Categories')}…</button>
      <label><input type="checkbox" checked={o.showTree} onChange={e=>update({showTree:e.target.checked,regionPage:'map'})}/>{t('Show tree')}</label>
      <button onClick={()=>{try{saveTree(data,r,!!o.completeTree)}catch(e){fail(errorMessage(e))}}}>{t('Save Spanning Tree · GWT')}</button>
    </>}
    heading={titles[kind as keyof typeof titles]} result={r} rows={data.keys.length}
    error={message} {...{busy,onClose,selected}} onSelect={link.onSelect} className="region21" data-chapter="2.10">
    <style>{regionStyle}</style>
    <form onSubmit={compute}>
      <h2>{t(titles[kind as keyof typeof titles]+' Settings')}</h2>
      <fieldset disabled={busy}>
        <RegionFields labelFor={labelFor} key={pickerKey} {...{fields,columns:cols}} change={v=>{clear();choose(v)}}/>
        <RegionWeights {...{select,data,run,fail}}/>
        {o.weights==='active'&&activeWeights&&<small data-region-matrix="">{activeWeights}</small>}
        {kind!=='skater'&&select('linkage','Method',kind==='schc'?links:fullOrder)}
        {select('transform','Transformation',transforms)}
        {select('distance','Distance Function',{euclidean:'Euclidean',manhattan:'Manhattan'},o.linkage==='ward')}
        {numeric('k',kind==='schc'?'Number of Clusters':'Number of Regions',2,Math.min(kind==='schc'?20:64,data.keys.length))}
        {kind!=='schc'&&<>
          <RegionalBound key={pickerKey} {...{o,patch,data,time}}>
            {numeric('minSize','Min Region Size',1,data.keys.length)}
          </RegionalBound>
        </>}
        {data.keys.length<=32&&<label>
          <input type="checkbox" data-region-explain="" checked={!!o.explain} onChange={e=>patch({explain:e.target.checked})}/>
          {t('Show steps')} · {t(kind==='schc'?'linkage matrices':kind==='skater'?'candidate cuts':'tree and candidate cuts')}
        </label>}
        {connected&&<>
          {kind!=='schc'&&<label><input type="checkbox" data-export-full="" checked={o.completeTree}
            onChange={e=>update({completeTree:e.target.checked})}/> {t('Save Complete Spanning Tree')}</label>}
          <label>{t('Save Cluster in Field')}<input data-region-field="" maxLength={64} value={output[0]} onChange={e=>output[1](e.target.value)}/></label>
          <button type="button" data-region-publish="" disabled={!r||!output[0].trim()} onClick={()=>{
            article.current!.querySelector<HTMLElement>('#hierarchy-save')?.click();
          }}>{kind==='redcap'?'REDCAP · ':''}{t('Save / Show Map')}</button>
        </>}
        <div className="top21">
          <button type="submit" disabled={!fields.length}>{t(busy?'Computing…':'Run')}</button>
          <button type="button" onClick={()=>{clear();set(defaults());output[1]('CL');choose(initial());resetPicker(n=>n+1)}}>{t('Reset')}</button>
        </div>
      </fieldset>
    </form>
    <article ref={article}>
      <div className="top21"><strong>{data.name} · {data.keys.length} {t('observations')}</strong>
        <output>{selected.length} {t('selected')}</output><button onClick={onClose}>{t('Close')}</button></div>
      {message&&<p role="alert">{message}</p>}
      {text&&o.regionPage==='summary'&&<details data-region-text="">
        <summary>{t('Cluster summary')}</summary>
        <ReportTextArea title={t('Cluster summary')} name={kind+'-report'} text={text} epoch={epoch} height={310}/>
      </details>}
      {r?<TreeResult labelFor={labelFor} result={r} options={o} update={connected?update:undefined} output={connected?output:undefined} {...{data,kind,selected,run,...link}} onCut={k=>patch({k})}/>:
        <p>{t(kind==='schc'?'Only adjacent clusters can merge. Run to explore alternative cuts in the dendrogram.':
        'Build a spanning tree and split it into contiguous regions. Use a minimum bound to restrict eligible cuts.')}</p>}
    </article>
  </AnalysisFrame>;
}
