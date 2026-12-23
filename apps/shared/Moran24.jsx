import React,{useState,useMemo,useEffect} from 'react';
import {usePlotText} from './locale.jsx';
import {Plot,style} from './Explore.jsx';
import {groupOf,availablePeriods,periodLabel} from './time20.mjs';
import {Save100} from './Save100.jsx';

function differencePair(group,periods=[]){
  const indices=availablePeriods(group);
  if(indices.length<2)return [];
  const first=indices.includes(periods[0])?periods[0]:indices[1];
  const second=indices.includes(periods[1])&&periods[1]!==first?periods[1]:indices.find(i=>i!==first);
  return [group.fields[first],group.fields[second]];
}
export function initial24(data,time,kind){
  if(kind==='moranDiff'){
    // Classic starts with the first time group, second period minus first.
    return differencePair(time?.groups.find(g=>availablePeriods(g).length>=2));
  }
  const fields=Object.keys(data.columns);
  return Array.from(new Set([data.x,data.y,...fields].filter(f=>fields.includes(f)))).slice(0,2);
}

// Each list has its own clock. Keep it even when a static field is selected.
function VariableColumn({index,label,fields,columns,time,onChange,single,variableId,periodId}){
  const t=usePlotText();
  const field=fields[index],group=groupOf(time,field);
  const [clock,setClock]=useState(time?.index??0);
  const at=group?group.fields.indexOf(field):clock;
  const set=next=>onChange(fields.map((f,i)=>i===index?next:f));
  const list=React.useRef(null);
  React.useLayoutEffect(()=>{
    const node=list.current,option=node?.selectedOptions[0];
    if(!option)return;
    if(option.offsetTop<node.scrollTop||option.offsetTop+option.offsetHeight>node.scrollTop+node.clientHeight)
      node.scrollTop=option.offsetTop-node.clientHeight/2;
  },[field]);
  return <div className="rate-choice">
    <label>{t(label)}
      <select ref={list} size={12} id={variableId??(single?'lisa27-variable':'moran24-variable-'+index)} value={group?.fields.find(Boolean)??field}
        onChange={e=>{
          const key=e.target.value;
          setClock(at);set(groupOf(time,key)?.fields[at]||key);
        }}>
        {columns.map(key=><option key={key}>{key}</option>)}
        {time?.groups?.map(g=>{
          const first=availablePeriods(g)[0];
          return first!=null&&<option key={g.name} value={g.fields[first]}>{g.name} ({time.labels[g.fields[at]?at:first]})</option>;
        })}
      </select>
    </label>
    {!!time?.groups?.length&&<label>{t('Time')}
      <select id={periodId??(single?'lisa27-period':'moran24-period-'+index)} aria-label={t(label)+' · '+t('Time')} value={at}
        onChange={e=>{
          const period=Number(e.target.value);
          if(group&&!group.fields[period])return;
          setClock(period);if(group)set(group.fields[period]);
        }}>
        {time.labels.map((name,j)=><option key={j} value={j} disabled={!!group&&!group.fields[j]}>
          {group&&!group.fields[j]?name+' · '+t('<placeholder>'):name}
        </option>)}
      </select>
    </label>}
  </div>;
}
export function VariableLists({data,single=false,bivariate=false,...props}){
  const columns=Object.keys(data.columns).filter(f=>!groupOf(props.time,f));
  const labels=single?['First Variable (X)']:bivariate?
    ['First Variable (X)','Second Variable (Y)']:['Event Variable','Base Variable'];
  return <div className="rate-variables" data-single={single||undefined}>
    <style>{`
      .xp-root .xp-row .rate-variables{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;width:min(446px,82vw);max-width:100%;min-width:0}
      .xp-root .xp-row .rate-variables[data-single]{width:min(264px,78vw);grid-template-columns:minmax(0,1fr);margin:auto}
      .xp-root .xp-row .rate-variables .rate-choice label{display:grid;grid-template-columns:minmax(0,1fr);gap:6px;text-align:center}
      .xp-root .xp-row .rate-variables .rate-choice label+label{grid-template-columns:auto minmax(0,1fr);align-items:center;margin-top:7px}
      .xp-root .xp-row .rate-variables .rate-choice select{min-width:0;max-width:100%;width:100%;padding:4px}
      .xp-root .xp-row .rate-variables .rate-choice select[size]{height:clamp(125px,37vh,274px);text-align:left}
      .xp-root .rate-choice option{padding:3px 6px}
    `}</style>
    {labels.map((label,index)=>
      <VariableColumn single={single} key={label} {...{...props,columns,label,index}}/>)}
  </div>;
}

export function Moran24({data,time,kind,fields,onChange}){
  const t=usePlotText();
  if(kind!=='moranDiff')return <VariableLists bivariate={kind==='moranBi'} {...{data,time,fields,onChange}}/>;
  const options=(time?.groups??[]).filter(g=>availablePeriods(g).length>=2).map(g=>[g.fields.find(Boolean),g.name]);
  if(!options.length){
    return <span role="status">{t('Use Time → Time Editor to group at least two observations of the same variable across time.')}</span>;
  }
  const labels=['Time 1','Time 2'];
  function set(i,field){
    const next=fields.slice();
    next[i]=field;
    onChange(next);
  }
  return <>
    {labels.map((label,i)=>{
      const field=fields[i];
      const group=groupOf(time,field);
      const period=group?.fields.indexOf(field);
      const title='Select variable';
      return <React.Fragment key={i}>
        {i===0&&<label>{t(title)}
          <select aria-label={t(title)} id={'moran24-variable-'+i} value={group?.fields.find(Boolean)||field||''}
            onChange={e=>onChange(differencePair(groupOf(time,e.target.value),fields.map(f=>group?.fields.indexOf(f))))}>
            {options.map(([key,name])=><option key={key} value={key}>{name}</option>)}
          </select>
        </label>}
        {group&&<label>{t(label)}
          <select aria-label={t(label)} id={'moran24-period-'+i} value={period}
            onChange={e=>set(i,group.fields[+e.target.value])}>
            {time.labels.map((name,j)=><option key={j} value={j} disabled={!group.fields[j]}>
              {group.fields[j]?name:name+' · '+t('<placeholder>')}
            </option>)}
          </select>
        </label>}
        {i===0&&<span aria-hidden="true">−</span>}
      </React.Fragment>
    })}
    {fields.length===2&&fields[0]===fields[1]&&<span role="alert">{t('Please choose two different time periods.')}</span>}
  </>;
}

const comparisons=[
  ['serial','Serial correlation',1,0],
  ['neighbors','Correlation of spatial lags',3,2],
  ['space_time','Space-time regression',3,0],
];
function line(model){
  return (ctx,{x,y,w,h,dx,dy})=>{
    if(!model)return;
    ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
    const out=a=>y+h*(dy[1]-model.intercept.value-model.slope.value*a)/(dy[1]-dy[0]);
    ctx.beginPath();ctx.moveTo(x,out(dx[0]));ctx.lineTo(x+w,out(dx[1]));
    ctx.strokeStyle='#803777';ctx.lineWidth=2;ctx.stroke();ctx.restore();
  };
}
const number=(v,n=4)=>Number.isFinite(v)?v.toFixed(n):'—';
function Comparison({time,data,value,selected,onSelect,onCancel,onPreview,close,result,random,run}){
  const t=usePlotText();
  const {fields,raw,joint}=value;
  const [x,y]=fields.map(f=>periodLabel(time,f));
  const codes=['z('+fields[0]+')','z('+fields[1]+')','W·z('+fields[0]+')','W·z('+fields[1]+')'];
  const labels=['z('+x+')','z('+y+')','W·z('+x+')','W·z('+y+')'];
  const [index,show]=useState(0);
  const [saving,save]=useState(false);
  const [swapped,swap]=useState(false);
  const [key,,from,to]=comparisons[index];
  const reverse=swapped&&key==='space_time';
  const [a,b]=reverse?[to,from]:[from,to];
  const fit=reverse?{intercept:{value:result.full.intercept},slope:{value:result.full.i}}:value[key];
  const high=useMemo(()=>raw[a].flatMap((v,i)=>v>0&&raw[b][i]>0?[i]:[]),[raw,a,b]);
  const plot=useMemo(()=>{
    const names=[labels[a],labels[b]];
    const columns={[names[0]]:raw[a],[names[1]]:raw[b]};
    return {kind:'SCATTER',names,columns,shape:'rectangle',fixed:false,curve:[],origin:true,standard:true,point:'#277899',axisDigits:2};
  },[a,b,raw,x,y]);
  return <section className="serial24" role="dialog" aria-label={t('Space-time correlation')}>
    <style>{style+serialStyle}</style>
    <div className="s24-title"><b>{t('Space-time correlation')}</b>
      <small>{t('First variable')} · {x} &nbsp; {t('Second variable')} · {y}</small>
      <button type="button" id="serial100-open" disabled={saving} onClick={()=>save(true)}>{t('Save Results')}…</button>
      <button type="button" disabled={saving} onClick={close}>{t('Close')}</button>
    </div>
    {saving&&<Save100 {...{data,labels,raw,run}} cancel={()=>save(false)}/>}
    <small>{t('For a time series, choose the later period first. W averages standardized values over neighbors.')}</small>
    <table><thead><tr>{['Regression','Dependent','Predictor','Slope','p-value','R²'].map(k=><th key={k}>{t(k)}</th>)}</tr></thead>
      <tbody>{comparisons.map(([k,title,from,to],i)=>{
        const fit=value[k];
        return <tr key={k} data-serial={k} aria-current={i===index&&!reverse}>
          <td><button type="button" disabled={!fit} onClick={()=>{swap(false);show(i);}}>{t(title)}</button></td>
          <td>{labels[to]}</td><td>{labels[from]}</td>
          <td>{number(fit?.slope.value)}</td><td>{number(fit?.slope.p)}</td><td>{number(fit?.r2)}</td>
        </tr>;
      })}</tbody>
    </table>
    <div className="s24-title">
      <span id="serial100-axes" data-x={codes[a]} data-y={codes[b]} data-slope={fit?.slope.value}>
        {labels[b]} ← {labels[a]} · {t(reverse?'Moran’s I':'Slope')} = {number(fit?.slope.value)}
        {reverse&&random&&<span data-permutation100={random.p}> · {t('Pseudo p')} = {random.p}</span>}
      </span>
      {key==='space_time'&&<button type="button" id="serial100-swap" aria-pressed={reverse}
        onClick={()=>swap(!swapped)}>{t(reverse?'Space-time regression':'Swap axes · Moran’s I')}</button>}
      <button type="button" id="serial100-high" disabled={!high.length} onClick={e=>onSelect(high,
        e.shiftKey?'add':e.altKey?'subtract':e.ctrlKey||e.metaKey?'toggle':'replace')}>
        {t('Both positive')} · {high.length}
      </button>
    </div>
    <div className="s24-plot xp-root">
      {fit?<Plot options={plot} data={{columns:plot.columns,keys:data.keys}} selected={selected}
        onSelect={onSelect} onPreview={onPreview} onCancel={onCancel} overlay={line(fit)}/>:<p>{t('Insufficient variation for this fit.')}</p>}
    </div>
    <div className="s24-title"><strong>{t('Serial and space-time regression')}</strong>
      {joint.error?<span>{joint.error}</span>:<span data-serial-joint="">
        n = {joint.n} · R² = {number(joint.r2)} · {t('Adjusted R²')} = {number(joint.adjusted)}
      </span>}
    </div>
    {!joint.error&&<table><thead><tr><th>{t('Predictor')} → {labels[0]}</th><th>{t('Coefficient')}</th><th>{t('Std. error')}</th><th>{t('p-value')}</th></tr></thead>
      <tbody>{['Constant',labels[1],labels[3]].map((label,i)=><tr key={label}>
        <td>{i?label:t('Regression constant')}</td><td>{number(joint.beta[i])}</td><td>{number(joint.se[i])}</td><td>{number(joint.p[i])}</td>
      </tr>)}</tbody></table>}
  </section>;
}

export function Serial24({time,data,fields,name,run,selected,onSelect,onPreview,onCancel,result,random}){
  const t=usePlotText();
  const [value,set]=useState(null),[error,note]=useState(''),[busy,wait]=useState(false);
  const key=JSON.stringify([fields,name]);
  useEffect(()=>{set(null);note('')},[key]);
  async function open(){
    wait(true);note('');
    try{
      const result=await run({model:'weights22',options:{action:'serial',name:name||'',params:{fields}}});
      set({key,result});
    }catch(e){note(e.message)}finally{wait(false)}
  }
  return <>
    <button type="button" id="moran24-compare" disabled={busy} onClick={open}>{t('Space-time correlation')}…</button>
    {error&&<span role="alert">{error}</span>}
    {value?.key===key&&<Comparison time={time} value={value.result} close={()=>set(null)}
      {...{data,selected,onSelect,onCancel,onPreview,run,result,random}}/>}
  </>;
}

const serialStyle=`
.serial24{position:absolute;inset:8px;display:flex;flex-direction:column;gap:8px;background:white;color:#203d58;z-index:12;
  border:1px solid #9cb5c9;border-radius:8px;font:12px/1.4 system-ui;overflow:auto;padding:12px;box-shadow:0 5px 18px #0c3a5220}
.s24-title{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.serial24 table{width:100%;font-variant-numeric:tabular-nums;border-collapse:collapse;font-size:12px}
.serial24 td,.serial24 th{text-align:right;padding:3px 7px;border-bottom:1px solid #d3e0eb}
.serial24 td:first-child,.serial24 th:first-child{text-align:left}
.serial24 tr[aria-current=true]{background:#e1f3f4}
.serial24 .s24-plot{min-height:220px;flex:1}
`;
