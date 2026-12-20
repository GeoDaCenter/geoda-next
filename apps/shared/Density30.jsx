import {autoRestore} from './view-state.cjs';
import {clusterSummary} from './clusterViews.cjs';
import {AnalysisFrame} from './WindowFrame.jsx';
import React,{useState,useMemo,useEffect} from 'react';
import {scoreMap, ScoreLegend, ZoomTree} from './Scores78.jsx';
import {Hierarchy56} from './Hierarchy56.jsx';
import {Borders94} from './Borders94.jsx';
import {Reachability51,role as densityRole,colors as roleColor} from './Reachability51.jsx';
import {HeatMenu51,HeatCircles51} from './HeatMenu51.jsx';
import {RegionFields,regionInputs,regionStyle} from './Spatial21.jsx';
import {Regions,swatch} from './Advanced.jsx';
import {useMapBrush} from './Brush.jsx';
import {Dendrogram,distances,transforms} from './Hierarchy18.jsx';

const bankFields='CAPRAT13 Z_13 LIQASS_13 NPL_13 LLP_13 INTR_13 DEPO_13 EQLN_13 SERV_13 EXPE_13'.split(' ');
const methods={heat:'Heat Map',dbscan:'DBSCAN',star:'DBSCAN*',hdbscan:'HDBSCAN'};
const palette=i=>i?swatch(i-1):'#93a6b7';
// GeoDa unique values, starting with the noise class (GdaConst.cpp).
const paired=['#a6cee3','#1f78b4','#b2df8a','#33a02c','#fb9a99','#e31a1c','#fdbf6f','#ff7f00','#6a3d9a','#ffff99','#b15928','#ffffb3'];
const classicPalette=i=>paired[i]??palette(i);
const clusterPalette=r=>r.tieOrder==='classic'?classicPalette:palette;
const dbColor=i=>['#afd3e5','#2085b7','#a7cf75'][i]||swatch(i-1);
const mode=e=>e.shiftKey?'add':e.ctrlKey||e.metaKey?'toggle':'replace';
const hi='#ff6313';
const labels={CL:'Cluster ID',HDB_CORE:'Core distance',HDB_PVAL:'Membership probability',HDB_OUT:'GLOSH outlier score',
  V1s:'MDS dimension 1',V2s:'MDS dimension 2',HEAT_N:'Neighbors including self'};
const fmt=v=>v==null?'—':v.toFixed(6);
const pointMap=data=>data.geometry?.every(g=>g?.type==='Point');
const isBanks=data=>['XKM','YKM','COORD_X','COORD_Y'].every(f=>Object.hasOwn(data.columns,f));
const isMds=data=>bankFields.every(f=>Object.hasOwn(data.columns,f));
const style=regionStyle+`
.region21 .d30-choices{display:flex;flex-wrap:wrap;gap:4px;margin:8px 0}
.region21 .d30-choices button{padding:4px 7px;font-size:12px}
.region21 .d30-choices button[aria-pressed=true]{border-color:#ff7417;background:#fff1dc}
.region21 .d30-choices i{width:9px;height:9px;border-radius:2px;display:inline-block;margin-right:4px}
.region21 .d30-maps{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(245px,100%),1fr));gap:12px}
.region21 .d30-maps:has(.d30-legend){grid-template-columns:172px minmax(0,1fr)}
.region21 .d30-maps:has(.d30-legend) section:nth-of-type(2){grid-column:2}
@media(min-width:960px){.region21 .d30-maps:has(.d30-legend):has(section+section){grid-template-columns:172px repeat(2,minmax(0,1fr))}
.region21 .d30-maps:has(.d30-legend) section:nth-of-type(2){grid-column:3}}
.region21 .d30-maps .d30-legend{display:flex;flex-direction:column;max-height:420px;flex-wrap:nowrap;overflow:auto;padding:8px;background:white;border-right:1px solid #d8e2ea}
.region21 .d30-legend button{text-align:left;display:block}
.region21 .d30-legend select{min-width:0;width:100%;font-size:11px;margin:6px 0}
.region21 .d30-maps section{min-width:0}.region21 .d30-maps svg{display:block;background:#fff;width:100%;max-height:440px}
.region21 .d30-maps [data-slot],.region21 [data-branch],.region21 .md-tree path{cursor:pointer}
.region21 .d30-maps h3{font-size:13px;color:#375470;margin:4px 0}
.region21 .d30-panel{background:white;border-radius:6px;padding:10px;margin-top:10px}
.region21 .d30-panel svg{width:100%;display:block}.region21 .d30-save label{display:grid;grid-template-columns:1fr 120px;align-items:center}
.region21 .d30-save span{display:flex;gap:6px;align-items:center}.region21 .md-tree {max-height:680px}
.region21 input[type=checkbox]{width:auto;vertical-align:middle}.region21 input[type=color]{padding:2px}
.region21 .d30-summary{font-size:14px;padding:10px 0;color:#21526c;font-variant-numeric:tabular-nums}`;

function pair(data){
  const names=Object.keys(data.columns);
  if(isBanks(data))return ['XKM','YKM'];
  return names.includes('x')&&names.includes('y')?['x','y']:names.slice(0,2);
}
function zone(data){
  if(!pointMap(data))return null;
  // Use a single UTM zone only when the whole layer fits. A wide extent
  // must not depend on which observation happens to come first.
  let west=180,east=-180,south=90,north=-90;
  for(const {coordinates:[x,y]} of data.geometry){
    west=Math.min(west,x);east=Math.max(east,x);south=Math.min(south,y);north=Math.max(north,y);
  }
  if(south< -80||north>84||south<0&&north>0)return 3857;
  const n=Math.max(1,Math.min(60,Math.floor(((west+east)/2+180)/6)+1));
  const meridian=6*n-183;
  return west<meridian-3||east>meridian+3?3857:(south<0?32700:32600)+n;
}
export function densitySettings(kind,data){
  const bank=isBanks(data),heat=kind==='heat30',hdb=kind==='hdbscan30';
  const n=data.keys.length;
  return {method:heat?'heat':hdb?'hdbscan':'dbscan',source:heat&&!bank?'points':'fields',
    transform:heat||bank?'raw':'zscore',distance:'euclidean',radius:bank&&!hdb&&!heat?124.66:'',
    minSize:Math.min(10,n),minPts:Math.min(hdb?10:4,n),selection:'eom',allowSingle:false,
    alpha:1,legacyScores:false,...(hdb?{tieOrder:'current',mapSpace:'input'}:{}),coreField:''};
}
export function densitySpec(o,fields,data){
  const {method,minPts,minSize,distance,transform,selection,alpha,allowSingle,legacyScores,coreField}=o;
  const options={method,distance,transform};
  if(method!=='heat')options.minPts=minPts;
  if(method==='star'||method==='hdbscan')options.minSize=minSize;
  if(method!=='hdbscan'&&o.radius!=='')options.radius=+o.radius;
  if(method==='hdbscan')Object.assign(options,{selection,alpha,allowSingle,legacyScores,tieOrder:o.tieOrder});
  if(method==='heat')options.coreField=coreField;
  const x=o.source==='points'?[]:fields;
  if(o.source==='points'){
    if(!pointMap(data))throw Error('Choose a point layer to use projected point coordinates.');
    options.epsg=o.epsg??zone(data);
  }
  if(o.source==='mds')options.mds=true;
  return {model:'cluster_tool',method:'density30',x,options};
}

export function densityValues(r,mds){
  if(r.counts)return {HEAT_N:r.counts};
  const fields={CL:r.values};
  if(r.hierarchy)Object.assign(fields,{HDB_CORE:r.core,HDB_PVAL:r.hierarchy.membership,HDB_OUT:r.hierarchy.outlier});
  if(mds)Object.assign(fields,{V1s:r.points.map(v=>v[0]),V2s:r.points.map(v=>v[1])});
  return fields;
}
function Save({result:r,mds,data,run}){
  const values=densityValues(r,mds),fields=Object.keys(values);
  const [names,set]=useState(Object.fromEntries(fields.map(v=>[v,v])));
  const [busy,wait]=useState(false),[error,fail]=useState(''),[saved,complete]=useState('');
  const [checks,tick]=useState(fields);
  async function save(){
    wait(true);fail('');
    try{
      if(new Set(checks.map(k=>names[k].trim().toLowerCase())).size!==checks.length)throw Error('Choose distinct field names.');
      const fields=checks.map(k=>({field:names[k].trim(),values:values[k]}));
      await run({model:'save_mds',keys:data.keys,fields});
      complete(fields.map(f=>f.field).join(', '));
    }catch(e){fail(e.message)}finally{wait(false)}
  }
  return <details className="d30-save d30-panel">
    <summary>Save Results to Table</summary>
    {fields.map(k=><label key={k}>
      <span><input type="checkbox" checked={checks.includes(k)} onChange={e=>tick(e.target.checked?[...checks,k]:checks.filter(x=>x!==k))}/>{labels[k]}</span>
      <input data-density-field={k} value={names[k]} disabled={!checks.includes(k)} onChange={e=>set({...names,[k]:e.target.value})}/>
    </label>)}
    <button data-density-save="" disabled={busy||!checks.length||checks.some(k=>!names[k].trim())} onClick={save}>Save / Show Map</button>
    {saved&&<p role="status">Saved {saved}</p>}{error&&<p role="alert">{error}</p>}
  </details>;
}
function layout(points){
  const x=points.map(p=>p[0]),y=points.map(p=>p[1]);
  const left=Math.min(...x),right=Math.max(...x),bottom=Math.min(...y),top=Math.max(...y);
  const scale=300/(Math.max(right-left,top-bottom)||1);
  return {xy:points.map(([a,b])=>[175+(a-(right+left)/2)*scale,175-(b-(top+bottom)/2)*scale]),scale};
}
function Points({data,result:r,pointColors,selected,layer,color,opacity,graph,show,settings,score,...link}){
  const {xy,scale}=useMemo(()=>layout(r.points),[r.points]);
  const brush=useMapBrush(xy,link);
  const heat=!!r.counts;
  const widths=heat?r.widths:layer!=='core'?null:settings.core?data.columns[settings.core]:
    settings.radius!=null?r.core.map(()=>settings.radius):r.core;
  const groups=heat?data.columns[settings.group]:r.values;
  const circles=show&&widths&&<HeatCircles51 {...{xy,scale,widths,groups,color,palette:clusterPalette(r),opacity,options:settings}}/>;
  return <svg data-plane="" {...brush.bind} viewBox="0 0 350 350" aria-label={heat?'Heat Map':'Density clusters'}>
    {!settings.top&&circles}
    {graph&&r.graph&&<g stroke="#698394" strokeOpacity=".4" strokeWidth=".55" pointerEvents="none">
      {r.graph.links.map(([i,j],g)=><line key={g} x1={xy[i][0]} y1={xy[i][1]} x2={xy[j][0]} y2={xy[j][1]}/>)}
    </g>}
    {xy.map(([x,y],i)=>{
      const active=selected.has(i),g=groups?.[i];
      const strength=r.hierarchy?.[layer]?.[i];
      return <circle key={i} data-slot={i} data-cluster={g} cx={x} cy={y} r={active?3.1:heat&&!groups?1.6:g?2.5:1.9}
        opacity={active?1:(selected.size?.45:1)*(score||strength==null?1:.13+.87*strength)}
        fill={active?hi:score?score.colors[i]:heat&&!groups?'#172638':pointColors?.[i]??palette(g)} stroke={active?'#743814':'#fff'} strokeWidth=".35"
        onClick={e=>link.onSelect([i],mode(e))}>
        <title>{data.keys[i]+' · '+(heat?(groups?(g?'Cluster '+g:'Noise')+' · ':'')+r.counts[i]+' points · radius '+fmt(widths[i]):
            (g?'Cluster '+g:'Noise')+' · core '+fmt(r.core[i]))+
          (strength!=null?' · '+layer+' '+fmt(strength):'')}</title>
      </circle>;
    })}
    {settings.top&&circles}
    {brush.overlay}
  </svg>;
}
function Parallel({data,fields,result:r,selected,onSelect}){
  const cols=fields.map(f=>data.columns[f]),y=j=>14+j*19;
  const xs=cols.map(a=>{const lo=Math.min(...a),width=Math.max(...a)-lo||1;return v=>112+(v-lo)*365/width;});
  const values=r.values.map((_,i)=>i).sort((a,b)=>Number(selected.has(a))-Number(selected.has(b)));
  return <details className="d30-panel" open><summary>Parallel Coordinate Plot · input attributes</summary>
    <svg data-density-pcp="" viewBox={'0 0 500 '+(fields.length*19+10)}>
      {fields.map((f,j)=><g key={f}><text x={4} y={y(j)+4} fontSize={11}>{f}</text>
        <path d={'M112 '+y(j)+'H477'} stroke="#9eaebc"/></g>)}
      {values.map(i=><polyline key={i} data-slot={i} points={cols.map((a,j)=>xs[j](a[i])+','+y(j)).join(' ')}
        stroke={selected.has(i)?hi:clusterPalette(r)(r.values[i])} strokeWidth={selected.has(i)?1.7:.85}
        opacity={selected.has(i)?1:selected.size?.08:.42} fill="none" style={{cursor:'pointer'}}
        onClick={e=>onSelect([i],mode(e))}><title>{data.keys[i]}</title></polyline>)}
    </svg>
  </details>;
}
function Condensed({result:r,selected,onSelect}){
  const {branches,parent}=r.hierarchy;
  const depth=Math.max(...branches.map(b=>b.death))||1;
  const step=Math.min(44,710/branches.length);
  const branchesX=i=>18+step*(i+.5);
  const y=v=>222-204*(v/depth);
  const hits=Array.from(branches,()=>[]);
  parent.forEach((p,i)=>{for(;;){hits[p].push(i);if(!p)break;p=branches[p].parent;}});
  return <details open className="d30-panel"><summary>Condensed Tree · λ</summary>
    <small>Each column shows the life of a branch. Select a bar to brush its members. Ovals mark the retained clusters.</small>
    <ZoomTree width={step*branches.length+40}>
      {branches.map((b,i)=>i?<path key={i} d={'M'+branchesX(b.parent)+' '+y(b.birth)+'H'+branchesX(i)}
        stroke="#8aa8b8" fill="none"/>:null)}
      {branches.map((b,i)=>{
        const x=branchesX(i),active=hits[i].some(id=>selected.has(id));
        const w=Math.max(1,step*.8*Math.sqrt(b.size/r.values.length));
        return <g key={i} data-branch={i} data-retained={b.selected} onClick={e=>onSelect(hits[i],mode(e))}>
          <rect x={x-w/2} width={w} y={y(b.death)} height={Math.max(2,y(b.birth)-y(b.death))}
            rx="1" fill={active?hi:'#307990'}/>
          {b.selected&&<ellipse cx={x} cy={(y(b.death)+y(b.birth))/2} rx={step*.47}
            ry={Math.max(5,(y(b.birth)-y(b.death))/2+3)} fill="transparent" strokeWidth={2} stroke={clusterPalette(r)(r.values[hits[i][0]])}/>}
          <title>{b.size+' observations · stability '+fmt(b.stability)+' · λ '+fmt(b.birth)+'–'+fmt(b.death)}</title>
        </g>;
      })}
    </ZoomTree>
  </details>;
}

export function DensityResults({menu,popup,switchLayer,view,record,data,result:r,o,fields,run,selected,onSelect,onPreview,onCancel,recut,recompute}){
  const [panel,choosePanel]=useState(view?.options.panel??'all');
  const layer=o.layer??'cluster';
  const [color,tint]=useState(view?.options.color??(o.method==='heat'?'#111111':'#1262d8')),[show,setShow]=useState(view?.options.show??true);
  const [opacity,alpha]=useState(view?.options.opacity??.05),[graph,setGraph]=useState(view?.options.graph??false);
  const active=new Set(selected),link={selected:active,onSelect,onPreview,onCancel};
  const heat=o.method==='heat',hdb=o.method==='hdbscan';
  const [settings,configure]=useState({single:view?.options.single??false,top:view?.options.top??false,
    stroke:view?.options.stroke??null,core:hdb?view?.options.coreField??'':'',
    group:view?.options.group??'',radius:view?.options.heatRadius??null});
  const score=useMemo(()=>scoreMap(r.hierarchy,layer),[r.hierarchy,layer]);
  const eligible=heat||(hdb&&r.points[0].length===2);
  const coordinates=hdb&&eligible&&o.source==='fields';
  const geographic=coordinates&&o.mapSpace==='geography'&&layer!=='core';
  const group=heat&&settings.group?data.columns[settings.group]:null;
  const chosen=useMemo(()=>{
    if(!group)return [];
    const byId=new Map();
    group.forEach((value,i)=>{if(!byId.has(value))byId.set(value,[]);byId.get(value).push(i)});
    return [...byId.entries()].sort(([a],[b])=>b&&a?a-b:b-a);
  },[group]);
  const db=o.method==='dbscan'||o.method==='star';
  const [roles,showRoles]=useState(view?.options.roles??false);
  useEffect(()=>{
    record?.(o.source==='points'?[]:fields,{...o,...settings,
      radius:o.radius===''?'':Number(o.radius),color,show,opacity,graph,roles,
      ...(hdb?{panel,layer,coreField:settings.core,heatRadius:settings.radius}:{})},
      heat?{bandwidth:o.coreField?null:r.radius,automaticBandwidth:r.bandwidth,peak:Math.max(...r.counts)}:
        {...clusterSummary(data.keys,r.values,r.groups.map(ids=>ids.length),r.noise.length,hdb?r:null),
          ...(hdb?{tieOrder:r.tieOrder,tiedEdges:r.tiedEdges,fit:r.metrics.fit}:{})});
  },[r,o,fields,color,show,opacity,graph,roles,settings,layer,panel]);
  const roleView=o.method==='dbscan'&&roles;
  const palette=clusterPalette(r);
  const pointColors=db?r.values.map((g,i)=>roleView?roleColor[densityRole(r,i)]:dbColor(g)):
    hdb?r.values.map(palette):null;
  const cluster=(slots,name,index)=><button key={name} data-density-group={index} disabled={!slots.length}
    aria-pressed={slots.length>0&&active.size===slots.length&&slots.every(i=>active.has(i))} onClick={e=>onSelect(slots,mode(e))}>
    <i style={{background:db?dbColor(index):palette(index)}}/>{name} ({slots.length})</button>;
  const high=heat?Math.max(...r.counts):0;
  const slots=fn=>r.values.flatMap((g,i)=>fn(g,i)?[i]:[]);
  return <>
    {heat?<div className="d30-summary">Max-min bandwidth · <strong data-bandwidth={r.bandwidth}>{fmt(r.bandwidth)}</strong>
      {'　'}Peak neighbors · <strong data-peak={high}>{high}</strong>
      {'　'}<button data-peak-select="" onClick={e=>onSelect(r.counts.flatMap((v,i)=>v===high?[i]:[]),mode(e))}>Select peak</button></div>:
      <div className="d30-summary" data-density-summary={JSON.stringify(r.metrics)}>
        {r.groups.length} {r.groups.length===1?'cluster':'clusters'} · {r.noise.length} noise · BSS / TSS <strong>{fmt(r.metrics.fit)}</strong>
        {hdb&&<small data-tie-order={r.tieOrder} title="Equal reachability distances may change which points leave a branch together.">
          {' · '}{r.tieOrder==='classic'?'Classic GeoDa':'Current GeoDa'} · {r.tiedEdges} tied edges</small>}</div>}
    {chosen.length>0&&<div className="d30-choices">
      {chosen.map(([id,ids])=>cluster(ids,id?'C'+id:'Noise',id))}
    </div>}
    {(hdb||r.pruning)&&<Hierarchy56 {...{data,o,result:r,palette,...link}}/>}
    {hdb&&<div className="top21"><label>Display
      <select value={layer} data-density-layer="" onChange={e=>switchLayer(e.target.value)}>
        <option value="cluster">Cluster Map</option><option value="membership">Membership probability</option>
        <option value="outlier">GLOSH outlier score</option><option value="core">Heat Map · {settings.core|| (settings.radius!=null?'uniform bandwidth':'core distance')}</option>
      </select>
    </label>
      {eligible&&<button data-open-heat="" onClick={()=>popup(true)}>Heat Map…</button>}
      <small>{o.source==='points'?'Projected points':o.source==='mds'?'MDS':fields.join(' × ')}
        {o.distance!=='euclidean'?' · circles use the scalar core distance':''}</small>
    </div>}
    {score&&<ScoreLegend {...{score,selected:active,onSelect,mode}}/>}
    {(heat||layer==='core')&&<div className="top21">
      <label><input type="checkbox" checked={show} onChange={e=>setShow(e.target.checked)}/> Display Heat Map</label>
      {heat&&(!group||settings.single)&&<label>Change Fill Color<input type="color" value={color} onChange={e=>tint(e.target.value)}/></label>}
      <label>Change Transparency · {(1-opacity).toFixed(2)}<input type="range" step=".01" min="0" max="1" value={1-opacity} onChange={e=>alpha(1-Number(e.target.value))}/></label>
    </div>}
    {r.graph&&<label><input type="checkbox" checked={graph} onChange={e=>setGraph(e.target.checked)}/>
      Connectivity graph · {r.graph.count} edges{r.graph.count>5000?' (first 5,000 displayed)':''}</label>}
    {heat&&<div className="top21">
      <button data-open-heat="" onClick={()=>popup(true)}>Heat Map…</button>
      <small>{o.source==='points'?'Projected points':o.source==='mds'?'MDS':fields.join(' × ')}
        {o.coreField?' · '+o.coreField:''}{group?' · '+settings.group:''}
      </small>
    </div>}
    {menu&&<HeatMenu51 {...{data,heat,recompute,layer,opacity,alpha,show,setShow,color,
      coreField:heat?o.coreField:settings.core,uniform:heat?r.radius:settings.radius??r.bandwidth,clustered:!heat||!!group}}
      activate={()=>switchLayer('core')} onClose={()=>popup(false)} setColor={tint} update={configure} style={settings}/>}
    <div className="d30-maps" onContextMenu={heat||layer==='core'?e=>{e.preventDefault();e.stopPropagation();popup(true)}:undefined}>
      {hdb&&<div className="d30-legend d30-choices" aria-label="HDBSCAN Cluster Map legend">
        <strong>HDBSCAN · {r.groups.length} clusters</strong>
        {cluster(r.noise,'Not Clustered',0)}
        {r.groups.map((slots,i)=>cluster(slots,String(i+1),i+1))}
      </div>}
      {db&&<div className="d30-legend d30-choices" aria-label="DBScan Cluster Map legend">
        <strong>DBScan Cluster Map ({r.groups.length} {r.groups.length===1?'cluster':'clusters'})</strong>
        {o.method==='dbscan'&&<select aria-label="Display clusters or roles" value={roleView?'role':'cluster'} onChange={e=>showRoles(e.target.value==='role')}>
          <option value="cluster">Unique Values · Cluster ID</option>
          <option value="role">Core, Border and Noise</option>
        </select>}
        {roleView?['Core','Border','Noise'].map(name=>{
          const fill=roleColor[name];
          const ids=slots((g,i)=>densityRole(r,i)===name);
          return <button key={name} data-density-role={name} disabled={!ids.length} onClick={e=>onSelect(ids,mode(e))}>
            <i style={{background:fill}}/>{name} ({ids.length})</button>;
        }):<>{cluster(r.noise,'Not Clustered',0)}{r.groups.map((ids,i)=>cluster(ids,String(i+1),i+1))}</>}
      </div>}
      {!geographic&&r.points[0].length===2&&<section><h3>{score?score.name:group?'Cluster Map':heat?'Heat Map':o.source==='mds'?'MDS · V1s × V2s':hdb?'Cluster Map · input coordinates':'Clustering coordinates'}</h3>
        <Points {...{data,result:r,pointColors,layer,color,opacity,graph,show,settings,score,...link}}/></section>}
      {!heat&&(!coordinates||geographic)&&(o.source==='mds'||o.source==='fields')&&<section><h3>{hdb?'Geographic locations':'Cluster Map'}</h3>
        <Regions {...{data,values:score?.values??r.values,pointColors:score?.colors??pointColors,mode,...link}}/></section>}
    </div>
    {r.borders&&<Borders94 colorForCluster={dbColor} key={r.groups.length} {...{data,o,result:r,mode,...link}}/>}
    {r.inspection&&<Reachability51 {...{data,o,result:r,...link}}/>}
    {o.source==='mds'&&<Parallel {...{fields,result:r,data,selected:active,onSelect}}/>}
    {hdb&&<div className="d30-choices" role="group" aria-label="HDBSCAN results">
      {Object.entries({tree:'Dendrogram',condensed:'Condensed Tree',summary:'Summary',all:'Show all'}).map(([id,label])=>
        <button key={id} type="button" data-hdb-panel={id} aria-pressed={panel===id}
          onClick={()=>choosePanel(id)}>{label}</button>)}
    </div>}
    {r.tree?.length>0&&(!hdb||panel==='tree'||panel==='all')&&<details className="d30-panel" open><summary>Mutual reachability · {r.tree.length} merges</summary>
      <Dendrogram {...link} result={{n:r.values.length,merges:r.tree,labels:r.values,k:r.groups.length}}
        keys={data.keys} dot={palette} highlight={hi} mode={mode}
        distanceCut={o.method==='star'?r.radius:undefined} onDistance={recut}/>
    </details>}
    {hdb&&(panel==='all'||panel==='condensed')&&<Condensed result={r} selected={active} onSelect={onSelect}/>}
    {!heat&&(!hdb||panel==='summary'||panel==='all')&&<details open={panel==='summary'} className="d30-panel"><summary>Summary · cluster centers and within-cluster sum of squares</summary>
      <p>Noise excluded · Within SS {fmt(r.metrics.withinSS)} · Total SS {fmt(r.metrics.totalSS)}</p>
      <div style={{overflow:'auto'}}><table><thead><tr><th>Cluster</th><th>N</th>
        {(o.source==='mds'?['V1s','V2s']:o.source==='points'?['X','Y']:fields).map(c=><th key={c}>{c}</th>)}<th>Within SS</th>
      </tr></thead><tbody>{r.centers.map((row,i)=><tr key={i}><td>{i+1}</td><td>{r.groups[i].length}</td>
        {row.map((v,j)=><td key={j}>{fmt(v)}</td>)}<td>{fmt(r.within[i])}</td></tr>)}</tbody></table></div>
    </details>}
    <Save {...{data,run,result:r,mds:o.source==='mds'}}/>
  </>;
}

export function Density30({view,record,initialFit,kind,data,run,onClose,selected,...link}){
  const heat=kind==='heat30',hdb=kind==='hdbscan30',bank=isBanks(data),cols=Object.keys(data.columns),n=data.keys.length;
  const [menu,popup]=useState(false);
  const projected=useMemo(()=>zone(data),[data.geometry]);
  const xy=['X','Y'].every(k=>Object.hasOwn(data.columns,k));
  const [o,set]=useState(()=>({...densitySettings(kind,data),epsg:projected,...view?.options}));
  const [fields,choose]=useState(()=>view?.fields.length?view.fields:heat&&bank?['COORD_X','COORD_Y']:pair(data));
  const [result,show]=useState(null),[error,fail]=useState(''),[busy,wait]=useState(false);
  const switchLayer=layer=>set(previous=>({...previous,layer,...(layer==='core'?{mapSpace:'input'}:{})}));
  const patch=p=>{if(result&&!heat)record?.(null,null);show(null);fail('');set({...o,...p});};
  const {select,numeric}=regionInputs(o,p=>{patch(p.source?{...p,radius:''}:p);if(p.source==='mds'&&isMds(data))choose(bankFields);});
  function preset(p,chosen=pair(data)){choose(chosen);patch({...densitySettings(kind,data),epsg:projected,...p});}
  async function submit(next){
    if(busy)return;
    wait(true);fail('');
    try{
      const r=await run(densitySpec(next,fields,data));set(next);show(r);
    }catch(err){fail(err.message)}finally{wait(false)}
  }
  useEffect(()=>{
    if(!view)return;
    if(initialFit)show(initialFit);
    else if(autoRestore(view,data))submit(o);
    else fail('Review the restored fields and press Run to recompute.');
  },[]);
  const check=(key,text)=><label><input type="checkbox" checked={o[key]} onChange={e=>patch({[key]:e.target.checked})}/> {text}</label>;
  return <AnalysisFrame heading={heat?'Heat Map':hdb?'HDBSCAN':methods[o.method]} result={result} settingsLabel={heat?'Bandwidth':'Parameters'} rows={data.keys.length}
    actions={<>
      {hdb&&<label><input type="checkbox" data-classic-edges="" checked={o.tieOrder==='classic'}
        onChange={e=>submit({...o,tieOrder:e.target.checked?'classic':'current'})}/>Classic GeoDa tie order</label>}
      {hdb&&o.source==='fields'&&result?.points[0].length===2&&<button type="button" data-density-space=""
        onClick={()=>set({...o,mapSpace:o.mapSpace==='geography'?'input':'geography',
          ...(o.layer==='core'?{layer:'cluster'}:{})})}>
        {o.mapSpace==='geography'?'Show Input Coordinates':'Show Geographic Locations'}</button>}
      {(heat||hdb&&result?.points[0].length===2)&&<button data-heat-options="" onClick={()=>popup(true)}>Heat Map…</button>}
      <button onClick={e=>{
        const save=e.currentTarget.closest('.study-frame').querySelector('.d30-save');
        save.open=true;
        save.querySelector('input')?.focus();
      }}>Save Results to Table…</button>
    </>}
    {...{busy,error,onClose,selected}} onSelect={link.onSelect} className="region21"><style>{style}</style>
    <form onSubmit={e=>{e.preventDefault();submit(o);}}><h2>{heat?'Heat Map Bandwidth Setup':hdb?'HDBSCAN Clustering Settings':'DBScan Clustering Settings'}</h2>
      <fieldset disabled={busy}>
        {!heat&&!hdb&&select('method','Method',{dbscan:methods.dbscan,star:methods.star})}
        {select('source','Input Variables',{fields:'Table variables',...(projected?{points:'Point coordinates · EPSG '+(o.epsg??projected)}:{}),...(hdb?{mds:'MDS · SMACOF (Euclidean)'}:{})})}
        {o.source==='points'&&<>
          {select('epsg','Projection',{...(projected!==3857?{[projected]:'WGS 84 / UTM · '+projected}:{}),3857:'Web Mercator · 3857'})}
          {o.epsg===3857&&<small>Web Mercator uses projected metres. Distortion increases with latitude. Use local X/Y fields for ground distances.</small>}
          <small>{o.transform==='raw'?'Distance in projected metres':'Distance in transformed coordinate units'}</small>
        </>}
        {o.source!=='points'&&<RegionFields key={o.source} min={o.source==='mds'?2:1} columns={cols} fields={fields} change={v=>{choose(v);patch({radius:''});}}/>}
        {o.source==='mds'&&<small>Standardize the attributes, then fit two dimensions. Transformation below applies to the scores.</small>}
        {!heat&&<>
          {select('transform','Transformation',transforms)}{select('distance','Distance Function',distances)}
          {numeric('minPts','Min Points',1,n)}
          {o.method!=='dbscan'&&numeric('minSize','Min Cluster Size',2,n)}
        </>}
        {heat&&select('coreField','Specify Core Distance',{'':'Uniform bandwidth',...Object.fromEntries(cols.map(c=>[c,c]))})}
        {!hdb&&!o.coreField&&<label>{heat?'Bandwidth':'Distance Threshold (epsilon)'}
          <input type="number" data-radius="" min="0" step="any" value={o.radius} placeholder="Auto · max-min" onChange={e=>patch({radius:e.target.value})}/>
          <small>Leave empty for max-min distance{result?' · '+fmt(result.bandwidth):''}</small>
        </label>}
        {hdb&&<>
          {select('selection','Cluster Selection Method',{eom:'Excess of Mass',leaf:'Leaf'})}
          {numeric('alpha','Alpha',.0001,100,'any')}
          {check('allowSingle','Allow Single Cluster')}
          <details open={o.tieOrder==='classic'||o.legacyScores}>
            <summary>Compatibility</summary>
            {select('tieOrder','Equal-distance edges',{current:'Current GeoDa',classic:'Classic GeoDa (macOS)'})}
            <small>Classic follows the older macOS order for edges of equal length. This can change cluster membership.</small>
            {check('legacyScores','GeoDa legacy scores')}
          <small>Legacy scoring uses zero for the last branch’s maximum density. This may change membership probabilities and outlier scores.</small>
          </details>
        </>}
        {xy&&hdb&&<div className="d30-choices">
          {[2,4].filter(v=>v<=n).map(v=><button type="button" key={v} data-density-preset={'tree'+v}
            onClick={()=>preset({transform:'raw',minPts:v,minSize:2},['X','Y'])}>X × Y · Min size 2 · MinPts {v}</button>)}
        </div>}
        {xy&&kind==='dbscan30'&&<div className="d30-choices">
          <button type="button" data-density-preset="xy" onClick={()=>preset({transform:'raw',radius:20},['X','Y'])}>X × Y · ε 20 · MinPts 4</button>
          <button type="button" data-density-preset="maxmin" onClick={()=>preset({transform:'raw',radius:''},['X','Y'])}>X × Y · max-min</button>
        </div>}
        {bank&&<div className="d30-choices">
          {heat?<button type="button" data-density-preset="heat" onClick={()=>preset({radius:73000},['COORD_X','COORD_Y'])}>73,000 m</button>:
           hdb?<><button type="button" data-density-preset="book" onClick={()=>preset({tieOrder:'classic'},['XKM','YKM'])}>Fig. 20.18 · Classic GeoDa</button>
            <button type="button" data-density-preset="banks" onClick={()=>preset({})}>XKM × YKM · 10 / 10</button>
            <button type="button" data-density-preset="meters" onClick={()=>preset({},['COORD_X','COORD_Y'])}>COORD_X × COORD_Y · 10 / 10 · m</button>
            {isMds(data)&&<button type="button" data-density-preset="mds" onClick={()=>preset({source:'mds',minSize:7,minPts:7},bankFields)}>MDS · 7 / 7</button>}</>:
           [['dbscan',124.66,4],['dbscan',50,10],['dbscan',50,8],['star',50,10],['star',73,10]].map(([method,radius,minPts])=>
             <button key={method+radius+'-'+minPts} type="button" data-density-preset={method+radius+'-'+minPts}
                onClick={()=>preset({method,radius,minPts,minSize:minPts})}>{methods[method]} · {radius} km · {minPts}</button>)}
        </div>}
        <div className="top21"><button type="submit" disabled={o.source!=='points'&&fields.length<(o.source==='mds'?2:1)}>{busy?'Computing…':'Run'}</button>
          <button type="button" onClick={onClose}>Close</button></div>
      </fieldset>
      {error&&<p role="alert">{error}</p>}
    </form>
    <article>{!result&&<div className="top21"><strong>{n} observations · {selected.length} selected</strong>
      <button onClick={()=>link.onSelect([],'replace')}>Clear selection</button></div>}
      {result?<DensityResults {...{menu,popup,switchLayer,view,record,data,o,fields,result,selected,run,...link}} recut={radius=>submit({...o,radius})} recompute={patch=>submit({...o,...patch})}/>:
        <p>{heat?'Uniform circles use the same units as the coordinates. Select a core distance field to vary the radius by observation.':
          'Run to inspect the clusters. Select a legend class or brush the points to update linked views.'}</p>}
    </article>
  </AnalysisFrame>;
}
