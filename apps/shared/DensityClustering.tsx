import type {StudyGeometry} from './types.ts';
import type {ClusterScoresHierarchy} from './ClusterScores.tsx';
import type {ReachabilityPlotResult} from './ReachabilityPlot.tsx';
import type {BorderAssignmentResult} from './BorderAssignment.tsx';
import type {DensityHierarchyResult, DensityBranch} from './DensityHierarchy.tsx';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, StudyData, SelectSlots, RunModel, RecordView} from './types.ts';
import {DistanceHint,distanceUnits} from './DistanceHint.tsx';
import {ReportTextArea} from './TextReport.tsx';
import {densityText} from './PartitionClustering.tsx';
import {expandedColumns,periodLabel} from './periods.ts';
import {usePlotText} from './locale.tsx';
import {clusterPages} from './ClusterPages.tsx';
import {autoRestore} from './view-state.ts';
import {clusterSummary} from './clusterViews.ts';
import {AnalysisFrame} from './WindowFrame.tsx';
import React,{useState,useMemo,useEffect,useRef} from 'react';
import {scoreMap, ScoreLegend, ZoomTree} from './ClusterScores.tsx';
import {condensedTreeLayout} from './condensedTree.ts';
import {DensityHierarchy} from './DensityHierarchy.tsx';
import {BorderAssignment} from './BorderAssignment.tsx';
import {ReachabilityPlot,role as densityRole,colors as roleColor} from './ReachabilityPlot.tsx';
import {HeatMapControls,HeatCircles} from './HeatMapControls.tsx';
import {RegionFields,regionInputs,regionStyle} from './SpatialClustering.tsx';
import {Regions,swatch} from './Advanced.tsx';
import {useMapBrush} from './Brush.tsx';
import {Dendrogram,distances,transforms} from './HierarchicalClustering.tsx';

const bankFields='CAPRAT13 Z_13 LIQASS_13 NPL_13 LLP_13 INTR_13 DEPO_13 EQLN_13 SERV_13 EXPE_13'.split(' ');
const methods={heat:'Heat Map',dbscan:'DBSCAN',star:'DBSCAN*',hdbscan:'HDBSCAN'};
const palette=(i: number)=>i?swatch(i-1):'#93a6b7';
// GeoDa unique values, starting with the noise class (GdaConst.cpp).
import {clusterSwatch as classicPalette} from './clusterViews.ts';

export type DensityResult = DensityHierarchyResult &
  BorderAssignmentResult &
  ReachabilityPlotResult & {
    centers?: number[][];
    noise: number[];
    graph: {count: number};
    hierarchy: ClusterScoresHierarchy;
    counts: number[];
    widths: number[];
    metrics: {fit: number; withinSS: number; totalSS: number; sizes: number[]};
    tree: number[][];
    originalCenters: number[][];
    within: number[];
    tieOrder: string;
    tiedEdges: number;
  };
type DensityData = StudyData & {geometry: StudyGeometry[]};
type DensityOptions = ReturnType<typeof densitySettings> & {
  source: 'points' | 'fields' | 'mds';
  epsg: number | null;
  layer?: string;
  panel?: string;
  roles?: boolean;
  shape?: string;
  background?: string;
};
type DensityMapStyle = {shape?: string; background?: string};
type HeatSettings = {
  core: string;
  radius: number | null;
  group: string;
  top: boolean;
  single: boolean;
  stroke: string | null | false;
};
type DensityView = {
  options: Partial<DensityOptions> & {
    color?: string;
    show?: boolean;
    opacity?: number;
    graph?: boolean;
    single?: boolean;
    top?: boolean;
    stroke?: string;
    group?: string;
    heatRadius?: number;
  };
  fields: string[];
};
type ThresholdPreview = {key: string; value: number | null};

const clusterPalette=(r: DensityResult)=>r.tieOrder==='classic'?classicPalette:palette;
const dbColor=(i: number)=>['#afd3e5','#2085b7','#a7cf75'][i]||swatch(i-1);
const mode=(e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>)=>e.shiftKey?'add':e.ctrlKey||e.metaKey?'toggle':'replace';
const hi='#ff6313';
const labels={CL:'Cluster ID',HDB_CORE:'Core distance',HDB_PVAL:'Membership probability',HDB_OUT:'GLOSH outlier score',
  V1s:'MDS dimension 1',V2s:'MDS dimension 2',HEAT_N:'Neighbors including self'};
const fmt=(v: number)=>v==null?'—':v.toFixed(6);
const pointMap=(data: DensityData):data is DensityData & {geometry:{type:"Point";coordinates:number[]}[]}=>data.geometry?.every((g: StudyGeometry)=>g?.type==='Point');
const isBanks=(data: DensityData)=>['XKM','YKM','COORD_X','COORD_Y'].every(f=>Object.hasOwn(data.columns,f));
const isMds=(data: DensityData)=>bankFields.every(f=>Object.hasOwn(data.columns,f));
const style=regionStyle+`
.region21 [hidden]{display:none!important}
.region21 .d30-maps:has(.d30-legend):has(section[hidden]){grid-template-columns:155px minmax(0,1fr)}
.region21 .d30-maps:has(.d30-legend):has(section[hidden]) section{grid-column:2}
.region21 [data-db-tab][aria-pressed=true]{background:#006d71;color:white}
.region21 [data-db-report]{user-select:text}
.region21 .d30-method{display:flex;gap:12px}
.region21 .d30-method input{width:auto}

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
.region21 [data-condensed] [data-branch]:focus{outline:none}
.region21 [data-branch]:hover .branch-edge,.region21 [data-branch] circle.branch-edge{stroke:currentColor}
.region21 [data-branch][aria-pressed=true] .branch-edge{stroke:${hi};stroke-width:2}
.region21 [data-branch]:focus-visible .branch-edge{stroke:currentColor;stroke-width:2;stroke-dasharray:4 3}
.region21 [data-branch][aria-pressed=true]:focus-visible .branch-edge{stroke:${hi}}
.region21 .d30-maps h3{font-size:13px;color:#375470;margin:4px 0}
.region21 .d30-panel{background:white;border-radius:6px;padding:10px;margin-top:10px}
.region21 .d30-panel svg{width:100%;display:block}.region21 .d30-save label{display:grid;grid-template-columns:1fr 120px;align-items:center}
.region21 .d30-save span{display:flex;gap:6px;align-items:center}.region21 .md-tree {max-height:680px}
.region21 input[type=checkbox]{width:auto;vertical-align:middle}.region21 input[type=color]{padding:2px}
.region21 .d30-summary{font-size:14px;padding:10px 0;color:#21526c;font-variant-numeric:tabular-nums}`;

function pair(data: DensityData){
  const names=Object.keys(data.columns);
  if(isBanks(data))return ['XKM','YKM'];
  return names.includes('x')&&names.includes('y')?['x','y']:names.slice(0,2);
}
function zone(data: DensityData){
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
export function densitySettings(kind: string,data: DensityData){
  const bank=isBanks(data),heat=kind==='heat30',hdb=kind==='hdbscan30';
  const n=data.keys.length;
  return {method:heat?'heat':hdb?'hdbscan':'dbscan',source:heat&&!bank?'points' as const:'fields' as 'points'|'fields'|'mds',
    transform:heat||bank?'raw':'zscore',distance:'euclidean',radius:'' as string|number,
    minSize:Math.min(hdb||heat?10:4,n),minPts:Math.min(hdb?10:4,n),selection:'eom',allowSingle:false,
    alpha:1,legacyScores:false,...(hdb?{tieOrder:'current',mapSpace:'input'}:{}),coreField:''};
}
export function densitySpec(o: DensityOptions,fields: string[],data: DensityData){
  const {method,minPts,minSize,distance,transform,selection,alpha,allowSingle,legacyScores,coreField}=o;
  const options: Record<string, unknown>={method,distance,transform};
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

export function densityValues(r: DensityResult,mds: boolean){
  if(r.counts)return {HEAT_N:r.counts};
  const fields={CL:r.values};
  if(r.hierarchy)Object.assign(fields,{HDB_CORE:r.core,HDB_PVAL:r.hierarchy.membership,HDB_OUT:r.hierarchy.outlier});
  if(mds)Object.assign(fields,{V1s:r.points.map((v: number[])=>v[0]),V2s:r.points.map((v: number[])=>v[1])});
  return fields;
}
function Save({result:r,mds,data,run,output,onSaved,method}: {
  result: DensityResult;
  mds: boolean;
  data: DensityData;
  run: RunModel;
  output?: [string,(name:string)=>void];
  onSaved?: () => void;
  method: string;
}){
  const t=usePlotText();
  const values=densityValues(r,mds),fields=Object.keys(values);
  const [local,set]=useState(Object.fromEntries(fields.map(v=>[v,v])));
  const names: Record<string,string>=output?{...local,CL:output[0]}:local;
  const [busy,wait]=useState(false),[error,fail]=useState(''),[saved,complete]=useState('');
  const [checks,tick]=useState(fields);
  const invalid=checks.some(k=>!names[k as keyof typeof names].trim()||names[k as keyof typeof names].length>64);
  const duplicate=new Set(checks.map(k=>names[k as keyof typeof names].trim().toLowerCase())).size!==checks.length;
  const clusters=checks.includes('CL')&&!!data.geometry?.length;
  const tooMany=clusters&&r.groups.length+Number(!!r.noise.length)>64;
  const showMap=clusters&&!tooMany&&r.groups.length>0;
  async function save(){
    wait(true);fail('');
    try{
      if(new Set(checks.map(k=>names[k as keyof typeof names].trim().toLowerCase())).size!==checks.length)throw Error('Choose distinct field names.');
      const fields=checks.map(k=>({field:names[k as keyof typeof names].trim(),values:values[k as keyof typeof values]}));
      const resultView=showMap?{kind:'clusterMap',method:method==='hdbscan'?'hdbscan30':'dbscan30',
        star:method==='star',field:names.CL.trim()}:undefined;
      await run({model:'save_mds',keys:data.keys,fields,resultView});
      complete(fields.map(f=>f.field).join(', '));
      if(!resultView)onSaved?.();
    }catch(e){fail(errorMessage(e))}finally{wait(false)}
  }
  return <details className="d30-save d30-panel">
    <summary>{t('Save Results to Table')}</summary>
    {fields.map(k=><label key={k}>
      <span><input type="checkbox" checked={checks.includes(k)} onChange={e=>tick(e.target.checked?[...checks,k]:checks.filter(x=>x!==k))}/>{t(labels[k as keyof typeof labels])}</span>
      <input data-density-field={k} value={names[k as keyof typeof names]} disabled={!checks.includes(k)} onChange={e=>k==='CL'&&output?output[1](e.target.value):set({...names,[k]:e.target.value})}/>
    </label>)}
    <button data-density-save="" disabled={busy||!checks.length||invalid||duplicate} onClick={save}>{t(showMap?'Save / Show Map':'Save to Table')}</button>
    {tooMany&&<p role="status">{t('Unique Values supports up to 64 categories including noise. Only the table will be saved.')}</p>}
    {duplicate&&<p role="alert">{t('Choose distinct field names.')}</p>}
    {saved&&<p role="status">{t('Saved')} {saved}</p>}{error&&<p role="alert">{error}</p>}
  </details>;
}
function layout(points: number[][]){
  const x=points.map((p)=>p[0]),y=points.map((p)=>p[1]);
  const left=Math.min(...x),right=Math.max(...x),bottom=Math.min(...y),top=Math.max(...y);
  const scale=300/(Math.max(right-left,top-bottom)||1);
  return {xy:points.map(([a,b]: number[])=>[175+(a-(right+left)/2)*scale,175-(b-(top+bottom)/2)*scale]),scale};
}
function Points({mapStyle,data,result:r,pointColors,selected,layer,color,opacity,graph,show,settings,score,...link}: {
  mapStyle?: DensityMapStyle | null;
  data: DensityData;
  result: DensityResult;
  pointColors: string[] | null;
  selected: Set<number>;
  layer: string;
  color: string;
  opacity: number;
  graph: boolean;
  show: boolean;
  settings: HeatSettings;
  score: ReturnType<typeof scoreMap> | null;
  onSelect: SelectSlots; [attribute: string]: unknown;
}){
  const {xy,scale}=useMemo(()=>layout(r.points),[r.points]);
  const brush=useMapBrush(xy,{...link,shape:mapStyle?.shape});
  const heat=!!r.counts;
  const widths=heat?r.widths:layer!=='core'?null:settings.core?data.columns[settings.core]:
    settings.radius!=null?r.core.map(()=>settings.radius!):r.core;
  const groups=heat?data.columns[settings.group]:r.values;
  const circles=show&&widths&&<HeatCircles {...{xy,scale,widths,groups,color,palette:clusterPalette(r),opacity,options:settings}}/>;
  return <svg data-plane="" {...brush.bind} data-cluster-map={mapStyle?'':undefined}
    style={{...brush.bind.style,background:mapStyle?.background}} viewBox="0 0 350 350" aria-label={heat?'Heat Map':'Density clusters'}>
    {!settings.top&&circles}
    {graph&&r.graph&&<g stroke="#698394" strokeOpacity=".4" strokeWidth=".55" pointerEvents="none">
      {r.graph.links.map(([i,j]: number[],g: number)=><line key={g} x1={xy[i][0]} y1={xy[i][1]} x2={xy[j][0]} y2={xy[j][1]}/>)}
    </g>}
    {xy.map(([x,y]: number[],i)=>{
      const active=selected.has(i),g=groups?.[i];
      const strength=(layer==='membership'||layer==='outlier')?r.hierarchy?.[layer]?.[i]:undefined;
      return <circle key={i} data-slot={i} data-selected={active} data-cluster={g} cx={x} cy={y} r={active?3.1:heat&&!groups?1.6:g?2.5:1.9}
        opacity={active?1:(selected.size?.45:1)*(score||strength==null?1:.13+.87*strength)}
        fill={heat&&active?hi:score?score.colors[i]:heat&&!groups?'#172638':pointColors?.[i]??palette(g)} stroke={active?hi:'#fff'} strokeWidth={active?1.25:.35}
        onClick={e=>link.onSelect([i],mode(e))}>
        <title>{data.keys[i]+' · '+(heat?(groups?(g?'Cluster '+g:'Noise')+' · ':'')+r.counts[i]+' points · radius '+fmt(widths![i]):
            (g?'Cluster '+g:'Noise')+' · core '+fmt(r.core[i]))+
          (strength!=null?' · '+layer+' '+fmt(strength):'')}</title>
      </circle>;
    })}
    {settings.top&&circles}
    {brush.overlay}
  </svg>;
}
function Parallel({data,fields,result:r,selected,onSelect}: {
  data: DensityData;
  fields: string[];
  result: DensityResult;
  selected: Set<number>;
  onSelect: SelectSlots;
}){
  const cols=fields.map(f=>data.columns[f]),y=(j: number)=>14+j*19;
  const xs=cols.map(a=>{const lo=Math.min(...a),width=Math.max(...a)-lo||1;return (v: number)=>112+(v-lo)*365/width;});
  const values=r.values.map((_: unknown,i: number)=>i).sort((a: number,b: number)=>Number(selected.has(a))-Number(selected.has(b)));
  return <details className="d30-panel" open><summary>Parallel Coordinate Plot · input attributes</summary>
    <svg data-density-pcp="" viewBox={'0 0 500 '+(fields.length*19+10)}>
      {fields.map((f,j)=><g key={f}><text x={4} y={y(j)+4} fontSize={11}>{f}</text>
        <path d={'M112 '+y(j)+'H477'} stroke="#9eaebc"/></g>)}
      {values.map((i: number)=><polyline key={i} data-slot={i} points={cols.map((a,j)=>xs[j](a[i])+','+y(j)).join(' ')}
        stroke={selected.has(i)?hi:clusterPalette(r)(r.values[i])} strokeWidth={selected.has(i)?1.7:.85}
        opacity={selected.has(i)?1:selected.size?.08:.42} fill="none" style={{cursor:'pointer'}}
        onClick={e=>onSelect([i],mode(e))}><title>{data.keys[i]}</title></polyline>)}
    </svg>
  </details>;
}
function Condensed({result:r,selected,onSelect}: { result: DensityResult; selected: Set<number>; onSelect: SelectSlots }){
  const t=usePlotText();
  const {branches,parent}=r.hierarchy;
  const {width,ticks,gaps,nodes}=useMemo(()=>condensedTreeLayout(r.hierarchy),[r.hierarchy]);
  const n=parent.length;
  const colors=['#25518b','#266ba3','#167691','#169c83','#5eb369','#a9d946','#f9dd48'];
  const paint=(size: number)=>colors[Math.round((colors.length-1)*size/n)];
  const clear=()=>onSelect([],'replace');
  return <details open className="d30-panel" onKeyDown={e=>{
    if(e.key==='Escape'&&selected.size){e.stopPropagation();e.preventDefault();clear()}
  }}><summary>{t('Condensed Tree')} · λ</summary>
    <small>{t('Color and width show the number of points. Select a branch to brush its members. Ovals mark the retained clusters.')} {t('Click again to deselect.')}</small>
    <ZoomTree width={width} hasSelection={selected.size>0} onClear={clear}>
      <g fontSize="8" fill="currentColor" pointerEvents="none">
        <path d={'M44 12'+gaps.map(({from,to})=>'V'+from+'M44 '+to).join('')+'V225'} stroke="currentColor"/>
        {gaps.map(({from,to},i)=><path key={i} d={'M44 '+from+'V'+to} stroke="currentColor" strokeOpacity=".3" strokeDasharray="1 1"/>)}
        <text x={38} y={8} textAnchor="end">λ</text>
        {ticks.map(({value,y})=><text key={value} x={40} y={y+3} textAnchor="end">{Number(value.toPrecision(3))}</text>)}
        <text x={width-54} y={9}>{t('Points')}</text>
        {colors.map((c,j)=><g key={c} transform={'translate('+(width-54)+' '+(12+(colors.length-1-j)*30)+')'}>
          <rect width={9} height={30} fill={c}/><text x={12} y={17}>{Math.round(j*n/(colors.length-1))}</text>
        </g>)}
      </g>
      {nodes.map(({x,bottom,fork,junction},i)=>{
        const [a,b]=branches[i].children;
        if(b==null)return null;
        const left=nodes[a],right=nodes[b];
        const stem=junction?'':'M'+x+' '+bottom+'V'+fork;
        return <path key={i} d={stem+'M'+left.x+' '+left.top+'V'+fork+'H'+right.x+'V'+right.top}
          stroke="currentColor" pointerEvents="none" vectorEffect="non-scaling-stroke" fill="none"/>;
      })}
      {nodes.map(({x,top,bottom,bands,contour,junction,slots},i)=>{
        const b=branches[i];
        const count=slots.reduce((sum,id)=>sum+Number(selected.has(id)),0);
        const active=count>0&&count===slots.length;
        const pick=(e: Parameters<typeof mode>[0])=>{
          const action=mode(e);
          if(action==='replace'&&active&&count===selected.size)clear();
          else onSelect(slots,action);
        };
        const label=b.size+' '+t('observations')+' · C'+(i+1)+' · '+t('Stability')+' '+fmt(b.stability)+' · λ '+fmt(b.birth)+'–'+fmt(b.death);
        const w=junction?4:bands[0].width;
        return <g key={i} data-branch={i} data-retained={b.selected} role="button" tabIndex={0} aria-label={label}
          aria-pressed={count&&!active?'mixed':active} onClick={pick} onKeyDown={e=>{
            if(['Enter',' '].includes(e.key)){e.preventDefault();if(!e.repeat)pick(e)}
          }}>
          <title>{label}</title>
          {junction||w<6?<line x1={x} y1={top} x2={x} y2={bottom} stroke="transparent"
            strokeWidth={12} strokeLinecap="round" vectorEffect="non-scaling-stroke"/>:null}
          {junction?<circle cx={x} cy={top} r={2} fill={paint(b.size)} className="branch-edge" vectorEffect="non-scaling-stroke"/>:<>
            {bands.map(({from,to,size,width},j)=><rect key={j} x={x-width/2} y={from} width={width}
              height={to-from} fill={paint(size)} shapeRendering={width>1?'crispEdges':undefined} data-size={size}/>)}
            <polygon points={contour} className="branch-edge"
              fill="transparent" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
          </>}
          {count>0&&!active&&!junction&&<line x1={x-w/2} x2={x-w/2+w*count/slots.length} y1={top} y2={top}
            stroke={hi} strokeWidth={2} vectorEffect="non-scaling-stroke"/>}
          {b.selected&&<ellipse cx={x} cy={(bottom+top)/2} rx={w/2+2.5}
            ry={Math.max(4,(bottom-top)/2+2)} fill="transparent" strokeWidth={1.5}
            vectorEffect="non-scaling-stroke" stroke={clusterPalette(r)(r.values[slots[0]])}/>}
        </g>;
      })}
    </ZoomTree>
  </details>;
}

export function DensityResults({time,epoch,reports=[],output,update,menu,popup,switchLayer,view,record,data,result:r,o,fields,run,selected,onSelect,onPreview,onCancel,recut,recompute}: {
  time: LegacyRecord;
  epoch: number|string;
  reports?: string[];
  output?: [string,(name:string)=>void];
  update: (value: LegacyRecord) => void;
  menu: boolean;
  popup: (value: boolean) => void;
  switchLayer: (name: string) => void;
  view: DensityView;
  record: RecordView;
  data: DensityData;
  result: DensityResult;
  o: DensityOptions & Parameters<typeof distanceUnits>[0];
  fields: string[];
  run: RunModel;
  selected: number[];
  onSelect: SelectSlots;
  onPreview?: SelectSlots;
  onCancel?: () => void;
  recut: (radius: number) => Promise<void>;
  recompute: (patch: LegacyRecord) => Promise<void>;
}){
  const t=usePlotText();

  const labelFor=(f: string)=>periodLabel(time,f);
  const layer=o.layer??'cluster';
  const [color,tint]=useState(view?.options.color??(o.method==='heat'?'#111111':'#1262d8')),[show,setShow]=useState(view?.options.show??true);
  const [opacity,alpha]=useState(view?.options.opacity??.05),[graph,setGraph]=useState(view?.options.graph??false);
  const active=new Set<number>(selected),link={selected:active,onSelect,onPreview,onCancel};
  const heat=o.method==='heat',hdb=o.method==='hdbscan';
  const [settings,configure]=useState<HeatSettings>({single:view?.options.single??false,top:view?.options.top??false,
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
    group.forEach((value: number,i: number)=>{if(!byId.has(value))byId.set(value,[]);byId.get(value).push(i)});
    return [...byId.entries()].sort(([a],[b])=>b&&a?a-b:b-a);
  },[group]);
  const db=o.method==='dbscan'||o.method==='star';
  const panel=hdb?o.panel??'map':dbPanel(o,r,data);
  const showMap=heat||panel==='map'||panel==='all';
  const mapStyle=!heat?{shape:o.shape,background:o.background}:undefined;
  const input=db&&r.points[0].length===2&&(o.source==='points'||!data.geometry?.length||o.mapSpace==='input');
  const roles=!!o.roles;
  const roleNames=['Core','Border','Noise'];
  useEffect(()=>{
    record?.(o.source==='points'?[]:fields,{...o,...settings,
      radius:o.radius===''?'':Number(o.radius),color,show,opacity,graph,roles,
      ...(hdb?{panel,layer,coreField:settings.core,heatRadius:settings.radius}:db?{panel,mapSpace:input?'input':'geography'}:{})},
      heat?{bandwidth:o.coreField?null:r.radius,automaticBandwidth:r.bandwidth,peak:Math.max(...r.counts)}:
        {...densityStatistics(data.keys,r,hdb),distanceUnits:distanceUnits(o),reportCount:reports.length,outputs:{densityReports:reports},
          ...(time&&o.source!=='points'?{inputLabels:fields.map(labelFor)}:{})});
  },[r,o,fields,time,color,show,opacity,graph,roles,settings,layer,panel,reports]);
  const roleView=o.method==='dbscan'&&roles;
  const palette=db?dbColor:clusterPalette(r);
  const pointColors=db?r.values.map((g: number,i: number)=>roleView?roleColor[densityRole(r,i)]:dbColor(g)):
    hdb?r.values.map(palette):null;
  const cluster=(slots: number[],name: string,index: number)=><button key={name} data-density-group={index} disabled={!slots.length}
    aria-pressed={slots.length>0&&active.size===slots.length&&slots.every((i)=>active.has(i))} onClick={e=>onSelect?.(slots,mode(e))}>
    <i style={{background:db?dbColor(index):palette(index)}}/>{name} ({slots.length})</button>;
  const high=heat?Math.max(...r.counts):0;
  const slots=(fn: (group: number, index: number) => boolean)=>r.values.flatMap((g: number,i: number)=>fn(g,i)?[i]:[]);
  return <>
    {heat?<div className="d30-summary">Max-min bandwidth · <strong data-bandwidth={r.bandwidth}>{fmt(r.bandwidth)}</strong>
      {'　'}Peak neighbors · <strong data-peak={high}>{high}</strong>
      {'　'}<button data-peak-select="" onClick={e=>onSelect?.(r.counts.flatMap((v: number,i: number)=>v===high?[i]:[]),mode(e))}>Select peak</button></div>:
      <div className="d30-summary" data-density-summary={JSON.stringify(r.metrics)}>
        {r.groups.length} {t(r.groups.length===1?'cluster':'clusters')} · {r.noise.length} {t('noise')} · BSS / TSS <strong>{fmt(r.metrics.fit)}</strong>
        {hdb&&<small data-tie-order={r.tieOrder} title="Equal reachability distances may change which points leave a branch together.">
          {' · '}{t(r.tieOrder==='classic'?'Classic GeoDa':'Current GeoDa')} · {r.tiedEdges} {t('tied edges')}</small>}</div>}
    {chosen.length>0&&<div className="d30-choices">
      {chosen.map(([id,ids])=>cluster(ids,id?'C'+id:'Noise',id))}
    </div>}
    {(hdb||r.pruning)&&<div hidden={panel!=='inspect'&&panel!=='all'}><DensityHierarchy {...{data,o,result:r,palette,...link}}/></div>}
    <div hidden={!showMap}>
    {hdb&&<div className="top21"><label>{t('Display')}
      <select value={layer} data-density-layer="" onChange={e=>switchLayer(e.target.value)}>
        <option value="cluster">{t('Cluster Map')}</option><option value="membership">{t('Membership probability')}</option>
        <option value="outlier">{t('GLOSH outlier score')}</option><option value="core">{t('Heat Map')} · {settings.core|| (settings.radius!=null?'uniform bandwidth':'core distance')}</option>
      </select>
    </label>
      {eligible&&<button data-open-heat="" onClick={()=>popup(true)}>Heat Map…</button>}
      <small>{o.source==='points'?t('Projected points'):o.source==='mds'?'MDS':fields.map(labelFor).join(' × ')}
        {o.distance!=='euclidean'?' · circles use the scalar core distance':''}</small>
    </div>}
    {score&&<ScoreLegend {...{score,selected:active,onSelect,mode}}/>}
    {(heat||layer==='core')&&<div className="top21">
      <label><input type="checkbox" checked={show} onChange={e=>setShow(e.target.checked)}/> {t('Display Heat Map')}</label>
      {heat&&(!group||settings.single)&&<label>{t('Change Fill Color')}<input type="color" value={color} onChange={e=>tint(e.target.value)}/></label>}
      <label>{t('Change Transparency')} · {(1-opacity).toFixed(2)}<input type="range" step=".01" min="0" max="1" value={1-opacity} onChange={e=>alpha(1-Number(e.target.value))}/></label>
    </div>}
    {r.graph&&(!db||input&&panel==='map')&&<label><input type="checkbox" checked={graph} onChange={e=>setGraph(e.target.checked)}/>
      {t('Connectivity graph')} · {r.graph.count} {t('edges')}{r.graph.count>5000?t(' (first 5,000 displayed)'):''}</label>}
    {heat&&<div className="top21">
      <button data-open-heat="" onClick={()=>popup(true)}>Heat Map…</button>
      <small>{o.source==='points'?t('Projected points'):o.source==='mds'?'MDS':fields.map(labelFor).join(' × ')}
        {o.coreField?' · '+o.coreField:''}{group?' · '+settings.group:''}
      </small>
    </div>}
    {menu&&<HeatMapControls {...{data,heat,recompute,layer,opacity,alpha,show,setShow,color,
      coreField:heat?o.coreField:settings.core,uniform:heat?r.radius:settings.radius??r.bandwidth,clustered:!heat||!!group}}
      activate={()=>switchLayer('core')} onClose={()=>popup(false)} setColor={tint} update={patch=>configure(prev=>({...prev,...patch}))} style={settings}/>}
    <div className="d30-maps" onContextMenu={heat||layer==='core'?e=>{e.preventDefault();e.stopPropagation();popup(true)}:undefined}>
      {hdb&&<div className="d30-legend d30-choices" aria-label="HDBSCAN Cluster Map legend">
        <strong>HDBSCAN · {r.groups.length} {t('clusters')}</strong>
        {cluster(r.noise,t('Not Clustered'),0)}
        {r.groups.map((slots: number[],i: number)=>cluster(slots,String(i+1),i+1))}
      </div>}
      {db&&<div className="d30-legend d30-choices" aria-label="DBScan Cluster Map legend">
        <strong>{methods[o.method as keyof typeof methods]} · {t('Cluster Map')} ({r.groups.length})</strong>
        {o.method==='dbscan'&&<select aria-label="Display clusters or roles" value={roleView?'role':'cluster'} data-db-display="" onChange={e=>update({roles:e.target.value==='role'})}>
          <option value="cluster">{t('Unique Values · Cluster ID')}</option>
          <option value="role">{t('Core, Border and Noise')}</option>
        </select>}
        {roleView?roleNames.map(name=>{
          const fill=roleColor[name as keyof typeof roleColor];
          const ids=slots((g: unknown,i: number)=>densityRole(r,i)===name);
          return <button key={name} data-density-role={name} disabled={!ids.length} onClick={e=>onSelect?.(ids,mode(e))}>
            <i style={{background:fill}}/>{t(name)} ({ids.length})</button>;
        }):<>{cluster(r.noise,t('Not Clustered'),0)}{r.groups.map((ids: number[],i: number)=>cluster(ids,String(i+1),i+1))}</>}
      </div>}
      {!geographic&&r.points[0].length===2&&<section hidden={db&&!input}><h3>{score?t(score.name):group?'Cluster Map':heat?'Heat Map':o.source==='mds'?'MDS · V1s × V2s':hdb?t('Cluster Map · input coordinates'):t('Clustering coordinates')}</h3>
        <Points mapStyle={input||hdb&&!geographic?mapStyle||undefined:undefined} {...{data,result:r,pointColors,layer,color,opacity,graph,show,settings,score,...link}}/></section>}
      {!heat&&(!coordinates||geographic)&&(o.source==='mds'||o.source==='fields')&&<section hidden={input}><h3>{t(hdb?'Geographic locations':'Cluster Map')}</h3>
        <Regions mapStyle={!input?mapStyle:undefined} {...{data,values:score?.values??r.values,pointColors:score?.colors??pointColors,mode,...link}}/></section>}
    </div>
    </div>
    {db&&<div hidden={panel!=='inspect'}>
    {r.borders&&<BorderAssignment colorForCluster={dbColor} key={r.groups.length} {...{data,o,result:r,mode,...link}}/>}
    {r.inspection&&<ReachabilityPlot {...{data,o,result:r,...link}}/>}
    </div>}
    {o.source==='mds'&&showMap&&<Parallel {...{fields,result:r,data,selected:active,onSelect}}/>}
    <div hidden={panel!=='tree'&&panel!=='all'}>
    {r.tree?.length>0&&<details className="d30-panel" open><summary>{t('Mutual reachability')} · {r.tree.length} {t('merges')}</summary>
      <Dendrogram {...link} result={{n:r.values.length,merges:r.tree,labels:r.values,k:r.groups.length}}
        keys={data.keys} dot={palette} highlight={hi} mode={mode}
        distanceCut={o.method==='star'?r.radius:undefined} onDistance={recut}/>
    </details>}
    </div>
    {hdb&&<div hidden={panel!=='all'&&panel!=='condensed'}><Condensed result={r} selected={active} onSelect={onSelect}/></div>}
    {!heat&&<details data-db-report="" hidden={panel!=='all'&&panel!=='summary'} open={panel==='summary'} className="d30-panel">
      <summary>{t('Summary · cluster centers and within-cluster sum of squares')}</summary>
      {hdb&&<p>HDBSCAN · {t('Min Cluster Size')} {o.minSize} · {t('Min Points')} {o.minPts} · {t(transforms[o.transform as keyof typeof transforms])} · {t(distances[o.distance as keyof typeof distances])}</p>}
      {db&&<p>{methods[o.method as keyof typeof methods]} · ε {fmt(r.radius)} · {t('Min Points')} {o.minPts} · {t(transforms[o.transform as keyof typeof transforms])} · {t(distances[o.distance as keyof typeof distances])}</p>}
      <DistanceHint t={t} input={o} zero={db&&r.radius===0}/>
      <p>{t('Noise excluded')} · {t('Within SS')} {fmt(r.metrics.withinSS)} · {t('Total SS')} {fmt(r.metrics.totalSS)} · BSS / TSS {fmt(r.metrics.fit)}</p>
      <strong>{t('Cluster centers · original units')}</strong>
      <div style={{overflow:'auto'}}><table><thead><tr><th>{t('Cluster')}</th><th>N</th>
        {(o.source==='mds'?['V1s','V2s']:o.source==='points'?['X','Y']:fields).map((c: string)=><th key={c}>{o.source==='fields'?labelFor(c):c}</th>)}<th>{t('Within SS')}</th>
      </tr></thead><tbody>{r.originalCenters.map((row: number[],i: number)=><tr key={i}><td>{i+1}</td><td>{r.groups[i].length}</td>
        {row.map((v: number,j)=><td key={j}>{fmt(v)}</td>)}<td>{fmt(r.within[i])}</td></tr>)}</tbody></table></div>
      <details data-density-text="">
        <summary>{t('Report history')} ({reports.length}) · {t('Latest report first')}</summary>
        <ReportTextArea title={t('Cluster summary')} name={o.method+'-summary'} text={reports.join('\n------\n')} epoch={epoch} height={310}/>
      </details>
    </details>}
    {!heat&&!r.groups.length&&<p role="status">{t('No clusters found. Adjust the parameters and run again.')}</p>}
    <Save method={o.method} key={db?r.radius:undefined} output={!heat?output:undefined} onSaved={!heat?()=>update({panel:'map'}):undefined} {...{data,run,result:r,mds:o.source==='mds'}}/>
  </>;
}

function dbPanel(o: DensityOptions,r: DensityResult | null,data: DensityData){
  if(o.panel==='summary'||o.panel==='inspect'&&(r?.inspection||r?.borders||r?.pruning))return o.panel;
  if(o.method==='star'&&o.panel!=='map'&&r?.tree?.length)return 'tree';
  return data.geometry?.length||r?.points[0].length===2?'map':'summary';
}
function densityStatistics(keys: string[],r: DensityResult,hdb: boolean){
  const stats={...clusterSummary(keys,r.values,r.groups.map((ids: number[])=>ids.length),r.noise.length,hdb?r:null),
    originalCenters:r.originalCenters,groupSS:r.within,withinSS:r.metrics.withinSS,totalSS:r.metrics.totalSS};
  if(hdb)return {...stats,retained:r.hierarchy.branches.filter((b: DensityBranch)=>b.selected).map((b: DensityBranch)=>b.id),
    branches:keys.length<=1000?r.hierarchy.branches.map(({id,parent,birth,death,stability,size,selected})=>({id,parent,birth,death,stability,size,selected})):undefined,
    scoreBreaks:r.hierarchy.scoreBreaks,tieOrder:r.tieOrder,tiedEdges:r.tiedEdges,fit:r.metrics.fit};
  const roles=r.values.map((_: unknown,i: number)=>densityRole(r,i));
  if(stats.members)Object.assign(stats.members,{roles,core:r.core});
  return {...stats,radius:r.radius,bandwidth:r.bandwidth,fit:r.metrics.fit,centers:r.centers,
    core:roles.filter((v: string)=>v==='Core').length,border:roles.filter((v: string)=>v==='Border').length};
}

// Only preview a draft. Serialize requests with Run on the same desktop study.
function useThreshold(db: boolean,o: DensityOptions,fields: string[],data: DensityData,run: RunModel,editing: boolean){
  const [preview,setPreview]=useState<ThresholdPreview | null>(null);
  const pending=useRef<Promise<number|null>>(null);
  const automatic=db&&editing&&o.radius===''&&(o.source==='points'||fields.length);
  const key=automatic?JSON.stringify([o.source,o.epsg,o.transform,o.distance,fields]):null;
  useEffect(()=>{
    if(!key)return;
    let ignore=false;
    const timer=setTimeout(async()=>{
      await pending.current;
      if(ignore)return;
      const request=async()=>{
        const spec=densitySpec({...o,minPts:1,minSize:2},fields,data);
        spec.options.thresholdOnly=true;
        return (await run(spec)).bandwidth as number;
      };
      pending.current=request().catch(()=>null);
      const value=await pending.current;
      if(!ignore)setPreview({key,value});
    },200);
    return ()=>{ignore=true;clearTimeout(timer)};
  },[key]);
  return [key&&preview?.key===key?preview.value:undefined,pending] as const;
}

export function DensityClustering({time,epoch,view,record,initialFit,kind,data,run,onClose,selected,...link}: {
  time: LegacyRecord;
  epoch: number|string;
  view: DensityView;
  record: RecordView;
  initialFit?: LegacyRecord;
  kind: string;
  data: DensityData;
  run: RunModel;
  onClose: () => void;
  selected: number[];
  onSelect: SelectSlots; [attribute: string]: unknown;
}){
  const heat=kind==='heat30',hdb=kind==='hdbscan30',bank=isBanks(data),cols=expandedColumns(Object.keys(data.columns),time),n=data.keys.length;
  const labelFor=(f: string)=>periodLabel(time,f);
  const t=usePlotText(),article=useRef<HTMLElement>(null),output=useState('CL');
  const db=!heat&&!hdb;
  const [menu,popup]=useState(false);
  const projected=useMemo(()=>zone(data),[data.geometry]);
  const xy=['X','Y'].every(k=>Object.hasOwn(data.columns,k));
  const [o,set]=useState<DensityOptions>(()=>({...densitySettings(kind,data),epsg:projected,...view?.options}));
  const [fields,choose]=useState(()=>view?.fields.length?view.fields:heat&&bank?['COORD_X','COORD_Y']:heat||bank?pair(data):[]);
  // Retain only the ten newest text snapshots, never the pairwise graphs.
  const [reports,setReports]=useState<string[]>([]);
  function accept(r: DensityResult,next: DensityOptions){
    if(!heat){
      const labels=next.source==='mds'?['V1s','V2s']:next.source==='points'?['X','Y']:fields.map(labelFor);
      const text=densityText(data.name,methods[next.method as keyof typeof methods],next,labels,r,t);
      setReports(previous=>[text,...previous.slice(0,9)]);
    }
    set(next);
    show(r);
  }
  const [result,show]=useState<DensityResult | null>(null),[error,fail]=useState(''),[busy,wait]=useState(false);
  const [suggestion,pending]=useThreshold(db,o,fields,data,run,!busy&&!result);
  const suggested=result?.bandwidth??suggestion;
  const switchLayer=(layer: string)=>set(previous=>({...previous,layer,panel:'map',...(layer==='core'?{mapSpace:'input'}:{})}));
  const patch=(p: Partial<DensityOptions>)=>{if(result&&!heat)record?.(null,null);show(null);fail('');set({...o,...p});};
  const {select,numeric}=regionInputs(o,(p: Partial<DensityOptions>)=>{
    if(db&&p.minPts!=null&&o.method==='dbscan')p.minSize=Math.max(2,p.minPts);
    patch(p.source?{...p,radius:''}:p);if(p.source==='mds'&&isMds(data))choose(bankFields);
  },t);
  function preset(p: LegacyRecord,chosen=pair(data)){choose(chosen);patch({...densitySettings(kind,data),epsg:projected,...p});}
  async function submit(next: DensityOptions){
    if(busy)return;
    wait(true);fail('');
    try{
      if(pending.current)await pending.current;
      const r=await run(densitySpec(next,fields,data)) as DensityResult;accept(r,next);
    }catch(err){fail(errorMessage(err))}finally{wait(false)}
  }
  useEffect(()=>{
    if(!view)return;
    if(initialFit)accept(initialFit as DensityResult,o);
    else if(autoRestore(view,data))submit(o);
    else fail(t('Review the restored fields and press Run to recompute.'));
  },[]);
  const check=(key: 'allowSingle'|'legacyScores',text: string)=><label><input type="checkbox" checked={o[key]} onChange={e=>patch({[key]:e.target.checked})}/> {t(text)}</label>;
  const panel=hdb?o.panel??'map':dbPanel(o,result,data);
  const update=(p: Partial<DensityOptions>)=>set(prev=>({...prev,...p}));
  const hasMap=result&&(data.geometry?.length||result.points[0].length===2);
  const switchPanel=(panel: string)=>{update({panel});article.current!.scrollTop=0};
  const tabs=hdb?{tree:'Dendrogram',condensed:'Condensed Tree',summary:'Summary',map:'Cluster Map',inspect:'Inspect'}:{...(o.method==='star'&&result?.tree?.length?{tree:'Dendrogram'}:{}),summary:'Summary',...(hasMap?{map:'Cluster Map'}:{}),
    ...(result?.inspection||result?.pruning||result?.borders?{inspect:'Inspect'}:{})};
  const styleOptions={shape:o.shape,background:o.background};
  const score=hdb&&result?scoreMap(result.hierarchy,o.layer):null;
  const pages=hdb&&result&&hasMap&&panel==='map'&&o.layer!=='core'?clusterPages({t,report:article,style:styleOptions,update,epoch,fail,
    title:'HDBSCAN · '+(score?t(score.name):data.name),legend:score?score.bins.map(b=>({label:'≤ '+Number(b.max.toPrecision(4)),color:b.color,count:b.slots.length})):
      [result.noise,...result.groups].map((ids,i)=>({label:i?String(i):t('Not Clustered'),color:clusterPalette(result)(i),count:ids.length}))}):
    db&&result&&panel==='map'&&hasMap?clusterPages({t,report:article,style:styleOptions,update,epoch,fail,
    title:methods[o.method as keyof typeof methods]+' · '+data.name,fit:{sizes:[result.noise.length,...result.groups.map((g: number[])=>g.length)]},
    colors:i=>dbColor(i-1),legend:o.roles&&o.method==='dbscan'?['Core','Border','Noise'].map(name=>({
      label:t(name),color:roleColor[name as keyof typeof roleColor],count:result.values.filter((_: unknown,i: number)=>densityRole(result,i)===name).length
    })):[result.noise,...result.groups].map((ids,i)=>({label:i?String(i):t('Not Clustered'),color:dbColor(i),count:ids.length}))}):{};
  function summary(action: string){
    const el=article.current!.querySelector('[data-db-report]')!;
    if(action==='all')return window.getSelection()?.selectAllChildren(el);
    if(action==='copy'){
      const selection=window.getSelection();
      const text=selection&&el.contains(selection.anchorNode)&&selection.toString()||reports.join('\n------\n');
      return navigator.clipboard.writeText(text).catch(e=>fail(e.message));
    }
    el.querySelector<HTMLDialogElement>('[data-density-text]')!.open=true;
    el.querySelector<HTMLElement>('[data-save-report]')?.click();
  }
  function showSave(){
    const save=article.current!.querySelector('.d30-save')!;
    (save as HTMLDialogElement).open=true;
    save.scrollIntoView({block:'nearest'});
    save.querySelector('input')?.focus();
  }
  return <AnalysisFrame keepSettings={!heat} pageLabel={t} pages={pages}
    shortcuts={!heat&&result&&<>{Object.entries(tabs).map(([key,label])=>
      <button key={key} data-db-tab={db?key:undefined} data-hdb-panel={hdb?key:undefined}
        aria-pressed={panel===key} onClick={()=>switchPanel(key)}>{t(label)}</button>)}
      {!heat&&<button data-hdb-save={hdb?'':undefined} data-db-save={db?'':undefined} onClick={showSave}>
        {t(db?'Save / Show Map':'Save')}…</button>}</>}
    heading={heat?'Heat Map':hdb?'HDBSCAN':methods[o.method as keyof typeof methods]} result={result} settingsLabel={heat?'Bandwidth':'Parameters'} rows={data.keys.length}
    actions={<>
      {!heat&&panel==='summary'&&Object.entries({save:'Save',copy:'Copy',all:'Select All'}).map(([k,label])=>
        <button key={k} data-summary-action={k} onClick={()=>summary(k)}>{t(label)}</button>)}
      {db&&o.source==='fields'&&data.geometry?.length>0&&result?.points[0].length===2&&<button data-density-space=""
        onClick={()=>update({mapSpace:o.mapSpace==='input'?'geography':'input',panel:'map'})}>
        {t(o.mapSpace==='input'?'Show Geographic Locations':'Show Input Coordinates')}</button>}
      {hdb&&<label><input type="checkbox" data-classic-edges="" checked={o.tieOrder==='classic'}
        onChange={e=>submit({...o,tieOrder:e.target.checked?'classic':'current'})}/>{t('Classic GeoDa tie order')}</label>}
      {hdb&&o.source==='fields'&&result?.points[0].length===2&&<button type="button" data-density-space=""
        onClick={()=>set({...o,panel:'map',mapSpace:o.mapSpace==='geography'?'input':'geography',
          ...(o.layer==='core'?{layer:'cluster'}:{})})}>
        {t(o.mapSpace==='geography'?'Show Input Coordinates':'Show Geographic Locations')}</button>}
      {(heat||hdb&&result?.points[0].length===2)&&<button data-heat-options="" onClick={()=>{if(hdb)update({panel:'map'});popup(true)}}>{t('Heat Map')}…</button>}
      <button onClick={showSave}>{t('Save Results to Table')}…</button>
    </>}
    {...{busy,error,onClose,selected}} onSelect={link.onSelect} className="region21"><style>{style}</style>
    <form onSubmit={e=>{e.preventDefault();submit(o);}}><h2>{t(heat?'Heat Map Bandwidth Setup':hdb?'HDBSCAN Clustering Settings':'DBScan Clustering Settings')}</h2>
      <fieldset disabled={busy}>
        {db&&<div className="d30-method" role="radiogroup" aria-label={t('Method')}>
          {['dbscan','star'].map(method=><label key={method}><input type="radio" data-db-method={method} checked={o.method===method}
            onChange={()=>patch({method,panel:method==='star'?'tree':'map',roles:false,minSize:Math.max(2,o.minPts)})}/>{methods[method as keyof typeof methods]}</label>)}
        </div>}
        {select('source','Input Variables',{fields:'Table variables',...(projected?{points:'Point coordinates · EPSG '+(o.epsg??projected)}:{}),...(hdb?{mds:'MDS · SMACOF (Euclidean)'}:{})})}
        {o.source==='points'&&<>
          {select('epsg','Projection',{...(projected!=null&&projected!==3857?{[projected]:'WGS 84 / UTM · '+projected}:{}),3857:'Web Mercator · 3857'})}
          {o.epsg===3857&&<small>{t('Web Mercator uses projected metres. Distortion increases with latitude. Use local X/Y fields for ground distances.')}</small>}
        </>}
        {o.source!=='points'&&<RegionFields labelFor={labelFor} key={o.source} min={o.source==='mds'?2:1} columns={cols} fields={fields} change={v=>{choose(v);patch({radius:''});}}/>}
        {hdb&&<DistanceHint t={t} input={o} zero={false}/>}
        {o.source==='mds'&&<small>{t('Standardize the attributes, then fit two dimensions. Transformation below applies to the scores.')}</small>}
        {!heat&&<>
          {select('transform','Transformation',transforms)}{select('distance','Distance Function',distances)}
          {hdb&&numeric('minSize','Min Cluster Size',2,n)}
          {numeric('minPts','Min Points',1,n)}
          {o.method==='dbscan'?<label>{t('Min Cluster Size')}<input type="number" disabled value={o.minPts}/></label>:!hdb&&numeric('minSize','Min Cluster Size',2,n)}
        </>}
        {heat&&select('coreField','Specify Core Distance',{'':'Uniform bandwidth',...Object.fromEntries(cols.map(c=>[c,c]))})}
        {!hdb&&!o.coreField&&<label>{t(heat?'Bandwidth':'Distance Threshold (epsilon)')}
          <input type="number" data-radius="" min="0" step="any" value={o.radius} placeholder={suggested!=null?fmt(suggested):t("Auto · max-min")} onChange={e=>patch({radius:e.target.value})}/>
          <small>{t('Leave empty for max-min distance')}{suggested!=null&&<> · <output data-suggestion={suggested}>{fmt(suggested)}</output></>}</small>
          <DistanceHint t={t} input={o} zero={db&&(o.radius===''?suggested===0:Number(o.radius)===0)}/>
          {suggestion===null&&<small role="status">{t('Distance suggestion unavailable. Run to check the inputs.')}</small>}
        </label>}
        {db&&o.radius!==''&&<button type="button" data-auto-radius="" onClick={()=>patch({radius:''})}>{t('Restore automatic distance')}</button>}
        {hdb&&<>
          <details><summary>{t('Advanced Options')}</summary>
          {select('selection','Cluster Selection Method',{eom:'Excess of Mass',leaf:'Leaf'})}
          {numeric('alpha','Alpha',.0001,100,'any')}
          {check('allowSingle','Allow Single Cluster')}
          </details>
          <details open={o.tieOrder==='classic'||o.legacyScores}>
            <summary>{t('Compatibility')}</summary>
            {select('tieOrder','Equal-distance edges',{current:'Current GeoDa',classic:'Classic GeoDa (macOS)'})}
            <small>{t('Classic follows the older macOS order for edges of equal length. This can change cluster membership.')}</small>
            {check('legacyScores','GeoDa legacy scores')}
          <small>{t('Legacy scoring uses zero for the last branch’s maximum density. This may change membership probabilities and outlier scores.')}</small>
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
           hdb?<><button type="button" data-density-preset="book" onClick={()=>preset({tieOrder:'classic'},['XKM','YKM'])}>{t('Fig. 20.18 · Classic GeoDa')}</button>
            <button type="button" data-density-preset="banks" onClick={()=>preset({})}>XKM × YKM · 10 / 10</button>
            <button type="button" data-density-preset="meters" onClick={()=>preset({},['COORD_X','COORD_Y'])}>COORD_X × COORD_Y · 10 / 10 · m</button>
            {isMds(data)&&<button type="button" data-density-preset="mds" onClick={()=>preset({source:'mds',minSize:7,minPts:7},bankFields)}>MDS · 7 / 7</button>}</>:
           ([['dbscan','',4],['dbscan',50,10],['dbscan',50,8],['star',50,10],['star',73,10]] as const).map(([method,radius,minPts])=>
             <button key={method+radius+'-'+minPts} type="button" data-density-preset={method+radius+'-'+minPts}
                onClick={()=>preset({method,radius,minPts,minSize:minPts})}>{methods[method]} · {radius===''?t('Auto · max-min'):radius+' km'} · {minPts}</button>)}
        </div>}
        {!heat&&<label>{t('Save Cluster in Field')}<input data-db-output="" maxLength={64} value={output[0]} onChange={e=>output[1](e.target.value)}/></label>}
        <div className="top21"><button type="submit" disabled={o.source!=='points'&&fields.length<(o.source==='mds'?2:1)}>{t(busy?'Computing…':'Run')}</button>
          <button type="button" onClick={onClose}>{t('Close')}</button></div>
      </fieldset>
      {error&&<p role="alert">{error}</p>}
    </form>
    <article ref={article}>{!result&&<div className="top21"><strong>{n} {t('observations')} · {selected.length} {t('selected')}</strong>
      <button onClick={()=>link.onSelect([],'replace')}>{t('Clear Selection')}</button></div>}
      {result?<DensityResults {...{time,epoch,reports,output,update,menu,popup,switchLayer,view,record,data,o,fields,result,selected,run,...link}} onSelect={link.onSelect} recut={(radius: number)=>submit({...o,radius})} recompute={(patch: LegacyRecord)=>submit({...o,...patch})}/>:
        <p>{heat?'Uniform circles use the same units as the coordinates. Select a core distance field to vary the radius by observation.':
          t('Run to inspect the clusters. Select a legend class or brush the points to update linked views.')}</p>}
    </article>
  </AnalysisFrame>;
}
