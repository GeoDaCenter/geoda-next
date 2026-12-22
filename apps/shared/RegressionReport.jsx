import React,{useState} from 'react';
import {usePlotText} from './locale.jsx';
import {estimators} from './classicRegression.cjs';

export function regressionText(dataset,view,r,t){
  const {fields:[y],options:o}=view;
  const fmt=v=>Number.isFinite(v)?Number(v.toPrecision(7)).toString():'—';
  const lines=[t('Regression Report')+' · '+t(estimators[o.estimator]),'',
    t('Data set')+'   '+dataset,t('Dependent variable')+'   '+y,t('Weights File')+'   '+t(o.weights),''];
  for(const [label,value] of [['Number of observations',r.n],['Mean dependent variable',r.mean],['S.D. dependent variable',r.sd],
    ['Degrees of freedom',r.df],['R²',r.r2],['Adjusted R²',r.adjusted_r2],['F statistic',r.f],['Probability',r.fProb],
    ['Residual sum of squares',r.sse],['Log likelihood',r.loglik],['Variance',r.sigma2],['ML variance',r.ml_sigma2],
    ['Akaike information criterion',r.aic],['Schwarz criterion',r.bic],['Condition number',r.condition]]){
    if(value!=null)lines.push(t(label).padEnd(31)+'  '+fmt(value));
  }
  const row=a=>lines.push(a.map(x=>String(x).padStart(15)).join(' '));
  lines.push('');
  row(['Variable','Coefficient','Std. error',r.model==='ols'?'t statistic':'z statistic','Probability'].map(t));
  r.names.forEach((v,i)=>row([v,...[r.beta,r.se,r.stat,r.p].map(a=>fmt(a[i]))]));
  lines.push('',t('Regression diagnostics'));
  for(const d of r.diagnostics)if(d.id!=='f')lines.push(t(d.name).padEnd(28)+'  df = '+(d.df??'—')+'   '+fmt(d.stat)+'   p = '+fmt(d.p));
  if(r.model==='ols'&&o.whiteTest&&!r.diagnostics.some(d=>d.id==='white'))lines.push(t('White test unavailable for this design.'));
  if(o.coefficientMatrix&&r.vm){
    lines.push('',t('Coefficients variance matrix'));
    row(['',...r.names]);
    r.vm.forEach((a,i)=>row([r.names[i],...a.map(fmt)]));
  }
  if(o.predictions){
    lines.push('');
    row(['Obs.',y,'Predicted Value','Residual',...(r.model==='ols'?[]:['Prediction Error'])].map((k,i)=>i===1?k:t(k)));
    r.fitted.forEach((v,i)=>row([i+1,fmt(v+r.pred_error[i]),fmt(v),fmt(r.residuals[i]),...(r.model==='ols'?[]:[fmt(r.pred_error[i])])]));
  }
  return lines.join('\n')+'\n';
}
export function downloadReport(text){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
  a.download='Regression.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
export function RegressionReport({text}){
  const t=usePlotText(),[status,set]=useState(''),[menu,place]=useState(null);
  async function copy(selected=false){
    const part=selected&&window.getSelection()?.toString();
    place(null);
    try{await navigator.clipboard.writeText(part||text);set(t('Copied'))}catch(e){set(e.message)}
  }
  return <section data-regression-report="" style={{height:'100%',overflow:'auto',position:'relative'}}
    onClick={()=>place(null)} onKeyDown={e=>{if(e.key==='Escape')place(null)}}>
    <div style={{display:'flex',gap:8,padding:10,position:'sticky',top:0,background:'Canvas',color:'CanvasText'}}>
      <button onClick={()=>copy()}>{t('Copy report')}</button>
      <button data-save-regression="" onClick={()=>downloadReport(text)}>{t('Save Regression Results')}</button>
      <span role="status">{status}</span>
    </div>
    <pre style={{userSelect:'text',font:'13px/1.5 ui-monospace,monospace',margin:14}} onContextMenu={e=>{
      e.preventDefault();
      const box=e.currentTarget.parentElement;
      const rect=box.getBoundingClientRect();
      place({top:box.scrollTop+Math.min(e.clientY-rect.top,rect.height-40),left:box.scrollLeft+Math.min(e.clientX-rect.left,rect.width-96)});
    }}>{text}</pre>
    {menu&&<button autoFocus style={{position:'absolute',...menu,minWidth:84,padding:6}} onClick={()=>copy(true)} onBlur={()=>place(null)}>{t('Copy')}</button>}
  </section>;
}
