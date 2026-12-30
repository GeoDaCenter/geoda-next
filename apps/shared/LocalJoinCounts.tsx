import type {LegacyRecord, StudyData} from './types.ts';
import React,{useMemo,useState} from 'react';
import {VariablePicker} from './VariablePicker.tsx';
import {usePlotText} from './locale.tsx';
import {quantileOptions} from './view-state.ts';
import {expandedColumns,groupOf,periodLabel} from './periods.ts';

export type LocalJoinCountsData = StudyData & {
  x: string;
  y: string;
};

type LocalJoinCountsOptions = {
  quantiles: LocalJoinCountsBinItem[];
  noColocation: boolean;
  upperTail: boolean;
};

type LocalJoinCountsTime = {
  labels: string[];
  groups: LocalJoinCountsGroupItem[];
  index: number;
};

type LocalJoinCountsGroupItem = {
  fields: string[];
};

type LocalJoinCountsWarning = {
  message: string;
  n?: number;
};

type LocalJoinCountsBinItem = {
  field: string;
  k: number;
  at: number;
};


export function joinWarning(kind: string,fields: string[],columns: Record<string, number[]>){
  if(kind!=='joinBi'||fields.length!==2)return null;
  const [x,y]=fields;
  if(x===y)return {message:'Choose two different binary variables.'};
  const a=columns[x],b=columns[y];
  if(!a||!b)return null;
  let n=0;
  for(let i=0;i<a.length;i++)if(a[i]===1&&b[i]===1)n++;
  return n?{n,message:'{n} locations overlap. Choose Co-location Join Count or two non-overlapping variables.'}:null;
}
function choices(data: LocalJoinCountsData,quantile: boolean){
  return Object.keys(data.columns).filter(f=>quantile||data.columns[f].every((v)=>v==null||v===0||v===1));
}
export function initialJoinFields(data: LocalJoinCountsData,time: unknown,kind: string){
  if(kind==='joinCo'||kind==='quantileMulti')return [];
  const names=choices(data,kind==='quantileLocal');
  const ordered=[...new Set([data.x,data.y,...names].filter(k=>names.includes(k)))];
  return ordered.slice(0,kind==='joinBi'?2:1);
}
export function joinFieldsReady(kind: string,fields: string[],options: LocalJoinCountsOptions){
  if(kind==='joinBi')return fields.length===2&&fields[0]!==fields[1];
  if(kind.startsWith('quantile'))return !!quantileOptions(kind,fields,options as Parameters<typeof quantileOptions>[2]);
  if(kind==='joinCo')return fields.length>=2;
  return fields.length===1;
}
// A time group can contain a mix of binary, continuous and absent fields.
// Select only a physical column that passed the same binary filter as the list.
function BinaryColumn({names,field,time,index,onChange}: {
  names: string[];
  field: string;
  time: LocalJoinCountsTime;
  index: number;
  onChange: (v: string) => void;
}){
  const t=usePlotText(),group=groupOf(time,field);
  const [clock,seek]=useState(time?.index??0);
  const at=group?group.fields.indexOf(field):time?.labels[clock]!=null?clock:0;
  const allowed=new Set(names),seen=new Set();
  const options=names.flatMap(name=>{
    const g=groupOf(time,name);
    if(!g)return [name];
    if(seen.has(g))return [];
    seen.add(g);
    return [allowed.has(g.fields[at])?g.fields[at]:name];
  });
  return <div className="binary-period">
    <label>{t(index?'Second Variable (Y)':'First Variable (X)')}
      <select size={12} value={field} id={'lisa29-variable-'+index} onChange={e=>{seek(at);onChange(e.target.value)}}>
        {options.map(f=><option key={f} value={f}>{periodLabel(time,f)}</option>)}
      </select>
    </label>
    {!!time?.groups.some((g: LocalJoinCountsGroupItem)=>g.fields.some((f: string)=>allowed.has(f)))&&<label>{t('Time')}
      <select data-join-period={index} value={at} onChange={e=>{
        const period=+e.target.value;
        if(group&&!allowed.has(group.fields[period]))return;
        seek(period);
        if(group)onChange(group.fields[period]);
      }}>
        {time.labels.map((label: string,i: number)=>{
          const value=group?.fields[i],disabled=!!group&&(!value||!allowed.has(value));
          return <option key={i} value={i} disabled={disabled}>
            {disabled?label+' · '+t(value?'Not binary':'<placeholder>'):label}
          </option>;
        })}
      </select>
    </label>}
  </div>;
}
const css=`
.lisa29{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.lisa29[data-binary]{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));gap:9px}
.lisa29[data-binary]>:not(.binary-period){grid-column:1/-1}
.lisa29 .binary-period{min-width:0;display:grid;align-content:start;gap:6px}
.lisa-root .lisa29 .binary-period label{display:grid;grid-template-columns:minmax(0,1fr);gap:4px;text-align:center}
.lisa-root .lisa29 .binary-period label+label{grid-template-columns:auto minmax(0,1fr);align-items:center}
.lisa-root[data-choosing] .lisa29 .binary-period select{height:auto;width:100%;max-width:none;padding:4px}
.lisa29 .binary-period option{padding:2px 7px}
.lisa29[data-binary] #swap88{justify-self:center;max-width:none}
.lisa29[data-binary] [role=status]{color:inherit;font-size:12px}
.lisa29 b{color:#203e58;font-size:13px}
.lisa29 small{width:100%;color:#41637d}
.lisa29[data-quantile]{display:grid;grid-template-columns:minmax(0,1fr);width:100%;min-width:0}
.lisa29[data-quantile=multi]{grid-template-columns:minmax(195px,.85fr) 32px minmax(254px,1.2fr);align-items:start}
.lisa29 .lisa29-buttons{display:grid;gap:6px;grid-column:2;grid-row:1;align-self:center}
.lisa29 .lisa29-buttons button{padding:5px}
.lisa-root .lisa29[data-quantile] select[size]{width:100%;max-width:none;min-width:0;height:clamp(140px,32vh,260px);padding:4px}
.lisa29[data-quantile] option{padding:2px 5px}
.lisa29 .lisa29-quantiles{display:grid;gap:5px;min-width:0}
.lisa-root .lisa29 .lisa29-quantiles label{display:grid;grid-template-columns:1fr minmax(65px,32%);align-items:center;gap:5px}
.lisa-root .lisa29 .lisa29-quantiles label :is(input,select){min-width:0;width:100%;box-sizing:border-box}
.lisa29 .lisa29-chosen{grid-column:3;grid-row:1/3;display:flex;flex-direction:column;gap:8px;min-width:0;height:100%}
.lisa29 .lisa29-scroll{flex:1;min-height:130px;max-height:370px;overflow:auto;border:1px solid #93a7b677;border-radius:5px}
.lisa29 table{width:100%;border-spacing:0;color:inherit;font-size:12px;text-align:start}
.lisa29 table :is(td,th){padding:6px;overflow-wrap:anywhere;text-align:start}
.lisa29 table th{position:sticky;top:0;background:Canvas;color:CanvasText;border-bottom:1px solid #93a7b677;font-weight:600}
.lisa29 tbody tr{cursor:pointer}
.lisa29 tbody tr:hover{background:#5996bc25}
.lisa29 tbody tr[aria-selected=true]{background:#23888835;box-shadow:inset 3px 0 #218c87}
.lisa29 .lisa29-chosen label:has(#lisa29-separate){display:flex;flex-direction:row;align-items:center}
.lisa29[data-quantile]>:is(details,small){grid-column:1/-1}
.lisa29[data-quantile] small{color:inherit}
@container quantile-layout (max-width:540px){
  .lisa29[data-quantile=multi]{grid-template-columns:minmax(0,1fr)}
  .lisa29 .lisa29-buttons{grid-column:1;grid-row:auto;grid-template-columns:1fr 1fr}
  .lisa29 .lisa29-chosen{grid-column:1;grid-row:auto;height:auto}
  .lisa29 .lisa29-scroll{max-height:190px}
}
`;
export function LocalJoinCounts({data,time,kind,fields,onChange,options,update,warning}: {
  data: LocalJoinCountsData;
  time: LocalJoinCountsTime;
  kind: string;
  fields: string[];
  onChange: (v: string[]) => void;
  options: LocalJoinCountsOptions;
  update: (value: LegacyRecord) => void;
  warning: LocalJoinCountsWarning | null;
}){
  const t=usePlotText();
  const quantile=kind.startsWith('quantile');
  const multi=kind==='quantileMulti'||kind==='joinCo';
  const names=useMemo(()=>expandedColumns(choices(data,quantile),time),[data.columns,quantile,time]);
  const [source,pick]=useState(names[0]||'');
  const [index,cursor]=useState(0);
  const [draft,edit]=useState({k:5,at:1,field:'QT1'});
  const bins=options.quantiles.slice(0,fields.length);
  const bin=multi?draft:options.quantiles[0];
  const setBin=(next: typeof draft)=>multi?edit(next):update({...options,quantiles:[next]});
  const label=(f: string)=>periodLabel(time,f);
  const valid=Number.isInteger(bin.k)&&bin.k>=2&&bin.k<=100&&bin.at>=1&&bin.at<=bin.k;
  const duplicate=fields.some((f,i)=>f===source&&(!quantile||(bins[i].k===bin.k&&bins[i].at===bin.at)));
  const conflict=quantile&&(!bin.field?.trim()||/^(JC|NN|PP_VAL)$/i.test(bin.field.trim())||multi&&bins.some((q: LocalJoinCountsBinItem)=>q.field?.toLowerCase()===bin.field.trim().toLowerCase()));
  function add(){
    if(quantile){
      const next=[...bins,{...bin,field:bin.field.trim()}];
      update({...options,quantiles:next});
      let seq=1;
      while(next.some(q=>q.field.toUpperCase()==='QT'+seq)||Object.keys(data.columns).some(f=>f.toUpperCase()==='QT'+seq))seq++;
      edit({...bin,field:'QT'+seq});
    }
    onChange([...fields,source]);cursor(fields.length);
  }
  function remove(){
    if(quantile)update({...options,quantiles:bins.filter((_: unknown,i: number)=>i!==index)});
    pick(fields[index]);
    if(quantile)edit(bins[index]);
    onChange(fields.filter((_,i)=>i!==index));cursor(Math.max(0,index-1));
  }
  if(names.length<(kind==='joinLocal'||quantile?1:2))return <span role="status">{t('Create binary 0/1 variables with Table → Calculator, or use Quantile LISA for continuous measures.')}</span>;
  const variables=names.map((name: string)=><option value={name} key={name}>{label(name)}</option>);
  return <div className="lisa29" data-binary={!quantile||undefined} data-quantile={quantile?(multi?'multi':'single'):undefined}>
    <style>{css}</style>
    {kind==='joinCo'?<VariablePicker id="lisa29-fields" title="Select Variables (Multi-Selection)"
      columns={names} labelFor={label} fields={fields} onChange={onChange} min={2}/>:multi?<>
      <select aria-label={t("Variables")} size={13} id="lisa29-source" value={source} onChange={e=>pick(e.target.value)}>{variables}</select>
      <div className="lisa29-buttons">
        <button id="lisa29-add" title={t("Add variable")} disabled={fields.length>=(options.noColocation?2:32)||duplicate||conflict||!valid} onClick={add}>&gt;</button>
        <button id="lisa29-remove" title={t("Remove variable")} disabled={!fields.length} onClick={remove}>&lt;</button>
      </div>
      <div className="lisa29-chosen">
        <div className="lisa29-scroll">
          <table id="lisa29-target" role="grid" aria-label={t('Selected variables')}>
            <thead><tr>{['Variable','Number of Quantiles','Select Quantile','New Field'].map(s=><th scope="col" key={s}>{t(s)}</th>)}</tr></thead>
            <tbody>{fields.map((f,i)=><tr key={bins[i].field} tabIndex={index===i?0:-1}
              aria-selected={index===i} onClick={()=>cursor(i)} onFocus={()=>cursor(i)}
              onKeyDown={e=>{
                if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();remove();return}
                const next={ArrowUp:i-1,ArrowDown:i+1,Home:0,End:fields.length-1}[e.key];
                if(next===undefined)return;
                e.preventDefault();
                (e.currentTarget.parentNode as HTMLTableSectionElement).rows[next]?.focus();
              }}>
              <td>{label(f)}</td><td>{bins[i].k}</td><td>{bins[i].at}</td><td>{bins[i].field}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <label><input id="lisa29-separate" type="checkbox" checked={options.noColocation} disabled={fields.length>2}
          onChange={e=>update({...options,noColocation:e.target.checked})}/>{t('No co-location')}</label>
        {options.noColocation&&fields.length===2&&<button id="swap92" onClick={()=>{
          update({...options,quantiles:bins.slice().reverse()});
          onChange(fields.slice().reverse());cursor(1-index);
        }}>{t('Swap X and Y')}</button>}
      </div>
    </>:quantile?<label>{t('Select a Variable')}
      <select size={13} value={fields[0]} id="lisa29-variable-0" onChange={e=>onChange([e.target.value])}>{variables}</select>
    </label>:fields.map((field,i)=><BinaryColumn key={i} {...{field,names,time}} index={i}
      onChange={name=>onChange(fields.map((v,j)=>i===j?name:v))}/> )}
    {kind==='joinBi'&&<button id="swap88" onClick={()=>onChange(fields.slice().reverse())}>{t('Swap X and Y')}</button>}
    {warning&&<div role="status" data-join-warning="">{t(warning.message).replace('{n}',String(warning.n))}</div>}
    {quantile&&<div className="lisa29-quantiles">
      <label>{t("Number of Quantiles")}<input id="lisa29-k" type="number" min={2} max={100} value={bin.k||''} onChange={e=>{
        const k=+e.target.value;
        setBin({...bin,k,at:bin.at===bin.k?k:Math.min(k,bin.at)});
      }}/></label>
      <label>{t("Select a Quantile for LISA")}<select id="lisa29-at" value={bin.at} onChange={e=>setBin({...bin,at:+e.target.value})}>
        {Array.from({length:Math.min(100,Math.max(0,bin.k))},(_,i)=><option key={i}>{i+1}</option>)}
      </select></label>
      <label>{t("Save Quantile Selection in Field")}<input id="lisa29-field" maxLength={64} type="text" value={bin.field??'QT'} onChange={e=>setBin({...bin,field:e.target.value})}/></label>
    </div>}
    <details><summary>{t('Permutation tail')}</summary><label>{t('Permutation tail')}<select id="lisa29-tail" value={options.upperTail?'upper':'legacy'}
      onChange={e=>update({...options,upperTail:e.target.value==='upper'})}>
      <option value="legacy">{t('GeoDa · smaller tail')}</option>
      <option value="upper">{t('Upper tail · excess joins')}</option>
    </select></label></details>
    {multi&&<small>{t(options.noColocation?'Select two non-overlapping variables. The first defines the focal locations, the second defines the neighbors.':'Select two or more variables with overlapping observations.')}
</small>}
  </div>;
}
