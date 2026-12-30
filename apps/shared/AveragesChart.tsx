import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, StudyData, RunModel, RecordView} from './types.ts';
import {AverageChart,periodColor} from './AverageChart.tsx';
import {useDark} from './Appearance.tsx';
import {plotScale} from './plot-number.ts';
import {PlotDialog,PrecisionDialog} from './PlotSettings.tsx';
import {groupOf} from './periods.ts';
import {MapHost} from './MapWindow.tsx';
import {usePlotText} from './locale.tsx';
import {registerLisaMap} from './lisa-image.ts';
import {WindowFrame} from './WindowFrame.tsx';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {fileContent} from './time-export.ts';
import {exportAveragesPanel} from './export-panel.ts';
import {reportText} from './AverageReport.tsx';
import {SaveAverages} from './SaveAverages.tsx';

type AverageFit = Parameters<typeof reportText>[0]['report'];
type AverageGroup = React.ComponentProps<typeof AverageChart>['rows'][number][0];
type AveragesChartPeriodItem = Record<AverageGroup, {n: number; mean: number; sd: number}>;

type AveragesChartAxis = {
  minimum: number;
  maximum: number;
};

type AveragesChartData = StudyData & {
  x: string;
};

type AveragesChartTime = {
  groups: AveragesChartAvailableItem[];
  labels: string[];
};

type AveragesChartView = {
  options: {
    meanGroups: AverageGroup[];
    periods: number[];
    valueRange: number[];
    seriesName: string;
    showSettings: boolean;
    fixed: boolean;
    axisDigits: number;
    axisFixed: boolean;
  };
  fields: string[];
};

type AveragesChartGroupItem = {
  fields: string[];
  name: string;
};

export type AveragesPanel = ReturnType<typeof exportAveragesPanel>;
type AveragesChartFile = {
  request: LegacyRecord;
  database?: boolean;
  panel: ReturnType<typeof exportAveragesPanel>;
  results: boolean;
};

type AveragesChartResult = {
  fit: {
    periods: AveragesChartPeriodItem[];
    comparison: {f: number; df: number; p: number; difference: number};
    interaction: AverageFit;
    dummy: AverageFit;
    omitted: boolean;
  };
  request: LegacyRecord;
  options: string;
};

type AveragesChartAvailableItem = {
  name: string;
  fields: string[];
};

type AveragesChartHeld = {
  key: string;
  limits: number[];
};

type AveragesChartCoefficientItem = {
  term: string;
  estimate: number;
  se: number;
  t: number;
  p: number;
};

type AveragesChartHost = {
  publish: (kind: string, model: unknown, reopen: boolean) => void;
};


const groups={all:'All',selected:'Selected',unselected:'Unselected'};
const day={all:'#1a2e46',selected:'#b12a32',unselected:'#184eab'};
const night={all:'#e3edf9',selected:'#ff9393',unselected:'#80bfff'};
const fmt=(v: number|undefined,n=2)=>Number.isFinite(v)?v!.toFixed(n):'—';
const prob=(p: number)=>p==null?'—':p<.0001?'< 0.0001':fmt(p,4);
// LineChartCanvas pads the displayed means by 10%, then uses four
// intervals. A missing group contributes a baseline, not a fitted mean.
function meanRange(periods: AveragesChartPeriodItem[],all: boolean){
  const values=periods.flatMap((p: AveragesChartPeriodItem)=>all?[p.all.mean]:[p.all.mean,p.selected.mean??0,p.unselected.mean??0]).filter(Number.isFinite);
  if(!values.length)return [0,100];
  const lo=Math.min(...values),hi=Math.max(...values),pad=(hi-lo)*.1;
  return [lo>=0?Math.max(0,lo-pad):lo-pad,hi+pad];
}

function RangeDialog({axis,limits:custom,apply,close}: {
  axis: AveragesChartAxis;
  limits: number[];
  apply: (slots: number[]) => void;
  close: () => void;
}){
  const t=usePlotText();
  const [limits,set]=useState(custom.length?custom.map(String):[String(axis.minimum),String(axis.maximum)]);
  const valid=limits.every(s=>s!==''&&Number.isFinite(+s))&&+limits[0]<+limits[1]&&Number.isFinite(+limits[1]-Number(limits[0]));
  const title=t('Adjust Value Range of Y Axis');
  return <PlotDialog title={title} close={close}>
    <form data-average-range="" onSubmit={e=>{e.preventDefault();if(valid)apply(limits.map(Number))}}>
      <strong>{title}</strong>
      {['Min value of Y axis','Max value of Y axis'].map((label,i)=><label key={label}>{t(label)}
        <input type="number" step="any" required value={limits[i]} onChange={e=>set(limits.map((x,j)=>i===j?e.target.value:x))}/>
      </label>)}
      {!valid&&<span role="alert">{t('Enter a minimum below the maximum.')}</span>}
      <footer><button type="button" onClick={close}>{t('Close')}</button><button type="submit" disabled={!valid}>{t('OK')}</button></footer>
    </form>
  </PlotDialog>;
}

export function AveragesChart({epoch,owner,data,time,selected,run,onClose,onStatistics,view,record,revision}: {
  epoch: number|string;
  owner: number;
  data: AveragesChartData;
  time: AveragesChartTime;
  selected: number[];
  run: RunModel;
  onClose: () => void;
  onStatistics?: (statistics: LegacyRecord | null) => void;
  view: AveragesChartView;
  record: RecordView;
  revision: number|string;
}){
  const t=usePlotText();
  const host=React.useContext(MapHost) as AveragesChartHost;
  const dark=useDark(),color=dark?night:day;
  const [inline,setInline]=useState(false),[confirm,ask]=useState(false);
  const saved=view?.options??{};
  const restoreSeries=saved.seriesName&&time?.groups.some((g: AveragesChartGroupItem)=>g.name===saved.seriesName&&
    JSON.stringify(g.fields.filter(Boolean))===JSON.stringify(view.fields));
  const cols=useMemo(()=>Object.keys(data.columns),[data.columns]);
  const [file,prepare]=useState<AveragesChartFile | null>(null);
  const saving=useRef(false);
  const [field,variable]=useState(restoreSeries?'time:'+saved.seriesName:view?.fields[0]||data.x||cols[0]);
  const [extra,second]=useState(!restoreSeries&&view?.fields[1]||''), [all,setAll]=useState(saved.meanGroups?.[0]==='all');
  const [first,from]=useState(saved.periods?.[0]??0),[last,to]=useState(saved.periods?.[1]??0);
  const [left,setLeftGroup]=useState(all?'selected':saved.meanGroups?.[0]??'selected');
  const [right,setRightGroup]=useState(all?'unselected':saved.meanGroups?.[1]??'unselected');
  const [output,show]=useState(false),[saveResults,include]=useState(false);
  const [setup,config]=useState(saved.showSettings??true),[fixed,lock]=useState(saved.fixed??true);
  const [limits,range]=useState(saved.valueRange??[]),[precision,digits]=useState(saved.axisDigits??2);
  const [axisFixed,setAxisFixed]=useState(saved.axisFixed??false),[panel,edit]=useState('');
  const custom=limits.length===2;
  const [result,set]=useState<AveragesChartResult | null>(null),[error,warn]=useState('');
  const queue=useRef(Promise.resolve()),submit=useRef(run);
  submit.current=run;
  const available=time?.groups||[];
  const series=available.find((g: AveragesChartAvailableItem)=>field==='time:'+g.name);
  const names=series?.fields.filter(Boolean)||(extra?[field,extra]:[field]);
  const labels=series?time.labels.filter((_: unknown,i: number)=>series.fields[i]):names;
  const gaps=series?time.labels.filter((_: unknown,i: number)=>!series.fields[i]):[];
  const leftGroup=all?'all':left, rightGroup=all?'all':right;
  const a=first<names.length?first:0,b=last<names.length?last:0;
  const options=JSON.stringify([names,a,b,leftGroup,rightGroup]);
  const selectionKey=JSON.stringify(selected);
  const request=useMemo(()=>({model:'averages',x:names,options:{regression:true,first:a,last:b,groups:[leftGroup,rightGroup],selected:Array.from(selected)}}),[options,selectionKey,revision]);
  const current=result?.request===request;
  saving.current=current&&file?.request===request;
  const fit=result?.options===options?result.fit:null;
  const automatic=meanRange(fit?.periods??[],all);
  const scaleKey=JSON.stringify([names,all]);
  const held=useRef<AveragesChartHeld>(null);
  React.useLayoutEffect(()=>{
    if(fit&&(!fixed||held.current?.key!==scaleKey))held.current={key:scaleKey,limits:automatic};
  },[fit,fixed,scaleKey]);
  const bounds=custom?limits:fixed&&held.current?.key===scaleKey?held.current.limits:automatic;
  const yAxis=plotScale(bounds[0],bounds[1],precision,axisFixed,4);
  useEffect(()=>{
    let stale=false;
    show(false);ask(false);
    prepare(null);
    queue.current=queue.current.then(async()=>{
      if(stale)return;
      const next=await submit.current(request);
      if(!stale){
        set({request,fit:next as AveragesChartResult["fit"],options});
        onStatistics?.(next);
        warn('');
      }
    }).catch(e=>{if(!stale)warn(e.message);});
    return ()=>{stale=true;};
  },[request]);
  function reset(value: string){
    variable(value);second('');from(0);to(leftGroup===rightGroup&&(available.find((g: AveragesChartAvailableItem)=>'time:'+g.name===value)?.fields.filter(Boolean).length??0)>1?1:0);range([]);
  }
  function grouping(isAll: boolean){
    setAll(isAll);setLeftGroup('selected');setRightGroup('unselected');from(0);
    to(isAll&&names.length>1?1:0);
  }
  function setGroup(i: number,value: string){
    (i?setRightGroup:setLeftGroup)(value as AverageGroup);
    const same=value===(i?left:right);
    if(names.length>1){
      if(!same)to(a);
      else if(a>=b){from(0);to(1);}
    }
  }
  function save(withFit: boolean){
    try{
      if(!current||!report)return;
      const panel=makePanel(withFit);
      prepare({panel,results:withFit,request});
    }catch(e){warn(errorMessage(e));}
  }
  const recipe=JSON.stringify({periods:[a,b],meanGroups:[leftGroup,rightGroup],fixed,axisDigits:precision,axisFixed,
    seriesName:series?.name||'',showSettings:setup,valueRange:limits});
  useEffect(()=>{
    if(current&&fit)record?.(names,JSON.parse(recipe),{revision,...fit,yAxis,periodLabels:labels,omittedPeriods:gaps});
  },[current,fit,recipe,revision,JSON.stringify([labels,gaps])]);
  const rows: React.ComponentProps<typeof AverageChart>['rows']=[[leftGroup,a],[rightGroup,b]];
  const comparison=fit?.comparison, did=fit?.interaction;
  const report=did||fit?.dummy;
  const mode=did?'Difference-in-Differences':a===b?'Compare Regimes':'Compare Time Periods';
  const makePanel=(results: boolean)=>exportAveragesPanel({data,fields:names,labels,first:a,last:b,selected,group:leftGroup,
    variable:series?.name||field,report,results});
  const write=(params: LegacyRecord)=>window.study?.encodeTime?window.study.encodeTime({epoch,params}):submit.current({model:'time_file',params});
  const title=series?series.name+' ('+labels[0]+'–'+labels.at(-1)+')':names.join(' × ');
  const snapshot=()=>({report:report!,mode,dataset:data.name,variable:series?.name||field,periods:[labels[a],labels[b]] as [string,string]});
  function runReport(automatic=false){
    if(!current||!report)return;
    if(host&&(!inline||automatic)){
      host.publish('averagesReport',{renderer:'averagesReport',title:t('Diff-in-Diff Regression Report'),
        keys:data.keys,...snapshot()},true);
    }else show(true);
    if(saveResults&&!automatic)ask(true);
  }
  React.useLayoutEffect(()=>{
    if(!current||!report)return;
    return registerLisaMap(epoch+'/'+owner,'averages',{async read({offset=0,limit=50,results=false,showReport,revision:expected,format}: { offset?: number; limit?: number; results?: boolean; showReport: LegacyRecord; revision: string; format: string }){
      if(String(revision)!==expected)throw Error('Selection changed');
      const panel=makePanel(results);
      const output={revision,report,reportText:reportText(snapshot(),t)};
      if(format==='postgis'){
        if(saving.current||showReport)throw Error('Finish the current dialog before opening another.');
        prepare({panel,results,request,database:true});
        return {revision,format,columns:panel.columns,total:panel.n,requiresConfirmation:true};
      }
      if(showReport)runReport(true);
      if(!format)return {...output,...panel.page(offset,limit)};
      const {extension,bytes}=await panel.encode(format,write,true);
      if(!bytes)throw Error('Invalid panel export.');
      return {...output,columns:panel.columns,total:panel.n,format,extension,base64:fileContent(bytes)};
    }});
  },[current,report,owner,epoch,revision,options,series?.name,labels[a],labels[b],t]);
  const fields=cols.filter(c=>c===field||c===extra||!groupOf(time,c)).map(c=><option key={c}>{c}</option>);
  const periods=(row: number)=>labels.map((l: string,i: number)=><option key={i} value={i}
    disabled={leftGroup===rightGroup&&names.length>1&&(row?i<=a:i>=b)}>{l}</option>);
  const parameters=<button aria-expanded={setup} onClick={()=>config(!setup)}>{t(setup?'Hide Parameters':'Parameters…')}</button>;
  return <WindowFrame className="avg20" locked={!!panel} aria-busy={!current} count={selected.length} onClose={onClose}
    pageLabel={t} heading={t('Averages Chart')+' · '+title} shortcuts={parameters}
    actions={<>{parameters}
      <label><input type="checkbox" data-inline-report="" checked={inline} onChange={e=>{setInline(e.target.checked);show(false)}}/>{t('Inline report')}</label>
      <button disabled={!current||!report} onClick={()=>runReport()}>{t('Run Diff-in-Diff Test…')}</button></>}
    pages={{'Axis Options':<>
      <label><input type="checkbox" checked={fixed} onChange={e=>lock(e.target.checked)}/>{t('Fixed scale over time')}</label>
      <label><input type="checkbox" data-enable-y="" checked={custom} onChange={e=>e.target.checked?edit('range'):range([])}/>{t('Enable User Defined Value Range of Y-Axis')}</label>
      <button data-adjust-y="" disabled={!custom} onClick={()=>edit('range')}>{t('Adjust Value Range of Y-Axis')}</button>
      <button data-precision-y="" onClick={()=>edit('precision')}>{t('Set Display Precision of Y-Axis')}</button>
    </>}}>
    {panel&&<div className="xp-root" style={{display:'contents'}}>
    {panel==='range'&&<RangeDialog axis={yAxis} limits={limits} close={()=>edit('')} apply={v=>{range(v);edit('')}}/>}
    {panel==='precision'&&<PrecisionDialog digits={precision} fixed={axisFixed} max={6}
      apply={(v,f)=>{digits(v);setAxisFixed(f)}} close={()=>edit('')}/>}
    </div>}
    <style>{css}</style>
    {error&&<div role="alert">{error}</div>}
    <main inert={confirm} style={!setup?{gridTemplateColumns:'1fr'}:undefined}>
      <aside hidden={!setup}>
        <label>{t('Variable')}<select aria-label="Averages variable" value={field} onChange={e=>reset(e.target.value)}>
          {available.map((g: AveragesChartAvailableItem)=><option key={g.name} value={'time:'+g.name}>{g.name} ({time.labels[0]}–{time.labels.at(-1)})</option>)}
          {fields}
        </select></label>
        {!!gaps.length&&<small data-omitted-periods="">{t('No variable for this period')} · {gaps.join(', ')}</small>}
        {!series&&<label>{t('Compare with')}<select aria-label="Second period column" value={extra}
          onChange={e=>{second(e.target.value);from(0);to(e.target.value?1:0);}}>
          <option value="">{t('Single period')}</option>{fields.filter(c=>c.key!==field)}
        </select></label>}
        <label>{t('Groups')}<select aria-label="Comparison groups" value={all?'all':'compare'} onChange={e=>grouping(e.target.value==='all')}>
          <option value="compare">{t('Selected vs. Unselected')}</option><option value="all">{t('All observations')}</option>
        </select></label>
        <h4>{t('Difference-in-Means Test')}</h4>
        {rows.map(([g,period],i)=><div key={i} className="av-group">
          <label>{t('Group')} {i+1}<select aria-label={'Group '+(i+1)} value={g} disabled={all} onChange={e=>setGroup(i,e.target.value)}>
            {Object.entries(groups).filter(([key])=>all||key!=='all').map(([key,label])=><option key={key} value={key}>{t(label)}</option>)}</select></label>
          <label>{t('Period')} {i+1}<select aria-label={'Period '+(i+1)} value={period} disabled={names.length===1}
            onChange={e=>{
              const next=+e.target.value;
              if(leftGroup===rightGroup&&(i?next<=a:next>=b))return;
              if(i)to(next);
              else{from(next);if(leftGroup!==rightGroup)to(next);}
            }}>{periods(i)}</select></label>
        </div>)}
        <div className="av-group">
          <button className="av-primary" disabled={!current||!report} onClick={()=>runReport()}>{t('Run Diff-in-Diff Test')}</button>
          <button data-dummy116="" disabled={!current||!report} onClick={()=>save(false)}>{t('Save Dummy')}</button>
        </div>
        <label><input data-save116="" type="checkbox" checked={saveResults} onChange={e=>include(e.target.checked)}/>{t('Save Test Results')}</label>
        <table aria-label="Group statistics"><thead><tr><th>{t('Group')}</th><th>{t('Obs.')}</th><th>{t('Mean')}</th><th>{t('S.D.')}</th></tr></thead>
          <tbody>{rows.map(([g,period],i)=>{
            const v=fit?.periods[period][g];
            return <tr key={i} style={{color:color[g]}}><th>{all?t('Period')+' '+(i+1):t(groups[g])}{a!==b?' / '+labels[period]:''}</th><td>{v?.n??'—'}</td>
              <td data-average-mean={i} style={a===b?undefined:{backgroundColor:periodColor(i as 0 | 1,dark)+'33',color:color.all}}>{fmt(v?.mean,precision)}</td><td>{fmt(v?.sd,precision)}</td></tr>;
          })}</tbody>
        </table>
        {comparison?<section className="av-anova">
          <b>{t('Do Means Differ? (ANOVA)')}</b>
          <div data-mean-test={comparison.f}>F(1, {comparison.df}) = {fmt(comparison.f)} · p {comparison.p<.0001?'':'= '}{prob(comparison.p)}</div>
          <span data-mean-difference="">{t('Mean difference')} ({a!==b?labels[a]:t(groups[leftGroup as keyof typeof groups])} − {a!==b?labels[b]:t(groups[rightGroup as keyof typeof groups])}) = {fmt(comparison.difference)}</span>
        </section>:<p>{t(did?'Two groups and two periods. Run the interaction test to compare changes.':
          selected.length===0&&!all?'Brush the map or a plot to compare selected and unselected records.':'Choose two distinct groups or periods with sufficient variation.')}</p>}
        {!!fit?.omitted&&<small>{fit.omitted} {t('incomplete records omitted for all periods.')}</small>}
      </aside>
      <section className="av-graph">
        {fit&&<AverageChart dark={dark} title={t('Averages for')+' '+(series?.name||field)} color={color} name={series?.name||field} periods={fit.periods} labels={labels}
          axis={yAxis} rows={rows} choose={i=>{from(i);to(i);}}/>}
        <div>{Object.entries(groups).map(([g,label])=>(!all||g==='all')&&<span key={g} style={{color:color[g as keyof typeof color]}}>● {t(label)} </span>)}</div>
        {custom&&fit?.periods.some((p: AveragesChartPeriodItem)=>(all?['all']:Object.keys(groups)).some(g=>{
          const x=p[g as AverageGroup].mean;
          return x!=null&&(x<yAxis.minimum||x>yAxis.maximum);
        }))&&<p>{t('Some means fall outside the chosen axis range.')}</p>}
      </section>
    </main>
    {confirm&&current&&<section role="alertdialog" className="av-report av-confirm" aria-label={t('Save Test Results')}>
      <p>{t('Do you want to save the results of the Diff-in-Diff test?')}</p>
      <button data-confirm-results="" onClick={()=>{ask(false);save(true)}}>{t('Yes')}</button>
      <button data-cancel-results="" onClick={()=>ask(false)}>{t('No')}</button>
    </section>}
    {file?.request===request&&current&&<SaveAverages preset={file.database} epoch={epoch} revision={revision} write={write} panel={file.panel} results={file.results} close={()=>prepare(null)}/>}
    {!confirm&&output&&current&&report&&<section role="dialog" aria-label="Diff-in-Diff regression" className="av-report">
      <header><b>{t(mode)} · OLS</b><button onClick={()=>save(true)}>{t('Save Test Results…')}</button><button onClick={()=>show(false)}>{t('Close Report')}</button></header>
      <p>{labels[a]}{a!==b&&' → '+labels[b]} · {report.n} {t('observations')} · R² {fmt(report.r2,5)} · {t('Adjusted R²')} {fmt(report.adjusted,5)}</p>
      <table><thead><tr>{['Variable','Coefficient','Std. error','t statistic','Probability'].map(h=><th key={h}>{t(h)}</th>)}</tr></thead>
        <tbody>{report.coefficients.map((c: AveragesChartCoefficientItem)=><tr key={c.term} data-term={c.term}><th>{c.term==='TIME'?'T'+labels[a]+'_'+labels[b]:c.term}</th>
          <td>{fmt(c.estimate,5)}</td><td>{fmt(c.se,5)}</td><td>{fmt(c.t,4)}</td><td>{prob(c.p)}</td></tr>)}</tbody></table>
      <p>F({report.coefficients.length-1}, {report.df}) = {fmt(report.f,4)} · p {prob(report.p)} · {t('Residual standard error')} {fmt(report.sigma,4)}</p>
      <small>{t(did?'SPACE = selected · TIME = second period · INTERACT = SPACE × TIME.':a===b?
        'SPACE is 1 for selected observations and 0 for unselected observations.':
        'TIME is 1 for period 2 and 0 for period 1.')} {t('Conventional OLS standard errors assume independent errors.')}</small>
    </section>}
  </WindowFrame>;
}

const css=`
.avg20,.avg20 *{box-sizing:border-box;-webkit-app-region:no-drag}
.avg20{font:13px system-ui;color:#193852;background:white;height:100%;overflow:auto;position:relative;font-variant-numeric:tabular-nums}
.avg20 header,.avg20 .av-options,.avg20 label,.avg20 .av-group{display:flex;align-items:center;gap:8px}
.avg20 header,.avg20 .av-options{padding:10px 14px;border-bottom:1px solid #d5e0ea;background:#f6fafc;flex-wrap:wrap}
.avg20 header b{margin-right:auto;font-size:16px}
.avg20 button,.avg20 input,.avg20 select{font:inherit;color:inherit;max-width:100%;min-width:0;border:1px solid #bacedb;border-radius:5px;background:white;padding:5px 6px;accent-color:#09766f}
.avg20 select{flex:1}
.avg20 button,.avg20 select{cursor:pointer}
.avg20 button:disabled,.avg20 select:disabled{opacity:.55;cursor:default}
.avg20 button.av-primary{color:white;background:#06786f;border-color:#06786f}
.avg20 label{margin-bottom:8px}
.avg20 .av-group label{flex:1;min-width:0}
.avg20 .av-group{margin-bottom:6px}
.avg20 .av-options input[type=number]{width:90px}
.avg20 main{display:grid;grid-template-columns:minmax(315px,43%) minmax(0,1fr);min-height:calc(100% - 52px)}
.avg20 aside{container-type:inline-size;padding:18px 14px;border-right:1px solid #d5e0ea}
.avg20 aside>label>select{max-width:68%;margin-left:auto}
.avg20 h4{font-size:13px;margin:18px 0 12px}
.avg20 table{width:100%;border-collapse:collapse;margin:15px 0}
.avg20 th,.avg20 td{padding:6px 7px;text-align:right;background:transparent;color:inherit;font-size:13px;border-bottom:1px solid #e5edf2}
.avg20 th:first-child{text-align:left}
.avg20 thead{background:#eff5f8}
.avg20 .av-graph{text-align:center;align-self:center;padding:10px}
.avg20 .av-graph>svg{display:block;width:100%;max-height:68vh;color:#1d4161;fill:currentColor;font-size:12px}
.avg20 .av-anova{line-height:1.8;padding:12px;background:#eef8f7;border-radius:6px}
.avg20 .av-report{position:absolute;inset:60px 5% auto;background:white;padding:12px 17px 18px;box-shadow:0 8px 42px #1235;border:1px solid #c7d7e1;border-radius:10px;overflow:auto;max-height:calc(100% - 70px)}
.avg20 .av-confirm{z-index:3;inset:25% 10% auto}
.avg20 .av-confirm button{min-width:64px;margin-right:10px}
.avg20 .av-graph svg{color:inherit}
.avg20 [role=alert]{color:#a02b2b}
@container (max-width:340px){
  .avg20 .av-group label{display:grid;gap:3px}
  .avg20 .av-group select{width:100%}
  .avg20 .av-group{flex-wrap:wrap}
}
@media(max-width:590px){
  .avg20 main{grid-template-columns:minmax(0,1fr)}
  .avg20 aside{border-right:none}
}
`;
