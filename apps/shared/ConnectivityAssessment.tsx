import type {SelectSlots} from './types.ts';
import React from 'react';
import {usePlotText} from './locale.tsx';

type ConnectivityAssessmentTraceItem = {
  connected: boolean;
  applied: number;
  components: number;
  weight: number;
};

export type ConnectivityAssessmentResult = {
  assessment: {
    entries: Record<
      string,
      {
        audit: {
          fragments: ConnectivityAssessmentFragmentItem[];
          spatialRatio: number;
          links: number;
          joins: number;
        };
        metrics: {sizes: number[]; betweenRatio: number};
      }
    >;
    chosen: string;
    skipped: {method: string; reason: string}[];
    isolates: number[];
  };
  spatial: {trace: ConnectivityAssessmentTraceItem[]; mode: string; autoWeightStop: number};
};

type ConnectivityAssessmentTrial = {
  metrics: {betweenRatio: number};
};

type ConnectivityAssessmentRow = {
  lo: number;
  hi: number;
  weight: number;
  applied: number;
  components: number;
  connected: boolean;
};

type ConnectivityAssessmentFragmentItem = {
  parts: number[][];
  id: string;
};


export function connectivityInterval(trace: ConnectivityAssessmentTraceItem[]){
  let lo=0,hi=1;
  return trace.map((row: ConnectivityAssessmentTraceItem)=>{
    const step={lo,hi,...row};
    if(row.connected)hi=row.weight;
    else lo=row.weight;
    return step;
  });
}
const standard={attributes:'Attributes only',schc:'SCHC · Ward',skater:'SKATER',redcap:'REDCAP · Ward'};
export function connectivityCaption(id: string){
  return standard[id as keyof typeof standard]||'XY '+(+id.slice(1)/100).toFixed(2);
}
const key=(percent: number)=>'w'+Math.round(percent*100);

export function ConnectivityAssessment({result,view,change,onSelect}: {
  result: ConnectivityAssessmentResult;
  view: string;
  change: (name: string) => void;
  onSelect: SelectSlots;
}){
  const t=usePlotText();
  const {assessment:a,spatial:s}=result;
  const order=['attributes',...Object.keys(a.entries).filter(k=>k.startsWith('w')).sort((x,y)=>+x.slice(1)- +y.slice(1)),
    ...['schc','skater','redcap'].filter(k=>a.entries[k])];
  const current=a.entries[view];
  const select=(slots: number[])=>onSelect(slots,'replace');
  const applied=Number(a.chosen.slice(1))/100;
  const ratio=(trial: ConnectivityAssessmentTrial)=>trial.metrics.betweenRatio;
  const eligible=order.filter(id=>id.startsWith('w')&&!a.entries[id].audit.fragments.length)
    .sort((x,y)=>ratio(a.entries[y])-ratio(a.entries[x]));
  const step=(row: ConnectivityAssessmentRow,i: number)=>{
    const id=key(row.applied),snap=a.entries[id];
    return <tr key={i}>
      <th>{i+1}</th><td>{row.lo.toFixed(6)}</td><td>{row.hi.toFixed(6)}</td><td>{row.weight.toFixed(6)}</td>
      <td><button type="button" data-weight-step={i+1} onClick={()=>change(id)} aria-pressed={view===id}>{row.applied.toFixed(2)}</button></td>
      <td>{row.components}</td><td>{t(row.connected?'Decrease weight':'Increase weight')}</td>
      <td>{ratio(snap).toFixed(6)}</td>
    </tr>;
  };
  return <section data-assessment={view}>
    {s.mode==='auto'&&<details>
      <summary>{t('Bisection')} · {s.trace.length} {t('trials')}</summary>
      <p>{t('Start with [0, 1]. Test each midpoint using the whole percentage on the slider. Click a weight to inspect its map.')}</p>
      <div style={{overflow:'auto',maxHeight:260}}><table>
        <thead><tr>{['Step','Lower','Upper','Test','Slider','Connected components','Next','BSS / TSS'].map(k=><th key={k}>{t(k)}</th>)}</tr></thead>
        <tbody>{connectivityInterval(s.trace).map(step)}</tbody>
      </table></div>
      <p>{t('Stop when the interval width reaches {stop} or the midpoint leaves 1–99%. If no midpoint succeeds, check 100%.').replace('{stop}',String(s.autoWeightStop))}</p>
    </details>}
    <h3>{t('Assess fit and contiguity')}</h3>
    <p>{t('Compare methods using the same variables and weights graph. Each fit uses only the variables shown. The join ratio is the fraction of neighboring pairs in the same cluster. Choose a row to change the map and the result to save.')}</p>
    <div style={{overflowX:'auto'}}><table>
      <thead><tr>{['Solution','K','Attribute fit','XY fit','Join ratio','Split groups','Singletons'].map(k=><th key={k}>{t(k)}</th>)}</tr></thead>
      <tbody>{order.map(id=>{
        const {audit,metrics:m}=a.entries[id];
        const pct=100*(audit.links?audit.joins/audit.links:0);
        return <tr key={id} data-evaluation={id} style={id===view?{background:'rgba(48,168,154,.18)'}:{}}>
          <th><button type="button" data-review={id} aria-pressed={id===view} onClick={()=>change(id)}>
            {t(connectivityCaption(id))}{id===a.chosen?' · '+t('Run'):''}</button></th>
          <td>{m.sizes.length}</td><td>{m.betweenRatio.toFixed(6)}</td><td>{audit.spatialRatio.toFixed(6)}</td>
          <td title={audit.joins+' / '+audit.links} style={{background:'linear-gradient(90deg,rgba(56,156,192,.24) '+pct+'%, transparent '+pct+'%)'}}>
            {audit.links?(audit.joins/audit.links).toFixed(4):'—'}</td>
          <td>{audit.fragments.length}</td><td>{m.sizes.filter((n: number)=>n===1).length}</td>
        </tr>;
      })}</tbody>
    </table></div>
    <small>{t('A split group has more than one connected component.')}</small>
    {a.skipped.map(({method,reason}: { method: string; reason: string })=><p className="note21" key={method}>{t(connectivityCaption(method))} · {t(reason)}</p>)}
    {a.isolates.length>0&&<button type="button" onClick={()=>select(a.isolates)}>{t('Select isolated observations')} ({a.isolates.length})</button>}
    {eligible.length>0&&<p>{t('Best attribute fit among the contiguous XY results shown')} · {connectivityCaption(eligible[0])}<br/>
      {t('Only a subset of weights was tested, including two slider positions on each side of {applied}. Other weights may fit better.').replace('{applied}',applied.toFixed(2))}</p>}
    <div className="top21">
      <strong data-review-label="">{t('Map')} · {t(connectivityCaption(view))}</strong>
      {view!==a.chosen&&<button type="button" onClick={()=>change(a.chosen)}>{t('Return to run')}</button>}
    </div>
    {current.audit.fragments.length>0&&<details open>
      <summary>{t('Inspect disconnected clusters')}</summary>
      <p>{t('Choose a component to highlight only its members.')}</p>
      {current.audit.fragments.map((g: ConnectivityAssessmentFragmentItem)=><div key={g.id} className="top21">
        <b>{t('Cluster')} {g.id}</b>
        {g.parts.map((slots: number[],j: number)=><button type="button" key={j} data-fragment={g.id+'-'+j} onClick={()=>select(slots)}>
          {t('Part')} {j+1} · {slots.length}</button>)}
      </div>)}
    </details>}
  </section>;
}
