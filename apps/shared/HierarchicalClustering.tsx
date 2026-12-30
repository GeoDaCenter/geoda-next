import type {StudyGeometry} from './types.ts';
import {errorMessage} from './errorMessage.ts';
import type {SelectionMode, SelectSlots, RunModel} from './types.ts';
import React, { useMemo, useRef, useState } from 'react';
import {clusterMapKinds} from './clusterViews.ts';
import {usePlotText} from './locale.tsx';
import { useBrush } from './Brush.tsx';
import { wardTree } from './ward-tree.ts';

export type HierarchyOptions = ReturnType<typeof hierarchyDefaults> & {
  dissimilarity?: boolean;
  explain?: boolean;
  legacy_ward?: boolean;
};
type Membership = {model: string; labels: number[]; k?: number; options?: {linkage?: string}};
type HierarchicalClusteringResult = {
  labels: number[];
  options?: object;
  merges: number[][];
  cuts?: {k: number}[];
  k: number;
  n: number;
};


export type HierarchicalClusteringData = {
  geometry: StudyGeometry[];
  keys: string[];
};

type HierarchicalClusteringTree = {
  order: (number | undefined)[];
  bucket: Uint8Array;
  leaves: number;
};

export type HierarchicalClusteringDisplay = {
  orientation: string;
  page: string;
  orient: (orientation: string) => void;
  leafIds?: boolean;
};

type HierarchicalClusteringDrag = {
  id: number;
  k: number;
};

type HierarchicalClusteringNode = import('./ward-tree.ts').TreeNode;


export const communityFields='INCPERCAP Und20 Ov65 Minrty Unemprt Noveh Lt_high Rentocc Rntburd Noeng'.split(' ');
export const hierarchyDefaults=(chapter: boolean)=>({linkage:'ward',distance:'euclidean',transform:'zscore',order:chapter?'size':'source'});
const links={single:'Single-linkage',ward:"Ward’s-linkage",complete:'Complete-linkage',average:'Average-linkage'};
export const transforms={zscore:'Standardize (Z)',mad:'Standardize (MAD)',raw:'Raw',range:'Range Standardize',adjust:'Range Adjust',demean:'Demean'};
export const distances={euclidean:'Euclidean',manhattan:'Manhattan'};
export const describe=({linkage,transform,distance}: { linkage: string; transform: string; distance: string })=>[links[linkage as keyof typeof links],transforms[transform as keyof typeof transforms],distances[distance as keyof typeof distances]];

export function HierarchySettings({options,change,rows}: { options: HierarchyOptions; change: (value: HierarchyOptions) => void; rows: number }){
  const t=usePlotText();
  const select=(field: "linkage"|"transform"|"order"|"distance",title: string,values: Record<string,string>,disabled=false)=><div>
    <span id={'hierarchy-'+field+'-label'}>{t(title)}</span>
    <select id={'hierarchy-'+field} aria-labelledby={'hierarchy-'+field+'-label'} value={options[field]} disabled={disabled}
      onChange={e=>change({...options,[field]:e.target.value,...(field==='linkage' && e.target.value==='ward'?{distance:'euclidean'}:field==='linkage'?{legacy_ward:false}:{})})}>
      {Object.entries<string>(values).map(([value,label])=><option key={value} value={value}>{t(label)}</option>)}
    </select>
  </div>;
  return <section aria-label="Hierarchical Clustering Settings">
    {select('transform','Transformation',transforms)}
    {select('linkage','Linkage method',links)}
    {select('distance','Distance Function',distances,options.linkage==='ward')}
    {select('order','Cluster labels',{size:'Largest cluster first',source:'First observation first'})}
    {rows<=1024&&<label><input type="checkbox" id="hierarchy-loss" checked={!!options.dissimilarity}
      onChange={e=>change({...options,dissimilarity:e.target.checked})}/> {t('Compare pairwise dissimilarity by cut')}</label>}
    {rows<=32&&<label><input type="checkbox" id="hierarchy-explain" checked={!!options.explain}
      onChange={e=>change({...options,explain:e.target.checked})}/> {t('Show steps · linkage matrix')}</label>}
    {rows<=5000&&options.linkage==='ward'&&<label title={t('Use the GeoDa fastcluster update order on a packed distance matrix. Equal distances may change the tree.')}>
      <input type="checkbox" id="hierarchy-original" checked={!!options.legacy_ward}
        onChange={e=>change({...options,legacy_ward:e.target.checked})}/> {t('Original GeoDa Ward tie order')}</label>}
    <small>{t(options.linkage==='ward'?'Ward minimizes the increase in within-cluster sum of squares.':'Up to 5,000 observations.')}</small>
  </section>
}

export function saveMembership(keys: string[],result: Membership,field: string,show=false){
  const name=field.trim(),save: {model:string; keys:string[]; fields:unknown[]; resultView?:object}={model:'save_mds',keys,fields:[{field:name,values:result.labels}]};
  if(show&&clusterMapKinds.includes(result.model))save.resultView={kind:'clusterMap',method:result.model,
    field:name,...(result.model==='ward'?{k:result.k}:{})};
  return save;
}
export function SaveHierarchy({data,result,run,output,onSaved,onSaveError}: {
  data: {keys:string[];geometry?:StudyGeometry[]};
  result: Membership;
  run: RunModel;
  output?: [string, (value: string) => void];
  onSaved?: () => void;
  onSaveError?: () => void;
}){
  const t=usePlotText();
  const mapLimit=['azp','maxp'].includes(result.model)&&new Set(result.labels).size>64;
  const [local,setLocal]=useState(result.model==='validity22'?'CLVAL':'CL'+(result.options?.linkage||result.model));
  const [name,setName]=output??[local,setLocal];
  const [saving,busy]=useState(false),[error,fail]=useState('');
  async function save(e: React.MouseEvent<HTMLElement | SVGElement>){
    const article=e.currentTarget.closest('article')!;
    busy(true);fail('');
    try{
      const request=saveMembership(data.keys,result,name,!mapLimit&&!!data.geometry?.length);
      if(result.model==='ward'&&result.k!==new Set(result.labels).size)
        throw Error(t('Saved labels do not match the dendrogram cut.'));
      await run(request);
      if(request.resultView)return;
      onSaved?.();
      requestAnimationFrame(()=>article.querySelector('#model-chart')?.scrollIntoView({block:'center'}));

    }catch(e){fail(errorMessage(e));onSaveError?.()}
    finally{busy(false)}
  }
  return <section>
    <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap',marginTop:12}}>
      <label htmlFor="hierarchy-field">{result.model==='redcap'?'REDCAP · ':''}{t('Save Cluster in Field')}</label>
      <input id="hierarchy-field" value={name} style={{margin:0,width:118}} disabled={saving} onChange={e=>setName(e.target.value)}/>
      <button id="hierarchy-save" type="button" disabled={saving || !name.trim()} onClick={save}>{t(mapLimit?'Save':'Save / Show Map')}</button>
    </div>
    {mapLimit&&<p>{t('Unique Values supports up to 64 categories. Save the field without a map.')}</p>}
    {error && <p role="alert">{error}</p>}
  </section>
}

// The shared tree lays out merge heights vertically. GeoDa draws leaves
// on the right, so rotate the distances and keep the same slot order.
const horizontal=(y: number)=>20+2.7*(y-12);
export function cutPosition(merges: number[][],n: number,k: number){
  const max=merges.at(-1)![2] || 1;
  const x=(index: number)=>452-432*Math.sqrt((merges[index]?.[2]||0)/max);
  return (x(n-k-1)+x(n-k))/2;
}
export function cutFromPosition(result: HierarchicalClusteringResult,x: number){
  let best=result.k;
  const distance=(k: number)=>Math.abs(cutPosition(result.merges,result.n,k)-x);
  for (const {k} of result.cuts!) if(distance(k)<distance(best))best=k;
  return best;
}
export function recut<C extends object, R extends {cuts: {k:number}[]}>(latest: {config:C; result:R} | null,k: number){
  const row=latest?.result.cuts?.find((c)=>c.k===k);
  if(!row)return latest;
  return {config:{...latest!.config,k},result:{...latest!.result,...row}};
}
export function leafSlots(tree: HierarchicalClusteringTree,[left,top,right,bottom]: number[],height: number){
  if(left>486 || right<454)return [];
  const step=height/(tree.leaves-1);
  return tree.order.filter((slot):slot is number=>{
    if(slot==null)return false;
    const y=10+step*tree.bucket[slot];
    return y>=top && y<=bottom;
  });
}
export function Dendrogram({display,result:r,keys,selected,onSelect,onPreview,onCancel,onCut,dot,highlight,mode,distanceCut,onDistance}: {
  display?: HierarchicalClusteringDisplay | false | null;
  result: HierarchicalClusteringResult;
  keys: string[];
  selected: Set<number>;
  onSelect?: SelectSlots;
  onPreview?: SelectSlots;
  onCancel?: () => void;
  onCut?: (k: number) => void;
  dot: (i: number) => string;
  highlight: string;
  mode: SelectionMode;
  distanceCut?: number;
  onDistance?: (index: number) => void;
}){
  const t=usePlotText();
  const top=display&&display.orientation==='top';
  const {n,merges,labels}=r;
  const [expanded,expand]=useState(false),[summary,summarize]=useState(false);
  const membership=useMemo(()=>{
    const groups=new Map();
    labels.forEach((id: number,i: number)=>{if(!groups.has(id))groups.set(id,[]);groups.get(id).push(i)});
    return [...groups].sort(([a],[b])=>a-b);
  },[labels]);
  const tree=useMemo(()=>wardTree({n,merges,labels,linear:Number.isFinite(distanceCut)}),[n,merges,labels,Number.isFinite(distanceCut)]);
  const drag=useRef<HierarchicalClusteringDrag>(null);
  const height=Math.max(215,tree.leaves*5.5);
  const y=(node: HierarchicalClusteringNode)=>10+height*(node.x-8)/484;
  const prefix=new Uint32Array(tree.leaves+1);
  const bins:number[][]=Array.from({length:tree.leaves},()=>[]);
  for(const id of tree.order)if(id!=null)bins[tree.bucket[id]].push(id);
  for(const id of selected)prefix[tree.bucket[id]+1]++;
  for(let j=1;j<prefix.length;j++)prefix[j]+=prefix[j-1];
  const brush=useBrush(tree,(area: number[])=>leafSlots(tree,area,height),{onSelect,onPreview,onCancel},
    (_: unknown,i?: string)=>i===undefined?[]:bins[tree.bucket[+i]]);
  const [dragDistance,moveDistance]=useState<number | null>(null);
  const distance=Number.isFinite(distanceCut)&&!!onDistance;
  const limit=merges.at(-1)![2]||1;
  const current=dragDistance??distanceCut!;
  const x=distance?452-432*Math.min(current/limit,1):cutPosition(merges,n,r.k);
  const interactive=!!r.cuts?.length && !!onCut;
  function shift(e: React.PointerEvent<HTMLElement | SVGElement>,finish=false){
    if(!drag.current || drag.current.id!==e.pointerId)return;
    e.stopPropagation();
    const svg=e.currentTarget;
    const local=new DOMPoint(e.clientX,e.clientY).matrixTransform((svg as SVGGraphicsElement).getScreenCTM()!.inverse());
    if(distance){
      const d=Math.max(0,Math.min(1,(452-local.x)/432))*limit;
      if(finish){moveDistance(null);onDistance(d);}else moveDistance(d);
      return;
    }
    const k=cutFromPosition(r,local.x);
    if(k!==r.k)onCut?.(k);
  }
  return <>
    {!display&&<h3>{t('Dendrogram')}</h3>}
    <div data-tree-view="" hidden={!!display&&display.page!=='tree'} style={expanded?{position:'absolute',inset:0,zIndex:14,background:'Canvas',padding:18,overflow:'auto'}:undefined}
      onKeyDown={e=>{if(e.key==='Escape'&&expanded){e.stopPropagation();expand(false)}}}>
    <div style={{display:'flex',alignItems:'center',gap:6,flexWrap:'wrap',paddingBottom:6}}>
      <button type="button" data-tree-chart="" hidden={!!display&&!summary} aria-pressed={!summary} onClick={()=>summarize(false)}>{t('Dendrogram')}</button>
      <button type="button" data-tree-summary="" aria-pressed={summary} onClick={()=>summarize(true)}>{t(display?'Membership':'Summary')}</button>
      {display&&<label>{t('Leaves')} <select data-tree-direction="" value={display.orientation} onChange={e=>display.orient(e.target.value)}>
        <option value="right">{t('Right')}</option><option value="top">{t('Top')}</option>
      </select></label>}
      <span style={{marginLeft:'auto'}}>{r.k} {t('clusters')} · {selected.size} / {n} {t('selected')}</span>
      <button type="button" data-tree-expand="" aria-pressed={expanded} onClick={()=>expand(!expanded)}>{t(expanded?'Restore':'Expand')}</button>
    </div>
    {summary?<table data-tree-groups="" style={{width:'100%'}}>
      <thead><tr><th>{t('Cluster')}</th><th>{t('Observations')}</th><th>{t('Selected')}</th><th>{t('Share')}</th></tr></thead>
      <tbody>{membership.map(([id,ids])=><tr key={id}>
        <td><button type="button" data-tree-group={id} onClick={e=>onSelect?.(ids,mode(e))}>
          <span style={{color:dot(id)}}>■</span> {id||t('Not Clustered')}</button></td>
        <td>{ids.length}</td><td>{ids.filter((i: number)=>selected.has(i)).length}</td>
        <td>{(100*ids.length/n).toFixed(1)}%</td>
      </tr>)}</tbody>
    </table>:<>
    {tree.leaves<n && <p>{t('Visible merges')} · {tree.edges.length}. {t('Each rectangle represents a branch.')}</p>}
    {distance&&<p>{t('Drag the dashed cutoff to recalculate clusters')} · ε {current.toFixed(4)}</p>}
    {interactive && <p>{t('Drag the dashed cut line or change Number of Clusters. Brush the leaves or click a branch.')}</p>}
    {!r.cuts?.length && r.options && <p>{t('Choose the number of clusters and run again to change this cut.')}</p>}
    <svg className="md-tree" {...(top?{}:brush.bind)} viewBox={top?'0 0 '+(height+20)+' 500':(display&&display.leafIds?'0 0 552 ':'0 0 500 ')+(height+(distance?60:20))}
      style={{...brush.bind.style,maxHeight:expanded?'none':display?undefined:Math.min(900,height+60),height:expanded?'max(68vh,'+Math.min(height,3500)+'px)':undefined}} aria-label={t('Select a branch')}>
      <g {...(top?brush.bind:{})} transform={top?'translate(0 500) rotate(-90)':undefined}>
      {top&&<rect width={500} height={height+20} fill="transparent"/>}
      {tree.edges.map(({left,right,parent},i)=>{
        const edge=(node: HierarchicalClusteringNode)=>{
          const active=prefix[node.after]>prefix[node.first];
          return <path d={'M'+horizontal(node.y)+' '+y(node)+'H'+horizontal(parent.y)+'V'+y(parent)}
            strokeWidth={active?2:1.2} stroke={active?highlight:node.label?dot(node.label):'#7b91a1'}
            fill="none" onPointerDown={e=>e.stopPropagation()}
            onClick={e=>onSelect?.(tree.order.slice(node.start,node.end).filter(slot=>slot!==undefined),mode(e))}>
            <title>{(node.end-node.start)+' '+t('observations')}</title>
          </path>;
        };
        return <g key={i}>{edge(left)}{edge(right)}</g>;
      })}
      {bins.map((ids,i)=>{
        const active=prefix[i+1]>prefix[i];
        const step=height/(bins.length-1),h=Math.min(15,step*.86);
        return <rect key={i} data-leaf={i} data-slot={ids[0]} x={454} y={10+step*i-h/2} width={32} height={h}
          fill={active?highlight:dot(labels[ids[0]])} opacity={selected.size&&!active ? .48 : 1}>
          <title>{t('Cluster')+' '+labels[ids[0]]+' · '+(ids.length===1?'ID '+keys[ids[0]]:ids.length+' '+t('observations'))}</title>
        </rect>;
      })}
      {display&&display.leafIds&&!top&&bins.map(([slot],i)=>
        <text key={i} data-leaf-key={keys[slot]} textAnchor="start" x={490} fontSize={10} y={13+height*i/(bins.length-1)}
          fill="currentColor" pointerEvents="none">{String(keys[slot]).slice(0,8)}</text>)}
      {distance&&<g transform={'translate(0 '+(height+19)+')'} fill="currentColor" fontSize="11">
        <path d="M20 0H452" stroke="currentColor"/>
        {Array.from({length:6},(_,i)=><g key={i} transform={'translate('+(20+i*86.4)+' 0)'}>
          <path d="M0 0v4" stroke="currentColor"/>
          <text y={16} textAnchor={i?'middle':'start'}>{Number((limit*(5-i)/5).toPrecision(5))}</text>
        </g>)}
        <text x={236} y={32} textAnchor="middle">{t('Mutual reachability')} · ε</text>
      </g>}
      {brush.overlay}
      {(interactive||distance) && <g role="slider" data-cut={distance?current:r.k} tabIndex={0} aria-label={t('Dendrogram cut')} aria-orientation={top?'vertical':'horizontal'}
        aria-valuenow={distance?current:r.k} aria-valuemin={distance?0:2} aria-valuemax={distance?Math.max(limit,current):r.cuts!.at(-1)!.k}
        onKeyDown={e=>{
          const delta={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[e.key];
          if(delta){e.preventDefault();e.stopPropagation();if(distance){onDistance(Math.max(0,Math.min(limit,current-delta*limit/100)));return;}onCut?.(Math.min(r.cuts!.at(-1)!.k,Math.max(2,r.k+delta)));}
        }}
        onPointerDown={e=>{e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);drag.current={id:e.pointerId,k:r.k}}}
        onPointerMove={shift}
        onPointerUp={e=>{shift(e,true);drag.current=null}}
        onPointerCancel={()=>{if(distance)moveDistance(null);else if(drag.current)onCut?.(drag.current.k);drag.current=null}}
        onLostPointerCapture={()=>{moveDistance(null);drag.current=null}}
        style={{cursor:top?'ns-resize':'ew-resize',outlineOffset:2}}>
        <line x1={x} x2={x} y1={3} y2={height+17} stroke="#bf3546" strokeWidth={1.8} strokeDasharray="6 3"/>
        <line x1={x} x2={x} y1={3} y2={height+17} stroke="transparent" strokeWidth={14}/>
        <title>{distance?t('Distance')+' '+current:t('Number of Clusters')+' '+r.k}</title>
      </g>}
      </g>
    </svg>
    </>}
    </div>
  </>;
}
