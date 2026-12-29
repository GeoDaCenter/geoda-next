import type {PcaResult} from './modelResults.ts';
import {errorMessage} from './errorMessage.ts';
import type {StudyData, SelectSlots, RunModel} from './types.ts';
import {saveReport} from './TextReport.tsx';
import {Loadings107} from './Loadings107.tsx';
import {Reconstruction62} from './Reconstruction62.tsx';
import React, {useMemo,useState} from 'react';
import {usePlotText} from './locale.tsx';
import {pcaReportFile,transformLabels,pc,number,scoreSteps,summarizeInput,reportTables} from './pca35.mjs';

const pct = (n: number) => (100*n).toFixed(2)+'%';


export function PcaSettings({solver,transform,onOptions}: { solver: string; transform: string; onOptions: (value: {solver: string; transform: string}) => void }) {
  const t=usePlotText();
  return <>
    <label style={{marginTop:12}}>{t('Method')}
      <select data-pca-method="" value={solver} onChange={e=>onOptions({solver:e.target.value,transform})}>
        <option>SVD</option><option>Eigen</option>
      </select>
    </label>
    <label>{t('Transformation')}
      <select data-pca-transform="" value={transform} onChange={e=>onOptions({solver,transform:e.target.value})}>
        {Object.entries<string>(transformLabels).map(([key,name])=><option key={key} value={key}>{t(name)}</option>)}
      </select>
    </label>
  </>;
}

export function PcaAxes({axes,setAxes,fields}: { axes: number[]; setAxes: (slots: number[]) => void; fields: string[] }) {
  const t=usePlotText();
  return <div className="abar">
    {axes.map((selected,index)=><label key={index}>{t(index?'Y axis':'X axis')}
      <select data-pca-axis={index} value={selected} onChange={e=>setAxes(axes.map((a,i)=>index===i?+e.target.value:a))}>
        {fields.map((field,i)=><option key={field} value={i} disabled={i===axes[1-index]}>{pc(i)}</option>)}
      </select>
    </label>)}
  </div>
}

function ScoreWorksheet({data,fields,labelFor,result,transform,onSelect}: {
  data: StudyData;
  fields: string[];
  labelFor: (field: string) => string;
  result: PcaResult;
  transform: string;
  onSelect: SelectSlots;
}){
  const t=usePlotText();
  const [component,pick]=useState(0);
  const [row,show]=useState(0);
  const [reverse,flip]=useState(false);
  const [rank,sort]=useState(false);
  const stats=useMemo(()=>summarizeInput(data.columns,fields),[data.columns,fields]);
  const {rows,sum,score}=scoreSteps(data.columns,stats,result,transform,component,row,reverse);
  if(rank)rows.sort((a: {r2:number},b: {r2:number})=>b.r2-a.r2);
  return <div data-score-worksheet="">
    <div className="abar">
      <label>{t('Component')}<select data-score-pc="" value={component} onChange={e=>pick(+e.target.value)}>
        {fields.map((f,i)=><option value={i} key={f}>{pc(i)}</option>)}
      </select></label>
      <label>{t('Row')}<input type="number" data-score-row="" min={1} max={data.keys.length} style={{width:84}}
        value={row+1} onChange={e=>{const i=+e.target.value-1;if(Number.isInteger(i)&&i>=0&&i<data.keys.length)show(i)}}/></label>
      <button type="button" data-score-link="" onClick={()=>onSelect([row],'replace')}>{t('Select ID')} {data.keys[row]}</button>
    </div>
    <div className="abar">
      <label><input type="checkbox" data-score-rank="" style={{width:15,minHeight:15}}
        checked={rank} onChange={e=>sort(e.target.checked)}/> {t('Rank by squared correlation')}</label>
      <label><input type="checkbox" data-score-sign="" style={{width:15,minHeight:15}}
        checked={reverse} onChange={e=>flip(e.target.checked)}/> {t('Reverse sign in worksheet')}</label>
    </div>
    <p>{t('Reversing a component changes its scores and leaves squared correlations unchanged.')}</p>
    <div style={{overflow:'auto'}}><table aria-label={t('Score calculation')}>
      <thead><tr><th>{t('Variable')}</th><th>{t('Value')}</th><th>{t(result.pca.solver==='Eigen'?'RMS-scaled input':transformLabels[transform as keyof typeof transformLabels])}</th>
        <th>{t('Loading')}</th><th>{t('Product')}</th><th>r²</th></tr></thead>
      <tbody>{rows.map(({field,value,input,loading,product,r2}: { field: string; value: number; input: number; loading: number; product: number; r2: number })=>
        <tr key={field} data-score-name={field} data-score-r2={r2} data-score-product={product}>
          <th scope="row">{labelFor(field)}</th>
          {[value,input,loading,product].map((v,i)=><td key={i} title={String(v)}>{number(v)}</td>)}
          <td title={String(r2)} style={{background:'linear-gradient(to right,light-dark(#bfe6df,#205653) '+pct(r2)+',transparent 0)'}}>{(100*r2).toFixed(1)}%</td>
        </tr>)}</tbody>
    </table></div>
    <p>{t('Sum of products')} <b data-score-sum={sum}>{number(sum)}</b> · {pc(component)} {t('Score')} <b data-score-value={score}>{number(score)}</b></p>
  </div>
}

import {ScoreDialog} from './ScoreDialog.tsx';

export function PcaResults({epoch,reports,fields,labelFor=f=>f,options,run,fit,reversed,data,result,onSelect}: {
  epoch: number|string;
  reports: string[];
  fields: string[];
  labelFor?: (field: string) => string;
  options: {solver:string; transform:string};
  run: RunModel;
  fit: PcaResult['pca'];
  reversed: number;
  data: StudyData;
  result: PcaResult;
  onSelect: SelectSlots;
}){
  const t=usePlotText();
  const report=React.useRef<HTMLTextAreaElement>(null);
  const [omit,setOmit]=useState<number[]>([]);
  const [count,setCount]=useState(fit.recommended);
  const [names,setNames]=useState<string[] | null>(null);
  const [mirror,setMirror]=useState(0);
  const [grid,expand]=useState(false);
  const [signs,setSigns]=useState<number[]>([]);
  const [orient,setOrient]=useState(false);
  const effective=signs.filter(n=>n<=count);
  const [busy,wait]=useState(false);
  const [error,fail]=useState('');
  const [menu,showMenu]=useState(false);
  const [preview,showText]=useState(false);
  const [worksheet,showSheet]=useState(false);
  const labels=fields.map(labelFor);
  const matrices=reportTables(labels,fit);
  const text=pcaReportFile(reports);
  const [saving,setSaving]=useState(false),[notice,message]=useState('');
  const indices=(names??[]).map((_,i)=>i+1).filter(k=>!omit.includes(k));
  const chosen=indices.map(k=>names![k-1].trim());
  const valid=chosen.length>0&&chosen.every(Boolean)&&new Set(chosen.map(n=>n.toLowerCase())).size===chosen.length;
  function previewReport(){
    showText(true);
    showMenu(false);
    requestAnimationFrame(()=>{report.current?.focus();report.current?.select()});
  }
  async function download(){
    showMenu(false);
    setSaving(true);message('');
    try{message(await saveReport(text,epoch,'PCA-results',t))}
    catch(e){message(t(errorMessage(e)))}
    finally{setSaving(false)}
  }
  async function save(){
    wait(true);
    fail('');
    try {
      const reverseComponents=orient?effective.filter(k=>indices.includes(k)):
        mirror===reversed&&indices.includes(mirror)?[mirror]:[];
      await run({model:'save_pca',components:chosen,x:fields,
        options:{...options,componentIndices:indices,...(reverseComponents.length?{reverseComponents}:{})}});
      setNames(null);
    } catch(e) {fail(errorMessage(e))}
    finally {wait(false)}
  }
  return <section className="region-audit" data-pca-results="">
    <strong>{t('PCA Results')} · {fit.solver}</strong>
    <span data-pca-divisor={fit.divisor}> · {t('Divisor')} {fit.solver==='Eigen'?'n':'n − 1'} = {fit.divisor}</span>
    {fit.solver==='Eigen'&&<p>{t('Eigen scales each transformed column by its root mean square.')}</p>}
    <p>{t('GeoDa suggests')} <b>{fit.recommended}</b> ({pct(fit.cumulative[fit.recommended-1])}) ·
      {t('First reaching 95%')}: <b>{fit.reaches95}</b> ({pct(fit.cumulative[fit.reaches95-1])})
       · <span title={t('Kaiser counts eigenvalues of at least 1. For unstandardized data the count depends on the units.')}>{t('Kaiser criterion')}: <b>{fit.kaiser}</b></span></p>
    <div className="abar">
      <label style={{margin:0}}>{t('Components')}
        <select data-pca-count="" disabled={!!names} value={count} onChange={e=>setCount(+e.target.value)}>
          {fit.cumulative.map((v: number,i: number)=><option key={i} value={i+1}>{i+1} · {pct(v)}</option>)}
        </select>
      </label>
      <button data-pca-save="" disabled={!!names} onClick={()=>{setOmit([]);setOrient(false);setMirror(0);setNames(Array.from({length:count},(_,i)=>pc(i)));fail('')}}>{t('Save')}</button>
      <button type="button" data-pca-log="" title={t('Up to 10 runs in this window, newest first.')}
        onClick={()=>showText(true)}>{t('Recent reports')} ({reports.length})</button>
      <button type="button" data-pca-download="" disabled={saving} onClick={download}>{t('Save Summary')}</button>
      <span role="status" data-pca-saved="">{notice}</span>
    </div>
    {names && <ScoreDialog title="PCA" busy={busy} close={()=>{setNames(null);fail('')}}>
      <strong>{t('Save Results: PCA')}</strong><p>{t('Variable Name')}</p>
      {effective.length>0&&<label>
        <input data-use-signs="" type="checkbox" style={{width:15,minHeight:15,verticalAlign:'middle'}}
          checked={orient} onChange={e=>{setOrient(e.target.checked);setMirror(0)}}/> {t('Use worksheet signs')} · {t('Reverse')} {effective.map(i=>'PC'+i).join(', ')}
      </label>}
      {reversed>0 && reversed<=names.length && <label>
        <input data-pca-mirror="" type="checkbox" style={{width:15,minHeight:15,verticalAlign:'middle'}}
          checked={mirror===reversed} onChange={e=>{setMirror(e.target.checked?reversed:0);setOrient(false)}}/> Save PC{reversed} with the reversed sign shown in the plot
      </label>}
      <div className="alist" style={{gridTemplateColumns:"minmax(0,1fr)"}}>
        {names.map((name,i)=><div key={i} style={{display:'flex',alignItems:'center',gap:14}}>
          <label style={{display:'flex',alignItems:'center',gap:6,minWidth:72,margin:0}}>
            <input type="checkbox" data-pca-include={i} checked={!omit.includes(i+1)} style={{width:16,margin:0}}
              onChange={e=>setOmit(e.target.checked?omit.filter(k=>k!==i+1):[...omit,i+1])}/>{pc(i)}
          </label>
          <input aria-label={pc(i)+' '+t('Variable Name')} data-pca-field={i} value={name} maxLength={128}
            disabled={omit.includes(i+1)} onChange={e=>setNames(names.map((v,j)=>i===j?e.target.value:v))}/>
        </div>)}
      </div>
      <div className="abar">
        <button data-pca-apply="" disabled={!valid} onClick={save}>{t(busy?'Saving…':'OK')}</button>
        <button onClick={()=>{setNames(null);fail('')}}>{t('Close')}</button>
      </div>
      {error && <p role="alert">{error}</p>}
    </ScoreDialog>}
    {data&&<details data-loadings-panel="" onToggle={e=>expand(e.currentTarget.open)}>
      <summary>{t('Compare signed loadings and select high or low scores')}</summary>
      {grid&&<Loadings107 fields={labels} {...{result,count,setCount,signs,setSigns,onSelect}} locked={!!names} standard={options.transform==='z'}/>}
    </details>}
    {data&&<details data-score-panel="" onToggle={e=>showSheet(e.currentTarget.open)}>
      <summary>{t('Calculate a component score')}</summary>
      {worksheet&&<ScoreWorksheet labelFor={labelFor} key={JSON.stringify(fields)} {...{data,fields,result,onSelect}} transform={options.transform}/>}
    </details>}
    {data&&<Reconstruction62 labelFor={labelFor} {...{data,fields,result,onSelect}} transform={options.transform}/>}
    <div data-pca-summary="" onKeyDown={e=>{if(menu&&e.key==='Escape'){e.stopPropagation();showMenu(false)}}} onContextMenu={e=>{e.preventDefault();e.stopPropagation();showMenu(true)}}>
      {menu && <div className="abar" role="group" aria-label={t('Report')}>
        <button data-save-report="" disabled={saving} onClick={download}>{t('Save Results as Text')}</button>
        <button data-pca-select-all="" onClick={previewReport}>{t('Select All')}</button>
        <button onClick={async()=>{try{await navigator.clipboard.writeText(report.current?.value.slice(report.current.selectionStart,report.current.selectionEnd)||text);showMenu(false)}catch{previewReport()}}}>{t('Copy')}</button>
        <button type="button" data-summary-preview="" onClick={()=>{showText(true);showMenu(false)}}>{t('Preview Text')}</button>
        <button onClick={()=>showMenu(false)}>{t('Cancel')}</button></div>}
      {preview&&<div><textarea ref={report} aria-label={t('PCA text summary')} readOnly value={text}
        style={{width:'100%',height:260,whiteSpace:'pre',fontFamily:'ui-monospace,monospace',tabSize:16}}/>
        <button type="button" onClick={()=>showText(false)}>{t('Close Preview')}</button></div>}
      {matrices.map(([label,rows])=><details key={label} open={label==='Variance decomposition' && fields.length>2}>
        <summary>{t(label)}</summary>
        <div style={{overflow:'auto',marginBottom:10}}>
          <table aria-label={t(label)}>
            <thead><tr><th scope="col">{t('Variable')}</th>{fields.map((f,i)=><th key={f} scope="col">{pc(i)}</th>)}</tr></thead>
            <tbody>{rows.map(([name,...values]: [string, number[]])=><tr key={name}>
              <th scope="row" style={{textAlign:'left',whiteSpace:'nowrap'}}>{label==='Variance decomposition'?t(name):name}</th>
              {values.map((v,j)=><td key={j} title={String(v)}>{number(v)}</td>)}
            </tr>)}</tbody>
          </table>
        </div>
      </details>)}
    </div>
  </section>
}

export function reverseVertical(coords: number[][]){
  return coords && coords.map(([a,b]: number[])=>[a,-b]);
}

export function contributors(data: StudyData,fields: string[],result: PcaResult,index=0) {
  const top=fields.map((name,i)=>({name,squared:result.pca.squared[index][i]}))
    .sort((a,b)=>b.squared-a.squared).slice(0,3);
  const scores=index<2 ? result.coordinates.map(pair=>pair[index]) : result.pca.remaining[index-2];
  const sorted=scores.map((_: unknown,i: number)=>i).sort((a: number,b: number)=>scores[a]-scores[b] || a-b);
  const bottom=sorted.slice(0,Math.max(1,Math.floor(sorted.length/10)));
  const columns=top.map(({name}: { name: string })=>{
    const input=data.columns[name];
    const mean=input[0]+input.reduce((s: number,v)=>s+(v-input[0]),0)/input.length;
    const sd=Math.sqrt(input.reduce((s: number,v)=>s+(v-mean)**2,0)/(input.length-1));
    return input.map((v)=>(v-mean)/sd);
  });
  const extent=columns.reduce((m,c)=>c.reduce((prev,v: number)=>Math.max(prev,Math.abs(v)),m),1);
  return {top,bottom,columns,extent};
}

export function ContributionPlot({fields,data,labelFor=f=>f,result,selected,index,onSelect}: {
  fields: string[];
  data: StudyData;
  labelFor?: (field: string) => string;
  result: PcaResult;
  selected: Set<number>;
  index: number;
  onSelect: SelectSlots;
}) {
  const t=usePlotText();
  const {top,bottom,columns,extent}=React.useMemo(()=>contributors(data,fields,result,index),[data,fields,result,index]);
  const x=(i: number)=>68+364*i/(columns.length-1);
  const y=(z: number)=>112-80*z/extent;
  const order=data.keys.map((_,i)=>i).sort((i,j)=>Number(selected.has(i))-Number(selected.has(j)));
  return <details className="region-audit">
    <summary>{pc(index)} · {t('Parallel Coordinate Plot')}</summary>
    <p>{t('Top contributors by squared correlation. Values are shown in sample standard deviations.')}</p>
    <button data-bottom-decile="" onClick={()=>onSelect(bottom,'replace')}>{t('Select bottom 10%')} ({bottom.length})</button>
    <svg viewBox="0 0 500 220" aria-label={t('Standardized contributors')}>
      <path d="M68 112H432" stroke="#99afbd" strokeDasharray="3 4"/>
      {top.map(({name,squared}: { name: string; squared: number },i)=><g key={name}>
        <line x1={x(i)} x2={x(i)} y1={30} y2={194} stroke="#7394a6"/>
        <text x={x(i)} y={18} fontSize={11} textAnchor="middle" fill="currentColor">{labelFor(name)}</text>
        <text x={x(i)} y={211} fontSize={11} textAnchor="middle" fill="currentColor">{pct(squared)}</text>
      </g>)}
      {order.map(i=><path key={i} data-contributor-slot={i}
        d={columns.map((col,j)=>(j?'L':'M')+x(j)+','+y(col[i])).join('')}
        stroke={selected.has(i)?'#ff6313':'#127780'} strokeWidth={selected.has(i)?1.5:.9}
        opacity={selected.has(i) ? .94 : selected.size ? .08 : .22} fill="none"
        onClick={e=>onSelect([i],e.shiftKey?'add':'replace')}>
        <title>{data.keys[i]+' · '+columns.map((col)=>number(col[i])).join(', ')}</title>
      </path>)}
    </svg>
  </details>
}
