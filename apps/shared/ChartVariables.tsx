import type {StudyData} from './types.ts';
// GeoDa VariableSettingsDlg uses three or four independent list boxes.
// The third list also sets the fourth. A subsequent color choice overrides it.
import {groupOf,periodColumns} from './periods.ts';
import React,{useLayoutEffect,useMemo,useRef,useState} from 'react';

import {usePlotText} from './locale.tsx';

export type ChartVariablesData = StudyData & {
  fields: string[];
  textConditions: Record<string, number[]>;
};

type ChartVariablesTime = {
  labels: string[];
  index: number;
};

export function ChartVariables({kind,data,columns,initial,apply,cancel,facet,time}: {
  kind: string;
  data: ChartVariablesData;
  columns: string[];
  initial: string[];
  apply: (fields:string[])=>void;
  cancel: () => void;
  facet?: string;
  time: ChartVariablesTime;
}) {
  const scatter=kind==='SCATTER',bubble=kind==='bubble',condition=kind==='conditional';
  const t=usePlotText();
  const labels=scatter?['Independent Var X','Dependent Var Y']:condition?['Horizontal Cells','Vertical Cells',...(facet==='scatter'?
    ['Independent Var (x-axis)','Dependent Var (y-axis)']:[facet==='map'?'Map Theme':facet==='box'?'Box Plot Variable':'Histogram Variable'])]:bubble?['X-Axis','Y-Axis','Bubble Size','Bubble Color']:['X','Y','Z'];
  const title=scatter?'Scatter Plot Variables':condition?'Conditional '+({map:'Map',box:'Box Plot',scatter:'Scatter Plot',histogram:'Histogram'}[facet!]||'Plot')+' Variables':bubble?'Bubble Chart Variables':'3D Scatter Plot Variables';
  const [values,set]=useState(initial);
  const [years,setYears]=useState(()=>initial.map((f: string)=>{
    const index=groupOf(time,f)?.fields.indexOf(f)??-1;
    return index>=0?index:time?.index??0;
  }));
  const [sorted,sort]=useState(false);
  const [fields,conditions]=useMemo(()=>{
    const order=(items: string[])=>sorted?items.slice().sort((a: string,b: string)=>a.localeCompare(b,undefined,
      {numeric:true,sensitivity:'base'})):items;
    const mask=data.textConditions??{};
    return [order(columns),condition?order((data.fields??columns).filter((f: string)=>
      Object.hasOwn(data.columns,f)||Object.hasOwn(mask,f))):null];
  },[columns,sorted,data,condition]);
  const choices=(i: number)=>{
    const available=condition&&i<2&&conditions?conditions:fields;
    return periodColumns(available,time,years[i]).map(([field,label])=>{
      const g=groupOf(time,field);
      return [field,g?g.name+' ('+time.labels[g.fields.indexOf(field)]+')':label];
    });
  };
  const dialog=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const el=dialog.current!;
    el.showModal();
    return ()=>el.close();
  },[]);
  useLayoutEffect(()=>{
    for(const list of dialog.current!.querySelectorAll('select')){
      list.selectedOptions[0]?.scrollIntoView({block:'nearest'});
    }
  },[values,sorted]);
  const missing=condition&&!values[0]&&!values[1];
  const n=useMemo(()=>{
    const used=(condition?values:values.slice(0,3)).filter(Boolean).map((name: string)=>{
      if(condition&&Object.hasOwn(data.textConditions??{},name)){
        const missing=new Set(data.textConditions[name]);
        return (i: number)=>!missing.has(i);
      }
      return (i: number)=>Number.isFinite(data.columns[name]?.[i]);
    });
    let valid=0;
    for(let i=0;i<data.keys.length;i++)if(used.every((available: (index: number) => void)=>available(i)))valid++;
    return valid;
  },[values,data,condition]);
  const choose=(i: number,value: string)=>{
    const next=values.slice();
    next[i]=value;
    const group=groupOf(time,value);
    if(group)setYears((old: number[])=>old.map((year: number,j)=>i===j||bubble&&i===2&&j===3?group.fields.indexOf(value):year));
    if(bubble&&i===2&&value)next[3]=value;
    set(next);
  };
  const submit=(e: React.SyntheticEvent)=>{e.preventDefault();if(n&&!missing)apply(values)};
  return <dialog ref={dialog} data-variables40={kind} aria-label={t(title)}
    onCancel={e=>{e.preventDefault();cancel()}} onContextMenu={e=>e.stopPropagation()}>
    <style>{`
      .m20 [data-variables40]{padding:18px;box-sizing:border-box;color:#223e58;background:white;
        width:min(${condition?770:bubble?700:550}px,95vw);max-width:95vw;max-height:92vh;overflow:auto;
        border:1px solid #c4d2df;border-radius:12px;box-shadow:0 15px 55px #112d4433;
        font:500 13px system-ui;-webkit-app-region:no-drag}
      .m20 [data-variables40]::backdrop{background:#142e4642}
      .m20 [data-variables40] h2{font:650 18px system-ui;color:#174475;margin:0}
      .m20 [data-variables40] p{font:500 12px system-ui;color:#49687c;margin:8px 0 12px;white-space:normal}
      .m20 .vars40-grid{display:grid;grid-template-columns:repeat(${labels.length},minmax(0,1fr));gap:9px}
      .m20 .vars40-grid label{display:grid;gap:6px;min-width:0;font-weight:600;color:#2b556b}
      .m20 .vars40-grid select{width:100%;max-width:none;min-width:0;font:500 13px system-ui;
        height:clamp(100px,42vh,244px);border:1px solid #b7cbda;border-radius:6px;padding:3px;background:#fbfdff;color:#254158}
      .m20 .vars40-grid option{padding:3px 6px;border-radius:3px}
      .m20 .vars40-grid option:checked{background:#157673;color:white}
      .m20 [data-variables40] footer{display:flex;gap:7px;align-items:center;flex-wrap:wrap}
      .m20 [data-variables40] footer label{margin-right:auto;display:flex;gap:5px;align-items:center}
      .m20 [data-variables40] button{padding:5px 13px;min-width:68px}
      .m20 [data-variables40] button[type=submit]{background:#00746f;color:white;border-color:#00746f}
      @media(max-width:510px){.m20 .vars40-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
        .m20 .vars40-grid select{height:25vh}}
    `}</style>
    <form onSubmit={submit}>
      <h2>{t(title)}</h2>
      <p>{data.name} · <output data-usable={n}>{n.toLocaleString()} / {data.keys.length.toLocaleString()} {t('observations')}</output></p>
      <div className="vars40-grid">
        {labels.map((label,i)=><div key={label} style={{minWidth:0}}><label>{t(label)}
          <select aria-label={t(label)} data-variable={i} value={values[i]} size={10}
            onChange={e=>choose(i,e.target.value)} onDoubleClick={submit}
            onKeyDown={e=>{if(e.key==='Enter')submit(e)}}>
            {condition&&i<2&&<option value="">{t('No condition')}</option>}
            {bubble&&i===2&&<option value="">{t('Constant')}</option>}
            {choices(i).map(([field,text])=><option key={field} value={field}>{text}</option>)}
          </select>
        </label>
        {time&&<label style={{display:'flex',alignItems:'center',marginTop:7}}>{t('Time')}
          <select style={{height:31}} aria-label={t(label)+' · '+t('Time')} data-picker-period={i}
            value={years[i]} onChange={e=>{
              const year=Number(e.target.value);
              const group=groupOf(time,values[i]);
              if(!group){
                const paired=bubble&&i===2;
                setYears((old: number[])=>old.map((y: number,j)=>j===i||paired&&j===3?year:y));
                const color=paired&&groupOf(time,values[3]);
                if(color)choose(3,color.fields[year]||color.fields.find(Boolean)||values[3]);
              }
              else if(group.fields[year])choose(i,group.fields[year]);
            }}>{time.labels.map((label: string,j: number)=>{
              const group=groupOf(time,values[i]),gap=group&&!group.fields[j];
              return <option key={j} value={j} disabled={gap}>{gap?label+' · '+t('<placeholder>'):label}</option>;
            })}</select>
        </label>}</div>)}
      </div>
      <p>{missing?t('Choose at least one conditioning variable.'):!n?t('The selected variables have no complete observations.'):
        condition?t('Condition by columns, rows or both. Use Unique Values for discrete categories.'):bubble?
        t('Size also sets the color. Choose another color variable to show a fourth dimension.'):
        scatter?t('Choose one variable in each list. Double-click to confirm.'):
        'X and Z are horizontal. Y is vertical. Double-click a variable to confirm.'}</p>
      <footer>
        <label><input type="checkbox" data-variable-sort="" checked={sorted}
          onChange={e=>sort(e.target.checked)}/>{t('Sort variables')}</label>
        <button type="button" data-variable-cancel="" onClick={cancel}>{t('Cancel')}</button>
        <button type="submit" data-variable-ok="" disabled={!n||missing}>{t('OK')}</button>
      </footer>
    </form>
  </dialog>;
}
