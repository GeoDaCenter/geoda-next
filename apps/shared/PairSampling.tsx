import type {LegacyRecord, StudyData} from './types.ts';
import React,{useState,useRef} from 'react';

import {usePlotText} from './locale.tsx';

type SamplingOptions = {
  sampling: string;
  fixed: boolean;
  seed: number;
};

export type PairSamplingResult = {
  pairs: number[][];
  draws: {seed: number; requested: number; legacy: number; selfPairs: number; sampleMaximum: number};
  evaluated: number;
  total: number;
  count: number;
  units: string;
};

type PairSamplingLinked = {
  onSelect: (slots: number[], mode: string) => void;
};

const labels={
  euclidean:'Euclidean · √Σ(Δz)²',
  cityblock:'Manhattan · Σ|Δz|',
  rootL1:'GeoDa legacy · √Σ|Δz|'
};

export function PairSamplingOptions({o,edit,scatter,number,pick,check}: {
  o: SamplingOptions;
  edit: (value: LegacyRecord) => void;
  scatter: boolean;
  number: (name: string, label: string, index: number, value: number) => React.ReactNode;
  pick: (name: string, label: string, value: Record<string,string>) => React.ReactNode;
  check: (name: string, value: boolean, callback: (value: boolean) => void) => React.ReactNode;
}){
  const t=usePlotText();
  const [changing,set]=useState(false),line=useRef<HTMLDivElement>(null);
  const legacy=!scatter&&o.sampling==='legacy';
  return <>
    {!scatter&&pick('sampling','Draw method',{distinct:'Distinct unordered pairs',legacy:'Original GeoDa · with replacement'})}
    {number('size','Sample size',1,scatter?200000:1000000)}
    {check('Use Specified Seed',o.fixed,v=>{set(false);edit({fixed:v})})}
    {o.fixed&&<div className="seed80" ref={line}>
      {changing?number('seed','Seed',0,4294967295):<span>{t('Seed')} {o.seed}</span>}
      <button type="button" onClick={()=>{
        if(!changing||line.current?.querySelector<HTMLFormElement>('[aria-label="Seed"]')?.reportValidity())set(!changing);
      }}>{t(changing?'Done':'Change')}</button>
    </div>}
    <small>{t(legacy?'Original GeoDa may repeat a pair or draw a site with itself. Its index rule excludes the last record.':
      'Draw distinct pairs before the cutoff. If the requested size exceeds the number of pairs, all pairs are used.')}</small>
  </>
}
export function PairSamplingReport({r}: { r: PairSamplingResult }){
  const t=usePlotText();
  const {seed,requested,legacy,selfPairs,sampleMaximum}=r.draws;
  const num=(n: number)=>n.toLocaleString('en-US');
  return <div className="pair-readout" data-draws80={JSON.stringify({...r.draws,evaluated:r.evaluated})}>
    <b>{t(legacy?'Original GeoDa':'Distinct pairs')}</b> · {t('Seed')} {seed} · {num(requested)} {t('requested')} · {num(r.evaluated)} {t('drawn')}
    {legacy?' · '+num(selfPairs)+' '+t('self-pairs'):' · '+num(r.total)+' '+t('possible')}
    {sampleMaximum?' · '+t('limit based on the sample'):''}
  </div>
}
export function SampledPairDetails({r,fields,metric,linked,data}: {
  r: PairSamplingResult;
  fields: string[];
  metric: string;
  linked: PairSamplingLinked;
  data: StudyData;
}){
  const t=usePlotText();
  const [index,move]=useState(0),[value,change]=useState('1');
  const [a,b,d,v]=r.pairs[index];
  function jump(next: string){
    change(next);
    if(Number.isInteger(+next)&&+next>=1&&+next<=r.count)move(+next-1);
  }
  return <details className="pair-details80">
    <summary>{t('Inspect pairs')} · {t(labels[metric as keyof typeof labels])}</summary>
    <div className="pair-range">
      <label>{t('Pair by distance')}
        <input type="number" min="1" max={r.count} value={value} aria-label="Pair by distance"
          onChange={e=>jump(e.target.value)} onBlur={()=>change(String(index+1))}/>
      </label>
      <button type="button" aria-label={t('Previous pair')} disabled={!index} onClick={()=>jump(String(index))}>←</button>
      <button type="button" aria-label={t('Next pair')} disabled={index+1===r.count} onClick={()=>jump(String(index+2))}>→</button>
      <button id="link-pair80" onClick={e=>linked.onSelect([a,b],e.shiftKey?'add':'replace')}>{t('Select both')}</button>
    </div>
    <table><thead><tr><th>ID</th>{fields.map(f=><th key={f}>{f}</th>)}</tr></thead>
      <tbody>{[a,b].map(i=><tr key={i}><th>{data.keys[i]}</th>{fields.map(f=><td key={f}>{data.columns[f][i]}</td>)}</tr>)}</tbody>
    </table>
    <p data-pair80={JSON.stringify([a,b,d,v])}>{t('Geographic distance')} {d.toFixed(4)} {t(r.units)} · {t('Standardized attribute distance')} <b>{v.toFixed(6)}</b></p>
  </details>
}
