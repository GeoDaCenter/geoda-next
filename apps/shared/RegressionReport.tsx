import type {ClassicResult, ClassicOptions} from './modelResults.ts';
import React from 'react';
import {TextReport,pad} from './TextReport.tsx';
import {estimators} from './classicRegression.cjs';

type ReportView = {fields: string[]; options: ClassicOptions; weightLabel?: string};

export function regressionText(dataset: string,view: ReportView,r: ClassicResult,t: (label: string) => string){
  const {fields:[y],options:o}=view;
  const fmt=(v: number | null | undefined)=>v!=null&&Number.isFinite(v)?Number(v.toPrecision(7)).toString():'—';
  const lines=[t('Regression Report')+' · '+t(estimators[o.estimator]),'',
    t('Data set')+'   '+dataset,t('Weights File')+'   '+(view.weightLabel??t(o.weights)),''];
  const pair=(a: string,b: number | string | null | undefined,c: string,d: number | null | undefined)=>{
    const item=(k: string,v: number | string | null | undefined)=>v==null?'':pad(t(k),28)+' '+(typeof v==='string'?v:fmt(v));
    if(b!=null||d!=null)lines.push(pad(item(a,b),43)+'  '+item(c,d));
  };
  pair('Dependent variable',y,'Number of observations',r.n);
  if(r.isolates!=null&&r.isolates>0)lines.push(t('Isolates retained with zero spatial lag')+'   '+r.isolates);
  pair('Mean dependent variable',r.mean,'Number of variables',r.names.length);
  pair('S.D. dependent variable',r.sd,'Degrees of freedom',r.df);
  lines.push('');
  pair('R²',r.r2,'F statistic',r.f);
  pair('Adjusted R²',r.adjusted_r2,'F probability',r.fProb);
  pair('Residual sum of squares',r.sse,'Log likelihood',r.loglik);
  pair('Variance',r.sigma2,'Akaike information criterion',r.aic);
  pair('S.E. of regression',r.sigma2>=0&&r.sigma2!=null?Math.sqrt(r.sigma2):null,'Schwarz criterion',r.bic);
  pair('ML variance',r.ml_sigma2,'S.E. of regression (ML)',r.ml_sigma2>=0&&r.ml_sigma2!=null?Math.sqrt(r.ml_sigma2):null);
  const row=(a: (number | string)[])=>lines.push(a.map((x)=>pad(String(x),15,true)).join(' '));
  lines.push('','-'.repeat(79));
  row(['Variable','Coefficient','Std. error',r.model==='ols'?'t statistic':'z statistic','Probability'].map(t));
  r.names.forEach((v: string,i: number)=>row([v,...[r.beta,r.se,r.stat,r.p].map(a=>fmt(a[i]))]));
  lines.push('-'.repeat(79),'',t('Regression diagnostics'));
  if(r.condition!=null)lines.push(pad(t('Condition number'),28)+'  '+fmt(r.condition));
  for(const d of r.diagnostics){
    if(d.id==='f')continue;
    const stat=d.id==='moran'?'I = '+fmt(d.value)+'   z = ':'df = '+(d.df??'—')+'   ';
    lines.push(pad(t(d.name),28)+'  '+stat+fmt(d.stat)+'   p = '+fmt(d.p));
  }
  if(r.model==='ols'&&o.whiteTest&&!r.diagnostics.some(d=>d.id==='white'))lines.push(t('White test unavailable for this design.'));
  if(o.coefficientMatrix&&r.vm){
    lines.push('',t('Coefficients variance matrix'));
    row(['',...r.names]);
    r.vm.forEach((a: number[],i: number)=>row([r.names[i],...a.map(fmt)]));
  }
  if(o.predictions){
    lines.push('');
    row(['Obs.',y,'Predicted Value','Residual',...(r.model==='ols'?[]:['Prediction Error'])].map((k,i)=>i===1?k:t(k)));
    r.fitted.forEach((v: number,i: number)=>row([i+1,fmt(v+r.pred_error[i]),fmt(v),fmt(r.residuals[i]),...(r.model==='ols'?[]:[fmt(r.pred_error[i])])]));
  }
  lines.push('', '='.repeat(30)+' '+t('End of report')+' '+'='.repeat(30));
  return lines.map(line=>line.trimEnd()).join('\n')+'\n';
}
export function RegressionReport({text,epoch}: { text: string; epoch:number|string }){
  return <TextReport data-regression-report="" saveAttrs={{'data-save-regression':''}} text={text} epoch={epoch} name="Regression"/>;
}
