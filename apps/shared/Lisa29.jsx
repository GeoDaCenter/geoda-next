import React,{useMemo,useState} from 'react';
import {VariablePicker} from './VariablePicker.jsx';
import {usePlotText} from './locale.jsx';
import {quantileOptions} from './view-state.cjs';
import {periodLabel} from './time20.mjs';

export function joinWarning(kind,fields,columns){
  if(kind!=='joinBi'||fields.length!==2)return null;
  const [x,y]=fields;
  if(x===y)return {message:'Choose two different binary variables.'};
  const a=columns[x],b=columns[y];
  if(!a||!b)return null;
  let n=0;
  for(let i=0;i<a.length;i++)if(a[i]===1&&b[i]===1)n++;
  return n?{n,message:'{n} locations overlap. Choose Co-location Join Count or two non-overlapping variables.'}:null;
}
function choices(data,quantile){
  return Object.keys(data.columns).filter(f=>quantile||data.columns[f].every(v=>v==null||v===0||v===1));
}
export function initial29(data,time,kind){
  if(kind==='joinCo'||kind==='quantileMulti')return [];
  const names=choices(data,kind==='quantileLocal');
  const ordered=[...new Set([data.x,data.y,...names].filter(k=>names.includes(k)))];
  return ordered.slice(0,kind==='joinBi'?2:1);
}
export function ready29(kind,fields,options){
  if(kind==='joinBi')return fields.length===2&&fields[0]!==fields[1];
  if(kind.startsWith('quantile'))return !!quantileOptions(kind,fields,options);
  if(kind==='joinCo')return fields.length>=2;
  return fields.length===1;
}
const css=`
.lisa29{display:flex;gap:10px;flex-wrap:wrap;align-items:center}
.lisa29[data-binary]{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr));gap:9px}
.lisa29[data-binary]>:not(label){grid-column:1/-1}
.lisa29[data-binary]>label{min-width:0;text-align:center}
.lisa-root[data-choosing] .lisa29[data-binary]>label>select{height:auto;width:100%;max-width:none;padding:4px}
.lisa29[data-binary]>label option{padding:2px 7px}
.lisa29[data-binary] #swap88{justify-self:center;max-width:none}
.lisa29[data-binary] [role=status]{color:inherit;font-size:12px}
.lisa29 b{color:#203e58;font-size:13px}
.lisa29 small{width:100%;color:#41637d}
.lisa29 .lisa29-list{display:grid;grid-template-columns:minmax(128px,1fr) 34px minmax(160px,1.3fr);gap:6px;align-items:center}
.lisa29-list .lisa29-buttons{display:grid;gap:4px}
.lisa29 .lisa29-list select{height:auto;min-height:84px;width:100%;max-width:245px}
.lisa29 .lisa29-list option{padding:2px 5px}
.lisa29 .lisa29-quantiles{display:flex;flex-direction:column;align-items:flex-end;gap:5px}
.lisa29 .lisa29-quantiles input[type=text]{width:92px}
.lisa29 .lisa29-quantiles input[type=number]{width:60px}
`;
export function Lisa29({data,time,kind,fields,onChange,options,update,warning}){
  const t=usePlotText();
  const quantile=kind.startsWith('quantile');
  const multi=kind==='quantileMulti'||kind==='joinCo';
  const names=useMemo(()=>choices(data,quantile),[data.columns,quantile]);
  const [source,pick]=useState(names[0]||'');
  const [index,cursor]=useState(0);
  const [draft,edit]=useState({k:5,at:1,field:'QT1'});
  const bins=options.quantiles.slice(0,fields.length);
  const bin=multi?draft:options.quantiles[0];
  const setBin=next=>multi?edit(next):update({...options,quantiles:[next]});
  const label=f=>periodLabel(time,f);
  const valid=Number.isInteger(bin.k)&&bin.k>=2&&bin.k<=100&&bin.at>=1&&bin.at<=bin.k;
  const duplicate=fields.some((f,i)=>f===source&&(!quantile||(bins[i].k===bin.k&&bins[i].at===bin.at)));
  const conflict=quantile&&(!bin.field?.trim()||/^(JC|NN|PP_VAL)$/i.test(bin.field.trim())||multi&&bins.some(q=>q.field?.toLowerCase()===bin.field.trim().toLowerCase()));
  function add(){
    if(quantile){
      const next=[...bins,{...bin,field:bin.field.trim()}];
      update({...options,quantiles:next});
      let seq=1;
      while(next.some(q=>q.field.toUpperCase()==='QT'+seq))seq++;
      edit({...bin,field:'QT'+seq});
    }
    onChange([...fields,source]);cursor(fields.length);
  }
  function remove(){
    if(quantile)update({...options,quantiles:bins.filter((_,i)=>i!==index)});
    pick(fields[index]);
    if(quantile)edit(bins[index]);
    onChange(fields.filter((_,i)=>i!==index));cursor(Math.max(0,index-1));
  }
  if(names.length<(kind==='joinLocal'||quantile?1:2))return <span role="status">{t('Create binary 0/1 variables with Table → Calculator, or use Quantile LISA for continuous measures.')}</span>;
  const variables=names.map(name=><option value={name} key={name}>{label(name)}</option>);
  return <div className="lisa29" data-binary={!quantile||undefined}>
    <style>{css}</style>
    {kind==='joinCo'?<VariablePicker id="lisa29-fields" title="Select Variables (Multi-Selection)"
      columns={names} labelFor={label} fields={fields} onChange={onChange} min={2}/>:multi?<div className="lisa29-list">
      <select aria-label={t("Variables")} size={6} id="lisa29-source" value={source} onChange={e=>pick(e.target.value)}>{variables}</select>
      <div className="lisa29-buttons">
        <button id="lisa29-add" title={t("Add variable")} disabled={fields.length>=(options.noColocation?2:32)||duplicate||conflict||!valid} onClick={add}>&gt;</button>
        <button id="lisa29-remove" title={t("Remove variable")} disabled={!fields.length} onClick={remove}>&lt;</button>
      </div>
      <div><b>{t('Variable')} · {t('Quantile')} → {t('New Field')}</b>
      <select size={5} id="lisa29-target" aria-label={t("Selected variables")} value={index} onChange={e=>cursor(+e.target.value)}>
        {fields.map((f,i)=><option key={i} value={i}>{label(f)}{quantile&&' · '+bins[i].at+'/'+bins[i].k+' → '+bins[i].field}</option>)}
      </select></div>
    </div>:fields.map((field,i)=><label key={i}>{t(quantile?'Select a Variable':i?'Second Variable (Y)':'First Variable (X)')}
      <select size={quantile?6:12} style={quantile?{height:'auto'}:undefined} value={field} id={'lisa29-variable-'+i} onChange={e=>onChange(fields.map((v,j)=>i===j?e.target.value:v))}>{variables}</select>
    </label>)}
    {kind==='quantileMulti'&&options.noColocation&&fields.length===2&&<button id="swap92" onClick={()=>{
      update({...options,quantiles:bins.slice().reverse()});
      onChange(fields.slice().reverse());
    }}>{t('Swap X and Y')}</button>}
    {kind==='joinBi'&&<button id="swap88" onClick={()=>onChange(fields.slice().reverse())}>{t('Swap X and Y')}</button>}
    {warning&&<div role="status" data-join-warning="">{t(warning.message).replace('{n}',warning.n)}</div>}
    {quantile&&<div className="lisa29-quantiles">
      <label>{t("Number of Quantiles")}<input id="lisa29-k" type="number" min={2} max={100} value={bin.k||''} onChange={e=>{
        const k=+e.target.value;
        setBin({...bin,k,at:bin.at===bin.k?k:Math.min(k,bin.at)});
      }}/></label>
      <label>{t("Select a Quantile for LISA")}<select id="lisa29-at" value={bin.at} onChange={e=>setBin({...bin,at:+e.target.value})}>
        {Array.from({length:Math.min(100,Math.max(0,bin.k))},(_,i)=><option key={i}>{i+1}</option>)}
      </select></label>
      <label>{t("Save Quantile Selection in Field")}<input id="lisa29-field" maxLength={64} type="text" value={bin.field??'QT'} onChange={e=>setBin({...bin,field:e.target.value})}/></label>
      {multi&&<label><input id="lisa29-separate" type="checkbox" checked={options.noColocation} disabled={fields.length>2}
        onChange={e=>update({...options,noColocation:e.target.checked})}/>{t('No co-location')}</label>}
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
