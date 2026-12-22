import React,{useState} from 'react';
import {usePlotText} from './locale.jsx';

// A regression report is a snapshot. Brushing after Run must not silently
// replace the estimates in a report the reader already has open.
export function reportText({report:r,mode,dataset,variable,periods:[a,b]},t=s=>s){
  const fmt=x=>Number.isFinite(x)?Number(x.toPrecision(7)).toString():'—';
  const lines=[t('Diff-in-Diff Regression Report'),'OLS · '+t(mode),'',t('Data set')+'   '+dataset,
    t('Dependent variable')+'   '+variable+' ('+[...new Set([a,b])].join(', ')+')',''];
  const rows=[['Number of observations',r.n],['Number of variables',r.coefficients.length],
    ['Mean dependent variable',r.mean],['S.D. dependent variable',r.sd],['Degrees of freedom',r.df],
    ['R²',r.r2],['Adjusted R²',r.adjusted],['F statistic',r.f],['Probability',r.p],
    ['Residual sum of squares',r.sse],['Log likelihood',r.logLikelihood],['Variance',r.variance],
    ['Akaike information criterion',r.aic],['Residual standard error',r.sigma],['Schwarz criterion',r.schwarz],
    ['ML variance',r.mlVariance],['ML standard error',r.mlSigma]];
  for(const [key,value] of rows)lines.push(t(key).padEnd(31)+'  '+fmt(value));
  lines.push('', ['Variable','Coefficient','Std. error','t statistic','Probability'].map(k=>t(k).padStart(15)).join(' '));
  for(const c of r.coefficients){
    const name=c.term==='TIME'?'T'+a+'_'+b:c.term;
    lines.push([name,...[c.estimate,c.se,c.t,c.p].map(fmt)].map(s=>s.padStart(15)).join(' '));
  }
  lines.push('',t('Conventional OLS standard errors assume independent errors.'));
  return lines.join('\n')+'\n';
}

export function AverageReport({model}){
  const t=usePlotText();
  const [notice,message]=useState('');
  const text=reportText(model,t);
  function save(){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
    a.download='Diff-in-Diff.txt';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  }
  async function copy(){
    try{await navigator.clipboard.writeText(text);message(t('Copied'))}catch(e){message(e.message)}
  }
  return <article data-averages-report="" className="xp-root" style={{height:'100%',overflow:'auto'}}>
    <div className="xp-row" style={{display:'flex',gap:8,padding:10}}>
      <button data-copy-report="" onClick={copy}>{t('Copy report')}</button>
      <button data-save-report="" onClick={save}>{t('Save Regression Results')}</button>
      <span role="status">{notice}</span>
    </div>
    <pre style={{userSelect:'text',font:'13px/1.5 ui-monospace,monospace',margin:14}}>{text}</pre>
  </article>;
}
