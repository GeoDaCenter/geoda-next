import type {PlotExport,CanvasImageRef} from './CanvasImage.tsx';
import type {MultivariateMoranData} from './MultivariateMoran.tsx';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, StudyData, SelectSlots, RunModel, RecordView} from './types.ts';
import {MoranIsolates} from './MoranIsolates.tsx';
import {WindowFrame} from './WindowFrame.tsx';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {randomSeed} from './randomization.ts';
import {useSeed} from './useSeed.ts';
import {EmpiricalBayesRates} from './EmpiricalBayesRates.tsx';
import {PeriodComparison} from './PeriodComparison.tsx';
import {MoranBoundary,MoranInterpretation} from './MoranInterpretation.tsx';
import {MoranInference} from './MoranInference.tsx';
import {Plot,style} from './Explore.tsx';
import {MultivariateMoran,initialMoranFields,SpaceTimeRegression,VariableLists} from './MultivariateMoran.tsx';
import {groupOf,periodLabel,moranPeriods} from './periods.ts';
import commands from './commands.json';

import {usePlotText} from './locale.tsx';
import {plotImage,usePlotPng} from './PlotSettings.tsx';
import {useDark,paper,darkPaper} from './Appearance.tsx';
import {moranColumns,moranOutputs,moranDefaults as defaults,moranSpec,moranRequest,validGeography,validMoranTime} from './moranViews.ts';

export type MoranScatterPlotFit = LegacyRecord & {
  z: number[];
  lag: number[];
  slots: number[];
  curve: number[][];
  intercept: number;
  i: number;
  n: number;
  quadrant: number[];
};

type MoranScatterPlotSharedScale = LegacyRecord & {
  limits: number[];
  whole: boolean;
  ticks: number[];
};

type MoranScatterPlotSettings = LegacyRecord & {
  fixed: boolean;
  axisDigits: number;
  origin: boolean;
  shape: string;
  linear: boolean;
  digits: number;
  background?: string;
  regimes: boolean;
  status: boolean;
  line?: string;
  point?: string;
  dynamic: boolean;
  neighborCount?: number;
  epsg?: number;
  metric?: string;
  lowess: boolean;
  span: number;
  iterations: number;
  delta: number;
};

type MoranScatterPlotData = MultivariateMoranData &
  StudyData & {
    x: string;
  };

type MoranScatterPlotRandom = LegacyRecord & {
  histogram: LegacyRecord & {
    counts: number[];
    min: number;
    max: number;
    observedBin: number;
    tail: string;
  };
  p: number;
  permutations: number;
  seed: number;
  expected: number;
  mean: number;
  sd: number;
  z: number;
  values: number[];
  inference: number;
};

type MoranScatterPlotTime = import('./VariableColumn.tsx').VariableColumnTime;

export type MoranScatterPlotView = LegacyRecord & {
  options: LegacyRecord & {weights: string; permutations?: number; seed?: number};
  fields: string[];
  kind: string;
};

type MoranScatterPlotInitialFit = MoranScatterPlotNext & {selectionMask: string};

type MoranScatterPlotDraft = LegacyRecord & {
  fields: string[];
  name: string;
  revision: number;
  result: MoranScatterPlotResult | null;
  random: MoranScatterPlotRandom | null;
  analysis: React.ComponentProps<typeof MoranInference>['value'] | null;
};

type MoranScatterPlotResult = {
  full: MoranScatterPlotFit;
  selected: MoranScatterPlotFit;
  other: MoranScatterPlotFit;
  isolateSlots: number[];
  save: [string, number[]];
  key: string;
  mask: string;
  dynamic: boolean;
  boundary: React.ComponentProps<typeof MoranBoundary>['boundary'];
  name: string;
  fields: string[];
};

type MoranScatterPlotReview = MoranScatterPlotResult;

type MoranScatterPlotPeriods = LegacyRecord & {
  axisLabels: string[];
  conflicts?: string[];
  missingPeriods: MoranScatterPlotMissingPeriodItem[];
  fields: string[];
};

type MoranScatterPlotMissingPeriodItem = LegacyRecord & {
  period: number;
};

type MoranScatterPlotNext = Omit<MoranScatterPlotResult, 'key' | 'mask' | 'dynamic'> & {random: MoranScatterPlotRandom};

const format=(n: number,d=4)=>Number.isFinite(n)?n.toFixed(d):'—';
const palette={full:'#593681',selected:'#b52939',other:'#394451'};
const description={full:'All',selected:'Selected',other:'Unselected'};
const quad=['','High–High','Low–Low','Low–High','High–Low'];
const modes=(e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>)=>e.shiftKey?'add':e.altKey?'subtract':e.metaKey||e.ctrlKey?'toggle':'replace';
const mainLabels=(kind: string,fields: string[],t: (text: string) => string)=>{
  const x=kind==='moranDiff'?fields.join(' − '):kind==='moranEB'?fields.join(' / '):fields[0];
  return [x,t('Lagged')+' '+(kind==='moranBi'?fields[1]:x)];
};
// LisaScatterPlotCanvas shares the full sample's symmetric extent across
// both axes and all regimes. AxisScale rounds outwards after 10% padding.
function moranScale(fit?: MoranScatterPlotFit){
  if(!fit)return;
  let mag=0;
  for(const i of fit.slots)mag=Math.max(mag,Math.abs(fit.z[i]),Math.abs(fit.lag[i]));
  if(!mag)return;
  const unit=10**(Math.floor(Math.log10(2.4*mag))-1);
  const bound=Math.ceil(1.2*mag/unit)*unit;
  const step=Math.floor((bound*2/unit)/5)*unit;
  const ticks=Array.from({length:step*6<=2*bound?7:6},(_,i)=>i*step/(2*bound));
  return {limits:[-bound,bound],ticks,whole:Number.isInteger(bound)&&Number.isInteger(step)};
}

function moranPng(root: HTMLDivElement | null,plots:Record<string,CanvasImageRef>,bg: string){
  const dpr=Math.min(3,window.devicePixelRatio||1);
  const image=document.createElement('canvas');
  const panels=Array.from(root!.children) as HTMLElement[];
  const widths=panels.map(p=>Math.round(p.offsetWidth*dpr));
  image.width=widths.reduce((a,b)=>a+b,0);
  image.height=Math.round(root!.clientHeight*dpr);
  if(!image.width||!image.height||image.width*image.height>25000000)throw Error('Resize the plot and try again.');
  const ctx=image.getContext('2d')!;
  ctx.fillStyle=bg;ctx.fillRect(0,0,image.width,image.height);
  ctx.textAlign='center';ctx.textBaseline='middle';
  let x=0;
  for(const [i,panel] of panels.entries()){
    const exportPanel=plots[panel.dataset.moranPanel!].current;
    const canvas=exportPanel?.(bg,true);
    const title=panel.querySelector('header')!;
    const middle=x+widths[i]/2;
    const top=(image.height-(canvas?.height??0))/2+14*dpr;
    ctx.font='600 '+13*dpr+'px system-ui';
    ctx.fillStyle=darkPaper(bg)?'#d9e4ff':palette[panel.dataset.moranPanel as keyof typeof palette];
    ctx.fillText(Array.from(title.children,c=>c.textContent).join('   '),middle,top-14*dpr,widths[i]-10*dpr);
    if(canvas)ctx.drawImage(canvas,Math.round(middle-canvas.width/2),Math.round(top));
    x+=widths[i];
  }
  return new Promise<Blob>((resolve,reject)=>image.toBlob(blob=>blob?resolve(blob):reject(Error('Could not encode the plot.')),'image/png'));
}

const unbrushed: number[]=[];
export function Panel({panel,fit,isolates,axis,sharedScale,settings,data,probe,exportPlot,selected,onSelect,onPreview,onCancel}: {
  panel: string;
  fit: MoranScatterPlotFit;
  isolates?: number;
  axis: string[];
  sharedScale?: MoranScatterPlotSharedScale;
  settings: MoranScatterPlotSettings;
  data: MoranScatterPlotData;
  probe?: boolean;
  exportPlot?:CanvasImageRef;
  selected: number[];
  onSelect: SelectSlots;
  onPreview: SelectSlots;
  onCancel: () => void;
}){
  const {fixed,axisDigits,origin,shape,linear,digits}=settings;
  const t=usePlotText(),dark=useDark(),bg=settings.background??paper(dark),night=darkPaper(bg);
  const colors=night?{full:'#dca1ed',selected:'#ff8a8a',other:'#82bfff'}:palette;
  const color=panel==='full'?settings.line??colors.full:colors[panel as keyof typeof colors];
  const options=useMemo(()=>fit&&({
    columns:{[axis[0]]:fit.z,[axis[1]]:fit.lag},kind:'SCATTER',standard:true,contextMenu:true,
    sharedScale,fixed,axisDigits:sharedScale?.whole?0:axisDigits,origin,shape,names:axis,curve:fit.curve,paper:bg,t,point:panel==='full'?settings.point??(night?'#85caff':'#367ab6'):color,
  }),[fit,axis,sharedScale,shape,fixed,axisDigits,origin,panel,color,bg,settings.point,night,t]);
  function line(ctx: CanvasRenderingContext2D,{x,y,w,h,dx,dy}: { x: number; y: number; w: number; h: number; dx: number[]; dy: number[] }){
    if(!linear)return;
    const Y=(t: number)=>y+h*(dy[1]-fit.intercept-t*fit.i)/(dy[1]-dy[0]);
    ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
    ctx.beginPath();ctx.moveTo(x,Y(dx[0]));ctx.lineTo(x+w,Y(dx[1]));
    ctx.lineWidth=2;ctx.strokeStyle=color;ctx.stroke();ctx.restore();
  }
  return <div className="mor-panel" data-moran-panel={panel} data-curve={fit?.curve?.length} data-moran-bound={sharedScale?.limits[1]} style={{'--moran-paper':bg}}>
    <header style={{color:dark?'#d9e4ff':palette[panel as keyof typeof palette]}}>
      <span>{t(description[panel as keyof typeof description])} {fit&&'· '+fit.n}
        {panel==='full'&&isolates!>0&&<span data-moran-excluded={isolates}> · {isolates} {t('isolates excluded')}</span>}
      </span>
      <strong data-moran-i={fit?.i}>{panel!=='full'&&!settings.dynamic?t('Slope'):t('Moran’s I')} = {format(fit?.i,digits)}</strong>
    </header>
    {fit?<Plot data={{keys:data.keys,columns:options.columns}} {...{options,probe,exportPlot,onSelect,onPreview,onCancel,selected}} overlay={line}/>:
      <div className="xp-empty">{t('Select at least two distinct values with neighbors in this subset.')}</div>}
  </div>;
}

function Reference({observed,random,simulate,busy}: {
  observed: number;
  random: MoranScatterPlotRandom;
  simulate: () => void;
  busy: boolean;
}){
  const t=usePlotText(),dark=useDark(),[menu,place]=useState<LegacyRecord | null>(null);
  const {min,max,counts,observedBin:mark,tail}=random.histogram;
  const step=600/counts.length,top=Math.max(...counts,counts[mark]+1);
  const left=tail==='left',label=t(left?'Left tail':'Right tail');
  const ink=dark?'#e4edf5':'#172e43',cherry=dark?'#ee88ab':'#80003b',blue=dark?'#76baff':'#0000ee';
  const x=(i: number)=>12+i*step,edge=(i: number)=>min+i*(max-min)/counts.length;
  function context(e: React.MouseEvent<HTMLElement | SVGElement>){
    e.preventDefault();e.stopPropagation();
    const box=e.currentTarget.getBoundingClientRect();
    place({left:Math.max(0,Math.min(box.width-90,e.clientX-box.left)),
      top:Math.max(0,Math.min(box.height-42,e.clientY-box.top))});
  }
  return <div data-moran-reference="" style={{position:'relative'}} onContextMenu={context}>
    <div className="mor-summary">
      <b data-moran-p={random.p}>{t('Pseudo p-value')} = {random.p.toFixed(6)}</b>
      <span>{random.permutations} {t('permutations')} · {t('Seed')} {random.seed}</span>
    </div>
    <svg viewBox="0 0 624 184" aria-label={t('Permutation reference distribution')} role="img">
      {counts.map((v: number,i: number)=>{
        const inTail=left?i<mark:i>mark;
        const height=i===mark?145:145*v/top;
        return <rect x={x(i)} y={153-height} width={step} height={height}
          key={i} data-bin={i} data-count={v} data-part={i===mark?'observed':inTail?'tail':'body'}
          fill={i===mark?'#31a354':inTail?blue:cherry}>
          <title>{i===mark?t('Observed Moran’s I')+' = '+format(observed):format(edge(i),3)+' … '+format(edge(i+1),3)} · {v} {t('permutations')}</title>
        </rect>;
      })}
      <path d="M12 153H612" stroke={ink}/>
      <rect data-zero="" x={310.8} y={6} width={2.4} height={147} fill="white" stroke="#141414" strokeWidth={.8}/>
      <g fill={ink}>
        <text x={12} y={173}>{min}</text>
        <text x={612} y={173} textAnchor="end">{max}</text>
        <text x={312} y={173} textAnchor="middle">{t('Moran’s I · observed in green')} · {label}</text>
      </g>
    </svg>
    <div className="mor-summary">{Object.entries({'I':observed,'E[I]':random.expected,Mean:random.mean,'Std. dev.':random.sd,z:random.z}).map(([k,v])=>
      <span key={k}>{t(k)} <b>{format(v)}</b></span>)}</div>
    {menu&&<div role="menu" style={{position:'absolute',...menu}} onKeyDown={e=>{
      if(e.key==='Escape'){e.stopPropagation();place(null)}
    }}>
      <button role="menuitem" type="button" autoFocus data-rerun-moran="" disabled={busy}
        onBlur={()=>place(null)} onClick={()=>{place(null);simulate()}}>{t('Run')}</button>
    </div>}
  </div>;
}

export function Variable({data,time,field,onChange,id='moran23-variable'}: {
  data: MoranScatterPlotData;
  time: MoranScatterPlotTime;
  field: string;
  onChange: (v: string[]) => void;
  id?: string;
}){
  return <VariableLists single variableId={id} periodId={id+'-period'} fields={[field]} {...{data,time,onChange}}/>;
}

const css=`
.mor-root{position:relative;overflow:auto}
.mor-root .mor-panel .xp-area{background:var(--moran-paper)}
.mor-root .mor-status{padding:4px 12px;font-size:12px;display:flex;gap:12px;border-top:1px solid #8294a355}
.mor-root input[type=color]{width:34px;height:24px;padding:1px}
.mor-root .xp-row{flex-shrink:0}
.mor-root .xp-row button,.mor-root .xp-row select,.mor-root .mor-popup button,.mor-root #moran24-compare{max-width:185px}
.mor-root input:not([type=checkbox]){min-width:40px;width:105px;padding:4px 6px;border-radius:5px;border:1px solid #bdccd6;color:inherit;background:white}
.mor-root input[type=checkbox]{accent-color:#007971}
.mor-root .mor-panels{flex:1;display:flex;min-height:260px;overflow-x:auto}
.mor-root .mor-panel{display:flex;min-width:216px;flex-direction:column;flex:1;border-left:1px solid #dee8ed}
.mor-root .mor-panels [data-moran-panel=full]{flex:2}
.mor-root .mor-panels .mor-panel:not([data-moran-panel=full]){align-self:center;height:62%;min-height:232px}
.mor-root .mor-panels .mor-panel:not([data-moran-panel=full]) .xp-caption{display:none}
.mor-root .mor-panel header,.mor-root .mor-summary{display:flex;align-items:center;justify-content:space-between;font-size:12px;gap:8px;padding:10px;flex-wrap:wrap}
.mor-root .mor-panel header strong{font-size:15px}
.mor-root .mor-popup{position:absolute;z-index:7;right:10px;top:54px;width:min(620px,96%);padding:13px;max-height:calc(100% - 64px);overflow:auto;background:white;border:1px solid #bfccd7;box-shadow:0 8px 24px #18365535;border-radius:10px}
.mor-root .mor-popup h3{margin:3px auto 3px 0;font-size:15px}
.mor-root .mor-popup .xp-row{padding:7px 0}
.mor-root .mor-popup input[type=number]{width:86px}
.mor-root .mor-popup input#mor-seed{width:146px}
.mor-root .mor-popup svg{width:100%;font:12px system-ui;fill:#38516a}
.mor-root .mor-popup .mor-summary{background:#eff7fa;border-radius:6px}
.mor-root .mor-popup [data-moran-p]{color:#006e5a;font-size:15px}
.mor-root [role=alert]{padding:9px 15px;background:#fff0e8;color:#912a10}
.mor-root .mor-primary{background:#007970;border-color:#007970;color:white}
.mor-root [disabled]{opacity:.5;cursor:default}
.mor-root .mor-root-title{white-space:nowrap}
`;

export function MoranScatterPlot({linkedTitle,view,epoch,owner,record,initialFit,kind,data,time,activeWeights,weightNames=[],selected,onSelect,onPreview,onCancel,onClose,run,onStatistics}: {
  linkedTitle?: string;
  view: MoranScatterPlotView;
  epoch: number|string;
  owner: number;
  record: RecordView;
  initialFit?: MoranScatterPlotInitialFit;
  kind: string;
  data: MoranScatterPlotData;
  time: MoranScatterPlotTime;
  activeWeights?:string;
  weightNames?: string[];
  selected: number[];
  onSelect: SelectSlots;
  onPreview: SelectSlots;
  onCancel: () => void;
  onClose: () => void;
  run: RunModel;
  onStatistics?: (statistics: LegacyRecord | null) => void;
}){
  const t=usePlotText(),dark=useDark(),uni=kind==='moran';
  const saved=view?.kind===kind?view:null,initial=saved?.options;
  const [fields,choose]=useState(()=>saved?.fields??(uni?['INCPERCAP' in data.columns?'INCPERCAP':data.x]:initialMoranFields(data,time,kind)));
  const [name,pick]=useState(initial?.weights??activeWeights??'');
  const [settings,set]=useState(() => ({...defaults,...initial}) as MoranScatterPlotSettings);
  const first=useRef(!!saved);
  const [popup,open]=useState('');
  const [editing,edit]=useState(false);
  const draft=useRef<MoranScatterPlotDraft>(null);
  function cancel(){
    const old=draft.current;
    if(!old)return onClose();
    choose(old.fields);pick(old.name);submit(old.revision);accept(old.result);setRandom(old.random);analyze(old.analysis);
    draft.current=null;open('');edit(false);warn('');
  }
  const [error,warn]=useState('');
  const [busy,wait]=useState(false);
  const [result,accept]=useState<MoranScatterPlotResult | null>(null);
  const [revision,submit]=useState(saved?1:0);
  const [review,ask]=useState<MoranScatterPlotReview | null>(null);
  const [analysis,analyze]=useState<React.ComponentProps<typeof MoranInference>['value'] | null>(null);
  const [random,setRandom]=useState<MoranScatterPlotRandom | null>(null);
  const [alpha,level]=useState(.05),[kept,keep]=useState<React.ComponentProps<typeof MoranInterpretation>['kept']>([]);
  const [permutations,setPerm]=useState(initial?.permutations?[99,199,499,999].includes(initial.permutations)?String(initial.permutations):'other':'999');
  const [custom,setCustom]=useState(String(initial?.permutations??999));
  const {fixed:fixedSeed,fix,seed,setSeed:inputSeed}=useSeed();
  useEffect(()=>{if(initial?.seed!=null){fix(true);inputSeed(String(initial.seed))}},[]);
  const [periodSeed,periodValue]=useState<number | null>(null);
  const [saveRows,setSaveRows]=useState<{field:string;label:string;checked:boolean;output:string}[]>([]);
  const included=saveRows.filter(row=>row.checked);
  function reviseOutput(i: number,patch: LegacyRecord){
    setSaveRows(rows=>rows.map((row,j)=>i===j?{...row,...patch}:row));
  }
  const panels=useRef<HTMLDivElement>(null);
  const plots=useMemo(()=>({selected:React.createRef<PlotExport>(),full:React.createRef<PlotExport>(),other:React.createRef<PlotExport>()}),[]);
  const sharedScale=useMemo(()=>moranScale(result?.full),[result?.full]);
  const renderPng=()=>moranPng(panels.current,plots,settings.background??paper(dark));
  const api=useRef(run),queue=useRef(Promise.resolve());
  api.current=run;
  const schedule=useMemo(()=>(spec: LegacyRecord)=>{
    const job=queue.current.then(()=>api.current(spec));
    queue.current=job.then(()=>{}).catch(()=>{});
    return job;
  },[]);
  const {regimes,dynamic,lowess,span,iterations,delta}=settings;
  const axis=useMemo(()=>mainLabels(kind,fields.map((f: string)=>periodLabel(time,f)),t),[kind,fields,t,time]);
  const periods: MoranScatterPlotPeriods | null=linkedTitle?null:moranPeriods(time,kind,fields,settings);
  const previousPeriod=useRef(time?.index);
  const replay=useRef<LegacyRecord>(null);
  function follow(next: string[]){
    if(!next.some((f: string,i)=>f!==fields[i]))return;
    replay.current=random?{seed:random.seed,permutations:random.permutations}:null;
    choose(next);accept(null);open('');setRandom(null);analyze(null);warn('');
  }
  useEffect(()=>{
    if(previousPeriod.current===time?.index||busy||editing||review)return;
    previousPeriod.current=time?.index;
    if(periods&&revision)follow(periods.fields);
  },[time?.index,busy,editing,review]);
  const fitKey=(version: number)=>JSON.stringify([kind,fields,name,lowess,span,iterations,delta,version]);
  const key=fitKey(revision);
  const ids=regimes?Array.from(selected):[];
  const mask=ids.join();
  usePlotPng(epoch,owner,!!result&&result.key===key&&result.mask===mask&&result.dynamic===dynamic&&!editing,renderPng);
  const ready=fields.length===(uni?1:2)&&new Set(fields).size===fields.length&&fields.every((field: string)=>Object.hasOwn(data.columns,field))&&validMoranTime(kind,fields,time)&&
    (name===''||name==='@rook'||name==='@knn'&&validGeography({neighborCount:settings.neighborCount,metric:settings.metric,epsg:settings.epsg})||weightNames.includes(name));
  const spec=(params: LegacyRecord)=>moranRequest({...settings,weights:name},{kind,fields,...params});
  function reset(){replay.current=null;first.current=false;if(result)record?.(null,null);submit(0);accept(null);warn('');setRandom(null);analyze(null);open('');}
  function change(v: string[]){reset();choose(v);}
  function update(patch: LegacyRecord){set(old=>({...old,...patch}));}
  function show(view: string){
    if(view==='Compare Periods'||view==='Compare Rates'){
      const value=random?.seed??(fixedSeed?Number(seed):randomSeed());
      if(!Number.isSafeInteger(value)||value<0||(!random&&fixedSeed&&!seed)){
        warn('Enter a nonnegative integer seed.');return;
      }
      periodValue(value);
    }
    warn('');open(view===popup?'':view);
  }
  function finish(fit:MoranScatterPlotResult){
    first.current=false;draft.current=null;edit(false);ask(null);
    warn('');accept(fit);setRandom(null);analyze(null);open('');submit(revision+1);
  }
  function go(){
    // Hold the requested fit outside the published state until confirmed.
    // Reusing it also keeps a single calculation per click.
    task(async()=>{
      const next=await schedule(moranSpec({kind,fields,options:{...settings,weights:name}},ids)) as MoranScatterPlotNext;
      const fit={...next,key:fitKey(revision+1),mask,dynamic};
      if(next.isolateSlots?.length)ask(fit);
      else finish(fit);
    });
  }
  useEffect(()=>{
    if(!revision||!ready)return;
    let stale=false;
    // Ignore queued previews superseded by a newer brush. Keep the main
    // display list stable while the two induced graphs are refitted.
    if(result?.key===key&&result.mask===mask&&result.dynamic===dynamic)return;
    const job=queue.current.then(async()=>{
      if(stale)return;
      const restore=first.current;
      const repeat=replay.current;
      const next=restore&&initialFit?.selectionMask===mask?initialFit:await api.current(moranSpec({kind,fields,options:{...settings,...repeat,weights:name}},ids,restore||!!repeat)) as MoranScatterPlotNext;
      if((restore||repeat)&&!stale){replay.current=null;first.current=false;setRandom(next.random??null);}
      if(stale)return;
      accept(old=>({...next,key,mask,dynamic,full:old?.key===key?old.full:next.full}));
    });
    queue.current=job.then(()=>{}).catch(e=>{if(!stale){record?.(null,null);warn(e.message);accept(null);}});
    return ()=>{stale=true;};
  },[key,ready,mask,dynamic]);
  useEffect(()=>{
    if(result&&onStatistics)onStatistics({i:result.full.i,n:result.full.n,fields,name,
      selected:result.selected?.i??null,other:result.other?.i??null,
      random:random?{p:random.p,seed:random.seed,mean:random.mean,sd:random.sd,z:random.z,permutations:random.permutations}:null});
  },[result,random]);
  useEffect(()=>{
    if(!result||result.key!==key||mask!==result.mask||dynamic!==result.dynamic)return;
    const {full,save}=result;
    const {seed:unusedSeed,permutations:unusedCount,...display}=settings;
    const options={...display,weights:name,...(initial?.seed!=null?{seed:initial.seed}:{}),...(random?{seed:random.seed,permutations:random.permutations}:{})};
    const {values,...inference}=random||{};
    record?.(fields,options,{...(periods?{missingPeriods:periods.missingPeriods,conflicts:periods.conflicts??[],axisLabels:periods.axisLabels}:{}),i:full.i,n:full.n,isolates:result.isolateSlots?.length??0,intercept:full.intercept,axes:axis,
      quadrants:quad.slice(1).map((_,i)=>full.slots.filter((j: number)=>full.quadrant[j]===i+1).length),
      selected:result.selected?.i??null,other:result.other?.i??null,random:random?inference:null,
      derived:save?.[0]??null,...(data.keys.length<=5000?{members:{keys:data.keys,isolateSlots:result.isolateSlots,z:full.z,lag:full.lag,quadrant:full.quadrant,derived:save?.[1]}}:{})});
  },[result,random,settings,time]);
  async function task(fn: () => void){
    warn('');wait(true);
    try{await fn();}catch(e){warn(errorMessage(e));}finally{wait(false);}
  }
  function analytical(){
    show('Analytical Inference');
    if(!analysis)task(async()=>analyze(await schedule(spec({analytical:true})) as React.ComponentProps<typeof MoranInference>['value']));
  }
  function simulate(){
    task(async()=>{
      const times=Number(permutations==='other'?custom:permutations);
      if(!Number.isInteger(times)||times<9||times>99999)throw Error('Choose between 9 and 99,999 permutations.');
      const value=fixedSeed?Number(seed):randomSeed();
      if((fixedSeed&&!seed)||!Number.isSafeInteger(value)||value<0)throw Error('Enter a nonnegative integer seed.');
      if(!fixedSeed)inputSeed(String(value));
      const next=await schedule(spec({seed:value,permutations:times})) as MoranScatterPlotNext;
      setRandom(next.random);
    });
  }
  function save(){
    task(async()=>{
      const fields=moranColumns({...result!.full,derived:result!.save?.[1]},included.map(row=>row.field),
        included.map(row=>row.output),Object.keys(data.columns));
      await schedule({model:'save_moran',keys:data.keys,fields});
      open('');
    });
  }
  function action(cmd: string){
    task(async()=>{
      open('');
      if(cmd==='selection')return schedule({model:'plot_selection'});
      await plotImage(cmd==='copy',renderPng(),epoch,'Moran Scatter Plot - '+fields.join(' - '));
    });
  }
  function toggle(k: string,label: string){
    return <label><input id={'moran23-'+k} type="checkbox" checked={settings[k] as boolean}
      onChange={e=>update({[k]:e.target.checked})}/>{t(label)}</label>;
  }
  function number(k: string,label: string,min: number,max: number,step=1){
    return <label>{t(label)}<input type="number" aria-label={label} key={k} defaultValue={settings[k] as number} min={min} max={max} step={step}
      onChange={e=>{if(e.target.value&&e.target.validity.valid)update({[k]:+e.target.value})}}
      onBlur={e=>{e.target.value=String(settings[k]);}}/></label>;
  }
  function savePopup(){
    const names=['MORAN_STD','MORAN_LAG',...(result?.save?[result.save[0]]:[])];
    const labels=['Standardized Data','Spatial Lag',kind==='moranEB'?'EB Rates':'Diff Values'];
    setSaveRows(names.map((field,i)=>({field,label:labels[i],checked:true,output:moranOutputs[i]})));
    show('Save Results');
  }
  const neighbors=validGeography({neighborCount:settings.neighborCount,metric:settings.metric,epsg:settings.epsg})?settings.neighborCount+'-NN · '+settings.metric:null;
  const variables=!linkedTitle&&<button data-moran-edit="" aria-expanded={editing} onClick={()=>{
    if(editing)return cancel();
    draft.current={fields,name,revision,result,random,analysis};edit(true);
  }}>{t('Variables & Weights')}…</button>;
  return <WindowFrame as="section" className="xp-root mor-root"
    pageLabel={t} heading={linkedTitle??(t(commands.Space[kind as keyof typeof commands.Space])+' · '+(kind==='moranBi'?axis[0]+' / '+axis[1]:axis[0]))} optionId="moran23-options"
    locked={!result||busy||!!popup} count={selected.length} onClose={onClose}
    shortcuts={result&&variables}
    actions={<>
      {variables}
      <button id="moran23-random" disabled={!result||busy} onClick={()=>show('Randomization')}>{t('Randomization')}…</button>
      {uni&&<button id="analytical34" disabled={!result||busy} onClick={analytical}>{t('Analytical Inference')}…</button>}
      <button id="moran23-save" disabled={!result||busy} onClick={savePopup}>{t('Save Results')}…</button>
      <hr/>
        {!linkedTitle&&name!=='@knn'&&kind==='moranEB'&&<button id="rates132" disabled={busy} onClick={()=>show('Compare Rates')}>{t('Compare Rates')}…</button>}
        {!linkedTitle&&name!=='@knn'&&kind==='moranDiff'&&<button id="periods76" disabled={busy} onClick={()=>show('Compare Periods')}>{t('Compare Periods')}…</button>}
    </>}
    pages={{
      'Time Variable Options':periods&&<div data-time-options="">
        {fields.map((f: string,i: number)=>{
          if(!groupOf(time,f))return null;
          const key=i?'syncSecond':'sync';
          return <label key={key}><input data-follow={i} type="checkbox" checked={settings[key]!==false} onChange={e=>{
            const enabled=e.target.checked;
            update({[key]:enabled});
            if(enabled&&!editing)follow(moranPeriods(time,kind,fields,{...settings,[key]:true})!.fields);
          }}/>{periods.axisLabels[i]} · {t('Synchronize with Time Player')}</label>;
        })}
      </div>,
      'Selection Shape':<>
          {['rectangle','circle','line'].map(shape=><button key={shape} aria-pressed={settings.shape===shape}
            onClick={()=>update({shape})}>{t(shape[0].toUpperCase()+shape.slice(1))}</button>)}
      </>,
      View:<>
        {toggle('status','Show Status Bar')}
        {toggle('regimes','Regimes Regression')}
        {regimes&&toggle('dynamic','Dynamic weights')}
          {toggle('origin','Axes Through Origin')}
          {toggle('fixed','Fixed Aspect Ratio Mode')}{number('digits','Display Precision',0,10)}{number('axisDigits','Axis Precision',0,8)}

      </>,
      Smoother:<>
        {toggle('linear','Linear Smoother')}
        {toggle('lowess','LOWESS')}
        <details><summary>{t('Edit LOWESS Parameters')}</summary>
          {number('span','Bandwidth',.01,1,.01)}{number('iterations','Iterations',0,10)}{number('delta','Delta Factor',.01,1,.01)}
        </details>
      </>,
      Color:<>
        {Object.entries({line:'Regression Line Color',point:'Point Color',background:'Background Color'}).map(([key,label])=>
          <label key={key}>{t(label)}<input type="color" data-moran-color={key}
            value={settings[key] as string??(key==='line'?(dark?'#dca1ed':palette.full):key==='point'?(dark?'#85caff':'#367ab6'):paper(dark))}
            onChange={e=>update({[key]:e.target.value})}/></label>)}
        <button onClick={()=>update({line:undefined,point:undefined,background:undefined})}>{t('Use theme colors')}</button>
      </>,
      'Save & Export':<>
          <button disabled={!selected.length} onClick={()=>action('selection')}>{t('Save Selection')}</button>
          <button data-copy-moran="" onClick={()=>action('copy')}>{t('Copy Image to Clipboard')}</button>
          <button data-save-moran="" onClick={()=>action('export')}>{t('Save Image As')}…</button>
      </>
    }}
    onKeyDown={e=>{
    if(e.key==='Escape'&&editing&&!popup){e.stopPropagation();cancel();return}
    if(e.key==='Escape'&&popup){e.stopPropagation();open('');}
    }}>
    <style>{style+css}</style>
    {review&&<MoranIsolates t={t} count={review.isolateSlots.length} total={data.keys.length}
      cancel={()=>{ask(null);cancel()}} accept={()=>finish(review)}/>}
    {!linkedTitle&&<fieldset className="xp-row xp-controls" style={{margin:0,border:'none',display:result&&!editing?'none':undefined}} disabled={busy}>
      <legend>{t(kind==='moranDiff'?'Differential Moran Variable Settings':kind==='moranEB'?'Empirical Bayes Rate Standardization Variables':kind==='moranBi'?'Bivariate Moran Variable Settings':'Variable Settings')}</legend>
      {!weightNames.length&&!activeWeights&&<div role="status" data-moran-no-weights="" style={{flexBasis:'100%'}}>
        <strong>{t('No Weights Found')}</strong> · {t('Load weights in Tools → Weights Manager or use first-order Queen or Rook below.')}
      </div>}
      {uni?<Variable data={data} time={time} field={fields[0]} onChange={change}/>:
        <MultivariateMoran {...{data,time,kind,fields}} onChange={change}/>}
      <label>{t('Weights')}
        <select id="moran23-weights" value={name} onChange={e=>{reset();pick(e.target.value)}}>
          {neighbors&&<option value="@knn">{neighbors}</option>}
          <option value="">{t('Queen · first order')}</option>
          {!weightNames.includes('@rook')&&<option value="@rook">{t('Rook · first order')}</option>}
          {weightNames.map((s: string)=><option key={s}>{s}</option>)}
        </select>
      </label>
      <button className="mor-primary" id="moran23-run" disabled={!ready} onClick={go}>{t('OK')}</button>
      <button id="moran23-cancel" onClick={cancel}>{t('Cancel')}</button>
    </fieldset>}
    {error&&!popup&&<div role="alert">{t(error)}</div>}
    {result?<>
      {!!periods?.conflicts?.length&&<div data-axis-conflict="" role="status">
        {t('A fixed axis already shows this period')} · {periods.conflicts.map((f: string)=>periodLabel(time,f)).join(', ')}
      </div>}
      {!!periods?.missingPeriods.length&&<div data-axis-gap="" role="status">
        {t('No variable for this period')} · {periods.missingPeriods.map((g: MoranScatterPlotMissingPeriodItem)=>time.labels[g.period]).join(', ')} → {periods.axisLabels.join(' × ')}
      </div>}
      {regimes&&<div style={{height:70,flexShrink:0,overflow:'auto'}}>
        {result.boundary?<MoranBoundary boundary={result.boundary} {...{dynamic,onSelect}} mode={modes}/>:
          <div className="xp-row">{t('Brush to compare selected and unselected observations.')}</div>}
      </div>}
      <div className="mor-panels" ref={panels} onPointerDown={()=>open('')}>
        {(regimes?['selected','full','other']:['full']).map(panel=>
          <Panel key={panel} isolates={result.isolateSlots?.length??0} fit={panel==='other'&&!ids.length||panel==='selected'&&ids.length===data.keys.length?result.full:result[panel as 'other'|'selected'|'full']}
            {...{panel,axis,sharedScale,settings,data,onSelect,onPreview,onCancel}} selected={panel==='full'?selected:unbrushed}
            probe={!!onStatistics} exportPlot={plots[panel as keyof typeof plots]}/>)}
      </div>
      <div className="xp-row">
        {quad.slice(1).map((label,k)=>{
          const slots=result.full.slots.filter((i: number)=>result.full.quadrant[i]===k+1);
          return <button key={label} disabled={!slots.length} data-moran-quad={k+1} onClick={e=>onSelect(slots,modes(e))}>
            {t(label)} · {slots.length}
          </button>;
        })}
        {!linkedTitle&&name!=='@knn'&&kind==='moranBi'&&<SpaceTimeRegression {...{time,data,fields,result,selected,onSelect,onPreview,onCancel,name,random}} run={schedule}/>}
      </div>
      {settings.status&&<footer className="mor-status" data-moran-status="">
        <span>{name===''?t('Queen · first order'):name==='@rook'?t('Rook · first order'):name==='@knn'?neighbors:name}</span>
        <span>{result.full.n} {t('observations')} · {data.keys.length-result.full.n} {t('missing or isolated')}</span>
        <span>{selected.length} {t('selected')}</span>
        {random&&<span>{t('Pseudo p-value')} = {random.p} · {random.permutations} {t('permutations')}</span>}
      </footer>}
    </>:<div className="xp-empty">{revision&&!error?t('Computing…'):t('Choose variables and weights, then click OK. Use Tools → Weights Manager for other neighbor definitions.')}</div>}
    {popup&&result&&<div className="mor-popup" role="dialog" aria-label={popup}>
      <div className="xp-row"><h3>{t(popup)}</h3>
        <button id="moran23-done" onClick={()=>open('')}>{t('Done')}</button></div>
      {error&&<div role="alert">{t(error)}</div>}
      {popup==='Compare Rates'&&<EmpiricalBayesRates {...{data,fields,name,settings,Panel,result,random,selected,onSelect,onPreview,onCancel}}
        run={schedule} seed={periodSeed!} permutations={random?.permutations??999} probe={!!onStatistics}/>}
      {popup==='Compare Periods'&&<PeriodComparison {...{data,fields,name,settings,Panel,selected,onSelect,onPreview,onCancel}}
        run={schedule} seed={periodSeed!} permutations={random?.permutations??999}/>}
      {popup==='Analytical Inference'&&(busy?<p>{t('Computing weight moments…')}</p>:
        <MoranInference value={analysis!} keys={data.keys} select={(slots,e)=>onSelect(slots,modes(e))}/>)}
      {popup==='Save Results'&&<>
        {saveRows.map(({output,field,checked,label},i)=><div key={output} className="xp-row" data-moran-output={output}>
          <label style={{minWidth:170}}>
            <input type="checkbox" checked={checked} disabled={busy} onChange={e=>reviseOutput(i,{checked:e.target.checked})}/>
            {t(label)}
          </label>
          <input aria-label={t(label)} type="text" maxLength={64} value={field} disabled={!checked||busy}
            onChange={e=>reviseOutput(i,{field:e.target.value})}/>
        </div>)}
        <button disabled={busy||!included.length} id="moran23-apply" className="mor-primary" onClick={save}>{t('Save to Table')}</button>
      </>}
      {popup==='Randomization'&&<>
        <div className="xp-row">
          <label>{t('Permutations')}
            <select id="moran23-permutations" value={permutations} onChange={e=>setPerm(e.target.value)}>
              {[99,199,499,999].map(n=><option key={n}>{n}</option>)}<option value="other">{t('Other…')}</option>
            </select>
          </label>
          {permutations==='other'&&<input aria-label={t('Other permutations')} value={custom} min={9} max={99999} type="number" onChange={e=>setCustom(e.target.value)}/>}
          <label><input type="checkbox" checked={fixedSeed} onChange={e=>fix(e.target.checked)}/>{t('Use Specified Seed')}</label>
          <label>{t('Seed')}<input type="number" min={0} id="mor-seed" disabled={!fixedSeed} value={seed} onChange={e=>inputSeed(e.target.value)}/></label>
          <button id="moran23-permute" className="mor-primary" disabled={busy} onClick={simulate}>{t(busy?'Running…':'Run')}</button>
        </div>
        {random&&<Reference observed={result.full.i} {...{random,simulate,busy}}/>}
        {random&&uni&&<MoranInterpretation {...{result,random,alpha,level,kept}} update={keep}/>}
      </>}
    </div>}
  </WindowFrame>;
}
