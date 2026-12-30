import React from 'react';
import {TextReport,pad} from './TextReport.tsx';
import {usePlotText} from './locale.tsx';

type AverageReportReport = {
  fittedCells: number[];
  coefficients: {term: string; estimate: number; se: number; t: number; p: number}[];
  n: number;
  mean: number;
  sd: number;
  df: number;
  r2: number;
  adjusted: number;
  f: number;
  p: number;
  sse: number;
  logLikelihood: number;
  variance: number;
  aic: number;
  sigma: number;
  schwarz: number;
  mlVariance: number;
  mlSigma: number;
};


// A regression report is a snapshot. Brushing after Run must not silently
// replace the estimates in a report the reader already has open.
export function reportText({report:r,mode,dataset,variable,periods:[a,b]}: { report: AverageReportReport; mode: string; dataset: string; variable: string; periods: string[] },t=(s: string)=>s){
  const fmt=(x: number)=>Number.isFinite(x)?Number(x.toPrecision(7)).toString():'—';
  const lines=[t('Diff-in-Diff Regression Report'),'OLS · '+t(mode),'',t('Data set')+'   '+dataset,
    t('Dependent variable')+'   '+variable+' ('+[...new Set([a,b])].join(', ')+')',''];
  const rows: [string,number][]=[['Number of observations',r.n],['Number of variables',r.coefficients.length],
    ['Mean dependent variable',r.mean],['S.D. dependent variable',r.sd],['Degrees of freedom',r.df],
    ['R²',r.r2],['Adjusted R²',r.adjusted],['F statistic',r.f],['Probability',r.p],
    ['Residual sum of squares',r.sse],['Log likelihood',r.logLikelihood],['Variance',r.variance],
    ['Akaike information criterion',r.aic],['Residual standard error',r.sigma],['Schwarz criterion',r.schwarz],
    ['ML variance',r.mlVariance],['ML standard error',r.mlSigma]];
  for(const [key,value] of rows)lines.push(pad(t(key),31)+'  '+fmt(value));
  lines.push('', ['Variable','Coefficient','Std. error','t statistic','Probability'].map(k=>pad(t(k),15,true)).join(' '));
  for(const c of r.coefficients){
    const name=c.term==='TIME'?'T'+a+'_'+b:c.term;
    lines.push([name,...[c.estimate,c.se,c.t,c.p].map(fmt)].map(s=>pad(s,15,true)).join(' '));
  }
  lines.push('',t('Conventional OLS standard errors assume independent errors.'));
  return lines.join('\n')+'\n';
}

export function AverageReport({model,epoch}: { model: Parameters<typeof reportText>[0]; epoch: number|string }){
  const t=usePlotText();
  return <TextReport data-averages-report="" text={reportText(model,t)} epoch={epoch} name="Diff-in-Diff"/>;
}
