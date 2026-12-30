import type {PlotExport} from './CanvasImage.tsx';
import type {ChartVariablesData} from './ChartVariables.tsx';
import {runModel, type ScatterResult, type LineFit} from './modelResults.ts';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, StudyData, SelectSlots, RunModel, RecordView} from './types.ts';
import {PlotTransparency,usePlotAlpha} from './PlotTransparency.tsx';
import {useDark,paper,darkPaper} from './Appearance.tsx';
import {useCanvasImage} from './CanvasImage.tsx';
import {PrecisionDialog,LowessDialog,smoothDefaults} from './PlotSettings.tsx';
import {usePlotText} from './locale.tsx';
import {classicNumber,scatterAxis} from './plot-number.ts';
import {WindowFrame} from './WindowFrame.tsx';
import React,{useState,useEffect,useMemo,useRef} from 'react';
import {ChartVariables} from './ChartVariables.tsx';
import {Plot,style} from './Explore.tsx';
import {groupOf,periodColumns,scatterPeriods,missingAxes} from './periods.ts';

type ScatterPlotView = {
  fields: string[];
  options: LegacyRecord;
};

type ScatterPlotData = ChartVariablesData &
  StudyData & {
    x: string;
    y: string;
  };

type ScatterPlotTime = {
  index: number;
  groups: ScatterPlotGroupItem[];
  labels: string[];
};


type ScatterPlotScatterPeriodItem = {
  field: string;
};

type ScatterPlotAxesInfoItem = {
  label: string;
  range: string[]|undefined;
};

type ScatterPlotGroupItem = {
  name: string;
  fields: string[];
};

type ScatterPlotGapItem = {
  axis: string;
  period: number;
};


type ScatterSettings = typeof initial & {
  background?: string;
  point?: string;
  line?: string;
  unselectedAlpha?: number;
  timeScaleX?: boolean;
  timeScaleY?: boolean;
};
type ScatterDisplay = ScatterSettings & {
  resolvedAlpha: number;
  night: boolean;
  line: string;
  point: string;
  background: string;
};
const initial = {syncX:true,syncY:true,timeScale:true,fixed:true,regimes:true,statistics:true,origin:true,status:true,
  linear:true,lowess:false,standard:false,shape:'rectangle',
  digits:3,axisDigits:2,
  ...smoothDefaults,displayFixed:false,axisFixed:false};
const red='#c63038', blue='#154fbd';
const namesOf={fixed:'Fixed Aspect Ratio Mode',regimes:'Regimes Regression',
  statistics:'Statistics',origin:'Axes Through Origin',status:'Status Bar',
  linear:'Show Linear Smoother',lowess:'Show LOWESS Smoother'};

function scatterPages({t,open,v,change,action,count,axes,timeOptions,scaleOptions}: { t: (label: string) => string; open: (name: string) => void; v: ScatterDisplay; change: (action: string, value: unknown) => void; action: (name: string) => void; count: number; axes: React.ReactNode; timeOptions: React.ReactNode; scaleOptions: React.ReactNode }) {
  const toggle=(id: string)=><label key={id}><input type="checkbox" checked={v[id as keyof ScatterSettings] as boolean} onChange={e=>change(id,e.target.checked)}/>{t(namesOf[id as keyof typeof namesOf])}</label>;
  return {
    'Scale Options':scaleOptions,
    'Selection Shape':<>
      {['rectangle','circle','line'].map(s=><button key={s} aria-pressed={v.shape===s}
        onClick={()=>change('shape',s)}>{t(s[0].toUpperCase()+s.slice(1))}</button>)}
    </>,
    Data:<>{axes}{[false,true].map(flag=><button key={String(flag)} data-standardize={flag} aria-pressed={flag===v.standard}
      onClick={()=>change('standard',flag)}>{t(flag?'View Standardized Data':'View Original Data')}</button>)}</>,
    'Time Variable Options':timeOptions,
    Smoother:<>{toggle('linear')}{toggle('lowess')}
      <button data-edit-lowess="" onClick={()=>open('lowess')}>{t('Edit LOWESS Parameters')}…</button>
    </>,
    View:<>
      <button data-precision="display" onClick={()=>open('digits')}>{t('Set Display Precision')}…</button>
      <button data-precision="axes" onClick={()=>open('axisDigits')}>{t('Set Display Precision on Axes')}…</button>
      {['fixed','regimes','statistics','origin','status'].map(toggle)}
    </>,
    Color:<>
      {Object.entries({line:'Regression Line',point:'Point',background:'Background'}).map(([id,label])=>
        <label key={id}>{t(label+' Color')}<input type="color" value={v[id as keyof ScatterSettings] as string} onChange={e=>change(id,e.target.value)}/></label>)}
      <PlotTransparency id="scatter-alpha" value={v.resolvedAlpha} t={t} change={n=>change('unselectedAlpha',n)}/>
      <button disabled={v.unselectedAlpha==null} onClick={()=>change('unselectedAlpha',undefined)}>{t('Use profile defaults')}</button>
      <button onClick={()=>change('background',undefined)}>{t('Use theme background')}</button>
    </>,
    'Save & Export':<>
      <button onClick={()=>action('selection')} disabled={!count}>{t('Save Selection')}</button>
      <button onClick={()=>action('copy')}>{t('Copy Image to Clipboard')}</button>
      <button data-plot-export="" onClick={()=>action('export')}>{t('Save Image As…')}</button>
    </>
  };
}

type Regime = [string, string, LineFit | null | undefined, number | null | undefined];
function regimes(fit: ScatterResult | null,v: ScatterDisplay): Regime[]{
  const selected: Regime[] = v.regimes ? [
    ['Selected',v.night?'#ff8a8a':red,fit?.selected,fit?.marked],
    ['Unselected',v.night?'#82bfff':blue,fit?.other,fit?fit.n-fit.marked:null],
  ] : [];
  return [['All',v.line,fit?.full,fit?.n],...selected];
}
function regression(fit: ScatterResult | null,v: ScatterDisplay) {
  return (ctx: CanvasRenderingContext2D,{x,y,w,h,dx,dy}: { x: number; y: number; w: number; h: number; dx: number[]; dy: number[] })=>{
    if(!fit || !v.linear) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x,y,w,h);
    ctx.clip();
    for(const [key,color,model,n] of regimes(fit,v)){
      if(!model || (key!=='All' && n===fit.n))continue;
      const Y=(a: number)=>y+h*(dy[1]-model.intercept.value-a*model.slope.value)/(dy[1]-dy[0]);
      ctx.beginPath();
      ctx.moveTo(x,Y(dx[0]));
      ctx.lineTo(x+w,Y(dx[1]));
      ctx.strokeStyle=color;
      ctx.lineWidth=2;
      ctx.stroke();
    }
    ctx.restore();
  };
}

function Statistics({fit,v}: { fit: ScatterResult | null; v: ScatterDisplay }) {
  const t=usePlotText();
  const fmt=(x: number | null | undefined,n=v.digits)=>classicNumber(x,n,v.displayFixed);
  const chow=fit?.chow;
  return <div className="s19-stats">
    <table aria-label="Scatter regression statistics">
      <thead><tr>{['Sample','Obs','R²','Const a','Std err a','t stat a','p value a','Slope b','Std err b','t stat b','p value b'].map(s=><th key={s}>{t(s)}</th>)}</tr></thead>
      <tbody>{regimes(fit,v).map(([label,color,m,n])=>
        <tr key={label} data-regime={label} style={{color}}><th>{t(label)}</th><td>{n??'—'}</td><td>{fmt(m?.r2)}</td>
          {(['intercept','slope'] as const).flatMap(k=>(['value','se','t','p'] as const).map(prop=>
            <td key={k+prop}>{fmt(m?.[k][prop])}</td>))}
        </tr>)}</tbody>
    </table>
    {v.regimes && <div data-chow="">{chow?
      t('Chow test')+' · F(2, '+chow.df+') = '+fmt(chow.f,Math.max(4,v.digits))+' · p = '+fmt(chow.p,Math.max(4,v.digits)):
      t('Chow test · Select two estimable groups to compare regressions.')}</div>}
  </div>;
}

export function ScatterPlot({epoch,owner,view,record,revision,data,time,selected,onSelect,onPreview,onCancel,onClose,run,onStatistics}: {
  epoch: number|string;
  owner: number;
  view: ScatterPlotView;
  record: RecordView;
  revision: number|string;
  data: ScatterPlotData;
  time: ScatterPlotTime;
  selected: number[];
  onSelect: SelectSlots;
  onPreview: SelectSlots;
  onCancel: () => void;
  onClose: () => void;
  run: RunModel;
  onStatistics?: (statistics: ScatterResult | null) => void;
}){
  const t=usePlotText(),[panel,open]=useState('');
  const close=()=>open('');
  const fields=useMemo(()=>Object.keys(data.columns),[data.columns]);
  const restored=view?.fields.every((f: string)=>fields.includes(f));
  const [sources,setNames]=useState(()=>restored?view.fields:Array.from(new Set([data.x,data.y,...fields].filter(x=>fields.includes(x)))).slice(0,2));
  const [v,set]=useState<ScatterSettings>(()=>({...initial,...view?.options}));
  const dark=useDark();
  const background=v.background??paper(dark);
  const night=darkPaper(background);
  const plotProfile=usePlotAlpha();
  const resolvedAlpha=v.unselectedAlpha??plotProfile;
  const display={...v,resolvedAlpha,background,night,point:v.point??(night?'#83c1ff':'#2453bb'),line:v.line??(night?'#dca1ed':'#7d328e')};
  // Respect the initial pair chosen in the dialog, even if the player is
  // parked on another period. Only an actual time change advances both.
  const lastPeriod=useRef(time?.index);
  useEffect(()=>{
    if(lastPeriod.current===time?.index)return;
    lastPeriod.current=time?.index;
    setNames((old)=>{
      const next=scatterPeriods(time,old,v).map((axis: ScatterPlotScatterPeriodItem)=>axis.field);
      return next.every((f: string,i: number)=>f===old[i])?old:next;
    });
  },[time,v.syncX,v.syncY]);
  const names=sources;
  const axesInfo=useMemo(()=>scatterPeriods(time,names,v),[time,names,v.syncX,v.syncY]);
  const labels=axesInfo.map((a: ScatterPlotAxesInfoItem)=>a.label);
  const gaps=missingAxes(axesInfo);
  const gapKey=JSON.stringify(gaps);
  const scaleX=v.timeScaleX??v.timeScale,scaleY=v.timeScaleY??v.timeScale;
  const [picker,pick]=useState(restored?'':'initial');
  const periods=periodColumns(fields,time,time?.index).map(([key])=>groupOf(time,key)?.name||key);
  function axis(i: number,value: string) {
    const group=time?.groups.find((g: ScatterPlotGroupItem)=>g.name===value);
    if(!value)return;
    const source=group?.fields[time.index]||group?.fields.find(Boolean)||value;
    if(!group&&groupOf(time,value))change(i?'syncY':'syncX',false);
    setNames(names.map((n: string,j: number)=>j===i?source:n));
  }
  function follow(i: number,enabled: boolean){
    const next={...v,[i?'syncY':'syncX']:enabled};
    set(next);
    if(enabled)setNames(scatterPeriods(time,names,next).map((axis: ScatterPlotScatterPeriodItem)=>axis.field));
  }
  const hasPeriods=names.some((f: string)=>groupOf(time,f));
  const timeLimits=useMemo(()=>{
    if(v.standard||!hasPeriods)return null;
    const limits=axesInfo.map((axis: ScatterPlotAxesInfoItem,i: number)=>{
      if(!axis.range||!(i?scaleY:scaleX))return null;
      let min=Infinity,max=-Infinity;
      for(const col of axis.range)for(const n of data.columns[col]||[]){
        if(Number.isFinite(n)){min=Math.min(min,n);max=Math.max(max,n)}
      }
      return Number.isFinite(min)?[min,max]:null;
    });
    return limits.some(Boolean)?limits:null;
  },[axesInfo,data.columns,scaleX,scaleY,v.standard,hasPeriods]);
  const [computed,update]=useState<{key:string; fit:ScatterResult; revision: number|string} | null>(null);
  const [smooth,curve]=useState<{key:string; values:(number | null)[]} | null>(null);
  const [error,warn]=useState('');
  const queue=useRef(Promise.resolve()), submit=useRef(run), exportPlot=useRef<PlotExport>(null);
  submit.current=run;
  const ready=names.length===2&&picker!=='initial';
  const key=JSON.stringify([names,v.standard]);
  const smoothKey=JSON.stringify([names,v.span,v.iterations,v.delta]);
  const fit=computed?.key===key?computed.fit:null;
  const values=smooth?.key===smoothKey?smooth.values:null;
  // Serialize on the view's IPC channel. Pending brushes are coalesced.
  // A new regime fit updates only the overlay, preserving the moving brush.
  useEffect(()=>{
    if(!ready) return;
    let stale=false;
    queue.current=queue.current.then(async()=>{
      if(stale)return;
      const next=await runModel(submit.current,{model:'scatter',x:names,options:{standard:v.standard,selected:Array.from(selected)}});
      if(!stale){
        update({key,fit:next,revision});
        warn('');
        onStatistics?.(next);
      }
    }).catch(e=>{if(!stale)warn(e.message);});
    return ()=>{stale=true;};
  },[key,ready,selected,revision]);
  useEffect(()=>{
    if(!ready||!v.lowess||values)return;
    let stale=false;
    queue.current=queue.current.then(async()=>{
      if(stale)return;
      const next=await runModel(submit.current,{model:'lowess',x:names,span:v.span,iterations:v.iterations,delta:v.delta});
      if(!stale)curve({key:smoothKey,values:next});
    }).catch(e=>{if(!stale){set((old)=>({...old,lowess:false}));warn(e.message);}});
    return ()=>{stale=true;};
  },[smoothKey,ready,v.lowess,values]);
  const [mx,my,sx,sy]=fit?.scale||[0,0,1,1];
  const options=useMemo(()=>{
    if(!ready)return null;
    const translate=(a: (number | null)[],m: number,s: number)=>a.map((x)=>x!==null&&Number.isFinite(x)?(x-m)/s:null);
    const columns:Record<string,(number|null)[]>=v.standard?{
      [names[0]]:translate(data.columns[names[0]],mx,sx),
      [names[1]]:translate(data.columns[names[1]],my,sy)
    }:data.columns;
    const [x,y]=names.map((name: string,i: number)=>scatterAxis(columns[name],timeLimits?.[i],v.axisDigits,v.axisFixed));
    return {kind:'SCATTER',unselectedAlpha:resolvedAlpha,scales:{x,y},t,paper:background,contextMenu:true,columns,names,labels,timeLimits,shape:v.shape,standard:v.standard,
      curve:v.lowess&&values?translate(values,my,sy):[],point:display.point,origin:v.origin,fixed:v.fixed,axisFixed:v.axisFixed,axisDigits:v.axisDigits};
  },[ready,resolvedAlpha,t,background,names,axesInfo,data.columns,mx,my,sx,sy,v.standard,v.lowess,values,display.point,v.origin,v.fixed,v.axisFixed,v.axisDigits,v.shape,timeLimits]);
  useEffect(()=>{
    if(!ready)return;
    if(!fit||computed?.revision!==revision||(v.lowess&&!values))return void record?.(null,null);
    const summary={revision,...fit,unselectedAlpha:resolvedAlpha,axes:options!.scales,...(hasPeriods?{axisLabels:labels,timeLimits,missingPeriods:gaps}:{}),
      ...(data.keys.length<=1000?{outputs:{keys:data.keys,coordinates:data.keys.map((_,i)=>{
        const pair=names.map((f: string)=>options!.columns[f][i]);
        return pair.every(Number.isFinite)?pair:null;
      })}}:{})};
    record?.(names,v,summary);
  },[ready,names,v,fit,computed,revision,options,values,data.keys,gapKey]);
  function change(id: string,value: unknown){set((old)=>({...old,[id]:value}));}
  const image=useCanvasImage(exportPlot,epoch,owner,ready&&!!fit&&computed?.revision===revision&&(!v.lowess||!!values),
    background,'Scatter Plot',warn);
  async function action(cmd: string){
    warn('');
    try{
      if(cmd==='selection'){
        queue.current=queue.current.then(()=>submit.current({model:'plot_selection'})).then(()=>{}).catch(e=>warn(e.message));
        return;
      }
      await image.output(cmd==='copy');
    }catch(e){warn(errorMessage(e));}
  }
  if(names.length!==2)return <div role="status" className="xp-empty">Choose a data set with two numeric columns. <button onClick={onClose}>{t('Close')}</button></div>;
  const axes=<>
      {names.map((name: string,i: number)=>{
        const group=groupOf(time,name),title=i?'Y':'X';
        return <React.Fragment key={i}>
          <label>{title}
            <select aria-label={'Scatter Plot '+title} value={group?.name||name} onChange={e=>axis(i,e.target.value)}>
              {periods.map(n=><option key={n}>{n}</option>)}
            </select>
          </label>
          {group && <label>{t('Time')}
            <select aria-label={'Scatter Plot '+title+' Time'} value={name} onChange={e=>axis(i,e.target.value)}>
              {group.fields.map((f: string,j: number)=><option key={j} value={f} disabled={!f}>
                {f?time.labels[j]:time.labels[j]+' · '+t('<placeholder>')}
              </option>)}
            </select>
          </label>}
        </React.Fragment>;
      })}
  </>;
  const timeOptions=hasPeriods&&<div data-time-options="">
      {names.map((name: string,i: number)=>groupOf(time,name)&&<label key={i}>
        <input type="checkbox" checked={i?v.syncY:v.syncX} onChange={e=>follow(i,e.target.checked)}/>
        {t(i?'Synchronize Y with Time Player':'Synchronize X with Time Player')}</label>)}
    </div>;
  const scaleOptions=hasPeriods&&<>
    {axesInfo.map((axis: ScatterPlotAxesInfoItem,i: number)=>axis.range&&<label key={i} title={v.standard?t('Use original data for a common scale'):undefined}>
      <input type="checkbox" data-scale-axis={i?'y':'x'} disabled={v.standard} checked={!v.standard&&(i?scaleY:scaleX)}
        onChange={e=>change(i?'timeScaleY':'timeScaleX',e.target.checked)}/>
      {t(i?'Fixed y-axis scale over time':'Fixed x-axis scale over time')}</label>)}
  </>;
  const pickerButton=<button type="button" aria-label="Variable Settings" title={t('Variable Settings')} onClick={()=>pick('edit')}>{t('Variables…')}</button>;
  return <WindowFrame as="section" heading={t('Scatter Plot')+' · '+labels.join(' × ')} count={selected.length}
    locked={!!picker||!!panel} pageLabel={t} onClose={onClose} shortcuts={<>{pickerButton}
      <button aria-label={t('Swap X and Y')} onClick={()=>{setNames([...names].reverse());set((old)=>({...old,syncX:old.syncY,syncY:old.syncX,timeScaleX:scaleY,timeScaleY:scaleX}))}}>⇄</button>
    </>} actions={pickerButton} pages={scatterPages({t,open,v:display,change,action,count:selected.length,axes,timeOptions,scaleOptions})}
    className="xp-root s19" data-time-limits={timeLimits?JSON.stringify(timeLimits):undefined} data-curve={v.lowess&&values?values.length:0}
    data-standard={v.standard} data-shape={v.shape}>
    <style>{style+css}</style>
    {image.dialog}
    {panel==='lowess'&&<LowessDialog settings={v} close={close}
      apply={patch=>set((old)=>({...old,...patch,lowess:true}))}/>}
    {['axisDigits','digits'].includes(panel)&&<PrecisionDialog axes={panel==='axisDigits'}
      max={panel==='axisDigits'?9:10} digits={v[panel as "axisDigits"|"digits"]} fixed={panel==='axisDigits'?v.axisFixed:v.displayFixed}
      apply={(n,f)=>set((old)=>({...old,[panel]:n,[panel==='axisDigits'?'axisFixed':'displayFixed']:f}))} close={close}/>}
    {picker&&<div className="m20"><ChartVariables kind="SCATTER" data={data} columns={fields} initial={names} time={time}
      apply={(next: string[])=>{
        setNames(next);
        if(time)set((old)=>({...old,
          syncX:picker==='initial'||(old.syncX&&next[0]===names[0]),
          syncY:picker==='initial'||(old.syncY&&next[1]===names[1]),
        }));
        pick('');
      }} cancel={()=>picker==='initial'?onClose():pick('')}/></div>}
    {gaps.length>0&&<div data-axis-gap={gapKey} role="status">
      {t('No variable for this period')} · {gaps.map((g: ScatterPlotGapItem)=>g.axis+' '+time.labels[g.period]).join(', ')} → {labels.join(' × ')}
    </div>}
    {error&&<div role="alert">{error}</div>}
    {fit&&fit.n>0&&!fit.full&&<div role="status">{t('Regression unavailable for constant X or fewer than two complete pairs.')}</div>}
    <div className="s19-graph" style={{'--paper':background}} data-status={v.status}>
      {fit?<Plot options={options!} data={{columns:options!.columns,keys:data.keys}} probe={!!onStatistics}
        selected={selected} onSelect={onSelect} onPreview={onPreview} onCancel={onCancel}
        exportPlot={exportPlot} overlay={regression(fit,display)}/>:<div className="xp-empty">{t(error?'Adjust the variables or Data options.':'Fitting…')}</div>}
    </div>
    {v.statistics&&<Statistics fit={fit} v={{...display,night:dark,line:dark?'#dca1ed':display.line}}/>}
  </WindowFrame>;
}
const css=`
.s19{position:relative;overflow:auto}
.s19 .s19-graph{display:flex;flex:1;min-height:185px;flex-direction:column}
.s19 .xp-area{background:var(--paper)}
.s19 [data-status=false] .xp-caption{display:none}
.s19 .s19-stats{overflow:auto;font-size:11px;border-top:1px solid #d5e0e8;padding:6px 12px 10px;flex:none}
.s19 table{width:100%;border-collapse:collapse;text-align:right;font-variant-numeric:tabular-nums}
.s19 td,.s19 th{white-space:nowrap;padding:2px 4px;background:none;color:inherit;text-align:right}
.s19 th:first-child{text-align:left}
.s19 [data-chow]{margin-top:6px;color:#325471}
.s19 [role=alert],.s19 [role=status]{padding:6px 14px;color:#933d10}
.s19 .s19-options{position:absolute;right:10px;top:46px;width:272px;max-height:calc(100% - 56px);overflow:auto;background:white;z-index:9;border:1px solid #bfd1df;border-radius:10px;box-shadow:0 8px 24px #143b5926;padding:0 12px 12px;font-size:12px}
.s19 .s19-options header{position:sticky;top:0;display:flex;align-items:center;justify-content:space-between;background:white;padding:8px 0}
.s19 .s19-options label{width:100%;padding:3px 0}
.s19 fieldset{border:0;border-top:1px solid #dce6ed;padding:6px 0;margin-bottom:7px}
.s19 legend{font-weight:600;padding-right:8px;color:#00796f}
.s19 summary{cursor:pointer;padding:4px}
.s19 input{accent-color:#00796f}
.s19 input[type=number],.s19 input[type=color]{margin-left:auto;width:58px;border:1px solid #b6cbd7;border-radius:3px}
.s19 .s19-options button{max-width:none;margin:2px}
`;
