import {WindowFrame} from './WindowFrame.jsx';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {export116} from './panel116.mjs';
import {Save116} from './Save116.jsx';

const groups={all:'All',selected:'Selected',unselected:'Unselected'};
const color={all:'#1a2e46',selected:'#c53337',unselected:'#205bbb'};
const fmt=(v,n=2)=>Number.isFinite(v)?v.toFixed(n):'—';
const prob=p=>p==null?'—':p<.0001?'< 0.0001':fmt(p,4);
function domain(values){
  const valid=values.filter(Number.isFinite);
  const lo=Math.min(...valid,0),hi=Math.max(...valid,0);
  if(hi===lo)return [-1,1];
  return [lo<0?lo-.08*(hi-lo):lo,hi>0?hi+.08*(hi-lo):hi];
}

function Chart({name,periods,labels,first,last,range,digits,all,choose}){
  const [lo,hi]=range,n=periods.length;
  const x=i=>76+(i+.5)*372/n,y=v=>325-295*(v-lo)/(hi-lo);
  const stride=Math.max(1,Math.ceil(n/7));
  return <svg viewBox="0 0 474 368" aria-label={'Averages for '+name} role="img">
    {[...new Set([first,last])].map(i=><rect key={i} x={x(i)-Math.min(22,165/n)} y="24" width={Math.min(44,330/n)} height="302" fill="#fff3c9"/>)}
    {Array.from({length:6},(_,j)=>{
      const v=lo+(hi-lo)*j/5;
      return <g key={j}><line x1="76" x2="448" y1={y(v)} y2={y(v)} stroke="#dbe6ed"/>
        <text x="67" y={y(v)+4} textAnchor="end">{fmt(v,digits)}</text></g>;
    })}
    <path d="M76 24V325H448" stroke="#526c87" fill="none"/>
    {labels.map((label,i)=><g key={i}>
      {(i%stride===0||i===first||i===last)&&<text textAnchor="middle" y="346" x={x(i)}>{String(label).slice(0,12)}</text>}
      <rect x={x(i)-186/n} y="24" width={372/n} height="302" fill="transparent" onClick={()=>choose(i)}><title>{label}</title></rect>
    </g>)}
    <svg x="76" y="24" width="372" height="302" viewBox="76 24 372 302" overflow="hidden" pointerEvents="none">
      {(all?['all']:Object.keys(groups)).map(g=>{
        const values=periods.map(p=>p[g].mean);
        return <g key={g} stroke={color[g]} strokeWidth="2" fill={color[g]} data-mean={g}>
          {values.map((v,i)=>v!=null&&<g key={i}>
            {values[i-1]!=null&&<line x1={x(i-1)} y1={y(values[i-1])} x2={x(i)} y2={y(v)}/>}
            {n===1&&<line x1={x(i)-23} x2={x(i)+23} y1={y(v)} y2={y(v)}/>}
            <circle cx={x(i)} cy={y(v)} r="3.1"/>
          </g>)}
        </g>;
      })}
    </svg>
  </svg>;
}

export function Averages20({data,time,selected,run,onClose,onStatistics,view,record,revision}){
  const saved=view?.options??{};
  const restoreSeries=saved.seriesName&&time?.groups.some(g=>g.name===saved.seriesName&&
    JSON.stringify(g.fields)===JSON.stringify(view.fields));
  const cols=useMemo(()=>Object.keys(data.columns),[data.columns]);
  const [file,prepare]=useState(null);
  const [field,variable]=useState(restoreSeries?'time:'+saved.seriesName:view?.fields[0]||data.x||cols[0]);
  const [extra,second]=useState(!restoreSeries&&view?.fields[1]||''), [all,setAll]=useState(saved.meanGroups?.[0]==='all');
  const [first,from]=useState(saved.periods?.[0]??0),[last,to]=useState(saved.periods?.[1]??0);
  const [left,group1]=useState(all?'selected':saved.meanGroups?.[0]??'selected');
  const [right,group2]=useState(all?'unselected':saved.meanGroups?.[1]??'unselected');
  const [output,show]=useState(false),[saveResults,include]=useState(false);
  const [setup,config]=useState(saved.showSettings??true),[custom,define]=useState(!!saved.valueRange?.length),[fixed,lock]=useState(saved.fixed??true);
  const [limits,range]=useState(saved.valueRange?.length?saved.valueRange.map(String):['0','100']),[precision,digits]=useState(saved.axisDigits??2);
  const [result,set]=useState(null),[error,warn]=useState('');
  const queue=useRef(Promise.resolve()),submit=useRef(run);
  submit.current=run;
  const available=time?.groups||[];
  const series=available.find(g=>field==='time:'+g.name);
  const names=series?.fields||(extra?[field,extra]:[field]);
  const labels=series?time.labels:names;
  const g1=all?'all':left, g2=all?'all':right;
  const a=first<names.length?first:0,b=last<names.length?last:0;
  const options=JSON.stringify([names,a,b,g1,g2]);
  const selectionKey=JSON.stringify(selected);
  const request=useMemo(()=>({model:'averages',x:names,options:{regression:true,first:a,last:b,groups:[g1,g2],selected:Array.from(selected)}}),[options,selectionKey,revision]);
  const current=result?.request===request;
  const fit=result?.options===options?result.fit:null;
  const initialRange=useMemo(()=>{
    let lo=Infinity,hi=-Infinity;
    for(const f of names)for(const value of data.columns[f]||[])if(Number.isFinite(value)){
      lo=Math.min(lo,value);hi=Math.max(hi,value);
    }
    return domain([lo,hi]);
  },[data.columns,JSON.stringify(names)]);
  useEffect(()=>{
    let stale=false;
    show(false);
    prepare(null);
    queue.current=queue.current.then(async()=>{
      if(stale)return;
      const next=await submit.current(request);
      if(!stale){
        set({request,fit:next,options});
        onStatistics?.(next);
        warn('');
      }
    }).catch(e=>{if(!stale)warn(e.message);});
    return ()=>{stale=true;};
  },[request]);
  function reset(value){
    variable(value);second('');from(0);to(0);define(false);
  }
  function save(withFit){
    try{
      if(!current||!report)return;
      const panel=export116({data,fields:names,labels,first:a,last:b,selected,group:g1,
        variable:series?.name||field,report,results:withFit});
      prepare({panel,results:withFit,request});
    }catch(e){warn(e.message);}
  }
  const values=fit?.periods.flatMap(p=>Object.keys(groups).map(g=>p[g].mean))||[];
  const valid=limits.every(s=>s!==''&&Number.isFinite(+s))&&+limits[0]<+limits[1];
  const bounds=custom&&valid?limits.map(Number):fixed?initialRange:domain(values);
  const recipe=JSON.stringify({periods:[a,b],meanGroups:[g1,g2],fixed,axisDigits:precision,
    seriesName:series?.name||'',showSettings:setup,valueRange:custom&&valid?bounds:[]});
  useEffect(()=>{
    if(current&&fit)record?.(names,JSON.parse(recipe),{revision,...fit});
  },[current,fit,recipe,revision]);
  const rows=[[g1,a],[g2,b]];
  const comparison=fit?.comparison, did=fit?.interaction;
  const report=did||fit?.dummy;
  const mode=did?'Difference-in-Differences':a===b?'Compare Regimes':'Compare Time Periods';
  const fields=cols.map(c=><option key={c}>{c}</option>);
  const periods=labels.map((l,i)=><option key={i} value={i}>{l}</option>);
  const parameters=<button aria-expanded={setup} onClick={()=>config(!setup)}>{setup?'Hide Parameters':'Parameters…'}</button>;
  return <WindowFrame className="avg20" aria-busy={!current} count={selected.length} onClose={onClose}
    heading={'Averages Chart · '+names.join(' × ')} shortcuts={parameters}
    actions={<>{parameters}<button disabled={!current||!report} onClick={()=>{show(true);if(saveResults)save(true)}}>Run Diff-in-Diff Test…</button></>}
    pages={{'Axis Options':<>
      <label><input type="checkbox" checked={fixed} onChange={e=>lock(e.target.checked)}/>Fixed scale over time</label>
      <label><input type="checkbox" checked={custom} onChange={e=>define(e.target.checked)}/>Enable User Defined Value Range of Y-Axis</label>
      {custom&&['Min','Max'].map((label,i)=><label key={i}>{label}<input type="number" step="any" value={limits[i]}
        onChange={e=>range(limits.map((x,j)=>i===j?e.target.value:x))}/></label>)}
      {custom&&!valid&&<span role="alert">Enter a minimum below the maximum.</span>}
      <label>Set Display Precision of Y-Axis<select value={precision} onChange={e=>digits(+e.target.value)}>
        {[0,1,2,3,4,5,6].map(n=><option key={n}>{n}</option>)}</select></label>
    </>}}>
    <style>{css}</style>
    {error&&<div role="alert">{error}</div>}
    <main style={!setup?{gridTemplateColumns:'1fr'}:undefined}>
      <aside hidden={!setup}>
        <label>Variable<select aria-label="Averages variable" value={field} onChange={e=>reset(e.target.value)}>
          {available.map(g=><option key={g.name} value={'time:'+g.name}>{g.name} ({time.labels[0]}–{time.labels.at(-1)})</option>)}
          {fields}
        </select></label>
        {!series&&<label>Compare with<select aria-label="Second period column" value={extra}
          onChange={e=>{second(e.target.value);from(0);to(e.target.value?1:0);}}>
          <option value="">Single period</option>{fields.filter(c=>c.key!==field)}
        </select></label>}
        <label>Groups<select aria-label="Comparison groups" value={all?'all':'compare'} onChange={e=>setAll(e.target.value==='all')}>
          <option value="compare">Selected vs. Unselected</option><option value="all">All observations</option>
        </select></label>
        <h4>Difference-in-Means Test</h4>
        {rows.map(([g,t],i)=><div key={i} className="av-group">
          <label>Group {i+1}<select aria-label={'Group '+(i+1)} value={g} disabled={all} onChange={e=>(i?group2:group1)(e.target.value)}>
            {Object.entries(groups).filter(([key])=>all||key!=='all').map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
          <label>Period {i+1}<select aria-label={'Period '+(i+1)} value={t} disabled={names.length===1}
            onChange={e=>(i?to:from)(+e.target.value)}>{periods}</select></label>
        </div>)}
        <div className="av-group">
          <button className="av-primary" disabled={!current||!report} onClick={()=>{show(true);if(saveResults)save(true);}}>Run Diff-in-Diff Test</button>
          <button data-dummy116="" disabled={!current||!report} onClick={()=>save(false)}>Save Dummy</button>
        </div>
        <label><input data-save116="" type="checkbox" checked={saveResults} onChange={e=>include(e.target.checked)}/>Save Test Results</label>
        <table aria-label="Group statistics"><thead><tr><th>Group</th><th>Obs.</th><th>Mean</th><th>S.D.</th></tr></thead>
          <tbody>{rows.map(([g,t],i)=>{
            const v=fit?.periods[t][g];
            return <tr key={i} style={{color:color[g]}}><th>{groups[g]}</th><td>{v?.n??'—'}</td><td>{fmt(v?.mean,precision)}</td><td>{fmt(v?.sd,precision)}</td></tr>;
          })}</tbody>
        </table>
        {comparison?<section className="av-anova">
          <b>Do Means Differ? (ANOVA)</b>
          <div data-mean-test={comparison.f}>F(1, {comparison.df}) = {fmt(comparison.f)} · p {comparison.p<.0001?'':'= '}{prob(comparison.p)}</div>
          <span>Mean difference {fmt(comparison.difference)}</span>
        </section>:<p>{did?'Two groups and two periods. Run the interaction test to compare changes.':
          selected.length===0&&!all?'Brush the map or a plot to compare selected and unselected records.':'Choose two distinct groups or periods with sufficient variation.'}</p>}
        {!!fit?.omitted&&<small>{fit.omitted} incomplete records omitted for all periods.</small>}
      </aside>
      <section className="av-graph">
        <strong>{series?.name||field}</strong>
        {fit&&<Chart name={field} periods={fit.periods} labels={labels} first={a} last={b}
          range={bounds} digits={precision} all={all} choose={i=>{from(i);to(i);}}/>}
        <div>{Object.entries(groups).map(([g,label])=>(!all||g==='all')&&<span key={g} style={{color:color[g]}}>● {label} </span>)}</div>
        {custom&&values.some(x=>x!=null&&(x<bounds[0]||x>bounds[1]))&&<p>Some means fall outside the chosen axis range.</p>}
      </section>
    </main>
    {file?.request===request&&current&&<Save116 panel={file.panel} results={file.results} close={()=>prepare(null)}/>}
    {output&&current&&report&&<section role="dialog" aria-label="Diff-in-Diff regression" className="av-report">
      <header><b>{mode} · OLS</b><button onClick={()=>save(true)}>Save Test Results…</button><button onClick={()=>show(false)}>Close Report</button></header>
      <p>{labels[a]}{a!==b&&' → '+labels[b]} · {report.n} observations · R² {fmt(report.r2,5)} · Adjusted R² {fmt(report.adjusted,5)}</p>
      <table><thead><tr>{['Variable','Coefficient','Std. error','t statistic','Probability'].map(h=><th key={h}>{h}</th>)}</tr></thead>
        <tbody>{report.coefficients.map(c=><tr key={c.term} data-term={c.term}><th>{c.term==='TIME'?'T'+labels[a]+'_'+labels[b]:c.term}</th>
          <td>{fmt(c.estimate,5)}</td><td>{fmt(c.se,5)}</td><td>{fmt(c.t,4)}</td><td>{prob(c.p)}</td></tr>)}</tbody></table>
      <p>F({report.coefficients.length-1}, {report.df}) = {fmt(report.f,4)} · p {prob(report.p)} · Residual standard error {fmt(report.sigma,4)}</p>
      <small>{did?'SPACE = selected · TIME = second period · INTERACT = SPACE × TIME.':a===b?
        'SPACE is 1 for selected observations and 0 for unselected observations.':
        groups[g1]+' observations. TIME is 1 for period 2 and 0 for period 1.'} Conventional OLS standard errors assume independent errors.</small>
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
