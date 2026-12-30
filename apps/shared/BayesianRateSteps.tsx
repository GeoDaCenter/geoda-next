import type {SelectionMode, StudyData, SelectSlots} from './types.ts';
import React from 'react';

import {usePlotText} from './locale.tsx';

type BayesianRateStepsResult = {
  rate: {
    weights: number[];
    reference: number;
    variance: number;
    dispersion: number;
    correction: number;
    scale: number;
  };
  values: number[];
};


// The posterior uses the rate parameterization of Gamma(α, β).
export function BayesianRateSteps({data,kind,fields,result,onSelect,selected,mode}: {
  data: StudyData;
  kind: string;
  fields: string[];
  result: BayesianRateStepsResult;
  onSelect?: SelectSlots;
  selected: Set<number>;
  mode: SelectionMode;
}){
  const t=usePlotText();
  if(!['rate','risk','eb'].includes(kind))return null;
  const {reference:mu,variance,dispersion,correction,weights,scale}=result.rate;
  const [x,y]=fields.map((f: string)=>data.columns[f]);
  const i=selected.values().next().value??0;
  const events=x[i],base=y[i],expected=mu*base;
  const raw=events/base;
  const eb=kind==='eb',risk=kind==='risk';
  const per=eb?100000:1;
  const beta=variance>0?mu/variance:null;
  const alpha=beta!=null?mu*beta:null;
  const weight=weights[i]??null;
  const estimate=result.values[i]/scale;
  const posterior=beta!=null?(events+alpha!)/(base+beta):mu;
  const details: [string, number | null][]=[
    ['Events · O',events],['Base · P',base],['Crude rate · O / P',raw*per],
    ['Reference rate · μ = ∑O / ∑P',mu*per],
    ['Expected events · μP',expected],['Relative risk · O / (μP)',expected>0?events/expected:null]
  ];
  if(eb)details.push(
    ['Weighted variation · ∑Pᵢ(rᵢ − μ)² / ∑Pᵢ',dispersion*per**2],
    ['Sampling correction · μ / mean(P)',correction*per**2],
    ['Between-area variance · σ² = max(0, variation − correction)',variance*per**2],
    ['Poisson sampling variance · μ / P',mu/base*per**2],
    ['Weight on the crude rate · σ² / (σ² + μ / P)',weight],
    ['Prior shape · α = μ² / σ²',alpha],['Prior rate · β = μ / σ²',beta],
    ['Posterior shape · α + O',alpha!=null?alpha+events:null],
    ['Posterior rate · β + P',beta!=null?beta+base:null],
    ['Posterior mean · (O + α) / (P + β)',posterior*per],
    ['Posterior variance · (O + α) / (P + β)²',beta!=null?posterior/(base+beta)*per**2:0],
    ['Mapped rate · w × crude + (1 − w) × μ',estimate*per]
  );
  const fmt=(v: number | null)=>Number.isFinite(v)?String(+v!.toPrecision(7)):'—';
  function extreme(direction: number){
    let at=0;
    for(let j=1;j<y.length;j++)if(direction*y[j]>direction*y[at])at=j;
    return at;
  }
  return <details data-rate32="" style={{marginBlock:8}}>
    <summary style={{cursor:'pointer'}}>{t(eb?'How smoothing changes a rate':risk?'Observed and expected events':'From totals to rates')}</summary>
    <div className="abar">
      {([[-1,'Smallest base'],[1,'Largest base'],[0,'Highest rate']] as const).map(([order,title])=>
        <button type="button" data-rate32-pick={order} key={order} onClick={e=>{
          const slot=order===0?result.values.reduce((a: number,v: number,j: number)=>v>result.values[a]?j:a,0):extreme(order);
          onSelect?.([slot],mode(e));
        }}>{t(title)}</button>)}
    </div>
    <p>{t(selected.size?'Selected':'First record')} · {data.keys[i]}{selected.size>1?' ('+t('first of {n}').replace('{n}',String(selected.size))+')':''}
      {eb&&' · '+t('rates per 100,000, variances in squared units')}</p>
    {eb&&variance>0&&<p data-bayes64="">
      <strong>{t('Bayes’ rule')}</strong> · {t('Posterior ∝ likelihood × prior')}<br/>
      O | π ∼ Poisson(Pπ) · π ∼ Gamma(α, β) → π | O ∼ Gamma(α + O, β + P).
      {' '}{t('Here β is the rate parameter. Shape and rate use the original counts.')}
    </p>}
    <table style={{width:'100%',textAlign:'right',fontVariantNumeric:'tabular-nums'}}
      data-rate32-slot={i} data-rate32-values={JSON.stringify({events,base,raw,expected,mu,variance,weight,estimate,posterior,...(eb?{dispersion,correction,alpha,beta}:{})})}>
      <tbody>{details.map(([label,value])=><tr key={label}>
        <td style={{textAlign:'left',padding:'4px 6px'}}>{t(label)}</td><td>{fmt(value)}</td>
      </tr>)}</tbody>
    </table>
    {eb&&<small>{t(variance>0?'Smaller bases have higher sampling variance, so the pooled rate receives more weight.':
      'The estimated between-area variance is zero. Every area receives the pooled rate.')}</small>}
  </details>;
}
