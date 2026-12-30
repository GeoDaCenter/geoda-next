import type {PlotExport} from './CanvasImage.tsx';
import type {LisaLayoutPreviewScene} from './LisaLayoutPreview.tsx';
import type {ConnectivitySaveState} from './ConnectivitySave.tsx';
import type {StudyGeometry} from './types.ts';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, StudyData, SelectSlots, RunModel, RecordView} from './types.ts';
import {groupOf,periodLabel,parallelPeriods,plotPeriods,periodLimits} from './periods.ts';
import {LisaLayoutPreview} from './LisaLayoutPreview.tsx';
import {canvasLayout} from './CanvasImage.tsx';
import {plotDimensions} from './ImageDimensions.tsx';
import {bitmap} from './map-image.ts';
import {layoutImage} from './lisa-layout.ts';
import {StudySelection} from './ConnectivitySave.tsx';
import {ConditionalSettings,conditionalSummary} from './ConditionalSettings.tsx';
import {usePlotText} from './locale.tsx';
import {BubbleSettings,categoryCodes,legendSpec,formattedLabel,legendPng} from './BubbleSettings.tsx';
import {PrecisionDialog,usePlotPng,plotImage} from './PlotSettings.tsx';
import {palette,coloredClasses} from './map-palette.ts';
import {ink as contrast} from './MapLegend.tsx';
import {useDark,paper} from './Appearance.tsx';
import {WindowFrame} from './WindowFrame.tsx';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Plot,style} from './Explore.tsx';
import {LegendDock} from './LegendDock.tsx';
import {ConditionalMap,conditionalPaths} from './ConditionalMap.tsx';
import {useCube} from './useCube.tsx';
import {ParallelCoordinatesVariables} from './ParallelCoordinatesVariables.tsx';
import {LowessSettings} from './LowessSettings.tsx';
import {ChartVariables} from './ChartVariables.tsx';
import {bubbleAxes,bubbleOrigin,cubeLinks,shortLabel} from './multivariate-scenes.ts';
import {Explore as titles} from './commands.json';
import facets from './conditional.json';
import themes from './category-labels.json';
import {pcpLimit,axisRange,autoRestore,canRestoreFields,conditionalRoles,conditionalFields,conditionalNames} from './view-state.ts';
import {multiRequest,customBreaks,conditionalRequest} from './plot-options.ts';
import {ClassBreakControls,OutlierControls} from './PlotOptions.tsx';

type MultivariatePlotsData = StudyData & {
  x: string;
  y: string;
  textConditions: Record<string, number[]>;
  geometry: StudyGeometry[];
  fields: string[];
};

type MultivariatePlotsProfileItem = LegacyRecord & {
  title: string;
};

type MultivariatePlotsTime = LegacyRecord & {
  index: number;
  labels: string[];
};

type MultivariatePlotsDrag = LegacyRecord & {
  el: HTMLButtonElement;
  others: number[];
  id: number;
  moving?: boolean;
  y: number;
  to: number;
  from: number;
};

export type MultivariatePlotsResult = import('./ConditionalSettings.tsx').ConditionalSettingsResult & {
  color: MultivariatePlotsColor;
  pairs: {slots: number[]; distance: number; dimensions: number; grid: number}[];
  radii: number[];
  scales: ([number,number]|null)[];
  neighbors: number[][];
  n: number;
  bounds: [number,number][];
  axes: import('./plot-options.ts').Axis[];
  mean: number;
  sd: number;
};

type MultivariatePlotsLegendItem = LegacyRecord & {
  ranks: LegacyRecord & {min: number; max: number};
  color: string;
  label: string;
  count: number;
};

type MultivariatePlotsColor = LegacyRecord & {
  theme: {legend: MultivariatePlotsLegendItem[]; field: string; method: string};
  classes: number[];
};

type MultivariatePlotsSpec = ReturnType<typeof legendSpec>;

type MultivariatePlotsFit = LegacyRecord & {
  slope: LegacyRecord & {p: number; value: number};
};

type MultivariatePlotsBox = Record<string, number>;

type MultivariatePlotsView = LegacyRecord & {
  options: LegacyRecord & {
    colorCuts: number[];
    hCuts: number[];
    vCuts: number[];
    syncFields: boolean[];
    theme: string;
    colorField: string;
    facet: string;
    axisPage: number;
    standard: boolean;
    hinge: number;
    showStats: boolean;
    showAxes: boolean;
    digits: number;
    intervals: number;
    regression: boolean;
    smoother: {span: number; iterations: number; delta: number};
    k: number;
    hm: string;
    vm: string;
    hk: number;
    vk: number;
    legendWidth: number;
    legendPosition: number[];
    legendFixed: boolean;
    line: string;
    slopes: boolean;
    boundary: boolean;
    displayFixed: boolean;
    axisDigits: number;
    axisFixed: boolean;
    origin: boolean;
    background: string;
    outlines: boolean;
    legendBackground: string;
    scientific: boolean;
    displayDigits: number;
    scale: number;
    opacity: number;
    shape: string;
    point: string;
    status: boolean;
    timeScaleX: boolean;
    timeScaleY: boolean;
  };
  fields: string[];
  kind: string;
};

type MultivariatePlotsColorCuts = LegacyRecord & {
  breaks: number[];
};

type MultivariatePlotsHCuts = LegacyRecord & {
  breaks: number[];
};

type MultivariatePlotsVCuts = LegacyRecord & {
  breaks: number[];
};

type MultivariatePlotsAnswer = {request: MultivariatePlotsRequest} & (
  | {result: MultivariatePlotsResult; error?: never}
  | {error: string; result?: never}
);

type MultivariatePlotsPeriods = LegacyRecord & {
  ranges: (string[]|null)[];
  axisLabels: string[];
  conflicts?: string[];
  missingPeriods: MultivariatePlotsMissingPeriodItem[];
  fields: string[];
};

type MultivariatePlotsRequest = LegacyRecord & {
  options: LegacyRecord & {lowess?: LegacyRecord; facet?: string};
  x: string[];
};

type MultivariatePlotsLayout = {
  axes: ReturnType<typeof bubbleAxes>;
  scale: number;
  circles: number[][];
  canvas: {width: number; height: number};
};

type MultivariatePlotsSize = LegacyRecord & {
  width: number;
  height: number;
  dpi: number;
};

type MultivariatePlotsMissingPeriodItem = LegacyRecord & {
  slot: number;
  period: number;
};


const styles=`
.m20[data-explore=conditional]{overflow:auto}
.m20[data-explore=conditional] .xp-area{min-width:var(--conditional-width);min-height:var(--conditional-height)}
.m20[data-explore=pcp]{overflow:auto}
.m20[data-explore=pcp]>.study-tools{position:sticky;top:0;z-index:7;background:Canvas}
.m20 .pcp-pages{flex:none;gap:4px}
.m20[data-explore=pcp] .xp-area{min-height:var(--min-pcp-height)}
.m20[data-explore=pcp] .xp-caption,.m20[data-explore=pcp] .xp-foot{flex-shrink:0}
.m20 .xp-area button.pcp68-label{position:absolute;z-index:3;left:3px;min-height:15px;height:16px;width:114px;
  padding:0;text-align:right;background:transparent;border:1px solid transparent}
.m20 .xp-area button.pcp68-label:hover{background:#028a8c0f;border-color:#68a5aa}
.m20:is([data-explore=bubble],[data-explore=pcp],[data-explore=conditional]) .xp-area{background:var(--plot-paper)}
.m20:is([data-explore=bubble],[data-explore=pcp]) .m20-legend button:not([aria-pressed=true]){background:transparent;color:inherit;border:0}
.m20:is([data-explore=bubble],[data-explore=pcp]) .m20-legend button:hover{text-decoration:underline}
.m20{position:relative}.m20 .xp-controls{max-height:38%;overflow:auto;flex-shrink:0}
.m20 .xp-controls select{max-width:128px}.m20 input[type=range]{width:95px}
.m20 .m20-options{position:absolute;z-index:8;right:12px;top:47px;background:white;border-radius:10px;
box-shadow:0 5px 26px #0b284255;width:min(305px,95%);max-height:calc(100% - 60px);overflow:auto;
display:grid;gap:9px;padding:14px;border:1px solid #d8e5ed}
.m20 .m20-options label{justify-content:space-between}
.m20 .m20-options button{max-width:none;text-align:left}
.m20 .m20-legend{display:flex;overflow:auto;gap:5px;padding:6px 12px;flex-shrink:0}
.m20 .m20-legend button{white-space:nowrap;max-width:none;display:flex;align-items:center;gap:5px}
.m20 .m20-legend i{width:12px;height:12px;display:inline-block;border:1px solid #0002;border-radius:3px}
.m20-unclassified,.m20-unclassified>.m20-chart{display:contents}
.m20-classified{display:flex;flex:1;min-height:210px;container-type:inline-size}
.m20-classified>.m20-chart{flex:1;min-width:0;display:flex;flex-direction:column}
.m20-classified>aside{width:clamp(164px,24%,224px);flex:none;padding:10px 9px;border-right:1px solid #d8e5ed;overflow:auto}
.m20-classified>aside strong{display:block;font-size:12px;overflow-wrap:anywhere}
.m20-classified .m20-legend{flex-direction:column;padding:8px 0}
.m20-classified .m20-legend button{white-space:normal;text-align:left;padding:5px 6px}
.m20-classified .m20-legend button span{min-width:0;overflow-wrap:anywhere}
.m20-classified .m20-legend button b{margin-left:auto;font-variant-numeric:tabular-nums}
.m20-classified .m20-legend button i{flex:none}
@container (width < 650px){
  .m20-classified>aside{width:clamp(116px,28%,156px);padding:6px 4px}
  .m20-classified .m20-legend button{font-size:11px;padding:4px 3px;gap:3px}
}
.m20[data-explore=pcp] .m20-classified{min-height:calc(var(--min-pcp-height) + 32px)}
.m20-map{display:flex;position:relative;min-height:130px;flex:1;overflow:hidden;--legend-width:min(35%,235px)}
.m20-map>.legend-dock{width:var(--legend-width);background:var(--legend-paper);color:var(--legend-ink)}
.m20-map .m20-legend{flex-direction:column;padding:7px 8px 7px 4px;flex:1;min-height:0}
.m20-map .m20-legend button{justify-content:flex-start;align-items:baseline;flex-wrap:wrap;gap:3px 5px;
  white-space:normal;text-align:left;background:transparent;color:inherit;border:1px solid transparent;padding:4px}
.m20-map .m20-legend button:hover,.m20-map .m20-legend button[aria-pressed=true]{border-color:currentColor}
.m20-map .m20-legend button i{flex:none;align-self:center}
.m20-map .m20-legend button span{flex:1 1 110px;font-variant-numeric:tabular-nums}
.m20-map .m20-legend button b{margin-left:auto}
.m20-map .m20-legend button:disabled{opacity:.75}
.m20 .m20-error{color:#932e24;padding:2px 14px}
.m20 .m20-cube{display:flex;flex-wrap:wrap;gap:6px 12px;width:100%;align-items:center;justify-content:space-between}
.m20 .m20-cube div{display:grid;gap:1px}.m20 .m20-cube label{justify-content:space-between}
.m20 .m20-handle{position:absolute;z-index:3;left:121px;padding:0;width:12px;min-width:0;min-height:12px;height:12px;
border-radius:50%;border:2px solid #007671;background:#e0f7f6;cursor:ns-resize;touch-action:none}
.m20 .m20-handle[data-moving]{background:#fff;border-color:#176bff;z-index:5}
.m20 .pcp-guide{position:absolute;left:127px;right:50px;height:2px;background:#176bff;z-index:4;pointer-events:none}
.m20[data-explore=pcp] .m20-classified .m20-legend button span{overflow-wrap:normal;font-variant-numeric:tabular-nums}
.m20[data-explore=pcp] .m20-classified .m20-legend button{width:100%;min-width:max-content}
`;
const methods={none:'Themeless',...themes};
const splitMethods={none:'No condition',...themes};
const defaultCuts=()=>customBreaks('0');
function chooseFields(kind: string,columns: string[],data: MultivariatePlotsData,facet: unknown){
  if((kind==='bubble'||kind==='3d')&&columns.length>=2){
    const [x,y]=Array.from(new Set([data.x,data.y,...columns])).filter(n=>columns.includes(n));
    return kind==='3d'?[x,y,...columns.filter((f)=>f!==x&&f!==y).slice(0,1)]:[x,y,columns[0]];
  }
  if(kind==='pcp')return [];
  const chosen=Array.from(new Set([data.x,data.y,...columns])).filter(n=>columns.includes(n)).slice(0,4);
  if(kind==='conditional'&&chosen.length===1&&Object.keys(data.textConditions??{}).length)
    return [chosen[0],chosen[0],Object.keys(data.textConditions)[0],chosen[0]];
  if(kind==='conditional'&&chosen.length>=2)return [chosen[0],chosen[1],chosen[2]||chosen[1],chosen[3]||chosen[0]];
  return chosen;
}
function Select({label,options,value,change,visible=label,...attrs}: {
  label: string;
  options: (number | string)[] | Record<string, string>;
  value: string | number;
  change: (name: string) => void;
  visible?: string | number;
  [attribute: string]: unknown;
}){
  const t=usePlotText();
  const items: [string | number, string][] = Array.isArray(options)?options.map(v=>[v,String(v)]):Object.entries(options);
  return <label>{typeof visible === "string" ? t(visible) : visible}<select data-setting={label} aria-label={t(label)} value={value} onChange={e=>change(e.target.value)} {...attrs}>
    {items.map(([id,text])=><option key={id} value={id}>{Array.isArray(options)||label==='Bubble Size'&&id||String(id).startsWith('custom:')?text:t(text)}</option>)}
  </select></label>;
}
function Classification({locked,label,method,change,k,count,split,profiles,cuts,setCuts}: {
  locked?: boolean;
  label: string;
  method: string;
  change: (method: string) => void;
  k: number;
  count: (k: number) => void;
  split?: boolean;
  profiles: MultivariatePlotsProfileItem[];
  cuts: MultivariatePlotsColorCuts;
  setCuts: (value: MultivariatePlotsColorCuts) => void;
}){
  const saved=Object.fromEntries(profiles.map((p: MultivariatePlotsProfileItem)=>['custom:'+p.title,p.title]));
  return <>
    <Select label={label} disabled={locked} options={{...(split?splitMethods:methods),inline:'Custom Breaks…',...saved}} value={method} change={change}/>
    {method==='inline'&&<ClassBreakControls {...{label,cuts}} change={setCuts}/>}
    {method.startsWith('geo')&&<Select visible="Classes" label={label+' classes'} value={k}
      options={[2,3,4,5,6,7,8,9,10]} change={v=>count(+v)}/>}
  </>;
}
// Mirror PCPCanvas::MoveControlLine. Drop into the gap bounded by the
// other axes, not the nearest tick. Either gap beside the source is a no-op.
function AxisHandles({time,names,reorder,stats,color,paint}: {
  time: MultivariatePlotsTime;
  names: string[];
  reorder: (index: number, destination: number) => void;
  stats: boolean;
  color: string;
  paint: (name: string) => void;
}){
  const drag=useRef<MultivariatePlotsDrag>(null),guide=useRef<HTMLElement>(null);
  function move(e: React.PointerEvent<HTMLElement | SVGElement>){
    const d=drag.current;
    if(!d||e.pointerId!==d.id)return;
    if(!d.moving&&Math.abs(e.clientY-d.y)<=2)return;
    d.moving=true;
    const el=d.el,area=el.parentElement!.getBoundingClientRect();
    const y=e.clientY-area.top;
    guide.current!.hidden=false;
    guide.current!.style.top=(y-1)+'px';
    el.dataset.moving='';
    el.style.transform='translateY('+(y-el.offsetTop-el.offsetHeight/2)+'px)';
    d.to=d.others.filter((mid: number)=>mid<=y).length;
  }
  function end(e: React.PointerEvent<HTMLElement | SVGElement> | undefined,cancel: boolean){
    const d=drag.current;
    if(!d||e?.pointerId!=null&&e.pointerId!==d.id)return;
    if(!cancel && e)move(e);
    drag.current=null;
    guide.current!.hidden=true;
    d.el.style.transform='';
    delete d.el.dataset.moving;
    if(d.el.hasPointerCapture(d.id))d.el.releasePointerCapture(d.id);
    if(!cancel&&d.moving&&d.from!==d.to)reorder(d.from,d.to);
  }
  const t=usePlotText();
  return <><i ref={guide} hidden className="pcp-guide" aria-hidden="true"/>
    {names.map((name,index)=><React.Fragment key={name}>
    <button className="pcp68-label" data-axis68={name} aria-label={t('Classify by')+' '+periodLabel(time,name)} aria-pressed={color===name}
      title={t('Classify by')+' '+periodLabel(time,name)} onClick={()=>paint(name)}
      style={{top:'calc('+(stats?6:24)+'px + (100% - 65px) * '+(index/(names.length-1))+')'}}/>
    <button className="m20-handle" data-handle={index}
    style={{top:'calc(26px + (100% - 65px) * '+(index/(names.length-1))+')'}}
    aria-label={t('Move axis')+' '+periodLabel(time,name)} title={t('Drag or use arrow keys to reorder axes')}
    onPointerDown={e=>{
      if(e.button!==0||drag.current)return;
      const el=e.currentTarget;
      e.stopPropagation();
      if(e.isTrusted)el.setPointerCapture(e.pointerId);
      const others=Array.from<HTMLElement>(el.parentElement!.querySelectorAll<HTMLElement>('[data-handle]'))
        .filter(b=>b!==el).map(b=>b.offsetTop+b.offsetHeight/2);
      drag.current={el,others,id:e.pointerId,from:index,to:index,y:e.clientY};
    }} onPointerMove={move} onPointerUp={e=>end(e,false)} onPointerCancel={e=>end(e,true)}
    onLostPointerCapture={e=>end(e,true)}
    onContextMenu={e=>{if(drag.current){e.preventDefault();e.stopPropagation();end(undefined,true)}}}
    onKeyDown={e=>{
      if(drag.current){if(e.key==='Escape'){e.preventDefault();e.stopPropagation();end(undefined,true)}return}
      const step=e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0;
      if(step&&names[index+step]){e.preventDefault();reorder(index,index+step);}
    }}/></React.Fragment>)}</>;
}
// Preserve Rust class IDs and cuts. The classic PCP displays the actual
// first and last observations of each quantile and uses the sequential ramp.
function pcpStyle(result: MultivariatePlotsResult){
  const color=result.color,theme=color?.theme;
  if(!theme||!['geoquantile','geoequal','geojenks'].includes(theme.method))return result;
  const n=coloredClasses(theme).length;
  const ramp=n?palette('sequential',n):[];
  const legend=theme.legend.map((entry: MultivariatePlotsLegendItem,i: number)=>{
    const range=theme.method==='geoquantile'&&entry.ranks;
    return {...entry,color:ramp[i]??entry.color,
      label:range?'['+range.min+' : '+range.max+']':entry.label};
  });
  return {...result,color:{...color,theme:{...theme,legend}}};
}
function Legend({color,selected,onSelect,side=false,spec}: {
  color: MultivariatePlotsColor;
  selected: number[];
  onSelect: SelectSlots;
  side?: boolean;
  spec: MultivariatePlotsSpec;
}){
  const chosen=new Set(selected);
  const slots=color.theme.legend.map(():number[]=>[]);
  color.classes.forEach((c: number,i: number)=>slots[c].push(i));
  return <div className="m20-legend" aria-label={color.theme.field}>
    {color.theme.legend.map(({label,count,color}: { label: string; count: number; color: string },i: number)=>
      <button key={i} data-multi-class={i} data-count={count} title={label} disabled={!count}
        aria-pressed={!!count&&chosen.size===count&&slots[i].every((slot: number)=>chosen.has(slot))}
        onClick={e=>onSelect(slots[i],e.shiftKey?'add':e.altKey?'subtract':e.ctrlKey||e.metaKey?'toggle':'replace')}>
        <i style={{background:color}}/>
        {side?<><span>{spec?formattedLabel(spec,spec.theme.legend[i].label):shortLabel(label)}</span><b>{count}</b></>:shortLabel(label)+' · '+count}
      </button>)}
  </div>;
}
function Panels({result,onSelect}: { result: MultivariatePlotsResult; onSelect: SelectSlots }){
  const t=usePlotText();
  return <div className="m20-legend" aria-label={t('Conditioned panels')}>
    {result.panels.map(({slots,fit,box}: { slots: number[]; fit: MultivariatePlotsFit; box: MultivariatePlotsBox },i: number)=>
      <button key={i} data-panel={i} data-count={slots.length} data-median={box?.median}
        data-mean={box?.mean} data-q1={box?.q1} data-q3={box?.q3}
        title={box?['min','q1','median','mean','q3','max'].map(k=>k+' '+(+box[k].toPrecision(6))).join(' · '):undefined}
        data-slope={fit?.slope.value} data-prob={fit?.slope.p} disabled={!slots.length}
        onClick={()=>onSelect(slots,'replace')}>
        {i+1} · n = {slots.length}
        {box&&<span> · {t('median')} {+box.median.toPrecision(4)} · <span style={{color:'#00723d'}}>●</span> {t('mean')} {+box.mean.toPrecision(4)}</span>}
        {fit?.slope.p!=null?' · p = '+(+fit.slope.p.toPrecision(3)):''}
      </button>)}
  </div>;
}

export function MultivariatePlots({time,state,draftFields,epoch,activeWeights,owner,view,record,kind,data,profiles=[],initialFacet='scatter',selected,onSelect,onPreview,onCancel,onClose,run,onStatistics}: {
  time: MultivariatePlotsTime;
  state: LegacyRecord;
  draftFields?: string[];
  epoch: number|string;
  activeWeights:string;
  owner: number;
  view: MultivariatePlotsView;
  record: RecordView;
  kind: string;
  data: MultivariatePlotsData;
  profiles?: MultivariatePlotsProfileItem[];
  initialFacet?: string;
  selected: number[];
  onSelect: SelectSlots;
  onPreview: SelectSlots;
  onCancel: () => void;
  onClose: () => void;
  run: RunModel;
  onStatistics?: (statistics: LegacyRecord | null) => void;
}){
  const pc=kind==='pcp',bubble=kind==='bubble',isScatter3d=kind==='3d',conditional=kind==='conditional';
  const t=usePlotText(),night=useDark();
  const cols=useMemo(()=>Object.keys(data.columns),[data.columns]);
  const textField=(f: string)=>conditional&&Object.hasOwn(data.textConditions??{},f);
  const stored=view?.kind===kind&&canRestoreFields(view,data)&&
    (!view.options?.colorField||cols.includes(view.options.colorField))?view:null;
  const opts=stored?.options;
  initialFacet=opts?.facet??initialFacet;
  const cuts=(key: 'colorCuts'|'hCuts'|'vCuts')=>opts?.[key]?customBreaks(opts[key].join(',')):defaultCuts();
  const [names,setNames]=useState(()=>stored?(conditional?conditionalNames(stored as Parameters<typeof conditionalNames>[0]):stored.fields):draftFields?.every(f=>cols.includes(f))?draftFields:chooseFields(kind,cols,data,initialFacet));
  const [requestedPage,setPage]=useState(opts?.axisPage??1);
  const range=axisRange(names.length,requestedPage);
  const page=Math.min(requestedPage,range.total);
  const visible=pc?names.slice(range.start,range.end):names;
  const [facet,setFacet]=useState(initialFacet);
  const [standard,setStandard]=useState(opts?.standard??false),[hinge,setHinge]=useState(opts?.hinge??1.5);
  const [showStats,setStats]=useState(opts?.showStats??true),[showAxes,setAxes]=useState(opts?.showAxes??true),[digits,setDigits]=useState(opts?.digits??(conditional?3:4));
  const [intervals,setIntervals]=useState(opts?.intervals??Math.min(data.keys.length,7));
  const [regression,setRegression]=useState(opts?.regression??true);
  const [smoother,setSmoother]=useState(opts?.smoother??null);
  const [constant,fix]=useState(names.length<3);
  const [colorField,setColorField]=useState(opts?.colorField??(bubble&&names[2]||names[0]));
  const [theme,setTheme]=useState(opts?.theme??(bubble?'stddev':conditional?'box15':'none'));
  const [k,setK]=useState(opts?.k??6);
  const [colorCuts,setColorCuts]=useState<MultivariatePlotsColorCuts>(()=>cuts('colorCuts'));
  const [hCuts,setHCuts]=useState<MultivariatePlotsHCuts>(()=>cuts('hCuts')),[vCuts,setVCuts]=useState<MultivariatePlotsVCuts>(()=>cuts('vCuts'));
  const definitions=JSON.stringify(profiles);
  const [hm,setHm]=useState(opts?.hm??'geoquantile');
  const [vm,setVm]=useState(opts?.vm??(cols.length<4?'none':'geoquantile'));
  const bins=3;
  const [hk,setHk]=useState(opts?.hk??bins),[vk,setVk]=useState(opts?.vk??bins);
  const [panel,open]=useState('');
  const [display,editDisplay]=useState(()=>({
    ...(conditional?{legendWidth:opts?.legendWidth,legendPosition:opts?.legendPosition,legendFixed:opts?.legendFixed??false}:{}),
    line:opts?.line??'#8c3998',slopes:opts?.slopes??true,boundary:opts?.boundary??true,
    displayFixed:opts?.displayFixed??(conditional&&initialFacet!=='map'),axisDigits:opts?.axisDigits??(bubble?2:1),axisFixed:opts?.axisFixed??false,origin:opts?.origin??true,
    background:opts?.background,outlines:opts?.outlines??true,legendBackground:opts?.legendBackground,
    scientific:opts?.scientific??false,displayDigits:opts?.displayDigits??3
  }));
  const update=(patch: LegacyRecord)=>editDisplay(current=>({...current,...patch}));
  const [scale,setScale]=useState(opts?.scale??1),[opacity,alpha]=useState(opts?.opacity??1);
  const [shape,setShape]=useState(opts?.shape??'rectangle'),[point,ink]=useState(opts?.point??(bubble?'#158866':isScatter3d?'#ffffff':pc?'#329e55':conditional?(night?'#72b5ff':'#2350ca'):'#2c74b0'));
  const [status,toggleStatus]=useState(opts?.status??true);
  const [field,name]=useState('CATEGORIES'),[error,warn]=useState('');
  const [answer,setAnswer]=useState<MultivariatePlotsAnswer | null>(null);
  const exportPlot=useRef<PlotExport>(null),queue=useRef(Promise.resolve()),executor=useRef<RunModel>(undefined);
  executor.current=run;
  const micromap=conditional&&facet==='map';
  const cube=useCube({data,time,names:isScatter3d?names:[],selected,onSelect,onPreview,onCancel},isScatter3d?opts:undefined);
  const min=isScatter3d?3:2;
  const ready=names.length>=min;
  const canConfigure=pc?cols.length>=min:ready;
  const [variables,configure]=useState(()=>(bubble||isScatter3d||pc||conditional)&&canConfigure&&!autoRestore(stored,data)?'start':null);
  const opening=variables==='start';
  const activeRoles=useMemo(()=>conditional?conditionalRoles({hm,vm,facet}):[],[conditional,hm,vm,facet]);
  // Preserve hidden roles locally when a user disables a condition or
  // switches plot type. Only active fields and flags enter the project.
  const [flagsByRole,sync]=useState(()=>{
    if(!conditional)return opts?.syncFields??Array(pc?names.length:isScatter3d?3:4).fill(true);
    return [0,1,2,3].map(role=>opts?.syncFields?.[activeRoles.indexOf(role)]??true);
  });
  const syncFields=useMemo(()=>conditional?activeRoles.map(role=>flagsByRole[role]):flagsByRole,[flagsByRole,activeRoles,conditional]);
  const [timeScaleX,scaleX]=useState(opts?.timeScaleX??true),[timeScaleY,scaleY]=useState(opts?.timeScaleY??true);
  const slots=useMemo(()=>conditional?conditionalFields(names,{hm,vm,facet}):
    bubble?[names[0],names[1],names[2]??'',colorField]:names,[conditional,bubble,hm,vm,facet,names,colorField]);
  const roles=conditional?activeRoles.map(role=>['Horizontal Cells','Vertical Cells',
    {map:'Map Theme',histogram:'Histogram Variable',box:'Box Plot Variable',scatter:'X'}[facet],'Y'][role]):
    pc?names.map((_: unknown,i: number)=>t('Axis')+' '+(i+1)):isScatter3d?['X','Y','Z']:['X','Y','Bubble Size','Bubble Color'];
  const hasPeriods=time&&slots.some((f: string)=>groupOf(time,f));
  const periods=useMemo<MultivariatePlotsPeriods | null>(()=>hasPeriods?(pc?parallelPeriods:plotPeriods)(time,slots,syncFields):null,[pc,hasPeriods,time,slots,syncFields]);
  const axisLabels=periods?.axisLabels;
  const timeLimits=useMemo(()=>bubble&&periods&&!standard?
    periodLimits(periods.ranges.slice(0,2),data.columns,[timeScaleX,timeScaleY]):null,
    [bubble,periods,data.columns,timeScaleX,timeScaleY,standard]);
  function editAxes(next: string[]){
    sync(next.map((f)=>syncFields[names.indexOf(f)]??true));
    setNames(next);
  }
  function follow(next: string[]){
    if(conditional){
      if(next.some((f: string,i)=>f!==slots[i])){
        const updated=names.slice();
        activeRoles.forEach((role,i)=>{updated[[2,3,0,1][role]]=next[i]});
        setNames(updated);
      }
      return;
    }
    if(pc){
      if(next.some((f: string,i)=>f!==names[i])){
        const colorIndex=names.indexOf(colorField);
        if(colorIndex>=0)setColorField(next[colorIndex]);
        setNames(next);
      }
      return;
    }
    if(next.some((f: string,i)=>i<3&&f!==slots[i]))setNames(next.slice(0,constant?2:3));
    if(bubble&&next[3]!==colorField)setColorField(next[3]);
  }
  const previousPeriod=useRef(time?.index);
  useEffect(()=>{
    if(previousPeriod.current===time?.index)return;
    previousPeriod.current=time?.index;
    if(periods&&!opening)follow(periods.fields);
  },[time?.index,periods,opening]);
  const timeOptions=hasPeriods&&<div data-time-options="">
    {slots.map((field: string,i: number)=>groupOf(time,field)&&<label key={i}>
      <input type="checkbox" data-follow={i} checked={syncFields[i]} onChange={e=>{
        const flags=syncFields.map((flag: LegacyRecord,j: number)=>i===j?e.target.checked:flag);
        if(conditional)sync(flagsByRole.map((flag: LegacyRecord,role: number)=>role===activeRoles[i]?flags[i]:flag));
        else sync(flags);
        if(bubble&&flags[i])follow(plotPeriods(time,slots,flags).fields);
      }}/>{t(roles[i]!)} · {axisLabels![i]} · {t('Synchronize with Time Player')}
    </label>)}
  </div>;
  const applyFields=(values: string[])=>{
    if(isScatter3d)cube.clear();
    if(pc){setPage(1);editAxes(values)}
    if(pc&&values.join('\n')!==names.join('\n'))setColorField(values[0]);
    if(bubble){
      fix(!values[2]);setColorField(values[3]);
      setNames(values[2]?values.slice(0,3):values.slice(0,2));
    }else if(conditional){
      const [horizontal,vertical,x,y]=values;
      setNames([x,y||names[1],horizontal||names[2],vertical||names[3]]);
      setHm(textField(horizontal)?'unique':horizontal?(hm==='none'?'geoquantile':hm):'none');
      setVm(textField(vertical)?'unique':vertical?(vm==='none'?'geoquantile':vm):'none');
    }else if(!pc)setNames(values);
    configure(null);
  };
  const settings=useMemo(()=>({facet,hm,hk,vm,vk,theme,k,smoother,intervals,
    hCuts:hCuts.breaks,vCuts:vCuts.breaks,colorCuts:colorCuts.breaks}),
    [facet,hm,hk,vm,vk,theme,k,smoother,intervals,hCuts,vCuts,colorCuts]);
  const request=useMemo<MultivariatePlotsRequest | null>(()=>{
    if(!ready||opening)return null;
    const stored=JSON.parse(definitions);
    if(conditional)return conditionalRequest(names as [string,string,string,string],settings,stored);
    const x=bubble&&constant?names.slice(0,2):names;
    return multiRequest(kind,x,{colorField,theme,k,colorCuts:colorCuts.breaks,
      neighbors:cube.neighbors,distances:cube.distances},stored);
  },[kind,conditional,isScatter3d,isScatter3d?activeWeights:null,bubble,constant,names,theme,colorField,k,settings,ready,opening,cube.neighbors,cube.distances,definitions,colorCuts]);
  useEffect(()=>{
    if(!request)return;
    let stale=false;
    queue.current=queue.current.then(async()=>{
      if(stale)return;
      try{
        const result=await executor.current!(request) as MultivariatePlotsResult;
        if(!stale)setAnswer({request,result:pc?pcpStyle(result):result});
      }catch(e){if(!stale)setAnswer({request,error:errorMessage(e)});}
    });
    return ()=>{stale=true};
  },[request]);
  const current=answer?.request===request;
  const result=answer?.result;
  const bubbleScale=useMemo(()=>bubble&&result?bubbleAxes(answer.request.x.slice(0,2).map((name: string)=>data.columns[name]),
    result,standard,display.axisDigits,display.axisFixed,timeLimits):undefined,
    [bubble,answer,result,data.columns,standard,display.axisDigits,display.axisFixed,timeLimits]);
  // Record the exact CSS-pixel geometry used for hit testing. Ignore
  // reports from a previous variable set, standardization or size.
  const [layout,setLayout]=useState<MultivariatePlotsLayout | null>(null);
  const reportBubbles=useMemo(()=>bubbleScale&&data.keys.length<=1000?({width,height,circles}: { width: number; height: number; circles: number[][] })=>
    setLayout(old=>old?.axes===bubbleScale&&old.scale===scale&&old.canvas.width===width&&old.canvas.height===height
      ?old:{axes:bubbleScale,scale,canvas:{width,height},circles}):null,[bubbleScale,scale,data.keys.length]);
  const mapLayout=useMemo(()=>micromap&&current&&result?conditionalPaths(data.geometry,result):null,
    [data.geometry,micromap,current,result]);
  const graph=current&&isScatter3d&&cube.dataPoints&&cube.neighbors?result?.neighbors:null;
  const links=useMemo(()=>isScatter3d?cubeLinks(data.columns,names,selected,graph,cube.settings.connections):null,
    [isScatter3d,data.columns,names,selected,graph,cube.settings.connections]);
  useEffect(()=>{
    if(!current)return;
    if(!result || !request){record?.(null,null);return}
    const shared={shape,point,status};
    if(conditional){
      record?.(slots,{...settings,regression,hinge,...shared,...display,showAxes,digits,...(time?{syncFields}:{})},
        {...conditionalSummary(result,data.keys,mapLayout!),...(periods?{axisLabels,missingPeriods:periods.missingPeriods}:{})});
    }else if(isScatter3d && links){
      record?.(request.x,{...shared,...cube.settings,...(time?{syncFields}:{})},
        {n:result.n,...(periods?{axisLabels,missingPeriods:periods.missingPeriods}:{}),pairs:result.pairs.length,bounds:result.bounds,
        neighborCount:links.adjacent.size,connectionCount:links.lines.length});
    }else{
      const {displayFixed,legendBackground,background,scientific,displayDigits}=display;
      const style=bubble?{scale,opacity,standard,...display,...(time?{syncFields,timeScaleX,timeScaleY}:{})}:
        {standard,showStats,showAxes,digits,displayFixed,legendBackground,background,scientific,displayDigits,...(time?{syncFields}:{}),
          ...(range.total>1?{axisPage:page}:{})};
      const values=result.color&&categoryCodes(result!.color);
      if(reportBubbles&&(!layout||layout.axes!==bubbleScale||layout.scale!==scale))return void record?.(null,null);
      const outputs=values&&data.keys.length<=1000?{keys:data.keys,values,categories:values,categoryCount:result.color.theme.legend.length}:undefined;
      const rows=reportBubbles&&layout?{keys:data.keys,...outputs,bubbles:layout.circles}:outputs;
      record?.(request.x,{...shared,...style,colorField,theme,k,colorCuts:colorCuts.breaks},
        {n:result.n,...(periods?{axisLabels,timeLimits,missingPeriods:periods.missingPeriods,...(pc?{conflicts:periods.conflicts??[]}:{})}:{}),axes:bubbleScale??result.axes,axisRange:pc?range:undefined,counts:result.color?.theme.legend.map((c: MultivariatePlotsLegendItem)=>c.count)??[],outputs:rows,canvas:reportBubbles?layout?.canvas:undefined,
          legend:result.color?.theme.legend.map(({count,label,color}: { count: number; label: string; color: string },i: number)=>({category:i+1,count,label,...(pc?{color}:{})}))});
    }
  },[conditional,current,result,names,settings,regression,hinge,shape,point,status,request,mapLayout,isScatter3d,cube.settings,links?.adjacent.size,links?.lines.length,
    page,bubble,time,periods,syncFields,timeScaleX,timeScaleY,timeLimits,bubbleScale,layout,reportBubbles,display,scale,opacity,standard,showStats,showAxes,digits,colorField,theme,k,colorCuts]);
  useEffect(()=>{
    if(!onStatistics||!current||!result||!request)return;
    if(conditional){
      onStatistics({fields:request.x,smoother:request.options.lowess||null,
        panels:result.panels.map(({slots,curve})=>({slots,curve}))});
      return;
    }
    if(!(bubble||isScatter3d))return;
    const stats: {n:number; fields:string[]; sample?:number[]; pairs?:MultivariatePlotsResult['pairs']}={n:result.n,fields:request.x};
    if(bubble){
      Object.assign(stats,{color:result.color?.theme.field,mean:result.mean,sd:result.sd,scale});
      stats.sample=result.radii.slice(0,5);
    }else stats.pairs=result.pairs;
    onStatistics(stats);
  },[onStatistics,current,result,request,bubble,isScatter3d,conditional,scale]);
  const options=useMemo(()=>result&&({
    kind,t,axisLabels:conditional?axisLabels?.slice(-answer.request.x.length):axisLabels,
    conditionLabels:conditional?[axisLabels?.[activeRoles.indexOf(0)],axisLabels?.[activeRoles.indexOf(1)]]:undefined,
    labels:pc?axisLabels:undefined,axisRange:pc?axisRange(answer.request.x.length,page):null,bubbleScale,reportBubbles,...(bubble||pc||conditional?{...display,paper:display.background}:isScatter3d?{paper:cube.background,highlight:cube.highlight,dataPoints:cube.dataPoints}:{}),columns:data.columns,names:answer.request.x,result,hinge,facet:answer.request.options.facet,
    standard,angles:cube.angles,roll:cube.roll,zoom:cube.zoom,pan:cube.pan,projectTo:cube.projectTo,radius:cube.radius,quality:cube.quality,
    point,scale,opacity,shape,regression,contextMenu:true,showStats,showAxes,digits
  }),[answer,page,t,activeRoles,axisLabels,bubble,bubbleScale,reportBubbles,display,isScatter3d,cube.background,cube.highlight,cube.dataPoints,kind,data.columns,result,hinge,standard,cube.angles,cube.roll,cube.zoom,cube.pan,cube.projectTo,cube.radius,cube.quality,point,scale,opacity,shape,regression,showStats,showAxes,digits]);
  function change(index: number,value: string){
    if(isScatter3d)cube.clear();
    const next=names.slice(),prev=next.indexOf(value);
    if(pc&&prev>=0)next[prev]=next[index];
    if(conditional&&index>=2){
      const set=index===2?setHm:setVm;
      if(textField(value))set('unique');
      else if(textField(names[index]))set('geoquantile');
    }
    next[index]=value;
    if(pc)editAxes(next);else setNames(next);
  }
  function reorder(a: number,b: number){
    const next=names.slice();
    const [moved]=next.splice(a,1);next.splice(b,0,moved);editAxes(next);
  }
  const [preview,previewImage]=useState<LegacyRecord | null>(null);
  const [format,chooseFormat]=useState('png');
  const direct=conditional&&!micromap;
  function captureImage(){
    if(micromap)return exportPlot.current!.layout!(legendTitle);
    if (!spec) throw Error("This plot has no legend.");
    return canvasLayout(exportPlot,display.background??background,legendTitle,spec.style,
      spec.theme.legend.map((c)=>(c.label?formattedLabel(spec,c.label)+' ':'')+'('+c.count+')'));
  }
  function renderLayout(size: MultivariatePlotsSize | undefined,layout: LegacyRecord | undefined,format: string){
    const scene=captureImage();
    const dimensions=plotDimensions(scene.size,size?.width||size?.height?size:{width:scene.size.width,dpi:size?.dpi});
    return layoutImage(scene,{...layout,...dimensions},format);
  }
  function renderBmp(part?: unknown,size?: {width: number; height: number; dpi: number},layout?: LegacyRecord){
    if(!direct)return renderLayout(size,layout,'bmp');
    const canvas=exportPlot.current!(display.background,true);
    const {width,height}=canvas;
    if(width*height>25000000)throw Error('Check image size and resolution.');
    return bitmap(canvas.getContext('2d')!.getImageData(0,0,width,height),300);
  }
  async function act(action: string){
    warn('');
    try{
      if(action==='selection')return open('selection');
      if(action==='categories'){
        if(!field.trim())throw Error('Enter a new field name.');
        const values=categoryCodes(result!.color);
        return await run({model:'save_multivariate',keys:data.keys,fields:[{field:field.trim(),values}]});
      }
      if(action==='image'&&spec)return previewImage(captureImage());
      if(action==='image'&&direct&&format==='bmp')
        return await plotImage(false,renderBmp(),epoch,titles[kind],'bmp');
      const image=renderPng(action);
      await plotImage(action!=='image',image,epoch,titles[kind as keyof typeof titles]);
    }catch(e){warn(errorMessage(e));}
  }
  const classify=<Classification label="Classification Themes" method={theme} change={setTheme}
    profiles={profiles} cuts={colorCuts} setCuts={setColorCuts} k={k} count={setK}/>;
  const classes=result?.color;
  const background=paper(night);
  const plain=(pc||micromap)&&result&&!classes;
  const spec=(pc||bubble||micromap)&&result?legendSpec(classes??{theme:{field:micromap?names[0]:t('Themeless'),method:'none',
    legend:[{label:'',count:result.n,color:point}]}},display,background,t):null;
  if((pc||micromap&&!display.legendFixed)&&spec)Object.assign(spec.style,{trimZeros:true});
  const legendTitle=plain?t('Themeless'):classes&&(bubble||pc||micromap)?[t((pc&&({geoquantile:'Quantile',geoequal:'Equal Intervals',geojenks:'Natural Breaks'} as Record<string, string>)[theme])||methods[theme as keyof typeof methods]||theme.replace(/^custom:/,'')),periodLabel(time,classes.theme.field)].join(' · '):classes?.theme.field!;
  function renderPng(part: string,size?: {width: number; height: number; dpi: number},layout?: LegacyRecord){
    if(layout||size)return renderLayout(size,layout,'png');
    if(part==='legend'){
      if(!spec)throw Error('This plot has no legend.');
      return legendPng(spec,legendTitle);
    }
    return exportPlot.current!(isScatter3d?cube.background:display.background);
  }
  usePlotPng(epoch,owner,ready&&current&&!!result&&!variables,renderPng,renderBmp);
  const Selector=pc?ParallelCoordinatesVariables:ChartVariables;
  const pages=pc&&ready&&range.total>1&&<label className="pcp-pages">{t('Axes')}
    <select data-axis-page="" value={page} aria-label={t('Visible axes')} onChange={e=>{
      setPage(+e.target.value);
      e.target.closest('.m20')!.scrollTop=0;
    }}>{Array.from({length:range.total},(_,i)=>{
      const {start,end}=axisRange(names.length,i+1);
      return <option key={i} value={i+1}>{start+1}–{end} / {names.length}</option>;
    })}</select>
  </label>;
  const editVariables=ready&&<button data-plot-variables="" onClick={()=>configure('edit')}>{t('Variables…')}</button>;
  return <WindowFrame pageLabel={t} heading={t(conditional?'Conditional '+facets[facet as keyof typeof facets]:titles[kind as keyof typeof titles])+
      (ready?' · '+(pc&&names.length>4?periodLabel(time,names[0])+' … '+periodLabel(time,names.at(-1)!):(conditional?axisLabels??slots:axisLabels?.slice(0,names.length)??names).filter(Boolean).join(' × ')):'')}
    count={selected.length} onClose={onClose} locked={!!variables||!!panel} optionProps={{'data-multi-options':''}}
    shortcuts={<>{pages}{editVariables}</>} actions={<>{editVariables}
      {conditional&&facet==='histogram'&&<button data-choose-intervals="" onClick={()=>open('intervals')}>{t('Choose Intervals')}…</button>}
      {bubble&&<button data-adjust-bubble="" onClick={()=>open('size')}>{t('Adjust Bubble Size')}…</button>}
    </>}
    pages={{
      'Time Variable Options':timeOptions,
      'Scale Options':bubble&&hasPeriods&&periods&&periods.ranges.slice(0,2).some(Boolean)&&<>
        {[timeScaleX,timeScaleY].map((fixed,i)=>periods?.ranges[i]&&<label key={i}>
          <input type="checkbox" data-scale-axis={i?'y':'x'} disabled={standard} checked={!standard&&fixed}
            onChange={e=>(i?scaleY:scaleX)(e.target.checked)}/>
          {t(i?'Fixed y-axis scale over time':'Fixed x-axis scale over time')}</label>)}
      </>,
      Data:<>
        {(bubble?names.slice(0,2):visible).map((n: string,index: number)=>{
          const j=pc?range.start+index:index;
          if((conditional&&j===1&&facet!=='scatter'))return null;
          const label=pc?t('Axis')+' '+(j+1):conditional?['X','Y','Columns','Rows'][j]:'XYZ'[j];
          return <Select key={j} data-field={j} label={label} visible={pc?j+1:label}
            options={conditional&&j>=2?[...cols,...Object.keys(data.textConditions??{})]:cols} value={n}
            change={v=>change(j,v)}/>;
        })}
        {bubble&&<>
          <Select label="Bubble Size" data-field={2} options={{'':'Constant',...Object.fromEntries(cols.map(c=>[c,c]))}}
            value={constant?'':names[2]} change={v=>{fix(!v);if(v){change(2,v);setColorField(v)}else setNames(names.slice(0,2))}}/>
          <Select label="Bubble Color" data-field={3} options={cols} value={colorField} change={setColorField}/>
        </>}
        {pc&&<>
          <button disabled={names.length>=Math.min(cols.length,pcpLimit)}
            onClick={()=>{const field=cols.find(v=>!names.includes(v));if(field!==undefined)editAxes([...names,field])}}>{t('+ Axis')}</button>
          <button disabled={names.length<=2} onClick={()=>{setPage(Math.min(page,axisRange(names.length-1,page).total));editAxes(names.slice(0,-1))}}>{t('− Axis')}</button>
        </>}
        {conditional&&<Select label="Plot" value={facet} options={facets} change={setFacet}/>}
      {pc&&<label><input type="checkbox" data-pcp-standard="" checked={standard} onChange={e=>setStandard(e.target.checked)}/>{t('View Standardized Data')}</label>}
      </>,
      [micromap?'Map Color Classification':'Classification Themes']:(bubble||pc||micromap)&&<>
        {pc&&<Select label="Color by" value={colorField} change={setColorField} options={cols}/>}
        {classify}
      </>,
      'Horizontal Bins Breaks':conditional&&<Classification split locked={textField(names[2])} label="Horizontal Bins Breaks" profiles={profiles} cuts={hCuts} setCuts={setHCuts} method={hm} change={setHm} k={hk} count={setHk}/>,
      'Vertical Bins Breaks':conditional&&names[3]&&<Classification split locked={textField(names[3])} label="Vertical Bins Breaks" profiles={profiles} cuts={vCuts} setCuts={setVCuts} method={vm} change={setVm} k={vk} count={setVk}/>,
      Hinge:conditional&&facet==='box'&&<Select label="Hinge" options={[1.5,3]} value={hinge} change={v=>setHinge(+v)}/>,
      Smoother:conditional&&facet==='scatter'&&<>
          {facet==='scatter'&&<label><input type="checkbox" checked={regression}
            onChange={e=>setRegression(e.target.checked)}/>{t('Show Linear Smoother')}</label>}
        <LowessSettings menu value={smoother} change={setSmoother}/>
      </>,
      'Selection Shape':<Select label="Selection Shape" options={{rectangle:'Rectangle',circle:'Circle',line:'Line'}} value={shape} change={setShape}/>,
      View:<>
      {conditional&&<>
        <button data-precision="digits" onClick={()=>open('digits')}>{t('Set Display Precision')}…</button>
        {!micromap&&<>
          <button data-precision="axes" onClick={()=>open('axes')}>{t('Set Display Precision on Axes')}…</button>
          <label><input type="checkbox" checked={showAxes} onChange={e=>setAxes(e.target.checked)}/>{t(facet==='scatter'?'Display Axes Scale Values':'Show Axes')}</label>
          {facet==='scatter'&&<label><input type="checkbox" data-show-slopes="" checked={display.slopes} onChange={e=>update({slopes:e.target.checked})}/>{t('Display Slope Values')}</label>}
        </>}
      </>}
      {bubble&&<>
        <button data-precision="axes" onClick={()=>open('axes')}>{t('Set Display Precision on Axes')}…</button>
        {[true,false].map(z=><button key={String(z)} data-standardize={z} aria-pressed={standard===z}
          disabled={z&&result?.scales?.some((s)=>!s)} onClick={()=>setStandard(z)}>{t(z?'View Standardized Data':'View Original Data')}</button>)}
        <label><input data-origin="" type="checkbox" checked={display.origin}
          onChange={e=>update({origin:e.target.checked})}/>{t('Show Axes Through Origin')}</label>
      </>}

      {pc&&<>
        <label><input data-pcp-stats="" type="checkbox" checked={showStats} onChange={e=>setStats(e.target.checked)}/>{t('Statistics')}</label>
        <label><input data-pcp-axes="" type="checkbox" checked={showAxes} onChange={e=>setAxes(e.target.checked)}/>{t('Show Axes')}</label>
        <button data-precision="pcp" onClick={()=>open('pcp')}>{t('Set Display Precision')}…</button>
      </>}
      <label><input type="checkbox" checked={status} onChange={e=>toggleStatus(e.target.checked)}/>{t('Show Status Bar')}</label>
      </>,
      Color:<>
      {!micromap&&<label>{t(isScatter3d?'Point Color':'Color')}<input type="color" value={point} onChange={e=>ink(e.target.value)}/></label>}
      {isScatter3d&&cube.options}
      {(bubble||pc||conditional)&&<>
        {conditional&&facet==='scatter'&&<label>{t('Regression Line Color')}<input type="color" value={display.line}
          onChange={e=>update({line:e.target.value})}/></label>}
        {micromap&&<label><input type="checkbox" data-map-boundary="" checked={display.boundary}
          onChange={e=>update({boundary:e.target.checked})}/>{t('Show Map Boundary')}</label>}
        {(bubble||micromap)&&<label><input type="checkbox" data-outlines="" checked={display.outlines} onChange={e=>update({outlines:e.target.checked})}/>{t('Outlines Visible')}</label>}
        <label>{t('Background Color')}<input type="color" value={display.background??background} onChange={e=>update({background:e.target.value})}/></label>
        <button onClick={()=>update({background:undefined,legendBackground:undefined})}>{t('Use theme background')}</button>
        {spec&&<button onClick={()=>open('legend')}>{t('Legend Options')}…</button>}
      </>}
      {bubble&&<label>{t('Fill opacity')} <input data-fill-opacity="" type="range" min="0" max="1" step=".01" value={opacity}
        onChange={e=>alpha(+e.target.value)}/></label>}
      </>,
      'Save & Export':<>
      {classes&&<button disabled={!current} data-save-classes="" onClick={()=>open('categories')}>{t('Save Categories')}…</button>}
      <button data-plot-selection="" onClick={()=>act('selection')}>{t('Save Selection')}</button>
      <button data-copy-plot="" disabled={!current||!result} onClick={()=>act('copy')}>{t('Copy Image to Clipboard')}</button>
      {direct&&<label>{t('Format')}<select data-conditional-format="" value={format} onChange={e=>chooseFormat(e.target.value)}>
        <option value="png">PNG</option><option value="bmp">BMP</option>
      </select></label>}
      <button data-save-plot="" disabled={!current||!result} onClick={()=>act('image')}>{t('Save Image As…')}</button>
      </>
    }}
    data-explore={kind} className="xp-root m20"
    style={conditional&&result&&!micromap?{'--conditional-width':(99+result.cols.length*115)+'px','--conditional-height':(62+result.rows.length*110)+'px'}:pc?{'--min-pcp-height':Math.max(155,(visible.length-1)*(showStats?56:30)+65)+'px'}:undefined}
    aria-busy={!!request&&!current}
    {...(isScatter3d?cube.bind:{})}>
    <style>{style+styles}</style>
    {!!periods?.conflicts?.length&&<div data-axis-conflict="" role="status">
      {t('A fixed axis already shows this period')} · {periods.conflicts.map((f: string)=>periodLabel(time,f)).join(', ')}
    </div>}
    {!!periods?.missingPeriods.length&&<div data-axis-gap="" role="status">
      {t('No variable for this period')} · {periods.missingPeriods.map((g: MultivariatePlotsMissingPeriodItem)=>t(roles[g.slot]!)+' '+time.labels[g.period]).join(', ')} → {axisLabels!.filter(Boolean).join(' × ')}
    </div>}
    {preview&&<LisaLayoutPreview scene={preview as LisaLayoutPreviewScene} plotTitle={titles[kind as keyof typeof titles]} epoch={epoch} close={()=>previewImage(null)}/>}
    {panel==='selection'?<StudySelection state={state as ConnectivitySaveState} run={run} close={()=>open('')}/>:conditional&&['axes','digits','intervals'].includes(panel)?<ConditionalSettings {...{panel,digits,setDigits,intervals,setIntervals}}
      n={data.keys.length} style={display} set={update} close={()=>open('')}/>:panel==='pcp'?<PrecisionDialog digits={digits} max={6} fixed={display.displayFixed}
      apply={(v,displayFixed)=>{setDigits(v);update({displayFixed})}} close={()=>open('')}/>:panel&&<BubbleSettings panel={panel} close={()=>open('')} style={display} set={update} scale={scale}
      resize={setScale} field={field} rename={name} save={()=>act('categories')} copy={()=>act('legend')} background={background}/>}
    {variables&&<Selector time={time} {...{kind,data,facet}} columns={cols}
      initial={micromap&&opening?['','',cols[0]]:conditional?[hm==='none'?'':names[2],vm==='none'?'':names[3],...names.slice(0,facet==='scatter'?2:1)]:bubble?[names[0],names[1],constant?'':names[2],colorField]:names}
      cancel={()=>opening&&onClose?onClose():configure(null)} apply={applyFields}/>}
    {opening?null:!ready?<div className="xp-empty">Choose a layer with at least {min} numeric variables.</div>:<>
      {error&&<p className="m20-error" role="alert">{t(error)}</p>}
      {(!result||!current&&(micromap||bubble||pc))?<div className="xp-empty" role={answer?.error?'alert':'status'}>
        {answer?.error?t(answer.error):t('Calculating…')}</div>:<>
        {isScatter3d&&result.pairs.length>0&&<div className="m20-legend" aria-label={t('Nearest pairs')}>
          {result.pairs.map(({slots,distance,dimensions,grid}: { slots: number[]; distance: number; dimensions: number; grid: number })=><button key={dimensions}
            data-nearest={dimensions} title={slots.map(i=>data.keys[i]).join(' ↔ ')}
            onClick={()=>onSelect(slots,'replace')}>
            {dimensions}D · {grid} {t('grid points')} · {t('min')} {+distance.toPrecision(5)}
          </button>)}
        </div>}
        {pc&&standard&&<OutlierControls labels={axisLabels!} names={answer.request.x} columns={data.columns} axes={result.axes} onSelect={onSelect}/>}
        {conditional&&<Panels {...{result,onSelect}}/>}
        {micromap?<div className="m20-map" style={{'--legend-paper':spec!.style.background,'--legend-ink':contrast(spec!.style.background)}}>
          <LegendDock title={legendTitle} configure={()=>open('legend')} position={display.legendPosition}
            onPosition={p=>update({legendPosition:p??undefined})} width={display.legendWidth}
            onWidth={(w,p)=>update({legendWidth:w||undefined,...(p?{legendPosition:p}:{})})}>
            {classes?<Legend side spec={spec!} color={classes!} {...{selected,onSelect}}/>:<p>{names[0]} ({data.keys.length})</p>}
          </LegendDock><ConditionalMap time={time} layout={mapLayout!} {...{data,result,selected,onSelect,onPreview,onCancel,shape,spec:spec!,point,exportPlot}}
            options={{...display,digits,background:display.background??background}}/></div>:
          <div className={classes||isScatter3d||pc?'m20-classified':'m20-unclassified'}>
            {isScatter3d&&cube.controls}
            {(classes||plain)&&<aside onContextMenu={bubble||pc?e=>{e.preventDefault();e.stopPropagation();open('legend')}:undefined}
              style={spec?{background:spec.style.background,color:contrast(spec.style.background)}:undefined}>
              <strong>{legendTitle}</strong>
              {plain?<div className="m20-legend"><span data-themeless=""><i style={{background:point}}/>　({result.n})</span></div>:
                <Legend side spec={spec!} color={classes!} {...{selected,onSelect}}/>}
            </aside>}
            <div className="m20-chart" style={bubble||pc||isScatter3d||conditional?{'--plot-paper':isScatter3d?cube.background:display.background??background}:undefined}>
          <Plot {...{options:options!,data,selected,onSelect,onPreview,onCancel,exportPlot}} probe={Boolean(onStatistics)}
            rotate={isScatter3d&&cube.rotate} navigate={isScatter3d?cube.navigate:undefined} setAngles={cube.setAngles}
            adjacent={links?.adjacent} overlay={isScatter3d?cube.overlay(links!):bubble&&display.origin?(ctx,axes)=>bubbleOrigin(ctx,axes as Parameters<typeof bubbleOrigin>[1]):undefined}>
            {pc&&showAxes&&<AxisHandles time={time} names={visible} reorder={(a,b)=>reorder(a+range.start,b+range.start)}
              stats={showStats} color={colorField} paint={setColorField}/>}
          </Plot>
            </div>
          </div>}
      </>}
      {status&&<div className="xp-foot">
        <span style={isScatter3d?{'--cube-selection':cube.highlight}:undefined}>{t('Linked selection')}</span>
        {t(pc?'Drag a handle to reorder axes':isScatter3d&&cube.rotate?'Drag to rotate · Right-drag to zoom · Drag both buttons to pan':'Drag inside a selection to move it')}
        <button disabled={!selected.length} onClick={()=>{cube.clear();onSelect([],'replace')}}>{t('Clear')}</button>
      </div>}
    </>}
  </WindowFrame>;
}
