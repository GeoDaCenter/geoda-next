import type {PairSamplingResult} from './PairSampling.tsx';
import {errorMessage} from './errorMessage.ts';
import type {SelectSlots, LegacyRecord, StudyData, RunModel, RecordView} from './types.ts';
import {useDark,paper} from './Appearance.tsx';
import {usePlotText} from './locale.tsx';
import {expandedColumns,periodLabel,periodColumns,groupOf} from './periods.ts';
import {VariablePicker} from './VariablePicker.tsx';
import {pairSlider,pairCsv,pairSpec,pairSummary,pairOptions} from './pairViews.ts';
import {histogramColors} from './histogramColors.ts';
import {embeddingPng,useEmbeddingPng} from './EmbeddingPlot.tsx';
import {ImageDimensions} from './ImageDimensions.tsx';
import {plotImage} from './PlotSettings.tsx';
import {AnalysisFrame} from './WindowFrame.tsx';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {readRandomization,observeRandomization,randomSeed} from './randomization.ts';
import {useBrush} from './Brush.tsx';
import {PairSamplingOptions,PairSamplingReport,SampledPairDetails} from './PairSampling.tsx';

type DistancePlotsBin = {
  lower: number;
  upper: number;
};

type DistancePlotsResult = PairSamplingResult & {
  bins: DistancePlotsBinItem[];
  lowess: number[];
  range: {estimate: number; lower: number; upper: number};
  curve: [number, number][];
  pairs: number[][];
  draws: {seed: number};
  bound: number;
  units: string;
  count: number;
  evaluated: number;
  n: number;
  omitted: number;
  min: number;
  max: number;
};

type LoessOptions = {
  span: number;
  degree: number;
  family: string;
};

type DistancePlotsCurrent = {
  bandwidth: number;
  iterations: number;
  delta: number;
};

type DistancePlotsLinked = {
  selected: number[];
  onSelect: SelectSlots;
};

type DistancePlotsSmooth = {
  bandwidth: number;
  iterations: number;
  delta: number;
};

type DistancePlotsBinItem = DistancePlotsBin & {
  slots: number[];
  avg: number;
  count: number;
};

type DistancePlotsBarItem = {
  slots: number[];
  y: number | null;
  x: number;
  h: number;
  count: number;
  linked: number;
  avg: number;
  lower: number;
  upper: number;
};

type CorrelationBin = {
  slots: number[];
  linked: number;
};

type DistancePlotsPalette = {
  background: string;
  points: string;
  line: string;
};

type DistancePlotsTime = {
  labels: string[];
  index: number;
  groups: {name: string; fields: string[]}[];
};

type DistancePlotsData = StudyData & {
  x: string;
  epsg: number;
};

type DistancePlotsView = {
  fields: string[];
  options: {
    coordinates: string[];
    valueRange: number[];
    metric: string;
    intervals: number;
    sampleSize: number;
    seed: number;
    pairSampling: string;
    half: boolean;
    cutoff: string | number;
    diagonal: boolean;
    span: number;
    degree: number;
    family: string;
    variableDistance: string;
    statistics: boolean;
    points: boolean;
    digits: number;
    bandwidth: number;
    iterations: number;
    delta: number;
    line: string;
    markColor: string;
    background: string;
    axisDigits: number;
    status: boolean;
  };
  kind: string;
};

type DistancePlotsInitialFit = DistancePlotsResult & {
  distanceBounds: Parameters<typeof pairSlider>[1] & {units: string};
};

const format=(v: number,d=3)=>v==null?'—':v.toLocaleString('en-US',{maximumFractionDigits:d});
const unique=(ids: number[])=>Array.from(new Set<number>(ids)).sort((a,b)=>a-b);
const xy=(i:number|string,j:number|string)=>i+','+j;
const left=61,right=681;
const sx=(d: number,bound: number)=>left+d/bound*(right-left);
const mid=(b: DistancePlotsBin)=>(b.lower+b.upper)/2;
const orange='#f5681c',ink='currentColor';
async function save(r: DistancePlotsResult | null,format: string,epoch: number|string,project: string){
  if(!r)throw Error('Run the analysis before exporting.');
  const rows=format==='rowsCsv';
  const csv=pairCsv(r,format);
  const stem=String(project||'GeoDa').replace(/[^a-zA-Z0-9_-]+/g,'_').slice(0,100);
  const name=rows?(r.pairs?'distance':'correlogram'):(r.pairs?stem+'_dist':stem+'_correlogram');
  if(window.study?.savePairCsv)return window.study.savePairCsv({name,extension:'csv',epoch,bytes:new TextEncoder().encode(csv)});
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');
  a.href=url;a.download=name+'.csv';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function Axis({lo,hi,top,bottom,bound,units,precision,horizontal=true}: {
  lo: number;
  hi: number;
  top: number;
  bottom: number;
  bound: number;
  units: string;
  precision: number;
  horizontal?: boolean;
}){
  const t=usePlotText();
  return <g fill={ink} fontSize={11}>
    {Array.from({length:5},(_,i)=>{
      const y=top+(bottom-top)*i/4;
      return <g key={i}><line x1={left} x2={right} y1={y} y2={y} stroke="#d9e5ed"/>
        <text x={left-9} y={y+4} textAnchor="end">{format(hi-(hi-lo)*i/4,precision)}</text>
      </g>
    })}
    {horizontal&&Array.from({length:6},(_,i)=><text key={i} x={sx(i,5)} y={bottom+19} textAnchor="middle">
      {format(bound*i/5,precision)}
    </text>)}
    {horizontal&&<text x={(left+right)/2} y={bottom+40} fontSize={13} textAnchor="middle">{t('Geographic distance')} ({t(units)})</text>}
  </g>
}

const defaultLowessOptions={bandwidth:.2,iterations:5,delta:.02};
const defaultPlotPalette={line:null,points:null,background:null};
function LoessSetup({o,busy,apply,close}: {
  o: LoessOptions;
  busy: boolean;
  apply: (patch: LegacyRecord) => Promise<void>;
  close: () => void;
}){
  const t=usePlotText();
  return <form className="lowess76" data-loess="" onSubmit={e=>{
    e.preventDefault();
    const f=new FormData(e.currentTarget);
    apply({span:+f.get('span')!,degree:+f.get('degree')!,family:f.get('family')});
  }}>
    <fieldset disabled={busy}>
      <legend>{t('LOESS Setup')}</legend>
      <label>{t('Span')}<input autoFocus name="span" required type="number" min=".01" max="1" step="any" defaultValue={o.span}/></label>
      <label>{t('Degree')}<select name="degree" defaultValue={o.degree}>
        <option value="1">{t('Linear')}</option><option value="2">{t('Quadratic')}</option></select></label>
      <label>{t('Family')}<select name="family" defaultValue={o.family}>
        <option value="gaussian">{t('Gaussian')}</option><option value="symmetric">{t('Symmetric')}</option></select></label>
      <button>{t('Apply')}</button>
      <button type="button" onClick={close}>{t('Close')}</button>
    </fieldset>
  </form>
}
function LowessEditor({current,apply,close,busy}: {
  current: DistancePlotsCurrent;
  apply: (next: LegacyRecord) => Promise<void>;
  close: () => void;
  busy: boolean;
}){
  const t=usePlotText();
  return <form className="lowess76" onSubmit={e=>{
    e.preventDefault();
    const values=Object.fromEntries(new FormData(e.currentTarget));
    apply(Object.fromEntries(Object.entries(values).map(([k,v])=>[k,+v])));
  }}>
    <fieldset disabled={busy}>
      <legend>{t('Edit LOWESS Parameters')}</legend>
      <label>{t('Bandwidth')}<input name="bandwidth" type="number" min=".000001" max="1" step="any" defaultValue={current.bandwidth} required/></label>
      <label>{t('Iterations')}<input name="iterations" type="number" min="0" max="10" step="1" defaultValue={current.iterations} required/></label>
      <label>{t('Delta factor')}<input name="delta" type="number" min=".01" max="1" step="any" defaultValue={current.delta} required/></label>
      <button>{t('Apply')}</button><button type="button" data-lowess-reset="" title={t('Restore the original smoothing settings before applying.')} onClick={e=>{
        const inputs=e.currentTarget.form!.elements;
        for(const [key,value] of Object.entries(defaultLowessOptions))(inputs.namedItem(key) as HTMLInputElement).value=String(value);
      }}>{t('Reset')}</button>
      <details><summary>{t('Help')}</summary>{t('Bandwidth controls the local share of observations. Iterations reduce outlier influence. Delta skips nearby fits.')}</details>
      <button type="button" onClick={close}>{t('Cancel')}</button>
    </fieldset>
  </form>
}
// Like wxDC::DrawSpline, round the polyline through successive midpoints.
// The control points remain the actual Rust LOWESS/LOESS estimates.
function spline(points: number[][]){
  if(points.length<2)return '';
  const at=(i: number)=>xy(...points[i] as [number,number]);
  const middle=(i: number)=>xy((points[i][0]+points[i+1][0])/2,(points[i][1]+points[i+1][1])/2);
  let d='M'+at(0)+'L'+middle(0);
  for(let i=1;i<points.length-1;i++)d+='Q'+at(i)+' '+middle(i);
  return d+'L'+at(points.length-1);
}
function Corr({svg,r,precision,axis,showStatus,statistics,linked,smooth}: {
  svg: React.RefObject<SVGSVGElement | null>;
  r: DistancePlotsResult;
  precision: number;
  axis: number;
  showStatus:boolean;
  statistics:boolean;
  linked: DistancePlotsLinked;
  smooth: DistancePlotsSmooth;
}){
  const t=usePlotText();
  const dark=useDark(),curveColor=dark?'#dc96f0':'#64006e';
  const {bins,bound,units}=r;
  const [hover,set]=useState<number | null>(null);
  const chosen=new Set(linked.selected);
  const values=bins.flatMap((b: DistancePlotsBinItem,i: number)=>[b.avg??0,r.lowess[i]??0]);
  const lo=Math.min(-1,...values),hi=Math.max(1,...values);
  const y=(v: number)=>35+175*(hi-v)/(hi-lo);
  const freq=Math.max(...bins.map((b: DistancePlotsBinItem)=>b.count));
  const w=(right-left)/bins.length;
  const spacing=Math.max(1,Math.ceil((format(bound,axis).length*6.5+8)/w));
  const bars=bins.map((b: DistancePlotsBinItem,i: number)=>({...b,x:sx(mid(b),bound),y:b.avg==null?null:y(b.avg),
    h:97*b.count/freq,linked:b.slots.filter((s: number)=>chosen.has(s)).length,i}));
  const brush=useBrush(bins,([l,t,h,b]: number[])=>unique(bars.flatMap((p: DistancePlotsBarItem)=>
    ((p.y!=null&&l<=p.x&&p.x<=h&&t<=p.y&&p.y<=b)||
       (p.x+w/2>=l&&p.x-w/2<=h&&p.h&&t<=340&&b>=340-p.h))?p.slots:[])),linked,
       (_: unknown,i?: string)=>bins[Number(i)]?.slots||[]);
  const status=bars[hover!]??bars.findLast((b: CorrelationBin)=>b.linked===b.slots.length&&b.linked)??bars[0];
  return <>
    <svg {...brush.bind}
      ref={svg} viewBox="0 0 720 390" className="pair-chart" aria-label={t('Spatial Correlogram')}
      color={dark?'#dae4f2':'#183045'} fontFamily="system-ui,sans-serif" fontSize={13}>
      <path d="M0 0H720V390H0Z" fill={paper(dark)}/>
      <text x={left} y={19} fill={ink}>{t('Autocorrelation')}</text>
      <Axis {...{lo,hi,bound,units,precision:axis}} top={35} bottom={210} horizontal={false}/>
      <text x={right} textAnchor="end" y={19} fill={curveColor} fontSize={12}>
        {r.lowess.some((v: number)=>v!=null)?'LOWESS · '+t('bandwidth')+' '+smooth.bandwidth+' · '+smooth.iterations+' '+t('iterations')+' · δ '+smooth.delta:t('LOWESS needs two occupied bins')}
      </text>
      <text x={left} y={233} fill={ink}>{t('Number of pairs')}</text>
      <g fill={ink} fontSize={11}>
        <text x={left-9} y={247} textAnchor="end">{format(freq)}</text>
        <text x={left-9} y={344} textAnchor="end">0</text>
        <line x1={left} y1={340} x2={right} y2={340} stroke="#8aa0b1"/>
        {[1,2].map(i=><text key={i} x={left-9} y={344-97*i/3} textAnchor="end">{format(Math.round(freq*i/3))}</text>)}
        {Array.from({length:bins.length+1},(_,i)=><g key={i}>
          <line x1={left+i*w} x2={left+i*w} y1={340} y2={345} stroke={ink}/>
          {(i===bins.length||i%spacing===0&&i<=bins.length-spacing)&&
            <text data-distance-tick={i} x={left+i*w} y={359} textAnchor="middle">{format(bound*i/bins.length,axis)}</text>}
        </g>)}
        <text x={371} y={381} textAnchor="middle" fontSize={13}>{t('Geographic distance')} ({t(units)})</text>
      </g>
      <line x1={left} x2={right} y1={y(0)} y2={y(0)} strokeDasharray="6 3" stroke="#5b6474"/>
      {r.range&&<line x1={sx(r.range.estimate,bound)} x2={sx(r.range.estimate,bound)}
        y1={29} y2={210} stroke="#9a6571" strokeDasharray="3 3"/>}
      <path data-lowess76={JSON.stringify(r.lowess)}
        d={spline(r.lowess.flatMap((v: number,i: number)=>v==null?[]:[[bars[i].x,y(v)]]))}
        stroke={curveColor} strokeWidth="2.25" fill="none" pointerEvents="none"/>
      {bars.map((b: DistancePlotsBarItem,i: number)=>{
        const key='bin-'+i;
        return <g key={key} data-bin={i} data-count={b.count} data-linked={b.linked} data-value={b.avg}
          onPointerEnter={()=>set(i)}>
          {b.y!=null&&<circle data-slot={i} cx={b.x} cy={b.y} r={i===hover?5:3.5} fill={paper(dark)} stroke={dark?'#84caff':'#004ff1'} strokeWidth="1.6"/>}
          <rect data-slot={i} x={b.x-w/2} y={340-b.h} height={b.h} width={w} fill={histogramColors[i%histogramColors.length]} stroke={i===hover?ink:"none"}/>
          {b.linked>0&&<rect pointerEvents="none" x={b.x-w/2}
            y={340-b.h*b.linked/b.slots.length} height={b.h*b.linked/b.slots.length} width={w} fill={orange} fillOpacity=".35" stroke={orange} strokeWidth="1.3"/>}
        </g>
      })}
      {brush.overlay}
    </svg>
    {showStatus&&<div className="pair-readout" role="status">
      {format(status.lower,precision)} – {format(status.upper,precision)} {t(units)} · {format(status.count)} {t('pairs')}
      {' · '}I = {format(status.avg,precision)} · LOWESS = {format(r.lowess[status.i],precision)} · {status.linked} / {status.slots.length} {t('endpoints selected')}
    </div>}
    {statistics&&<table><thead><tr>{['Bin','Lower','Upper','Pairs','Correlation','Selected IDs'].map(s=><th key={s}>{t(s)}</th>)}</tr></thead>
      <tbody>{bars.map((b: DistancePlotsBarItem,i: number)=><tr key={i} onPointerEnter={()=>set(i)}>
        <td><button type="button" disabled={!b.count} onClick={()=>linked.onSelect(b.slots,'replace')}>{i+1}</button></td>
        <td>{format(b.lower,precision)}</td><td>{format(b.upper,precision)}</td><td>{format(b.count)}</td>
        <td>{format(b.avg,precision)}</td><td>{b.linked} / {b.slots.length}</td>
      </tr>)}</tbody></table>}
  </>
}

function Scatter({svg,r,points,range,precision,axis,showStatus,palette,linked}: {
  svg: React.RefObject<SVGSVGElement | null>;
  r: DistancePlotsResult;
  points:boolean;
  range: number[] | null;
  precision: number;
  axis: number;
  showStatus:boolean;
  palette: DistancePlotsPalette;
  linked: DistancePlotsLinked;
}){
  const t=usePlotText();
  const dark=useDark();
  const [info,show]=useState('');
  const {pairs,curve,units,bound:max}=r;
  const domain=useMemo(()=>{
    let hi=Math.max(...curve.map(([,v])=>v));
    const lo=Math.min(0,...curve.map(([,v])=>v));
    for(const p of pairs)hi=Math.max(hi,p[3]);
    return [lo,hi*1.02];
  },[r]);
  const [lo,hi]=range??domain;
  const y=(v: number)=>342-305*(v-lo)/(hi-lo);
  const layout=useMemo(()=>pairs.map(([i,j,d,v]: number[])=>[i,j,sx(d,max),y(v)]),[r,lo,hi]);
  const {base,active,highlighted}=useMemo(()=>{
    const selected=new Set(linked.selected),rest: string[]=[],paint: string[]=[];
    for(const [i,j,x,y] of layout){
      if(y<37||y>342)continue;
      const targets=selected.has(i)||selected.has(j)?paint:rest;
      targets.push('M'+xy(x.toFixed(2),y.toFixed(2))+'h.1');
    }
    return {base:rest.join(''),active:paint.join(''),highlighted:paint.length};
  },[layout,linked.selected]);
  function nearest([x,y]: number[]){
    let best=49,slot=-1;
    for(let k=0;k<layout.length;k++){
      const [, ,a,b]=layout[k];
      const d=(x-a)**2+(y-b)**2;
      if(b>=37&&b<=342&&d<best){best=d;slot=k}
    }
    return slot;
  }
  const brush=useBrush(layout,([l,t,r,b]: number[])=>unique(layout.flatMap(([i,j,x,y]: number[])=>
    x>=l&&x<=r&&y>=Math.max(37,t)&&y<=Math.min(342,b)?[i,j]:[])),linked,(p: number[])=>pairs[nearest(p)]?.slice(0,2)||[]);
  function hover(e: React.PointerEvent<HTMLElement | SVGElement>){
    brush.bind.onPointerMove(e);
    if(e.buttons||!points||!showStatus)return;
    const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform((e.currentTarget as SVGGraphicsElement).getScreenCTM()!.inverse());
    const row=pairs[nearest([pt.x,pt.y])];
    show(row?t('Distance')+' '+format(row[2],precision)+' '+t(units)+' · '+t('Variable distance')+' '+format(row[3],precision):'');
  }
  return <>
    <svg {...brush.bind} viewBox="0 0 720 393" className="pair-chart" data-x-bound={max} data-highlighted={highlighted}
      ref={svg} onPointerMove={hover} aria-label={t('Distance Scatter Plot')}
      color={dark?'#dae4f2':'#183045'} fontFamily="system-ui,sans-serif" fontSize={13}>
      <path d="M0 0H720V393H0Z" fill={paper(dark)}/>
      <text x={left} y={20} fill={ink}>{t('Variable distance')} · {t('standardized values')}</text>
      <rect x={left} y={37} width={right-left} height={305} fill={palette.background}/>
      <Axis {...{lo,hi,units,precision:axis}} top={37} bottom={342} bound={max}/>
      <svg x={left} y={37} width={right-left} height={305} viewBox={left+' 37 '+(right-left)+' 305'} overflow="hidden">
        {points&&<g strokeLinecap="round" fill="none">
          <path strokeOpacity=".3" strokeWidth="2" stroke={palette.points} d={base}/>
          <path strokeOpacity=".82" strokeWidth="2.5" stroke={orange} d={active}/>
        </g>}
        <path data-fit={JSON.stringify(curve)} d={spline(curve.map(([d,v]: [number, number])=>[sx(d,max),y(v)]))}
           fill="none" stroke={palette.line} strokeWidth={2.5}/>
      </svg>
      {brush.overlay}
    </svg>
    {showStatus&&<div role="status" className="pair-readout">{(points&&info)||t('Drag across distances to select both endpoints of each pair.')}
      {' · '}{format(highlighted)} {t('visible pairs linked')}</div>}
  </>
}

export function DistancePlots({time,data,kind,epoch,owner,onClose,run,view,record,initialFit,...linked}: {
  time: DistancePlotsTime;
  data: DistancePlotsData;
  kind: string;
  epoch: number|string;
  owner: number;
  onClose: () => void;
  run: RunModel;
  view: DistancePlotsView;
  record: RecordView;
  initialFit: DistancePlotsInitialFit;
  onSelect: SelectSlots; selected: number[]; [attribute: string]: unknown;
}){
  const t=usePlotText();
  const saved=view?.kind===kind?view:null,v=saved?.options;
  const names=expandedColumns(Object.keys(data.columns),time);
  const labelFor=(f: string)=>periodLabel(time,f);
  const scatter=kind==='distanceScatter';
  const title=t(scatter?'Distance Scatter Plot':'Spatial Correlogram');
  const example=names.includes('COORD_X')&&names.includes('COORD_Y');
  const [fields,setFields]=useState<string[]>(saved?.fields??[names.includes('LLP_16')?'LLP_16':names.includes(data.x)?data.x:names[0]]);
  // Correlograms have a local time choice. Distance scatter accepts
  // multiple fixed periods at once. Only a fitted correlogram follows playback.
  const [clock,setClock]=useState(time?.index??0);
  const group=groupOf(time,fields[0]);
  const missing=!scatter&&group&&!group.fields[time.index];
  const [failed,setFailed]=useState<number | null>(null);
  const period=group?group.fields.indexOf(fields[0]):time?.labels[clock]!=null?clock:0;
  const [o,configure]=useState(()=>({source:example?'xy':'geo',x:example?'COORD_X':names[0],y:example?'COORD_Y':names[1],
    variableDistance:'euclidean',metric:'euclidean',bins:10,
    half:false,limit:scatter,cutoff:'',sample:data.keys.length>9000||scatter&&data.keys.length>632,
    size:scatter?Math.min(200000,data.keys.length*(data.keys.length-1)/2):1000000,
    sampling:'distinct',diagonal:false,...samplingSeed(readRandomization()),span:.75,degree:2,family:'gaussian',
    ...v&&{source:v.coordinates.length?'xy':'geo',x:v.coordinates[0]??names[0],y:v.coordinates[1]??names[1],
      metric:v.metric,bins:v.intervals,sample:!!v.sampleSize,size:v.sampleSize||(scatter?Math.min(200000,data.keys.length*(data.keys.length-1)/2):1000000),fixed:true,seed:v.seed,
      sampling:v.pairSampling,limit:!!(v.half||v.cutoff||v.diagonal),
      ...scatter&&{diagonal:v.diagonal,span:v.span,degree:v.degree,family:v.family,variableDistance:v.variableDistance},half:v.half,cutoff:v.cutoff||''}}));
  function samplingSeed({fixed,seed}: { fixed: boolean; seed: number }){return {fixed,seed}}
  useEffect(()=>observeRandomization(next=>configure(prev=>({...prev,...samplingSeed(next)}))),[]);
  const [r,result]=useState<DistancePlotsResult | null>(null),[busy,setBusy]=useState(false),[error,note]=useState('');
  const svg=useRef<SVGSVGElement>(null);
  const [imageSize,resize]=useState<{width: number; height: number} | null>(null);
  useEmbeddingPng(epoch,owner,!!r&&!busy,svg);
  async function image(copy: boolean,size?: {width: number; height: number; dpi: number}){
    try{await plotImage(copy,embeddingPng(svg,size),epoch,title)}
    catch(err){note(errorMessage(err))}
  }
  const [stats,statistics]=useState(v?.statistics??false),[points,display]=useState(v?.points??false);
  const [precision,precisionTo]=useState(v?.digits??3),[range,adjust]=useState(v?.valueRange?.length?v.valueRange:null);
  const [smooth,setSmooth]=useState(v?{bandwidth:v.bandwidth,iterations:v.iterations,delta:v.delta}:defaultLowessOptions),[editor,setEditor]=useState(false);
  const [palette,paint]=useState(v&&scatter?{line:v.line,points:v.markColor,background:v.background}:defaultPlotPalette),[axis,axisTo]=useState(v?.axisDigits??3),[showStatus,statusTo]=useState(v?.status??true);
  const dark=useDark();
  const colorsShown={line:palette.line??(dark?'#dd9af5':'#602267'),points:palette.points??(dark?'#75b7ed':'#226499'),
    background:palette.background??(dark?'#141d27':'#ffffff')};
  // A native study accepts only one request at a time, including on project restore.
  const queue=useRef(Promise.resolve());
  function query(spec:{model:'weights22';options:LegacyRecord}):Promise<DistancePlotsInitialFit['distanceBounds']>;
  function query(spec:{model:'pairs';method:'refit';x:readonly string[];options:LegacyRecord}):Promise<number[]>;
  function query(spec:LegacyRecord):Promise<DistancePlotsResult>;
  function query(spec:LegacyRecord):Promise<unknown>{
    const job=queue.current.then(()=>run(spec));
    queue.current=job.then(()=>{}).catch(()=>{});
    return job;
  }
  const location=JSON.stringify({metric:o.metric,fields:o.source==='xy'?[o.x,o.y]:[]});
  const [bounds,setBounds]=useState(()=>initialFit?.distanceBounds?{...initialFit.distanceBounds,location}:null);
  const info=bounds?.location===location?bounds:null;
  const n=data.keys.length,total=n*(n-1)/2;
  const slider=o.limit&&info?pairSlider(n,info,{...o,cutoff:+o.cutoff}):null;
  const position=slider?.position??500,estimated=slider?.estimatedPairs??total;
  useEffect(()=>{
    if(!o.limit||info)return;
    let stale=false;
    query({model:'weights22',options:{action:'distance',params:JSON.parse(location)}}).then(b=>{
      if(stale)return;
      setBounds({...b,location});
      configure((prev)=>{
        const high=prev.diagonal?b.halfDiagonal:b.maxDistance;
        return prev.cutoff!==''?prev:{...prev,cutoff:prev.diagonal&&v?.diagonal?high:(b.minDistance+high)/2};
      });
    }).catch(err=>{if(!stale)note(err.message)});
    return ()=>{stale=true};
  },[o.limit,location]);
  function recipe(seed: number){
    const shared={coordinates:JSON.parse(location).fields,metric:o.metric,half:o.limit&&o.half,
      cutoff:o.limit&&!o.half?+o.cutoff:0,sampleSize:o.sample?+o.size:0,seed,axisDigits:axis,digits:precision,status:showStatus};
    if(scatter)return {...shared,diagonal:o.limit&&o.diagonal,variableDistance:o.variableDistance,span:+o.span,
      degree:+o.degree,family:o.family,points,valueRange:range??[],line:palette.line,markColor:palette.points,background:palette.background};
    return {...shared,intervals:+o.bins,pairSampling:o.sample?o.sampling:'distinct',...smooth,statistics:stats};
  }
  useEffect(()=>{
    if(!saved)return;
    if(initialFit)result(initialFit);
    else submit();
  },[]);
  // Preserve a locally chosen period until the player actually moves.
  // Coalesce steps while the native calculation is in flight.
  const previous=useRef(time?.index);
  const latest=useRef<string>(undefined);
  latest.current=group?.fields[time?.index];
  useEffect(()=>{
    if(scatter||busy||previous.current===time?.index)return;
    previous.current=time?.index;
    setFailed(null);
    if(!r||!group)return;
    const next=group.fields[time.index];
    note('');
    if(!next||next===fields[0])return;
    setBusy(true);setEditor(false);resize(null);
    const options=recipe(r.draws?.seed??+o.seed);
    query(pairSpec({kind,fields:[next],options})).then(fit=>{
      if(latest.current===next){setFields([next]);result(fit)}
    }).catch(err=>{
      if(latest.current===next){setFailed(time.index);note(labelFor(next)+' · '+err.message)}
    }).finally(()=>setBusy(false));
  },[time?.index,busy]);
  useEffect(()=>{
    if(!r)return;
    record?.(fields,recipe(r.draws?.seed??+o.seed),{...pairSummary(data.keys,r),
      ...(slider?{distanceSlider:{position,min:slider.min,max:slider.max,upperBound:slider.upperBound,estimatedPairs:estimated}}:{}),
      ...(missing?{missingPeriod:time.index}:{}),
      ...(failed!=null&&failed===time?.index?{failedPeriod:failed}:{}),
      ...(time?{inputLabels:fields.map(labelFor),coordinateLabels:JSON.parse(location).fields.map(labelFor)}:{})});
  },[r,axis,showStatus,precision,stats,points,range,palette,time,failed,info]);
  function reset(){
    if(r)record?.(null,null);
    result(null);setFailed(null);note('');setEditor(false)
  }
  async function exportResults(format: string){
    note('');
    try{await save(r,format,epoch,data.name)}
    catch(err){note(t('Could not save CSV.')+' '+errorMessage(err))}
  }
  async function updateLoess(patch: LegacyRecord){
    setBusy(true);note('');
    try{
      const next={...recipe(r!.draws?.seed??+o.seed),...patch};
      const fit=await query(pairSpec({kind,fields,options:next}));
      configure({...o,...patch});
      result(fit);setEditor(false);
    }catch(err){note(errorMessage(err))}finally{setBusy(false)}
  }
  async function refit(next: LegacyRecord){
    setBusy(true);note('');
    try{
      const lowess=await query({model:'pairs',method:'refit',x:fields,options:{...next,bound:r!.bound,averages:r!.bins.map((b: DistancePlotsBinItem)=>b.avg)}});
      result({...r!,lowess});
      setSmooth(next as typeof smooth);setEditor(false);
    }catch(err){note(errorMessage(err))}finally{setBusy(false)}
  }
  function edit(p: LegacyRecord){reset();configure({...o,...(('source' in p||'metric' in p||'x' in p||'y' in p)?{cutoff:''}:{}),...p})}
  const options=names.map((n: string)=><option key={n} value={n}>{labelFor(n)}</option>);
  function pick(k: string,label: string,dict?: Record<string, string>){
    return <label>{t(label)}<select aria-label={label} value={o[k as keyof typeof o] as string|number} onChange={e=>edit({[k]:e.target.value})}>
      {dict?Object.entries<string>(dict).map(([s,v])=><option key={s} value={s}>{t(v)}</option>):options}
    </select></label>
  }
  function number(k: string,label: string,min: number,max: number | undefined,step: number | 'any'=1){
    return <label>{t(label)}<input type="number" aria-label={label} value={o[k as keyof typeof o] as string|number} min={min} max={max} step={step}
          required onChange={e=>edit({[k]:e.target.value})}/></label>
  }
  function check(label: string,checked: boolean,onChange: (enabled: boolean) => void){
    return <label className="pair-flag"><input type="checkbox" checked={checked} onChange={e=>onChange(e.target.checked)}/>{t(label)}</label>
  }
  async function submit(e?: React.FormEvent){
    e?.preventDefault();reset();setBusy(true);
    try{
      const config=pairOptions(kind,fields,recipe(o.sample&&!o.fixed?randomSeed():+o.seed));
      if(!config||o.limit&&!o.half&&!o.diagonal&&!config.cutoff)throw Error(t('Choose valid distance and sampling parameters.'));
      const v=await query(pairSpec({kind,fields,options:config}));
      result(v);
    }catch(err){note(errorMessage(err))}finally{setBusy(false)}
  }
  const axisControl=<label>{t('Set Display Precision on Axes')}<select value={axis} onChange={e=>axisTo(+e.target.value)}>
    {[0,1,2,3,4,5,6].map(n=><option key={n}>{n}</option>)}</select></label>;
  const pairView=<>
    {scatter?check('Show Data Points',points,display):check('Display Statistics',stats,statistics)}
    {check('Show Status Bar',showStatus,statusTo)}
    <label>{t('Precision')}<select aria-label="Precision" value={precision} onChange={e=>precisionTo(+e.target.value)}>
      {[1,2,3,4,5,6].map(n=><option key={n}>{n}</option>)}</select></label>
    {!scatter&&axisControl}
  </>;
  const colors=scatter&&<div className="colors76">
    {Object.entries({line:'Regression Line Color',points:'Point Color',background:'Background Color'}).map(([k,label])=>
      <label key={k}>{t(label)}<input type="color" name={k} value={colorsShown[k as keyof typeof colorsShown]} onChange={e=>paint({...palette,[k]:e.target.value})}/></label>)}
    <button type="button" onClick={()=>paint(defaultPlotPalette)}>{t('Defaults')}</button>
  </div>;
  const axisPage=scatter&&<>
    {axisControl}
    {check('Enable User Defined Value Range of Y-Axis',!!range,(b: boolean)=>{note('');adjust(b?[0,2]:null)})}
    {range&&<form className="pair-range" onSubmit={e=>{
      e.preventDefault();
      const [a,b]=[+e.target.low.value,+e.target.high.value];
      if(a>=b){note(t('Y maximum must exceed the minimum.'));return}
      note('');adjust([a,b]);
    }}>
      <b>{t('Adjust Value Range of Y-Axis')}</b>
      <label>{t('Y minimum')}<input required name="low" type="number" step="any" aria-label="Y minimum" defaultValue={range[0]}/></label>
      <label>{t('Y maximum')}<input required name="high" type="number" step="any" aria-label="Y maximum" defaultValue={range[1]}/></label>
      <button>{t('Apply')}</button>
    </form>}
  </>;
  return <AnalysisFrame className="pairs23" pageLabel={t} heading={title+' · '+fields.map(labelFor).join(scatter?' / ':', ')+(scatter&&r?' ('+format(r.count)+' '+t('data points')+')':'')}
    result={r} {...{busy,error,onClose}} selected={linked.selected} rows={data.keys.length} onSelect={linked.onSelect}
    actions={<>
      <button type="button" data-edit-smoother="" aria-expanded={editor} onClick={()=>setEditor(!editor)}>
        {t(scatter?'LOESS Setup…':'Edit LOWESS Parameters')}</button>
      <button type="button" data-pair-save="classicCsv" onClick={()=>exportResults('classicCsv')}>{t('Save Results…')}</button>
      <button type="button" data-pair-save="rowsCsv" onClick={()=>exportResults('rowsCsv')}>{t('Save Rows (full precision)…')}</button>
    </>} pages={{View:pairView,Color:colors,'Axis Option':axisPage,'Save & Export':<>
      <button data-copy-plot="" onClick={()=>image(true)}>{t('Copy Image To Clipboard')}</button>
      <button data-save-plot="" onClick={()=>resize(svg.current!.viewBox.baseVal)}>{t('Save Image As')}…</button>
    </>}}>
    {imageSize&&r&&<ImageDimensions box={imageSize} save={size=>image(false,size)} close={()=>resize(null)}/>}
    <style>{style}</style>
    <form onSubmit={submit} className="pair-params">
      <h3>{t(scatter?'Distance Plot Parameters':'Correlogram Parameters')}</h3>
      <fieldset disabled={busy}>
        {scatter?<VariablePicker id="distance-variables" title="Select Variables (Multi-Selection)"
          labelFor={labelFor} columns={names} fields={fields} onChange={next=>{reset();setFields(next)}}/>:
          <div className={time?.groups.length?'pair-xy':undefined}>
            <label>{t('Variable')}
              <select aria-label="Variables" value={fields[0]??''} onChange={e=>{
                reset();setClock(period);setFields([e.target.value]);
              }}>
                {periodColumns(names,time,period).map(([field])=><option key={field} value={field}>{labelFor(field)}</option>)}
              </select>
            </label>
            {!!time?.groups.length&&<label>{t('Time')}
              <select data-pair-period="" value={period} onChange={e=>{
                const at=+e.target.value;
                if(group&&!group.fields[at])return;
                setClock(at);
                if(group){reset();setFields([group.fields[at]])}
              }}>
                {time.labels.map((label: string,i: number)=><option key={i} value={i} disabled={!!group&&!group.fields[i]}>
                  {group&&!group.fields[i]?label+' · '+t('<placeholder>'):label}
                </option>)}
              </select>
            </label>}
          </div>}
        {scatter&&pick('variableDistance','Variable Distance',{euclidean:'Euclidean',cityblock:'Manhattan',rootL1:'GeoDa legacy · √Manhattan'})}
        {scatter&&o.variableDistance==='rootL1'&&<small>{t('GeoDa’s original Manhattan option takes the square root of the sum of absolute standardized differences. Choose Manhattan for the sum itself.')}</small>}
        {pick('source','Coordinates',{geo:'Geometric centroids',xy:'X and Y fields'})}
        {o.source==='xy'&&<div className="pair-xy">{pick('x','X')}{pick('y','Y')}</div>}
        {pick('metric','Geographic Distance',{euclidean:'Euclidean Distance',km:'Arc Distance (km)',mi:'Arc Distance (mi)'})}
        {o.source==='geo'&&o.metric==='euclidean'&&data.epsg===4326&&<small>{t('Coordinates are in degrees. Use Arc Distance for kilometers or miles.')}</small>}
        {!scatter&&number('bins','Number of Bins',2,200)}
        {check('Max Distance',o.limit,(limit: boolean)=>edit({limit}))}
        {o.limit&&<>
          {scatter&&<label>{t('Slider limit')}<select aria-label="Slider limit" value={o.diagonal?'diagonal':'pairs'}
            onChange={e=>{
              const diagonal=e.target.value==='diagonal';
              const target=info&&pairSlider(n,info,{diagonal,position});
              edit({diagonal,half:false,cutoff:target?.cutoff??''});
            }}>
            <option value="pairs">{t('Maximum pairwise distance')}</option>
            <option value="diagonal">{t('1/2 diagonal of bounding box')}</option>
          </select></label>}
          {check('Half of maximum distance',o.half,(half: boolean)=>edit({half,diagonal:false}))}
          {!o.half&&number('cutoff','Distance cutoff',0,undefined,'any')}
          {slider&&<label>
            <input type="range" data-max-distance="" aria-label={t('Max Distance')} min="0" max="1000"
              value={position} disabled={slider.max<=slider.min||o.half}
              onChange={e=>edit({cutoff:pairSlider(n,info!,{diagonal:o.diagonal,position:+e.target.value})!.cutoff})}/>
            <small>{format(info!.minDistance)} – {format(slider.max)} {t(info!.units)} {!info!.exact&&!o.diagonal&&t('Upper bound')}</small>
          </label>}
        </>}
        {(!o.limit||info)&&!o.sample&&<output data-estimated={estimated}>{t('Estimated Pairs')} · {format(estimated)}</output>}
        <details data-distance-help=""><summary>{t('Help')}</summary>
          {slider&&<p>{t('Slider position')} · {position} / 1000</p>}
          {t(scatter?'Estimated pairs depend on slider position. Apply counts pairs using their actual distances.':
            'Choose a distance limit to group pairs into equal-width bins. Estimated pairs use the slider position. Counts after Apply use observed distances.')}
        </details>
        <div className="pair-xy">{[false,true].map(b=><label className="pair-flag" key={String(b)}>
          <input name="sampling" type="radio" checked={o.sample===b} onChange={()=>edit({sample:b})}/>
          {t(b?'Random Sample':'All Pairs')}
        </label>)}</div>
        {o.sample&&<PairSamplingOptions {...{o,edit,scatter,number,pick,check}}/>}
        {scatter&&<details className="loess-params"><summary>{t('LOESS Setup')}</summary>
          {number('span','Span',.01,1,'any')}{pick('degree','Degree',{1:'Linear',2:'Quadratic'})}
          {pick('family','Family',{gaussian:'Gaussian',symmetric:'Symmetric'})}
        </details>}
      </fieldset>
      <div className="pair-launch">
        <button type="submit" disabled={busy||!fields.length||o.limit&&!o.half&&o.cutoff===''}>{t(busy?'Computing…':'Apply')}</button>
        <button type="button" onClick={onClose}>{t('Close')}</button>
      </div>
    </form>
    <article>
      {error&&<p role="alert">{error}</p>}
      {r&&missing&&<p role="status" data-pair-gap="">{t('No variable for this period')} · {time.labels[time.index]} → {labelFor(fields[0])}</p>}
      {r?<div data-pairs={r.count} data-bound={r.bound}>
        <div className="pair-metrics">
          <div><b>{format(r.count)}</b>{t('pairs of')} {format(r.evaluated)} {t('evaluated')}</div>
          <div><b>{format(r.bound,precision)}</b>{t('distance limit')} · {t(r.units)}</div>
          {scatter?<div><b>{o.span} · {t(+o.degree===1?'Linear':'Quadratic')}</b>{t('Span')} · {t(o.family==='gaussian'?'Gaussian':'Symmetric')}</div>:
            <div data-range={r.range?.estimate}><b>{format(r.range?.estimate,precision)}</b>
              {r.range?t('zero crossing')+' · '+format(r.range.lower,precision)+' – '+format(r.range.upper,precision):t('no zero crossing')}</div>}
        </div>
        {r.draws&&<PairSamplingReport r={r}/>}
        {editor&&scatter&&<LoessSetup o={o} apply={updateLoess} busy={busy} close={()=>{setEditor(false);note('')}}/>}
        {editor&&!scatter&&<LowessEditor current={smooth} apply={refit} busy={busy} close={()=>{setEditor(false);note('')}}/>}
        {scatter?<Scatter {...{svg,r,precision,axis,showStatus,palette:colorsShown,linked,range,points}}/>:
          <Corr {...{svg,r,precision,axis,showStatus,smooth,linked,statistics:stats}}/>}
        {scatter&&<SampledPairDetails {...{r,fields,linked,data}} metric={o.variableDistance}/>}
        <small>{format(r.n)} {t('observations')} · {format(r.omitted)} {t('omitted')} · {format(linked.selected.length)} {t('selected')}
          {' · '}{t('observed distances')} {format(r.min,precision)} – {format(r.max,precision)}
        </small>
      </div>:!busy&&<div className="pair-empty">
        <h3>{title}</h3><p>{t(scatter?'Compare standardized attribute differences with geographic distance.':'Estimate spatial autocorrelation across equal distance bands.')}</p>
        <p>{format(data.keys.length*(data.keys.length-1)/2)} {t('possible pairs. Choose parameters and click Apply.')}</p>
      </div>}
    </article>
  </AnalysisFrame>
}

const style=`
.pairs23{display:grid;grid-template-columns:minmax(245px,26%) 1fr;font:13px/1.35 system-ui,sans-serif;background:#f5f8fb;color:#23445f;height:100%;min-height:320px;text-align:left}
.pairs23 form,.pairs23 article{min-width:0}
.pairs23 .pair-params,.pairs23 article{padding:15px;overflow:auto}
.pairs23 article{background:white;border-left:1px solid #cedde7}
.pairs23 fieldset,.pairs23 details[open]{display:grid;gap:9px;border:0;padding:0;margin:0;min-width:0}
.pairs23 details{border-top:1px solid #c6d8e5;padding-top:10px}
.pairs23 summary{cursor:pointer;font-weight:600}
.pairs23 label:not(.vp-row){display:grid;gap:3px;min-width:0}
.pairs23 select,.pairs23 input,.pairs23 button{font:inherit;min-width:0;max-width:100%;color:#204665;border:1px solid #bbcddd;background:#fff;border-radius:5px;padding:5px 7px;accent-color:#096c72}
.pairs23 select[multiple]{min-height:108px}
.pairs23 button{cursor:pointer}.pairs23 button:hover{background:#e1f3f4}
.pairs23 label.pair-flag:not(.vp-row),.pairs23 .pair-options label{display:flex;align-items:center;gap:5px}
.pairs23 .pair-xy{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
.pairs23 .pair-xy:has([data-pair-period]){grid-template-columns:minmax(0,2fr) minmax(72px,1fr)}
.pairs23 .pair-launch{position:sticky;bottom:-15px;padding:12px 0;background:#f5f8fb;display:flex;gap:10px}
.pairs23 .pair-launch button:first-child{flex:1;color:white;background:#076e73;border-color:#076e73}
.pairs23 .pair-launch button:disabled{opacity:.6;cursor:wait}
.pairs23 small,.pairs23 .pair-readout{color:#456477;font-size:12px}
.pairs23 .pair-readout{padding:8px;background:#f1f6f9;border-radius:6px;margin:8px 0}
.pairs23 h3{font-size:15px;color:#173955;margin:0 0 10px;font-weight:680}
.pairs23 header{display:flex;justify-content:space-between;align-items:center;width:100%;gap:8px;margin-bottom:8px}
.pairs23 header h3{margin:0}
.pairs23 .pair-metrics{display:flex;background:#eaf6f6;padding:11px 14px;border-radius:7px;justify-content:space-between;gap:10px;color:#3c5e69;font-size:11px;flex-wrap:wrap}
.pairs23 .pair-metrics b{display:block;font-size:16px;color:#095b62;font-variant-numeric:tabular-nums}
.pairs23 .pair-chart{width:100%;max-height:420px;display:block;font-size:13px;cursor:crosshair}
.pairs23 .seed80{display:flex;justify-content:space-between;gap:6px;align-items:center}
.pairs23 .pair-details80{overflow:auto;padding:8px 0}
.pairs23 .pair-options,.pairs23 .pair-range{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:7px 0;font-size:12px}
.pairs23 .pair-range input,.pairs23 .lowess76 input{width:72px}
.pairs23 .lowess76,.pairs23 details.colors76[open]{flex:1 0 100%;padding:9px;box-sizing:border-box;border-radius:7px;background:#edf5fa}
.pairs23 .lowess76 fieldset,.pairs23 .colors76 div{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.pairs23 .lowess76 legend{font-weight:650;color:#173955;padding-bottom:6px}
.pairs23 .colors76 input{padding:2px;width:37px}
.pairs23 table{width:100%;border-collapse:collapse;font:12px system-ui;font-variant-numeric:tabular-nums}
.pairs23 :is(td,th){text-align:right;border-bottom:1px solid #e2eaf1;padding:3px}
.pairs23 th{background:#f3f7fa}
.pairs23 .pair-empty{margin:20% auto;max-width:350px;color:#4d6d82}
.pairs23 [role=alert]{color:#9a3412}
@media(max-width:660px){.pairs23{grid-template-columns:1fr;overflow:auto}.pairs23 .pair-params,.pairs23 article{overflow:visible}}
`;
