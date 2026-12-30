import type {MultivariateMoranTime} from './MultivariateMoran.tsx';
import type {LisaLayoutPreviewScene} from './LisaLayoutPreview.tsx';
import type {StudyGeometry} from './types.ts';
import type {MultivariateMoranData} from './MultivariateMoran.tsx';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, StudyData, SelectSlots, RunModel, RecordView} from './types.ts';
import {LisaSaveFields,validateLisaFields} from './LisaSaveFields.tsx';
import {usePlotText} from './locale.tsx';
import {StudySelection} from './ConnectivitySave.tsx';
import {WindowFrame} from './WindowFrame.tsx';
import React,{useEffect,useMemo,useState} from 'react';
import {VariableLists,initialMoranFields} from './MultivariateMoran.tsx';
import {Plot,style} from './Explore.tsx';
import {layout} from './ConnectivityHistogram.tsx';
import {NeighborMatchDetails} from './NeighborMatchDetails.tsx';
import {expandedColumns,periodLabel} from './periods.ts';
import {VariablePicker} from './VariablePicker.tsx';
import {matchDisplay,autoRestore,matchOperators,matchPlan,matchDefaults,lisaStyle} from './view-state.ts';
import {MapViewport as MatchViewport} from './MapViewport.tsx';
export {MatchViewport};
import {LisaLayoutPreview} from './LisaLayoutPreview.tsx';
import {captureLayout,layoutImage} from './lisa-layout.ts';
import {registerLisaMap} from './lisa-image.ts';
import {screen,matchReference,matchGroups} from './local-inference.ts';
import {useMatchHeat} from './MatchHeat.tsx';
import {useShapeLayers} from './ShapeLayers.tsx';
import {useMapBrush} from './Brush.tsx';

const sample=['ChldPvt14','EP_CROWD','EP_UNINSUR'];
const sdoh=(data: NeighborMatchData)=>sample.every(k=>Object.hasOwn(data.columns,k))&&data.keys.length===791&&data.name==='ChicagoSDOH';
export function initialMatchFields(data: NeighborMatchData,time: LegacyRecord,kind: string){
  if(sdoh(data))return sample.slice(0,kind==='localBi'?2:3);
  return initialMoranFields(data,time as MultivariateMoranTime,'moranBi');
}
export function geographic(data: NeighborMatchData){
  // The .prj of the original Chicago SDOH Shapefile is Illinois East.
  // Our lightweight GeoJSON copy stores WGS84 vertices.
  return {k:6,metric:'euclidean',epsg:sdoh(data)?3435:data.epsg||4326};
}
export function MatchKnnSettings({config,change,prefix='lisa28'}: { config: NeighborMatchConfig; change: (value: LegacyRecord) => void; prefix?: string }){
  const t=usePlotText();
  const set=(patch: LegacyRecord)=>change({...config,...patch});
  return <>
    <label>{t('Number of Neighbors')}<input id={prefix+'-k'} min={1} type="number" value={config.k||''}
      onChange={e=>set({k:+e.target.value})}/></label>
    <label>{t('Geographic Distance Metric')}<select id={prefix+'-geo'} value={config.metric} onChange={e=>set({metric:e.target.value})}>
      <option value="euclidean">{t('Euclidean')}</option><option value="mi">{t('Arc Distance (mi)')}</option><option value="km">{t('Arc Distance (km)')}</option>
    </select></label>
    {config.metric==='euclidean'&&<label>EPSG<input id={prefix+'-epsg'} min={1} type="number" value={config.epsg||''}
      onChange={e=>set({epsg:+e.target.value})}/></label>}
  </>;
}
export function NeighborMatchVariables({data,time,kind,fields,onChange,expanded=false}: {
  data: NeighborMatchData;
  time: LegacyRecord;
  kind: string;
  fields: string[];
  onChange: (v: string[]) => void;
  expanded?: boolean;
}){
  const t=usePlotText();
  if(kind==='localBi')return <>
    <VariableLists bivariate {...{data,time,fields,onChange}}/>
    <button id="lisa28-reverse" onClick={()=>onChange(fields.slice().reverse())}>{t('Swap X and Y')}</button>
  </>;
  const picker=<VariablePicker id="lisa28-fields" labelFor={(name: string)=>periodLabel(time,name)} columns={expandedColumns(Object.keys(data.columns),time)} min={kind==='gearyMulti'?2:1} {...{fields,onChange}}/>;
  if(expanded)return picker;
  return <details className="vars28" onKeyDown={e=>{if(e.key==='Escape')e.currentTarget.open=false}}
    onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))e.currentTarget.open=false}}>
    <style>{`
      .vars28{position:relative}
      .vars28 summary{cursor:pointer;border:1px solid #bdccd6;background:white;padding:6px 9px;border-radius:6px;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .vars28 .variable-picker{position:absolute;z-index:25;top:100%;left:0;background:white;border:1px solid #c4d5df;border-radius:8px;padding:10px;width:252px;box-shadow:0 6px 18px #17354d25}
      .xp-root .vars28 .vp-row{display:flex;flex-direction:row;align-items:center}
      .xp-root .vars28 input[type=checkbox]{width:14px;padding:0}
      .xp-root .vars28 .vp-list{max-height:28vh}
    `}</style>
    <summary title={fields.join(', ')}>{t('Variables')} ({fields.length}) · {fields.join(', ')||t('Choose…')}</summary>
    {picker}
  </details>;
}
export function MatchParallelCoordinates({data,result,onSelect,onPreview,onCancel,selected,probe}: {
  data:Pick<NeighborMatchData,'keys'|'columns'>;
  result: NeighborMatchResult;
  onSelect: SelectSlots;
  onPreview: SelectSlots;
  onCancel: () => void;
  selected: number[];
  probe: boolean;
}){
  const t=usePlotText();
  const options=useMemo(()=>({kind:'pcp',t,columns:data.columns,names:result.fields,labels:result.labels,standard:true,shape:'rectangle'}),[result.fields,result.labels,data.columns,t]);
  return <div className="lisa-panel"><h3>{t('Parallel Coordinate Plot')}</h3>
    <Plot {...{options,data,selected,onSelect,onPreview,onCancel,probe}}/>
  </div>;
}

import {MapWindow} from './MapWindow.tsx';

export type NeighborMatchData = MultivariateMoranData &
  StudyData & {
    epsg: number;
    fields: string[];
    textConditions: Record<string, number[]>;
    geometry: StudyGeometry[];
  };

export type NeighborMatchConfig = LegacyRecord & {
  k: number;
  metric: string;
  epsg: number;
};

export type NeighborMatchResult = LegacyRecord & {
  card: number[];
  matches: number[][];
  spatial: number[][];
  attribute: number[][];
  p: number[];
  fields: string[];
  labels: string[];
};

type NeighborMatchViewport = import('./MapViewport.tsx').MapViewportValue;

type NeighborMatchGeo = LegacyRecord & {
  centers: (number[] | null)[];
  paths: string[];
};

type NeighborMatchView = LegacyRecord & {
  legends: LegacyRecord & {cluster: NeighborMatchClusterItem[]};
  cluster: number[];
  fields: string[];
  options: LegacyRecord & {
    matchKeys: string[];
    neighborCount: number;
    metric: string;
    epsg: number;
    matchTransform: string;
    distance: string;
    matchPanel: string;
    compareField: string;
    matchOperator: string;
    matchValue: number;
    matchPermutations: number;
    bonferroni: boolean;
    threshold: number;
    seed: number;
    ranges: number;
  };
  title: string;
};

type NeighborMatchGeary = LegacyRecord & {
  p: number[];
};

type NeighborMatchDisplay = typeof matchDisplay;

type NeighborMatchClusterItem = LegacyRecord & {
  i: number;
  color: string;
  label: string;
  n: number;
};

type NeighborMatchInitialResult = LegacyRecord & {
  match: NeighborMatchResult & {k: number; gal: string};
  geary: import('./local-inference.ts').LocalFit & LegacyRecord & {
    inference: LegacyRecord & {bonferroni: number};
    local: number[];
    p: number[];
    permutations: number;
    seed: number;
    ranges: number;
  };
  tree: LegacyRecord;
};

type NeighborMatchDraft = NeighborMatchInitialResult['match'];

export const css=`
.nm-root{overflow:auto}
.nm-root .nm-form{max-width:540px;margin:auto;padding:16px;justify-content:center}
.nm-root .nm-form .variable-picker{width:100%}
.nm-root .nm-form .vp-list{max-height:29vh}
.nm-root .nm-form .vp-row{display:flex;flex-direction:row}
.nm-root .nm-form>.variable-picker~label{width:100%;justify-content:space-between}
.nm-root .nm-form .vp-row input,.nm-root input[type=checkbox]{width:auto}
.nm-root .nm-form .vp-box input[type=search]{width:100%}
.nm-root .nm-save{padding:16px;display:grid;gap:12px;margin:auto}
.nm-root .nm-save label{display:flex;gap:8px;align-items:center}
.nm-root .nm-save .xp-row{border:0;padding:0}
.nm-root .nm-save [aria-invalid=true]{border-color:#cc583c}
.nm-root .cart-tools{display:flex;gap:3px;padding:3px 7px;border-bottom:1px solid #ccd9e2;flex:none;overflow-x:auto}
.nm-root .cart-tools button{display:grid;place-items:center;padding:2px;border:1px solid transparent;background:transparent}
.nm-root .cart-tools img{width:22px;height:22px}
.nm-root .cart-tools button:nth-child(2){margin-right:8px}
.nm-root .cart-tools button[aria-pressed=true]{border-color:#52918d;background:#ddf3ef}
.nm-root .nm-canvas{display:flex;flex:1;min-width:0;min-height:0}
.nm-root .nm-body{display:flex;min-height:340px;flex:1}
.nm-root .nm-legend{min-width:125px;max-width:26%;flex-shrink:0;border-right:1px solid #b5c7d5;padding:10px;overflow:auto}
.nm-root .nm-legend button{display:block;background:transparent;font:inherit;color:inherit;border:0;padding:5px;cursor:pointer;white-space:nowrap}
.nm-root .nm-legend button:hover{background:#469c9330}
.nm-root .nm-info{min-width:0;display:flex;flex-direction:column;flex:1}
.nm-root .xp-row{flex-shrink:0}
.nm-root input{width:130px;font:inherit;color:inherit;padding:4px 6px;border:1px solid #c3d2de;border-radius:6px}
.nm-root input[type=number]{width:76px}
.nm-root .xp-row select,.nm-root .xp-row button{max-width:196px}
.nm-root .nm-primary{background:#00756e;border-color:#00756e;color:white}
.nm-root fieldset.xp-row{margin:0;border:0;border-bottom:1px solid #dbe6ed}
.nm-root .xp-row{padding-block:6px}
.nm-root button:disabled{opacity:.5}
.nm-root input.nm-seed{width:128px}
.nm-root .nm-inspect{flex-wrap:nowrap;overflow-x:auto}
.nm-root .nm-inspect>*{flex-shrink:0}
.nm-root .nm-work{display:flex;overflow-x:auto;flex:1;min-height:270px}
.nm-root .nm-side{flex:1;min-width:255px;border-right:1px solid #cfdde7;display:flex;flex-direction:column}
.nm-root h3{font-size:14px;margin:8px 14px}
.nm-root .nm-canvas>svg{min-height:210px;flex:1;width:100%}
.nm-root .nm-key{display:inline-block;vertical-align:middle;width:12px;height:12px;border-radius:3px;margin-right:5px}
.nm-root [role=alert]{color:#982c0b;background:#fff1db;padding:6px 14px}
`;
const palette=['#e6f4fa','#82c9bd','#2ba465','#14774a','#075136'];
const swatch=(n: number)=>palette[Math.min(palette.length-1,n)];
const modes=(e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>)=>e.shiftKey?'add':e.altKey?'subtract':e.metaKey||e.ctrlKey?'toggle':'replace';
export function useMatchImages(epoch: number|string,warn: (message: string) => void){
  const t=usePlotText(),current=React.useRef<import('./lisa-layout.ts').LayoutPanel|null>(null);
  const [preview,open]=useState<LisaLayoutPreviewScene | null>(null);
  async function image(copy: boolean){
    try{
      if(!current.current)throw Error('Wait for the map to finish drawing.');
      const scene=captureLayout(current.current,'matches',t);
      if(!copy){open(scene);return}
      const blob=layoutImage(scene,{width:1600,height:900},'png');
      if(window.study?.copyImage)return await window.study.copyImage(new Uint8Array(await (await blob).arrayBuffer()));
      if(!navigator.clipboard?.write||!window.ClipboardItem)throw Error(t('Clipboard unavailable. Use Save Image As.'));
      await navigator.clipboard.write([new ClipboardItem({'image/png':blob})]);
    }catch(e){warn(errorMessage(e))}
  }
  const actions=<><button data-match-copy="" onClick={()=>image(true)}>{t('Copy Image to Clipboard')}</button>
    <button data-match-export="" onClick={()=>image(false)}>{t('Save Image As…')}</button></>;
  const dialog=preview&&<LisaLayoutPreview scene={preview} close={()=>open(null)} epoch={epoch} type="matches"/>;
  return {actions,dialog,current};
}

export function MatchMap({time,viewport,result,data,geo,network,selected,onSelect,onPreview,onCancel,view,geary,overlay,shapeLayers,heat,display=matchDisplay}: {
  time: LegacyRecord;
  viewport: NeighborMatchViewport;
  result: NeighborMatchResult;
  data:{keys:string[]};
  geo: NeighborMatchGeo;
  network: 'matches'|'spatial'|'attribute';
  selected: number[];
  onSelect: SelectSlots;
  onPreview: SelectSlots;
  onCancel: () => void;
  view?: NeighborMatchView;
  geary?: NeighborMatchGeary;
  overlay?: React.ReactNode;
  shapeLayers?:React.ReactNode;
  heat?:React.ReactNode;
  display?: NeighborMatchDisplay;
}){
  const t=usePlotText();
  const {nav,base,stack,redraw,capture}=viewport;
  React.useLayoutEffect(()=>{
    const counts=new Map();
    result.card.forEach((i: number)=>counts.set(i,(counts.get(i)??0)+1));
    const entries=view?.legends.cluster??Array.from(counts,([i,n])=>({i,n,color:swatch(i),label:i?String(i):'No Match'})).sort((a,b)=>a.i-b.i);
    const panel={...capture,time,keys:data.keys,selected,result,view:{legends:{matches:entries}},t,
      appearance:{summary:{background:display.background,outlines:display.outlines}}};
    (capture.images!.current as React.RefObject<LegacyRecord|null>).current=panel;
    const remove=registerLisaMap(capture.id,'matches',panel);
    return ()=>{remove();(capture.images!.current as React.RefObject<LegacyRecord|null>).current=null};
  });
  const legend=view&&new Map<number,{label:string; color:string}>(view.legends.cluster.map((entry: NeighborMatchClusterItem)=>[entry.i,entry]));
  const brush=useMapBrush(geo.centers,{onSelect,onPreview,onCancel,shape:display.shape});
  const active=new Set(selected);
  const neighbors=new Set(display.neighbors?Array.from<number>(selected).flatMap(i=>result[network]?.[i]||[]):[]);
  function fill(i: number){
    if(display.hideMap)return 'transparent';
    if(!active.has(i)&&neighbors.has(i))return display.neighborColor;
    const color=view?legend!.get(view.cluster[i])!.color:swatch(result.card[i]);
    if(!active.has(i)||!display.selectedOpacity)return color;
    if(display.selectedOpacity===100)return display.selectedFill;
    return `color-mix(in srgb, ${display.selectedFill} ${display.selectedOpacity}%, ${color})`;
  }
  const lines=useMemo(()=>{
    if(view||overlay)return '';
    const strokes=[];
    for(let i=0;i<data.keys.length;i++){
      if(active.size&&!active.has(i))continue;
      for(const j of result[network][i])strokes.push('M'+geo.centers[i]+'L'+geo.centers[j]);
    }
    return strokes.join('');
  },[result,network,geo,selected,view,overlay]);
  return <div className="nm-side" data-match-graph={network}>
    {(overlay||view||network!=='matches')&&<h3>{t(overlay?'Geographic and attribute neighbors':view?view.title:network==='spatial'?'Geographic neighbors':'Attribute neighbors')}</h3>}
    <div className="nm-canvas" style={{background:display.background}} ref={base.canvas}>
    <svg key={redraw} {...brush.bind} {...nav.bind(brush.bind)} aria-label={t('Neighbor links')+' · '+t(network)}>
      {base.layer}
      {stack.below.map((v)=>v.artwork)}
      {!display.heatTop&&heat}
      {stack.visible!==false&&geo.paths.map((d: string,i: number)=><path key={i} d={d} data-slot={i} data-marked={active.has(i)} data-group={view?view.cluster[i]:result.card[i]}
        fillRule="evenodd" fill={fill(i)}
        stroke={active.has(i)?display.highlight:display.hideMap||!display.outlines?'none':'#809aa6'} strokeWidth={active.has(i)?1.6:.25}
        vectorEffect="non-scaling-stroke" fillOpacity={stack.opacity}
        opacity={(active.size&&!active.has(i)&&!neighbors.has(i) ? .32 : 1)*(base.opacity??1)}>
        <title>{data.keys[i]} · {view?t(legend!.get(view.cluster[i])!.label):result.card[i]+' '+t('shared')}{(!view||geary)&&' · '+t('Probability')+' '+((geary||result).p[i]?.toPrecision(5)||'—')}</title>
      </path>)}
      {stack.above.map((v)=>v.artwork)}
      {shapeLayers}
      {display.heatTop&&heat}
      {display.connections&&<path data-match-edges="" vectorEffect="non-scaling-stroke" pointerEvents="none" d={lines}
        stroke={network==='matches'?display.lineColor:'#126980'} opacity={active.size?1:.85}
        strokeWidth={({light:.35,normal:.75,strong:1.65} as Record<string, number>)[display.edgeWidth]} fill="none"/>}
      {overlay}
      {nav.mode==='select'?brush.overlay:nav.overlay}
    </svg>
    </div>
    {view&&<div className="xp-row">{view.legends.cluster.map((item: NeighborMatchClusterItem)=>
      <button key={item.i} onClick={e=>onSelect(view.cluster.flatMap((v: number,i: number)=>v===item.i?[i]:[]),
        e.shiftKey?'add':e.altKey?'subtract':e.metaKey||e.ctrlKey?'toggle':'replace')}>
        <i className="nm-key" style={{background:item.color}}/>{t(item.label)} ({item.n})
      </button>)}</div>}
    {overlay&&<small>{t('Red · both　Blue · geographic　Purple · attribute')}</small>}
  </div>;
}

export function NeighborMatch({state,data,time,kind,onClose,run,onStatistics,selected,onSelect,onPreview,onCancel,owner,epoch,view:restored,initialResult,record}: {
  state: React.ComponentProps<typeof StudySelection>['state'];
  data: NeighborMatchData;
  time: LegacyRecord;
  kind: string;
  onClose: () => void;
  run: RunModel;
  onStatistics?: (statistics: LegacyRecord | null) => void;
  selected: number[];
  onSelect: SelectSlots;
  onPreview: SelectSlots;
  onCancel: () => void;
  owner: number;
  epoch: number|string;
  view: NeighborMatchView;
  initialResult?: NeighborMatchInitialResult;
  record: RecordView;
}){
  const t=usePlotText();
  const [initial]=useState(restored);
  const saved=initial?.options;
  const [fields,choose]=useState(()=>initial?.fields??[]);
  const inputLabels=useMemo(()=>fields.map((f: string)=>periodLabel(time,f)),[fields,time]);
  const [display,setDisplay]=useState(()=>Object.fromEntries(Object.entries(matchDisplay).map(([k,v])=>[k,saved?.[k]??v])) as NeighborMatchDisplay);
  const styleOption=(key: string,label: string,color=false)=><label>
    <input data-match-style={key} disabled={key==='neighborColor'&&!display.neighbors} type={color?'color':'checkbox'} {...(color?{value:display[key as keyof NeighborMatchDisplay] as string}:{checked:display[key as keyof NeighborMatchDisplay] as boolean})}
      onChange={e=>setDisplay({...display,[key]:color?e.target.value:e.target.checked})}/>{t(label)}</label>;
  const [draft,stage]=useState<NeighborMatchDraft | null>(null);
  const [config,configure]=useState<NeighborMatchConfig>(()=>saved?{k:saved.neighborCount,metric:saved.metric,epsg:saved.epsg}:geographic(data));
  const [transform,scale]=useState(saved?.matchTransform??'standardize'),[distance,metric]=useState(saved?.distance??'euclidean');
  const [busy,wait]=useState(false),[error,warn]=useState(''),[result,set]=useState(initialResult?.match??null);
  const [mode,show]=useState(saved?.matchPanel??'cardinality');
  const graphs=mode==='graphs',compare=!graphs&&mode!=='cardinality',isGeary=mode==='gearyMulti';
  const [reference,pin]=useState(saved?.matchKeys??[]);
  const [field,selectField]=useState(saved?.compareField??fields[0]??Object.keys(data.columns)[0]);
  const [operator,setOperator]=useState(saved?.matchOperator??'eq');
  const [limit,setLimit]=useState(String(saved?.matchValue??1));
  // Web provides typed row slots. Convert before mapping to string keys.
  const snapshot=()=>pin(Array.from(selected as ArrayLike<number>,i=>data.keys[i]));
  function changeMode(next: string){
    if(next==='selection'&&selected.length&&selected.length<=1000)snapshot();
    show(next);warn('');
  }
  const [settings,showSettings]=useState(false);
  const [pending,defer]=useState(!initialResult&&saved?.matchPermutations>9999?saved.matchPermutations:0);
  const [geary,setGeary]=useState(initialResult?.geary??null),[adjust,correct]=useState(saved?.bonferroni??false);
  const [panel,open]=useState(''),[cutoff,filter]=useState(String(saved?.threshold??.001));
  const [name,rename]=useState('Neighbor Match'),[status,message]=useState('');
  const [save,renameFields]=useState<{field:string; enabled:boolean; caption:string; inputId?:string; maxLength?:number}[]>([
    {field:'card',caption:'Cardinality',inputId:'neighbor28-card',enabled:true,maxLength:64},
    {field:'cpval',caption:'Probability',inputId:'neighbor28-prob',enabled:true,maxLength:64}
  ]);
  const validation=useMemo(()=>validateLisaFields(save,data.fields??[
    ...Object.keys(data.columns),...Object.keys(data.textConditions??{})
  ]),[save,data.fields,data.columns,data.textConditions]);
  const geo=useMemo(()=>layout(data.geometry,true),[data.geometry]);
  const shapes=useShapeLayers({epoch,data,geo,run,display,setDisplay,enabled:!!result,treeResult:initialResult?.tree});
  const images=useMatchImages(epoch,warn);
  const heat=useMatchHeat({data,geo,result,display,setDisplay,shapes,swatch});
  const groups=useMemo(()=>{
    const groups=new Map();
    result?.card.forEach((count: number,i: number)=>{
      if(!groups.has(count))groups.set(count,[]);
      groups.get(count).push(i);
    });
    return [...groups.entries()].sort(([a],[b])=>a-b);
  },[result]);
  useEffect(()=>{
    onStatistics?.(result&&{fields:result.fields,k:result.k,epsg:config.epsg,
      counts:groups.map(([count,slots])=>({count,n:slots.length,p:result.p[slots[0]]}))});
  },[onStatistics,result,groups]);
  const referenceOptions=useMemo(()=>mode==='selection'?{matchKeys:reference}:mode==='field'?
    {compareField:field,matchOperator:operator,matchValue:limit===''?null:Number(limit)}:{},[mode,reference,field,operator,limit]);
  const view=useMemo(()=>{
    if(!isGeary){
      const v=matchReference(data,{matchPanel:mode,...referenceOptions});
      if(v&&mode==='field')v.title=periodLabel(time,field)+' '+matchOperators[operator as keyof typeof matchOperators]+' '+limit;
      return v;
    }
    if(!geary)return null;
    const v=screen(geary,adjust?geary.inference.bonferroni:.01);
    for(const entry of v.legends.cluster)if(entry.i>=0)entry.color=lisaStyle('gearyMulti').clusterColors[entry.i];
    return {...v,title:'Multivariate Local Geary'};
  },[mode,data,referenceOptions,geary,adjust,time]);
  const validCut=cutoff!==''&&+cutoff>=0&&+cutoff<=1;
  const ready=validCut&&(mode!=='field'||!!view)&&(mode!=='selection'||!reference.length||!!view);
  const sites=useMemo(()=>result&&matchGroups(result,+cutoff,view),[view,result,cutoff]);
  React.useLayoutEffect(()=>{
    if(!result||!sites)return;
    if(!ready){record?.(null,null);return}
    const settings={...display,neighborCount:config.k,epsg:config.epsg,metric:config.metric,distance,matchTransform:transform,
      matchPanel:mode,...referenceOptions,threshold:+cutoff,bonferroni:isGeary&&adjust,
      matchPermutations:isGeary?(geary?.permutations??pending):0,seed:geary?.seed??saved?.seed??matchDefaults.seed,
      ranges:geary?.ranges??saved?.ranges??matchDefaults.ranges};
    record?.(fields,settings,{inputLabels,members:{keys:data.keys,columns:[result.card,result.p]},counts:groups.map(([card,slots])=>({card,n:slots.length})),
      matches:sites.all.length,...(display.heatMap?{heatBandwidth:heat.bandwidth,heatUnit:display.heatUnit}:{}),...(sites.both?{both:sites.both.length,matchOnly:sites.only.length,referenceOnly:sites.reference.length,
        omittedMatches:sites.omitted.length,...(isGeary?{gearyOnly:sites.reference.length}:{})}:{} )});
  },[display,heat.bandwidth,result,config,fields,distance,transform,mode,referenceOptions,cutoff,adjust,geary,view,sites,groups,pending,ready,inputLabels]);
  React.useLayoutEffect(()=>{
    if(!result||!ready)return;
    const keys=data.keys,marked=new Set(selected);
    return registerLisaMap(epoch+'/'+owner,'neighbors',{async read({key,group,page=0,cardinality}: { key: string; group: string; page?: number; cardinality: number }){
      const meta={fields,inputLabels,k:config.k,total:keys.length,threshold:+cutoff,matchPanel:mode,gearyCutoff:(view as LegacyRecord | null)?.cutoff??null};
      if(key!==undefined){
        const slot=keys.indexOf(key);
        if(slot<0)throw Error('Unknown row key');
        const params={fields,geographic:config,distance,transform,inspect:slot};
        const {rows,slot:_,...detail}=await run({model:'weights22',options:{action:'neighborMatch',params}}) as {rows:({slot:number}&LegacyRecord)[];slot:number};
        return {...meta,key,...detail,rows:rows.map(({slot,...row}: { slot: number; [attribute: string]: unknown })=>({key:keys[slot],...row}))};
      }
      if(cardinality>config.k)throw Error('Cardinality exceeds k');
      if(group==='gearyOnly'&&!isGeary)throw Error('Use referenceOnly for this comparison');
      const source=group?(sites as Record<string, number[]>)[({matches:'all',both:'both',matchOnly:'only',referenceOnly:'reference',gearyOnly:'reference'} as Record<string, string>)[group]]:keys.map((_,i)=>i);
      if(!source)throw Error('Choose a comparison reference before reading overlap groups');
      const slots=source.filter((i: number)=>cardinality===undefined||cardinality===result.card[i]);
      const pages=Math.max(1,Math.ceil(slots.length/100));
      if(page>=pages)throw Error('Invalid result page');
      return {...meta,matches:slots.length,page,pages,rows:slots.slice(page*100,page*100+100).map((i: number)=>({
        key:keys[i],selected:marked.has(i),cardinality:result.card[i],p:result.p[i],shared:result.matches[i].map((j: number)=>keys[j]),
        ...(view?{cluster:view.cluster[i],inReference:view.cluster[i]<0?null:view.cluster[i]>0}:{}),
        ...(isGeary&&view?{local:geary!.local[i],gearyP:geary!.p[i]}:{})}))};
    }});
  },[owner,epoch,sites,selected,ready,mode,inputLabels]);
  useEffect(()=>{
    if(!initial||initialResult)return;
    if(!autoRestore(initial,data)||config.k>=data.keys.length){warn(t('Review the variables and neighbor count before running.'));return}
    submit('restore');
  },[]);
  function acceptGeary(value: LegacyRecord | null){defer(0);setGeary(value as NeighborMatchInitialResult['geary']|null)}
  function clear(){defer(0);record?.(null,null);show('cardinality');setGeary(null);set(null);warn('');open('');message('');}
  async function submit(action: string){
    if(busy)return;
    wait(true);warn('');message('');
    try{
      if(action==='fields'||action==='confirm'){
        const source=draft||result!;
        if(!validation.valid)throw Error(t('Choose distinct new field names.'));
        const outputs=save.flatMap(({field,enabled},i)=>enabled?
          [{field:field.trim(),values:i===0?source.card:source.p}]:[]);
        const resultView=draft?{kind,fields,options:{...display,neighborCount:config.k,metric:config.metric,
          epsg:config.epsg,distance,matchTransform:transform,threshold:+cutoff}}:undefined;
        await run({model:'save_lisa',keys:data.keys,fields:outputs,resultView});
      }else if(action==='weights'){
        await run({model:'weights_edit',edit:{action:'create',id:'__geoda_id',kind:'gal',name:name.trim(),params:{text:result!.gal}}});
        message(t('Saved intersection in Weights Manager')+' · '+name.trim());
      }else{
        const plan=action==='restore'?matchPlan(fields,saved):null;
        const params=plan?.match??{fields,geographic:config,distance,transform};
        const next=await run({model:'weights22',options:{action:'neighborMatch',params}}) as NeighborMatchDraft;
        if(action==='run'){
          stage(next);open('confirm');showSettings(false);return;
        }
        set(next);showSettings(false);
        if(plan?.geary&&plan.geary.permutations<=9999){
          setGeary(await run({model:'weights22',options:{action:'lisa',name:'',params:plan.geary}}) as NeighborMatchInitialResult['geary']);
        }
      }
      open('');
    }catch(e){warn(errorMessage(e))}finally{wait(false)}
  }
  return <WindowFrame as="section" className="xp-root nm-root" pageLabel={t}
    heading={result?t('Local Neighbor Match Test Map')+' ('+config.k+'-nn: '+inputLabels.join('/')+')':t('Local Neighbor Match Test Settings')}
    count={display.status?selected.length:null} onClose={onClose} locked={busy||!result||!!panel||!!shapes.dialog||!!heat.dialog||heat.pending||!!images.dialog}
    shortcuts={<>
      {result&&<label>{t("Linked map")}<select id="compare84" disabled={busy} value={compare?mode:'cardinality'} onChange={e=>changeMode(e.target.value)}>
          <option value="cardinality">{t('None')}</option>
          <option value="selection">{t('Current selection')}</option>
          <option value="field">{t('Table variable')}</option>
          <option value="gearyMulti">{t('Multivariate Local Geary')}</option>
        </select></label>}
    </>}
    actions={<>
      {result&&<button id="neighbor28-settings" aria-expanded={settings}
        title={inputLabels.join(', ')+' · '+config.k+'-NN'} onClick={()=>showSettings(!settings)}>{t('Variables & Weights')}</button>}
        <button id="neighbor28-graphs" aria-pressed={graphs&&!compare} disabled={busy}
          onClick={()=>changeMode(graphs?'cardinality':'graphs')}>{t('Connectivity Graphs')}</button>
      <hr/>
      <button id="neighbor28-save" disabled={!result||busy} onClick={()=>open(panel==='fields'?'':'fields')}>{t('Save Results…')}</button>
      <button id="neighbor28-weights" disabled={!result||busy} onClick={()=>open(panel==='weights'?'':'weights')}>{t('Save Local Match Weights…')}</button>
      {result&&styleOption('status','Show Status Bar')}
      {result&&<button data-match-save-selection="" onClick={()=>open('selection')}>{t('Save Selection…')}</button>}
      {result&&images.actions}
    </>}
    pages={{
      'Connectivity':result&&<>
        {styleOption('neighbors','Show Selection and Neighbors')}
        {styleOption('neighborColor','Change Fill Color of Neighbors',true)}
        {styleOption('connections','Show Graph')}
        <label>{t('Change Edge Thickness')}<select data-match-style="edgeWidth" value={display.edgeWidth}
          onChange={e=>setDisplay({...display,edgeWidth:e.target.value})}>
          {['Light','Normal','Strong'].map(s=><option key={s} value={s.toLowerCase()}>{t(s)}</option>)}
        </select></label>
        {styleOption('lineColor','Change Edge Color',true)}
        {styleOption('hideMap','Hide Map')}
        {styleOption('highlight','Change Outline Color of Selected',true)}
        {styleOption('selectedFill','Change Fill Color of Selected',true)}
        <label>{t('Selected fill opacity')}
          <input data-match-style="selectedOpacity" type="range" min="0" max="100" value={display.selectedOpacity}
            onChange={e=>setDisplay({...display,selectedOpacity:+e.target.value})}/>
          <output>{display.selectedOpacity}%</output>
        </label>
        <button disabled={!display.selectedOpacity} onClick={()=>setDisplay({...display,selectedOpacity:0})}>{t('Use category colors')}</button>
      </>,
      ...(result?shapes.pages:{}),
      'Heat Map':result&&heat.menu,
      'Selection Shape':result&&['Rectangle','Circle','Line'].map(s=><button key={s} aria-pressed={display.shape===s.toLowerCase()}
        onClick={()=>setDisplay({...display,shape:s.toLowerCase()})}>{t(s)}</button>),
      'Color':result&&<>
        {styleOption('outlines','Outlines Visible')}
        {styleOption('background','Background Color',true)}
      </>,
      'Select by Probability':result&&<>
        <label>{t('Probability ≤')}<input min={0} max={1} step="any" type="number" value={cutoff} onChange={e=>filter(e.target.value)}/></label>
        <button id="neighbor28-select" disabled={!validCut}
          onClick={e=>onSelect(sites!.all,modes(e))}>{t('Select')}</button>
        <small>{t('Exact probability of this overlap · No probability is reported for zero matches.')}</small>
      </>
    }}>
    <style>{style+css}</style>
    <fieldset className="xp-row xp-controls nm-form" disabled={busy||!!panel} style={draft||result&&!settings?{display:'none'}:undefined}>
      <NeighborMatchVariables expanded {...{fields,kind,data,time}} onChange={v=>{clear();choose(v)}}/>
      <label>{t('Variable Distance Function')}<select id="neighbor28-distance" value={distance} onChange={e=>{clear();metric(e.target.value)}}>
        <option value="euclidean">{t('Euclidean')}</option><option value="manhattan">{t('Manhattan')}</option>
      </select></label>
      <MatchKnnSettings config={config} change={v=>{clear();configure(v as NeighborMatchConfig)}}/>
      <label>{t('Transformation')}<select id="neighbor28-transform" value={transform} onChange={e=>{clear();scale(e.target.value)}}>
        {Object.entries({raw:'Raw',demean:'Demean',standardize:'Standardize (Z)',mad:'Standardize (MAD)',rangesd:'Range Adjust',range:'Range Standardize'})
          .map(([k,label])=><option key={k} value={k}>{t(label)}</option>)}
      </select></label>
      <button id="neighbor28-run" className="nm-primary" disabled={!fields.length||config.k<1||config.k>=data.keys.length} onClick={()=>submit(result?'refresh':'run')}>{t('Run')}</button>
      {!result&&onClose&&<button onClick={onClose}>{t('Close')}</button>}
    </fieldset>
    {pending>0&&result&&isGeary&&<div className="xp-row" role="status">{t('Review the saved permutation count, then click Multivariate Local Geary.')}</div>}
    {images.dialog}
    {heat.dialog}
    {heat.pending&&<div className="xp-row" role="status">{t('Computing…')}</div>}
    {heat.error&&<div role="alert">{heat.error}</div>}
    {shapes.dialog}
    {shapes.error&&<div role="alert">{shapes.error}</div>}
    {error&&<div role="alert">{error}</div>}{status&&<div className="xp-row" role="status">{status}</div>}
    {panel==='selection'?<StudySelection {...{state,run}} close={()=>open('')}/>:panel&&<fieldset className="nm-save" role="dialog" disabled={busy}
      aria-label={t(panel==='weights'?'Save Local Match Weights…':'Save Results: Local Neighbor Match Test')}>
      {panel!=='weights'?<>
        <strong>{t('Save Results: Local Neighbor Match Test')}</strong>
        <LisaSaveFields {...{save,t,validation}} rename={renameFields} rows={data.keys.length}/>
      </>:<label>{t('Intersection name')}<input value={name} onChange={e=>rename(e.target.value)}/></label>}
      <div className="xp-row">
        <button id="neighbor28-commit" className="nm-primary" disabled={panel==='weights'?!name.trim():!validation.valid}
          onClick={()=>submit(panel)}>{t(panel==='weights'?'Add to Weights Manager':'OK')}</button>
        {draft&&<button id="neighbor28-preview" onClick={()=>{set(draft);stage(null);open('');warn('')}}>{t('Map without saving')}</button>}
        <button id="neighbor28-close" onClick={()=>{stage(null);open('');warn('')}}>{t('Close')}</button>
      </div>
    </fieldset>}
    {result?<MatchViewport images={images} ready={shapes.ready&&!heat.pending&&!heat.error} keys={data.keys} {...{epoch,owner,geo,run,warn,selected,onSelect}}>{viewport=>
    <div className="nm-body">
      <aside className="nm-legend"><strong>{t('Cardinality')}</strong>
        {groups.map(([n,slots])=><button key={n} data-match-card={n} title={n?'p = '+result.p[slots[0]].toPrecision(4):undefined}
          onClick={e=>onSelect(slots,modes(e))}>
          <i className="nm-key" style={{background:swatch(n)}}/>{n||t('No Match')} ({slots.length})
        </button>)}
      </aside>
      <div className="nm-info">
      {mode==='selection'&&<div className="xp-row">
        <button id="pin84" disabled={busy||!selected.length||selected.length>1000} onClick={snapshot}>{t('Use current selection')} ({selected.length})</button>
        {reference.length&&!view?<span role="alert">{t('Reference rows unavailable. Choose a new selection.')}</span>:
          <small>{selected.length>1000?t('Choose up to 1,000 rows.'):reference.length?
            reference.length+' '+t('reference rows')+' · '+t('Brushing changes the selection and keeps this reference fixed.'):
            t('Select rows in any linked view, then use that selection here.')}</small>}
      </div>}
      {mode==='field'&&<fieldset className="xp-row" disabled={busy}>
        <label>{t('Variable')}<select id="match-field" value={field} onChange={e=>selectField(e.target.value)}>
          {expandedColumns(Object.keys(data.columns),time).map((f: string)=><option key={f} value={f}>{periodLabel(time,f)}</option>)}
        </select></label>
        <select aria-label={t('Comparison operator')} value={operator} onChange={e=>setOperator(e.target.value)}>
          {Object.entries<string>(matchOperators).map(([op,symbol])=><option value={op} key={op}>{symbol}</option>)}
        </select>
        <input aria-label={t('Comparison value')} type="number" step="any" value={limit} onChange={e=>setLimit(e.target.value)}/>
        {!view&&<span role="alert">{t('Choose a numeric field and value.')}</span>}
      </fieldset>}
      {graphs?<div className="nm-work">
        <MatchMap time={time} viewport={viewport} shapeLayers={shapes.overlay} heat={heat.circles} display={display} network="matches" {...{data,result,geo,selected,onSelect,onPreview,onCancel}}/>
        {['spatial','attribute'].map(network=>
          <MapWindow key={network} role={network} track={[result,geo,t,inputLabels]} model={{renderer:'neighbor',network,
            title:t(network==='spatial'?'Geographic neighbors':'Attribute neighbors')+' · '+inputLabels.join('/'),keys:data.keys,geo,result}}/>)}
      </div>:<NeighborMatchDetails time={time} viewport={viewport} shapeLayers={shapes.overlay} heat={heat.circles} display={display} key={mode} MapPanel={MatchMap} setGeary={acceptGeary} geary={isGeary?geary:null}
        {...{isGeary,saved,sites:sites! as Record<string,number[]>,view,adjust,correct,config,run,cutoff,busy,wait,warn,fields,transform,distance,data,result,geo,selected,onSelect,onPreview,onCancel}}/>}
    </div></div>}</MatchViewport>:!draft&&<div className="xp-empty">{t('Choose variables and geographic neighbors, then click Run.')}</div>}
  </WindowFrame>;
}
