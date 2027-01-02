import type {CategoryEditorState} from './CategoryEditor.tsx';
import type {PlotExport} from './CanvasImage.tsx';
import type {PeriodGroup, BoxDistribution} from './BoxSeriesPlot.tsx';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, StudyData, SelectSlots, RunModel, RecordView} from './types.ts';
import {useDark,paper} from './Appearance.tsx';
import {useCanvasImage} from './CanvasImage.tsx';
import {PlotDialog,PrecisionDialog} from './PlotSettings.tsx';
import {MapCategoryDialog} from './CategoryEditor.tsx';
import {usePlotText} from './locale.tsx';
import {plotNumber,histogramAxes,plotScale} from './plot-number.ts';
import {WindowFrame} from './WindowFrame.tsx';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {BoxSeriesPlot,useBoxSeries} from './BoxSeriesPlot.tsx';
import {VariablePicker} from './VariablePicker.tsx';
import {availablePeriods,boxPeriods,groupOf,periodColumns,expandedColumns,periodLabel} from './periods.ts';
import {histogramClick} from './histogramClick.ts';
import {histogramColors} from './histogramColors.ts';
import { Plot, style } from './Explore.tsx';

type LegendClass = {count: number; label: string; color: string};
type DistributionTheme = {legend: LegendClass[]; field: string; method: string};
type Histogram = {bins: HistogramBin[]; field: string; scale?: ReturnType<typeof histogramAxes>};
type Distribution = Histogram & BoxDistribution;

type HistogramBin = {
  slots: number[];
  label: string;
  count: number;
  lo: number;
  hi: number;
  color: string;
  percent: number;
  sdDistance: number;
};

type DistributionState = CategoryEditorState;

type DistributionPlotView = {
  fields: string[];
  options: {
    method: string;
    hinge: number;
    sync: boolean;
    manual: number;
    fixed: boolean;
    count: number;
    intervals: number;
    showStats: boolean;
    status: boolean;
    showAxes: boolean;
    displayDigits: number;
    axisDigits: number;
    displayFixed: boolean;
    axisFixed: boolean;
    markColor: string;
    background?: string;
    binColumns: boolean;
    multicolor: boolean;
  };
};

type DistributionPlotData = StudyData & {
  textConditions: LegacyRecord;
  x: string;
};

type DistributionTime = {labels: string[]; groups: PeriodGroup[]; index: number};
type Profile = {title: string};

const distributionStyle = `
.d19{position:relative;overflow:auto}
.d19 .xp-area{background:var(--d19-bg)}
.d19 .xp-controls button,.d19 .xp-controls select{max-width:154px}
.d19 .xp-row{gap:7px 10px}
.d19 .xp-foot{flex-wrap:wrap;gap:6px 10px}
.d19 .xp-foot button{margin:0;max-width:none}
.d19 .xp-foot button:last-child{margin-left:auto}
.d19 .xp-foot b{color:#163e61;font-weight:600}
.d19 .d19-modal select[size]{min-height:160px}
.d19 .d19-modal .plot-start-time{display:flex;align-items:center;gap:12px}
.d19 .d19-modal .plot-start-time select{flex:1;height:30px;min-height:0}
.d19 .box-stats{display:grid;grid-template-columns:auto auto;gap:2px 28px;justify-content:center;
  padding:4px 12px 8px;font:12px system-ui;font-variant-numeric:tabular-nums}
.d19 .box-stats b{text-align:right;font-weight:500}
.d19:has(.box-stats) .xp-area{min-height:175px}
.d19 .d19-data{overflow:auto;max-height:140px;flex-shrink:0;border-top:1px solid #dae5ec}
.d19 .d19-data table{width:100%;font:12px system-ui;font-variant-numeric:tabular-nums;text-align:right;
 border-spacing:0;white-space:nowrap}
.d19 .d19-data td,.d19 .d19-data th{padding:3px 10px;border-bottom:1px solid #edf2f5;text-align:right}
.d19 .d19-columns table{table-layout:fixed}
.d19 .d19-columns td,.d19 .d19-columns th{padding:1px 2px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.d19 .d19-data.d19-columns th{font-size:10px;position:sticky;left:0;text-align:right}
.d19 .d19-data.d19-columns button{width:100%;text-align:center;margin:0;padding:0 2px;border:0;border-radius:0;border-top:4px solid;overflow:hidden;text-overflow:ellipsis}
.d19 .d19-columns td[data-linked=true],.d19 .d19-data tr[data-linked=true]{background:#fff1e4}
.d19 .d19-data th{position:sticky;top:0;background:#f3f8fb;z-index:1;color:#3f617e}
.d19 .d19-data button{display:block;margin-left:auto;min-height:19px;text-align:right;max-width:none;
 padding:1px 4px;border:1px solid transparent;background:transparent;color:#086a76}
.d19 .d19-data button:hover{background:#e3f2f4}
.d19 .d19-data td i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:6px}
.d19 .d19-data.d19-time{max-height:218px;padding-right:15px}
.d19 .box-scroll{flex:1;min-height:220px;overflow:auto}
.d19 .box-scroll>div{height:100%;display:flex;flex-direction:column}
.d19 .box-scroll .d19-time{margin-inline:8px;max-height:min(45%,290px)}
.d19 .box-scroll .d19-time th[scope=col]{text-align:center;position:sticky;top:0}
.d19 .box-scroll .d19-time tr>:first-child{position:sticky;left:0}
.d19 .d19-time table{table-layout:fixed}
.d19 .d19-time td,.d19 .d19-time th{position:static;padding:1px 3px;overflow:hidden;text-overflow:ellipsis}
.d19 .d19-time td{text-align:center}
.d19 .d19-time button{margin:auto;min-height:16px;padding:0 4px}
.d19 .d114{max-height:210px}
.d19 .d114>div{display:flex;align-items:center;gap:9px;flex-wrap:wrap;padding:5px 12px;font-size:12px}
.d19 .d114>div button{margin-left:0;border:1px solid #c7dce3;background:#f2f9fb}
.d19 .d114 tbody th{position:static}
.d19 .d114 td button{width:100%;font-variant-numeric:tabular-nums}
.d19 .d114 button:disabled{opacity:.5}
.d19[data-status=false] .xp-caption{display:none}
.d19 .d19-alert{font-size:12px;padding:6px 15px;color:#8a301a;background:#fff1ec}
`;

function mode(e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>) {
  return e.altKey ? 'subtract' : e.ctrlKey || e.metaKey ? 'toggle' : e.shiftKey ? 'add' : 'replace';
}

function LinkedDistributionMap({theme,counts}: { theme: DistributionTheme; counts: number[] }){
  const t=usePlotText();
  const total=theme.legend.reduce((sum,r)=>sum+r.count,0);
  const n=counts.reduce((a,b)=>a+b,0);
  const pct=(a: number,b: number)=>b?(100*a/b).toFixed(1)+'%':'—';
  return <div className="d19-data" data-summary130={n} style={{maxHeight:175}}>
    <table aria-label="Selected distribution across map classes">
      <thead><tr>
        <th>{t('Map')} · {theme.field}</th><th>{t('All')}</th><th>{t('Selected')}</th><th>{t('Expected')}</th>
        <th>{t('Share of all')}</th><th>{t('Share of selection')}</th>
      </tr></thead>
      <tbody>{theme.legend.map(({count,label,color}: { count: number; label: string; color: string },i: number)=>{
        const value=counts[i];
        return <tr key={i} data-map130={i} data-active={value} data-count={count}>
          <td style={{textAlign:'left'}}><i style={{background:color}}/>{label}</td>
          <td>{count}</td><td>{value}</td>
          <td data-expected130>{total?(count*n/total).toFixed(2):'—'}</td>
          {([[count,total,color],[value,n,'#e97c30']] satisfies [number,number,string][]).map(([v,d,ink],k)=>
            <td key={k} style={{background:'linear-gradient(to right, '+ink+'33 '+(d?100*v/d:0)+'%, transparent 0)'}}>
              {pct(v,d)}
            </td>)}
        </tr>;
      })}</tbody>
      <tfoot><tr><th>{t('Total')}</th><td>{total}</td><td>{n}</td><td colSpan={3}>{t('Expected counts assume proportional selection')}</td></tr></tfoot>
    </table>
  </div>;
}

function ClassificationComparison({result,base,selected,onSelect}: {
  result: Distribution;
  base: Histogram;
  selected: number[];
  onSelect: SelectSlots;
}){
  const pair=useMemo(()=>{
    const groups=new Map();
    for(const [i,bin] of base.bins.entries())for(const id of bin.slots)groups.set(id,i);
    const cells=base.bins.map(()=>result.bins.map(():number[]=>[]));
    const directions:number[][]=[[],[],[]];
    for(const [j,bin] of result.bins.entries())for(const id of bin.slots){
      if(!groups.has(id))continue;
      const i=groups.get(id);
      cells[i][j].push(id);
      directions[1+Math.sign(j-i)].push(id);
    }
    return {cells,directions};
  },[base,result]);
  const marked=new Set(selected);
  const count=(slots: number[])=>slots.reduce((n,k)=>n+Number(marked.has(k)),0);
  return <div className="d19-data d114">
    <div>
      <b>{base.field} ↓ / {result.field} →</b>
      {pair.directions.map((slots,i)=><button key={i} type="button" disabled={!slots.length}
        onClick={e=>onSelect(slots,mode(e))} data-direction114={i}>
        {['Lower','Same class','Higher'][i]} · {slots.length}</button>)}
      <span>Complete pairs · {pair.directions.reduce((s,v)=>s+v.length,0)}</span>
    </div>
    <table aria-label="Compare custom classes">
      <thead><tr><th scope="col">Map / Histogram</th>
        {result.bins.map((bin: HistogramBin,j: number)=><th scope="col" key={j}>{bin.label||j+1}</th>)}
      </tr></thead>
      <tbody>{pair.cells.map((row: number[][],i: number)=><tr key={i}>
        <th scope="row">{base.bins[i].label||i+1}</th>
        {row.map((slots: number[],j)=>{
          const linked=count(slots);
          return <td key={j} style={{background:linked?'#fff0df':i===j?'#e2f2f0':undefined}}>
            <button disabled={!slots.length} aria-label={'Map class '+(i+1)+', histogram class '+(j+1)+', '+linked+' selected of '+slots.length}
              data-cell114={i+'-'+j} data-linked={linked} data-total={slots.length}
              onClick={e=>onSelect(slots,mode(e))}>
              {linked>0&&<b style={{color:'#bc4a12'}}>{linked} / </b>}{slots.length}
            </button>
          </td>;
        })}
      </tr>)}</tbody>
    </table>
  </div>;
}

// Vol. I Fig. 7.5. Keep each column directly below its bar when space
// permits. In narrow views the row labels stay pinned while scrolling.
function BinColumns({bins,format,t,digits,selected,onSelect,axes,unique}: {
  bins: HistogramBin[];
  format: (value: number) => string;
  t: (label: string) => string;
  digits: number;
  selected: number[];
  onSelect: SelectSlots;
  axes: boolean;
  unique: boolean;
}){
  const set=new Set(selected);
  const linked=bins.map(b=>b.slots.reduce((n: number,s: number)=>n+Number(set.has(s)),0));
  const rows: ReadonlyArray<readonly [string,(bin:HistogramBin,index:number)=>React.ReactNode]>=[
    [unique?'Value':'From',b=>b.label??format(b.lo)],
    ...(!unique&&!bins.some(b=>b.label)?[['To',(b: HistogramBin)=>format(b.hi)] as const]:[]),
    ['# Obs.',b=>b.count],['% total',b=>format(b.percent)],
    ['SD from μ',b=>format(b.sdDistance)],['Selected',(_,i)=>linked[i]]
  ];
  return <div className="d19-data d19-columns" style={{paddingRight:axes?24:12}}>
    <table aria-label="Histogram statistics by column" style={{minWidth:63+bins.length*(45+digits*5)}}>
      <colgroup><col style={{width:63}}/>{bins.map((_,i)=><col key={i}/>)}</colgroup>
      <tbody>{rows.map(([name,read],row)=><tr key={name}>
        <th scope="row">{t(name)}</th>
        {bins.map((b,i)=><td key={i} data-linked={linked[i]>0} title={String(read(b,i))}>
          {row===0?<button data-bin-column={i+1} data-active={linked[i]} data-count={b.count} disabled={!b.count} style={{borderTopColor:b.color}}
            aria-label={t('Select bin')+' '+(i+1)+', '+linked[i]+' '+t('selected of')+' '+b.count}
            onClick={e=>onSelect(b.slots,mode(e),true)}>{read(b,i)}</button>:read(b,i)}
        </td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}

function IntervalTable({bins, format,t,digits, selected, onSelect, markColor, unique}: {
  bins: HistogramBin[];
  format: (value: number) => string;
  t: (label: string) => string;
  digits: number;
  selected: number[];
  onSelect: SelectSlots;
  markColor: string;
  unique: boolean;
}) {
  const set = new Set(selected);
  return <div className="d19-data">
    <table aria-label="Histogram statistics">
      <thead><tr>
        <th>{t('Bin')}</th><th>{t(unique ? 'Value' : 'Interval')}</th><th>{t('# Obs.')}</th><th>{t('% of total')}</th>
        <th title="Signed distance to the mean in sample standard deviations">{t('SD from mean')}</th><th>{t('Selected')}</th>
        <th title="Selected in this bin divided by the total number selected">{t('% of selected')}</th>
        <th title="Expected count if the selection followed the overall distribution">{t('Expected')}</th>
      </tr></thead>
      <tbody>{bins.map(({count, slots, lo, hi, label, color, percent, sdDistance}: HistogramBin & {slots:number[]}, i) => {
        const linked = slots.reduce((sum,j) => sum + Number(set.has(j)), 0);
        const text = label || (unique ? String(lo) : '[' + format(lo) + ', ' + format(hi) + (i === bins.length - 1 ? ']' : ')'));
        return <tr key={i} data-bin={i} data-linked={linked > 0} data-active={linked} data-count={count}>
          <td>{i + 1}</td>
          <td><button disabled={!count} onClick={e=>onSelect(slots,mode(e),true)}>
            <i style={{background:color || markColor}}/>{text}</button></td>
          <td>{count}</td><td>{format(percent)}%</td><td>{format(sdDistance)}</td><td>{linked}</td>
          <td data-share68="">{set.size?format((100*linked/set.size))+'%':'—'}</td>
          <td data-expected68="">{set.size?format((percent*set.size/100)):'—'}</td>
        </tr>;
      })}</tbody>
    </table>
  </div>;
}

export function DistributionPlot({ state,owner,send,view, record, kind, data, selected=[], onSelect, onPreview, onCancel, onClose, onStatistics, run, time, mapTheme, mapCounts, profiles=[] }: {
  state: DistributionState;
  owner: number;
  send: (message: LegacyRecord) => void;
  view: DistributionPlotView;
  record: RecordView;
  kind: string;
  data: DistributionPlotData;
  selected?: number[];
  onSelect: SelectSlots;
  onPreview: SelectSlots;
  onCancel: () => void;
  onClose: () => void;
  onStatistics?: (statistics: LegacyRecord | null) => void;
  run: RunModel;
  time: DistributionTime;
  mapTheme: DistributionTheme;
  mapCounts: number[];
  profiles?: Profile[];
}) {
  const t=usePlotText();
  const dark=useDark();
  const histogram = kind === 'HISTOGRAM';
  const textFields=histogram?data.textConditions??{}:{};
  const columns = [...Object.keys(data.columns),...Object.keys(textFields)];
  const restored=view && columns.includes(view.fields[0]);
  const [fields, choose] = useState(() => restored?view.fields:[columns.includes(data.x)?data.x:columns[0]]);
  const source=fields[0];
  const comparison=!histogram&&fields.length>1;
  const [sync,follow] = useState(view?.options.sync??true), [manual,seek] = useState(view?.options.manual??0);
  const [fixed,lock] = useState(view?.options.fixed??true), [count,showPeriods] = useState(view?.options.count<time?.labels.length?view.options.count:0);
  const group = comparison?undefined:groupOf(time,source);
  const availableIds=availablePeriods(group);
  const target=group?(sync?time.index:manual):(time?.index??0);
  const missing=!!group&&!group.fields[target];
  const index=missing?group.fields.indexOf(source):target;
  const field=group?group.fields[index]:source;
  // A placeholder has no column. Retain the last real period with an explicit notice.
  useEffect(()=>{if(group&&sync&&field&&field!==source)choose([field])},[field,sync,source]);
  const dynamic = !histogram && !!group;
  const seriesFields=comparison?fields:dynamic?group.fields:null;
  const seriesPlot=seriesFields!==null;
  const seriesLabels=comparison?fields.map(f=>periodLabel(time,f)):time?.labels;
  const [hinge, changeHinge] = useState(view?.options.hinge??1.5);
  const text=Object.hasOwn(textFields,field);
  const [method, classify] = useState(view?.options.method??'histogram');
  const [intervals, setIntervals] = useState(Math.min(view?.options.intervals??7, data.keys.length));
  const [panel, show] = useState(restored?'':'initial');
  const picking=panel==='initial'||panel==='variable';
  const [draft,setDraft]=useState<string[]|null>(null);
  const [pickerField,pickField]=useState(groupOf(time,field)?.name||field);
  const [pickerIndex,pickIndex]=useState(index);
  const pickingGroup=time?.groups.find((g: PeriodGroup)=>g.name===pickerField);
  const indices=comparison?fields.map((_,i)=>i):dynamic?boxPeriods(availableIds.length,availableIds.indexOf(index),count).map(i=>availableIds[i]):[];
  const variableTitle=comparison?seriesLabels.join(' / '):dynamic?group.name+' ('+time.labels[indices[0]]+
    (indices.length>1?'–'+time.labels[indices.at(-1)!]:'')+')':group?group.name+' ('+time.labels[index]+')':field;
  const closePanel=()=>panel==='initial'?onClose():show('');
  const saved=view?.options??{};
  const [statistics, stats] = useState(saved.showStats??!histogram);
  const showStats=!text&&statistics;
  const [status, showStatus] = useState(saved.status??true), [axes, showAxes] = useState(saved.showAxes??true);
  const [digits, precision] = useState(saved.displayDigits??(histogram?3:4)), [axisDigits, axisPrecision] = useState(saved.axisDigits??(histogram?1:2));
  const [displayFixed,setDisplayFixed]=useState(saved.displayFixed??false);
  const [axisFixed,setAxisFixed]=useState(saved.axisFixed??false);
  const format=(n: number)=>plotNumber(n,digits,displayFixed);
  const [markColor, marks] = useState(saved.markColor??'#2c74b0'), [customPaper, fill] = useState(saved.background);
  const background=customPaper??paper(dark);
  const [binColumns, arrange] = useState(saved.binColumns??true);
  const [multicolor, colorBins] = useState(saved.multicolor??true);
  const [error, warn] = useState('');
  const [response, setResponse] = useState<{request:typeof request; result?:Distribution; base?:Histogram | null; error?:string}>();
  const exportPlot = useRef<PlotExport>(null);
  const queue = useRef(Promise.resolve()), submit = useRef(run);
  submit.current = run;
  const boxes=useBoxSeries(panel==='initial'?null:seriesFields,queue,submit);
  // Electron sends a new theme object on every selection. Only changing
  // the actual profile should invalidate the histogram or a retained brush.
  const profile = !text&&JSON.stringify(profiles.find(p=>'custom:'+p.title === method));
  const active = text?'unique':method.startsWith('custom:') && !profile ? 'histogram' : method;
  const [mapStats,showMap]=useState(false);
  const [operation,brush]=useState('replace');
  const apply=(slots: number[],mode='replace',point=false)=>{
    if(histogram&&point&&operation==='replace'&&(mode==='replace'||mode==='add')){
      const hit=histogramClick(slots,selected,mode==='add');
      return onSelect(hit.items,hit.mode);
    }
    onSelect(slots,mode==='replace'?operation:mode);
  };
  const liveMap=histogram&&mapCounts?.length>0&&mapTheme?.legend?.length===mapCounts.length;
  const [compare,compareMap]=useState(false);
  const compatible=histogram&&profile&&mapTheme?.method===active&&mapTheme.field!==field&&columns.includes(mapTheme.field);
  const baseField=compatible&&compare?mapTheme.field:null;
  const request = useMemo(() => {
    if (!field || seriesPlot || panel==='initial') return null;
    const options: {field:string; method?:string} = { field };
    if (!histogram) options.method = 'box';
    else if (active === 'histogram') Object.assign(options,{method:active, bins:intervals});
    else if (active === 'unique') options.method = active;
    else Object.assign(options,{method:'custom',definition:JSON.parse(String(profile))});
    return {model:'distribution', options,baseField};
  }, [field,histogram,active,intervals,profile,seriesPlot,baseField,panel==='initial']);

  useEffect(() => {
    if (!request) return;
    let obsolete = false;
    queue.current = queue.current.then(async () => {
      if (obsolete) return;
      try {
        const {model,options,baseField}=request;
        const result = await submit.current({model,options}) as Distribution;
        const base=baseField&&!obsolete?await submit.current({model,options:{...options,field:baseField}}) as Histogram:null;
        if (!obsolete) setResponse({request,result,base});
      } catch (e) {
        if (!obsolete) setResponse({ request, error:errorMessage(e) });
      }
    });
    return () => { obsolete = true; };
  }, [request]);

  const current = response?.request === request;
  const result = useMemo(()=>{
    const r=response?.result;
    if(seriesPlot)return null;
    if(!r||!histogram)return r;
    const colors=histogramColors;
    const scale=axes?histogramAxes(r.bins,axisDigits,axisFixed,response.request!.options.method==='unique'):undefined;
    return {...r,scale,bins:r.bins.map((b: HistogramBin,i: number)=>({...b,color:b.color||(multicolor?colors[i%colors.length]:markColor)}))};
  },[seriesPlot,response,histogram,multicolor,markColor,axes,axisDigits,axisFixed]);
  const boxAxis=useMemo(()=>{
    if(histogram||!axes)return;
    const series=seriesPlot?boxes?.series:result&&[result];
    if(!series)return;
    const variant=hinge===1.5?'box15':'box30';
    const visible=dynamic&&!fixed?indices.map(i=>series[i]!):series.filter(r=>r!==null);
    const lo=Math.min(...visible.map((r: BoxDistribution)=>Math.min(r.summary.min,r[variant].lower)));
    const hi=Math.max(...visible.map((r: BoxDistribution)=>Math.max(r.summary.max,r[variant].upper)));
    return plotScale(lo,hi,axisDigits,axisFixed);
  },[histogram,axes,seriesPlot,boxes,result,hinge,fixed,index,count,axisDigits,axisFixed]);
  useEffect(()=>{
    if(!source||picking)return;
    const settings={displayFixed,axisFixed,hinge,sync,manual,fixed,count,showStats,status,showAxes:axes,displayDigits:digits,axisDigits,markColor,background:customPaper};
    const periods=group?{group:group.name,period:index,availablePeriods:availableIds,
      ...(missing?{missingPeriod:target}:{})}:{};
    // Keep the single-column row and class API anchored to the first comparison field.
    const activeResult=seriesFields?boxes?.series?.[comparison?0:index]:current&&result;
    if(!activeResult)return void record?.(null,null);
    if(!histogram){
      const variant=hinge===1.5?'box15':'box30';
      const {lower,upper,lowerSlots,upperSlots}=activeResult[variant];
      const summary: LegacyRecord={...periods,...activeResult.summary,lower,upper,axes:boxAxis,legend:[
        {category:1,label:'Lower outliers',count:lowerSlots.length},
        {category:2,label:'Inside fences',count:activeResult.summary.n-lowerSlots.length-upperSlots.length},
        {category:3,label:'Upper outliers',count:upperSlots.length}
      ]};
      if(seriesFields){
        summary[comparison?'variables':'periods']=indices.map(i=>{
          const r=boxes!.series![i]!,b=r[variant];
          return {index:i,label:seriesLabels[i],field:seriesFields[i],...r.summary,
            lower:b.lower,upper:b.upper,lowerCount:b.lowerSlots.length,upperCount:b.upperSlots.length};
        });
      }
      if(data.keys.length<=1000){
        const values=data.columns[field];
        const categories:(number|null)[]=Array.from(values,x=>Number.isFinite(x)?2:null);
        lowerSlots.forEach((i: number)=>{categories[i]=1;});
        upperSlots.forEach((i: number)=>{categories[i]=3;});
        summary.outputs={keys:data.keys,values,categories,categoryCount:3};
      }
      record?.(comparison?fields:[field],settings,summary);
      return;
    }
    const bins=result!.bins.map(({slots,...bin},i: number)=>({...bin,category:i+1}));
    const summary: LegacyRecord={...periods,...result!.summary,bins,axes:result!.scale};
    if(data.keys.length<=1000){
      // Use the exact Rust membership, including custom boundaries and gaps.
      const categories=Array(data.keys.length).fill(null);
      result!.bins.forEach((b: HistogramBin,i: number)=>b.slots.forEach((j: number)=>{categories[j]=i+1;}));
      const values=text?categories.map(n=>n===null?null:bins[n-1].label):data.columns[field];
      summary.outputs={keys:data.keys,values,categories,categoryCount:bins.length};
    }
    record?.([field],{...settings,method:active,intervals,binColumns,multicolor},summary);
  },[field,hinge,boxAxis,active,intervals,panel,sync,manual,fixed,count,showStats,status,axes,digits,axisDigits,
     displayFixed,axisFixed,markColor,customPaper,binColumns,multicolor,current,result,boxes,index,target,variableTitle]);
  const options = useMemo(() => {
    if (!result) return null;
    const box = histogram ? null : {...result.summary,...(hinge===1.5 ? result.box15 : result.box30)};
    return { kind,t,paper:background, columns:data.columns, names:[result.field], distribution:result, box, boxAxis, hinge, showStats,
      axes, markColor, digits, axisDigits,displayFixed,axisFixed, multicolor, unique:response!.request!.options.method==='unique' };
  }, [kind,t,background,histogram,boxAxis,result,response,data.columns,hinge,showStats,axes,markColor,digits,axisDigits,displayFixed,axisFixed,multicolor]);
  useEffect(() => {
    if (!options || !current || !onStatistics) return;
    const {min,q1,median,q3,max} = result!.summary;
    const values = histogram ? result!.bins.map((b: HistogramBin)=>b.count) : [min,q1,median,q3,max];
    onStatistics({kind, names:options.names, values, hinge, method:active, summary:result!.summary});
  }, [options,current,onStatistics]);

  function changeField(value: string,period?: number) {
    const chosen=time?.groups.find((g: PeriodGroup)=>g.name===value);
    const associated=chosen||groupOf(time,value);
    const start=associated?(period??(chosen?time.index:associated.fields.indexOf(value))):0;
    const actual=associated&&!associated.fields[start]?availablePeriods(associated)[0]:start;
    choose([associated?.fields[actual]||value]);
    seek(actual);
    follow(!associated||start===time.index);
    showPeriods(0);
    show('');
  }
  const ready=seriesPlot?!!boxes?.series:!!options&&current;
  const image=useCanvasImage(exportPlot,state.epoch,owner,ready,
    background,histogram?'Histogram':'Box Plot',warn);
  async function command(name: string) {
    show('');
    warn('');
    try {
      if (name==='saveSelection') {
        await queue.current;
        return await run({model:'plot_selection'});
      }
      await image.output(name==='copy');
    } catch(e) { warn(errorMessage(e)); }
  }
  const unique = active==='unique';
  const available = Math.min(200,data.keys.length);
  const choices=periodColumns(columns,time,time?.index).map(([key,label])=>{
    const owner=groupOf(time,key);
    return <option key={key} value={owner?.name||key}>{label}</option>;
  });
  const periodOptions=(g?: PeriodGroup)=>time.labels.map((label: string,i: number)=><option key={i} value={i} disabled={!!g&&!g.fields[i]}>
    {g&&!g.fields[i]?label+' · '+t('<placeholder>'):label}
  </option>);
  const timeOptions=group && <>
    <label>{t('Time')}<select aria-label="Time period" value={index} onChange={e=>{
      const next=+e.target.value;
      if(group.fields[next]){follow(false);seek(next)}
    }}>
      {periodOptions(group)}
    </select></label>
    <label><input type="checkbox" checked={sync} onChange={()=>{seek(index);follow(!sync);}}/>{t('Synchronize with Time Player')}</label>
  </>;
  const summary = result?.summary, box = options?.box;
  const toggle = () => classify(unique ? 'histogram' : 'unique');
  const classification = <select aria-label="Histogram Classification" value={active} onChange={e=>classify(e.target.value)}>
    <option value="histogram">{t('Equal Intervals')}</option>
    <option value="unique">{t('Unique Values')}</option>
    {profiles.map(p=><option key={p.title} value={'custom:'+p.title}>{p.title}</option>)}
  </select>;

  const canSeed=histogram&&current&&!unique&&(result?.bins.length??0)>=2&&result!.bins.length<=10&&
    result!.bins.every((bin: HistogramBin,i: number,list: HistogramBin[])=>Number.isFinite(bin.lo)&&(!i||bin.lo>list[i-1].lo));
  const caption=t(histogram?'Histogram':'Box Plot')+(histogram?'':' ('+t('Hinge')+'='+hinge.toFixed(1)+')');
  const intervalsAction=histogram&&(<button disabled={text} data-choose-intervals onClick={()=>show('intervals')}>{t('Choose Intervals')}{active==='histogram'?' · '+intervals:'…'}</button>);
  return <WindowFrame heading={caption+' · '+variableTitle} pageLabel={t}
    count={selected.length} onClose={onClose} locked={!!panel} optionProps={{'data-distribution-options':''}}
    shortcuts={<>
      {histogram?intervalsAction:<label>{t('Hinge')}
          <select aria-label="Hinge" value={hinge} onChange={e=>changeHinge(+e.target.value)}>
            <option value="1.5">1.5</option><option value="3">3.0</option>
          </select>
      </label>}
    </>}
    actions={<>
        <button data-variable-settings="" onClick={()=>{
          setDraft(comparison?fields:null);
          const singleGroup=groupOf(time,field);
          pickField(singleGroup?.name||field);
          pickIndex(singleGroup?singleGroup.fields.indexOf(field):index);
          show('variable');
        }}>{t('Variable Settings…')}</button>
      {intervalsAction}
      <hr/>
    </>}
    pages={{
      Data:!comparison&&<>
        <label>{t('Variable')}
          <select aria-label="Variable" data-field="0" value={group?.name||field} onChange={e=>changeField(e.target.value)}>{choices}</select>
        </label>
      </>,
      'Scale Options':dynamic&&<label><input type="checkbox" checked={fixed} onChange={()=>lock(!fixed)}/>{t('Fixed scale over time')}</label>,
      'Number of Box Plots':dynamic&&<select aria-label="Number of Box Plots" value={count} onChange={e=>showPeriods(+e.target.value)}>
        {availableIds.slice(1).map((_: unknown,i: number)=><option key={i} value={i+1}>{i+1}</option>)}
        <option value={0}>{t('All')}</option>
      </select>,
      'Time Variable Options':timeOptions,
      'Histogram Classification':histogram&&!text&&<>
        {classification}
        <button disabled={!current||!result} data-hist-custom="" onClick={()=>show('categories')}>{t('Create New Custom')}…</button>
        {current&&!profile&&!canSeed&&<small>{t('Without 2–10 distinct intervals the editor starts with quantiles.')}</small>}
      </>,
      Hinge:!histogram&&<>
        {[1.5,3].map(value=><button key={value} data-hinge={value} aria-pressed={hinge===value}
          onClick={()=>{changeHinge(value);show('');}}>{value.toFixed(1)}</button>)}
      </>,
      'Bin Selection':histogram&&<>
          <select aria-label="Bin selection" value={operation} onChange={e=>brush(e.target.value)}>
            <option value="replace">{t('New selection')}</option><option value="add">{t('Add to selection')}</option>
            <option value="subtract">{t('Remove from selection')}</option><option value="toggle">{t('Toggle selection')}</option>
          </select>
      </>,
      View:<>
      {histogram && <label><input type="checkbox" disabled={text} checked={unique} onChange={toggle} />{t('Set as Unique Value')}</label>}
      <label><input type="checkbox" disabled={text} data-show-stats="" checked={showStats&&!baseField&&!mapStats} onChange={()=>{stats(baseField||mapStats?true:!showStats);compareMap(false);showMap(false);}} />{t('Display Statistics')}</label>
      {histogram&&<label><input type="checkbox" disabled={text} checked={binColumns} onChange={()=>{
        arrange(!binColumns);stats(true);compareMap(false);showMap(false);
      }}/>{t('Statistics below bars')}</label>}
      <label><input type="checkbox" checked={axes} onChange={()=>showAxes(!axes)} />{t(histogram?'Show Axes':'Show Vertical Axis')}</label>
      <label><input type="checkbox" checked={status} onChange={()=>showStatus(!status)} />{t('Show Status Bar')}</label>
      <button data-precision="display" onClick={()=>show('digits')}>{t('Set Display Precision')}…</button>
      <button data-precision="axes" onClick={()=>show('axis')}>{t('Set Display Precision on Axes')}…</button>
          {liveMap&&<button data-map-summary130 aria-pressed={mapStats} onClick={()=>{showMap(!mapStats);compareMap(false);}}>{t('Map distribution')}</button>}
          {compatible&&<button data-compare114 aria-pressed={compare} onClick={()=>{compareMap(!compare);showMap(false);}}>{t('Compare with map')}</button>}
      </>,
      Color:<>
      <label>{t('Background Color')}<input type="color" value={background} onChange={e=>fill(e.target.value)}/></label>
      <button disabled={!customPaper} onClick={()=>fill(undefined)}>{t('Use theme background')}</button>
      {histogram&&!profile&&<label><input type="checkbox" checked={multicolor} onChange={()=>colorBins(!multicolor)}/>{t('Color by bin')}</label>}
      {!profile && <label>{t(histogram?'Bars':'Point Color')}<input type="color" value={markColor} onChange={e=>{marks(e.target.value);colorBins(false)}}/></label>}
      </>,
      'Save & Export':<>
      <button disabled={!ready||!selected.length} onClick={()=>command('saveSelection')}>{t('Save Selection')}</button>
      <button disabled={!ready} onClick={()=>command('copy')}>{t('Copy Image to Clipboard')}</button>
      <button disabled={!ready} data-plot-export="" onClick={()=>command('image')}>{t('Save Image As…')}</button>
      </>
    }}
    className="xp-root d19" data-explore={kind} data-status={status} style={{'--d19-bg':background}}
    data-distribution={result && current ? result.field : ''} data-classification={active}
    >
    <style>{style+distributionStyle}</style>
    {image.dialog}
    {missing&&!picking&&<div className="d19-alert" data-gap={target} role="status">
      {t('No variable for this period')} · {time.labels[target]} → {group.name} ({time.labels[index]})
    </div>}
    {!field?<div className="xp-empty">{t(histogram?'Choose a numeric or text field.':'Choose a layer with a numeric variable.')}</div>:<>
      {error && <div className="d19-alert" role="alert">{error} <button onClick={()=>warn('')}>{t('Dismiss')}</button></div>}
      {panel==='initial'?null:seriesFields ? <BoxSeriesPlot response={boxes} fields={seriesFields} labels={seriesLabels}
        groupName={group?.name} {...{data,exportPlot,selected,onSelect,onPreview,onCancel,onStatistics}}
        settings={{boxAxis,background,hinge,digits,axisDigits,displayFixed,axisFixed,showStats,axes,markColor,fixed,indices}}/> :
        !options ? <div className="xp-empty" role={response?.error?'alert':'status'}>{t(response?.error || 'Calculating…')}</div> : <>
        <Plot {...{options,data,selected,onCancel,exportPlot}} onSelect={apply} onPreview={onPreview?((slots,mode)=>onPreview(slots,mode==='replace'?operation:mode)):undefined} probe={Boolean(onStatistics)}/>
        {baseField&&current&&response?.base&&<ClassificationComparison {...{result:result!,base:response.base,selected,onSelect:apply}}/>}
        {liveMap&&mapStats&&<LinkedDistributionMap theme={mapTheme} counts={mapCounts}/>}
        {!baseField&&!(liveMap&&mapStats)&&showStats && histogram && summary && (binColumns?
          <BinColumns {...{bins:result!.bins,format,t,digits,selected,onSelect:apply,axes,unique:options.unique}}/>:
          <IntervalTable {...{bins:result!.bins,format,t,digits,selected,onSelect:apply,markColor,unique:options.unique}}/>)}
        {showStats&&box&&<div className="box-stats">
          {([['Min',box.min],['Max',box.max],['Q1',box.q1],['Median',box.median],['Q3',box.q3],
            ['IQR',box.q3-box.q1],['Mean',box.mean],['SD',box.sd]] satisfies [string,number][]).map(([label,value])=>
            <React.Fragment key={label}><span>{t(label)}</span><b data-box-stat={label}>{format(value)}</b></React.Fragment>)}
        </div>}
        <div className="xp-foot">
          <span>{t(current ? 'Linked selection' : 'Calculating…')}</span>
          {showStats && histogram && summary && <>
            <b>{t('Mean')} {format(summary.mean)}</b>
            <b>{t('SD')} {format(summary.sd)}</b>
            <b>{t('Median')} {format(summary.median)}</b>
            <b>{t('Min')} {format(summary.min)}</b><b>{t('Max')} {format(summary.max)}</b>
            <b>N {summary.n}</b>
          </>}
          {summary && summary.missing>0 && <b>{summary.missing} {t('missing')}</b>}
          {box && (['lower','upper'] as const).map(side=>{
            const slots = box[side==='upper'?'upperSlots':'lowerSlots'];
            return <button key={side} disabled={!slots.length || !current} data-outliers={side}
              title={side+' fence '+box[side]} onClick={e=>onSelect(slots,mode(e))}>
              {t(side==='lower'?'Lower outliers':'Upper outliers')} · {slots.length}
            </button>;
          })}
          {box&&<button disabled={!current||!(box.lowerSlots.length+box.upperSlots.length)} data-outliers="both"
            onClick={e=>onSelect([...box.lowerSlots,...box.upperSlots].sort((a,b)=>a-b),mode(e))}>{t('All outliers')}</button>}
          <button onClick={()=>onSelect([],'replace')} disabled={!selected.length}>{t('Clear')}</button>
        </div>
      </>}
    </>}
    {panel==='categories'&&current&&result&&<MapCategoryDialog inlineTitle {...{state,owner,send}} query={run}
      method={profile?active:canSeed?'geoequal':'histogram'} field={field}
      data={{legend:result.bins,breaks:canSeed?result.bins.slice(1).map((b: HistogramBin)=>b.lo):[]}}
      target="Histogram" close={closePanel} onStore={async(definition: Profile,nextField: string)=>{
        changeField(nextField);classify('custom:'+definition.title);
      }}/>}
    {['axis','digits'].includes(panel)&&<PrecisionDialog axes={panel==='axis'}
      digits={panel==='axis'?axisDigits:digits} fixed={panel==='axis'?axisFixed:displayFixed}
      apply={(n,f)=>{if(panel==='axis'){axisPrecision(n);setAxisFixed(f)}else{precision(n);setDisplayFixed(f)}}}
      close={closePanel}/>}
    {field && (picking||panel==='intervals') && <PlotDialog className="d19-modal"
      title={t(picking?'Variable Settings':'Choose Intervals')} close={closePanel}>
      <form key={panel} onSubmit={e=>{
        e.preventDefault();
        if(picking&&draft){
          if(draft.length>=2){choose(draft);showPeriods(0);show('');}
          return;
        }
        const value = (e.currentTarget.elements.namedItem('setting') as HTMLInputElement).value;
        if (picking) changeField(value,pickerIndex);
        else {setIntervals(+value); classify('histogram'); show('');}
      }}>
        {picking ? <>
          <strong>{t('Variable Settings')}</strong>
          {!histogram&&columns.length>1&&<label><input type="checkbox" data-compare-variables="" checked={!!draft}
            onChange={e=>setDraft(e.target.checked?(panel==='initial'?[]:fields):null)}/>{t('Compare variables')}</label>}
          {draft?<VariablePicker id="box-variables" columns={expandedColumns(columns,time)} fields={draft}
            min={2} labelFor={f=>periodLabel(time,f)} onChange={setDraft}/>:<>
            <span>{t('First Variable (X)')}</span>
            <select autoFocus name="setting" aria-label={t(histogram?'Variable':'Numeric variable')} size={Math.min(9,Math.max(3,columns.length))}
              defaultValue={pickerField} onChange={e=>{
                const value=e.target.value,chosen=time?.groups.find((g: PeriodGroup)=>g.name===value);
                if(chosen&&!chosen.fields[pickerIndex])pickIndex(availablePeriods(chosen)[0]);
                pickField(value);
              }}
              onDoubleClick={e=>changeField(e.currentTarget.value,pickerIndex)} required>{choices}</select>
            {!!time?.groups.length&&<label className="plot-start-time">{t('Time')}
              <select name="startPeriod" disabled={!pickingGroup} value={pickerIndex} onChange={e=>pickIndex(+e.target.value)}>
                {periodOptions(pickingGroup)}
              </select>
            </label>}
          </>}
        </> : <>
          <strong>{t('Choose Intervals')}</strong>
          <label>{t('Number of intervals')} (1–{available})
            <input autoFocus name="setting" type="number" required min={1} max={available} step={1}
              defaultValue={intervals} onFocus={e=>e.target.select()}/>
          </label>
        </>}
        <footer><button type="button" onClick={closePanel}>{t(picking?'Cancel':'Close')}</button><button type="submit" disabled={picking&&!!draft&&draft.length<2}>{t('OK')}</button></footer>
      </form>
    </PlotDialog>}
  </WindowFrame>;
}
