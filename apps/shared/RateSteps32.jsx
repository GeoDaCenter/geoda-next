import React from 'react';

// The posterior uses the rate parameterization of Gamma(α, β).
export function RateSteps32({data,kind,fields,result,onSelect,selected,mode}){
  if(!['rate','risk','eb'].includes(kind))return null;
  const {reference:mu,variance,weights,scale}=result.rate;
  const [x,y]=fields.map(f=>data.columns[f]);
  const i=selected.values().next().value??0;
  const events=x[i],base=y[i],expected=mu*base;
  const raw=events/base;
  const eb=kind==='eb',risk=kind==='risk';
  const per=eb?100000:1;
  const beta=variance>0?mu/variance:null;
  const alpha=beta!=null?mu*beta:null;
  const weight=weights[i]??null;
  const estimate=result.values[i]/scale;
  const posterior=beta!=null?(events+alpha)/(base+beta):mu;
  const details=[
    ['Events · O',events],['Base · P',base],['Crude rate · O / P',raw*per],
    ['Reference rate · μ = ∑O / ∑P',mu*per],
    ['Expected events · μP',expected],['Relative risk · O / (μP)',expected>0?events/expected:null]
  ];
  if(eb)details.push(
    ['Poisson sampling variance · μ / P',mu/base*per**2],
    ['Between-area variance · σ²',variance*per**2],
    ['Weight on the crude rate · σ² / (σ² + μ / P)',weight],
    ['Prior shape · α = μ² / σ²',alpha],['Prior rate · β = μ / σ²',beta],
    ['Posterior mean · (O + α) / (P + β)',posterior*per],
    ['Posterior variance · (O + α) / (P + β)²',beta!=null?posterior/(base+beta)*per**2:0],
    ['Mapped rate · w × crude + (1 − w) × μ',estimate*per]
  );
  const fmt=v=>Number.isFinite(v)?String(+v.toPrecision(7)):'—';
  function extreme(direction){
    let at=0;
    for(let j=1;j<y.length;j++)if(direction*y[j]>direction*y[at])at=j;
    return at;
  }
  return <details data-rate32="" style={{marginBlock:8}}>
    <summary style={{cursor:'pointer'}}>{eb?'How smoothing changes a rate':risk?'Observed and expected events':'From totals to rates'}</summary>
    <div className="abar">
      {[[-1,'Smallest base'],[1,'Largest base'],[0,'Highest rate']].map(([order,title])=>
        <button type="button" data-rate32-pick={order} key={order} onClick={e=>{
          const slot=order===0?result.values.reduce((a,v,j)=>v>result.values[a]?j:a,0):extreme(order);
          onSelect([slot],mode(e));
        }}>{title}</button>)}
    </div>
    <p>{selected.size?'Selected':'First record'} · {data.keys[i]}{selected.size>1?' (first of '+selected.size+')':''}
      {eb&&' · rates per 100,000, variances in squared units'}</p>
    <table style={{width:'100%',textAlign:'right',fontVariantNumeric:'tabular-nums'}}
      data-rate32-slot={i} data-rate32-values={JSON.stringify({events,base,raw,expected,mu,variance,weight,estimate,posterior})}>
      <tbody>{details.map(([label,value])=><tr key={label}>
        <td style={{textAlign:'left',padding:'4px 6px'}}>{label}</td><td>{fmt(value)}</td>
      </tr>)}</tbody>
    </table>
    {eb&&<small>{variance>0?'Smaller bases have higher sampling variance, so the pooled rate receives more weight.':
      'The estimated between-area variance is zero. Every area receives the pooled rate.'}</small>}
  </details>;
}
