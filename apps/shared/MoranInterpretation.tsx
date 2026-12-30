import type {SelectSlots, SelectionMode} from './types.ts';
import React from 'react';
import {usePlotText} from './locale.tsx';

type MoranInterpretationResult = {
  fields: string[];
  full: {n: number; i: number};
  name: string;
};

type MoranInterpretationRandom = {
  p: number;
  expected: number;
  z: number;
  permutations: number;
  seed: number;
};

type MoranSummary = MoranInterpretationRandom & {
  n: number;
  i: number;
  field: string;
  weights: string;
  permutations: number;
  seed: number;
};

type MoranInterpretationBoundary = {
  links: number[];
  endpoints: number[][];
  isolated: number[][];
};


const fmt=(x: number)=>Number.isFinite(x)?String(+x.toPrecision(6)):'—';

function conclusion({i,p,expected,z,permutations}: { i: number; p: number; expected: number; z: number; permutations: number },alpha: number){
  if(!Number.isFinite(z))return ['undefined','The simulations have no spread. A standardized comparison is unavailable.'];
  if(1/(permutations+1)>alpha)return ['resolution','Increase the number of permutations to test at this significance level.'];
  if(p>alpha||i===expected)return ['inconclusive','Insufficient evidence to reject spatial randomness at this level.'];
  return i>expected?['positive','Positive spatial autocorrelation. Similar values tend to occur near one another.']:
    ['negative','Negative spatial autocorrelation. Dissimilar values tend to occur near one another.'];
}

export function MoranInterpretation({result,random,alpha,level,kept,update}: {
  result: MoranInterpretationResult;
  random: MoranInterpretationRandom;
  alpha: number;
  level: (index: number) => void;
  kept:MoranSummary[];
  update:(value:MoranSummary[]) => void;
}){
  const t=usePlotText();
  const {p,expected,z,permutations,seed}=random;
  const record={field:result.fields[0],weights:result.name||'Queen · first order',n:result.full.n,
    i:result.full.i,p,expected,z,permutations,seed};
  const id=(v: MoranSummary)=>JSON.stringify([v.field,v.weights,v.permutations,v.seed]);
  const previous=kept.findIndex(v=>id(v)===id(record));
  const [decision,message]=conclusion(record,alpha);
  return <section className="interpret72">
    <style>{`
      .interpret72{font-size:12px;color:#304e65}
      .interpret72 p{line-height:1.4;margin:6px 0}
      .interpret72 .compare72{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:8px}
      .interpret72 table{width:100%;border-spacing:0;font:inherit;text-align:right;white-space:nowrap}
      .interpret72 td,.interpret72 th{border-bottom:1px solid #d5e5ec;padding:5px 4px}
      .interpret72 th:first-child,.interpret72 td:first-child{text-align:left}
      .interpret72 th{color:#466981}
      .interpret72 tbody tr[data-active=true]{background:#e3f5f2}
      .interpret72 td button{min-height:18px;padding:0 5px}
    `}</style>
    <div className="compare72">
      <label>{t('Significance level')}
        <select id="mor-level" value={alpha} onChange={e=>level(+e.target.value)}>
          {[.05,.01,.001,.0001,.00001].map(a=><option key={a}>{a}</option>)}
        </select>
      </label>
      <button id="mor-keep" type="button" disabled={previous>=0} onClick={()=>update([...kept,record])}>
        {t(previous<0?'Keep for Comparison':'Kept for Comparison')}
      </button>
      {!!kept.length&&<button type="button" onClick={()=>update([])}>{t('Clear comparison')}</button>}
    </div>
    <p role="status" data-decision72={decision}><strong>I {record.i>expected?'>':record.i<expected?'<':'='} E[I]</strong> · {t(message)}</p>
    {!!kept.length&&<>
      <div style={{overflowX:'auto'}}>
        <table aria-label={t('Global Moran comparison')}>
          <thead><tr>{['Variable','Weights','n','I','z','Pseudo p','Runs','Seed',''].map(k=><th key={k}>{t(k)}</th>)}</tr></thead>
          <tbody>{kept.map((item,i)=><tr key={id(item)} data-kept72={i} data-active={previous===i}>
            <td>{item.field}</td><td>{item.weights==='@rook'?t('Rook · first order'):item.weights==='Queen · first order'?t(item.weights):item.weights}</td><td>{item.n}</td>
            <td>{fmt(item.i)}</td><td>{fmt(item.z)}</td><td>{fmt(item.p)}</td>
            <td>{item.permutations}</td><td>{item.seed}</td>
            <td><button type="button" aria-label={t('Forget')+' '+item.field+' '+item.weights} onClick={()=>update(kept.filter(v=>v!==item))}>×</button></td>
          </tr>)}</tbody>
        </table>
      </div>
      <p>{t('Compare I directly only for the same weights and observations. Across weights, compare the permutation z-scores. These global results do not locate clusters or establish a cause.')}</p>
    </>}
  </section>;
}

export function MoranBoundary({boundary,dynamic,onSelect,mode}: {
  boundary: MoranInterpretationBoundary;
  dynamic:boolean;
  onSelect: SelectSlots;
  mode: SelectionMode;
}){
  const t=usePlotText();
  const {links,endpoints,isolated}=boundary;
  const cut=links[0]+links[1];
  return <div className="xp-row" data-cross72={cut} style={{background:'#f3f8fb',fontSize:12}}>
    <span>{t(dynamic?'Removed {n} directed links across the selection.':'Retained {n} directed links across the selection.').replace('{n}',String(cut))}</span>
    <span>{t(dynamic?'Each lag uses neighbors in the same group.':'Slopes use the original lags, including neighbors across the boundary.')}</span>
    {['Selected','Unselected'].map((label,j)=>
      <button type="button" data-boundary72={j} key={label} disabled={!endpoints[j].length}
        title={t(j?'Select unselected observations with neighbors in the other group':'Select selected observations with neighbors in the other group')}
        onClick={e=>onSelect(endpoints[j],mode(e))}>
        {t(j?'Unselected edge':'Selected edge')} · {endpoints[j].length}
      </button>)}
    {dynamic&&isolated.some((side:number[])=>side.length>0)&&
      <button type="button" onClick={e=>onSelect(isolated.flat(),mode(e))}>{t('No within-group neighbors')} · {isolated.flat().length}</button>}
  </div>
}
