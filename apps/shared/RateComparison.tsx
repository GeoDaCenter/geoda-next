import type {SelectionMode, SelectSlots} from './types.ts';
import React,{useMemo} from 'react';
import {RateReferenceBand,ReferenceRate,rateReferenceHeading} from './RateReference.tsx';
import {compareRateMaps,type RateMap} from './rate-comparison.ts';
import {rateTools} from './rateCalculations.ts';
import {usePlotText} from './locale.tsx';

type RateComparisonResult = PairMap & {
  groups: {label: string; slots: number[]}[];
  values: number[];
  weightsName: string;
};

type PairMap = RateMap & {
  map: {legend: {label: string; color: string}[]};
};


export function RateComparisonControls({weightNames=[],kind,source,choose,current,busy,reset,compare}: {
  weightNames?: string[];
  kind: string;
  source: string;
  choose: (name: string) => void;
  current: string;
  busy: boolean;
  reset: () => Promise<void>;
  compare: boolean;
}){
  const t=usePlotText();
  return <>
    <label style={{display:'inline-flex',alignItems:'center',gap:6,margin:0}}>{t('Compare with')}
      <select data-source124="" value={source} disabled={busy} onChange={e=>choose(e.target.value)} style={{width:168,margin:0}}>
        <option value="rate">{t('Raw Rate')}</option>
        <option value="eb">{t('Empirical Bayes')}</option>
        <optgroup label={t(rateTools[kind])}>
          {current&&<option value="queen">{t('Queen · first order')}</option>}
          {weightNames.filter(n=>n!==current).map(n=><option key={n} value={'weights:'+n}>{n}</option>)}
        </optgroup>
      </select>
    </label>
    <button type="button" data-compare124="" disabled={busy} aria-pressed={compare} onClick={reset}>
      {t(compare?'End Comparison':'Compare Maps')}
    </button>
  </>;
}

export function RateComparison({raw,kind,source,result,classification,selected,onSelect,mode,children,label}: {
  raw: RateComparisonResult;
  kind: string;
  source: string;
  result: RateComparisonResult;
  classification: string;
  selected: Set<number>;
  onSelect: SelectSlots;
  mode: SelectionMode;
  children: React.ComponentProps<typeof ReferenceRate>['children'];
  label: (label: string) => string;
}){
  const {changes,transitions,correlation,different}=useMemo(()=>compareRateMaps(raw,result),[raw,result]);
  const t=usePlotText(),heading=rateReferenceHeading(classification,t);
  const queen=t('Queen · first order');
  const left=source==='rate'||source==='eb'?t(rateTools[source]):source==='queen'?queen:source.slice(8);
  const right=result.weightsName||queen;
  const box=['box15','box30'].includes(classification);
  const names=['Lower outlier','Q1','Q2','Q3','Q4','Upper outlier'];
  const band=(m: PairMap,k: number)=>box?t(names[k]):label(m.map.legend[k].label);
  const added=box?transitions.filter(t=>t.to===5).flatMap(t=>t.slots):[];
  return <div data-pair124="" data-source={source}>
    <div className="match64">
      <strong data-correlation124={correlation??''}>r = {correlation==null?'—':correlation.toFixed(3)}</strong>
      <small>{t(classification?.startsWith('custom:')?'Shared breaks':'Independent breaks')} · {t('{n} different rates').replace('{n}',String(different.length))}</small>
      <button type="button" data-changes124={changes.length} disabled={!changes.length}
        onClick={e=>onSelect?.(changes,mode(e))}>{t('Changed class')} · {changes.length}</button>
      {box&&<button type="button" data-upper124={added.length} disabled={!added.length}
        onClick={e=>onSelect?.(added,mode(e))}>{t('New upper outliers')} · {added.length}</button>}
    </div>
    <div className="pair64">
      <ReferenceRate method={['rate','eb'].includes(source)?source:kind} title={left+' · '+heading} raw={raw} spatial>{children}</ReferenceRate>
      <section data-side124="1" aria-label={right}>
        <h3>{right} <small>· {heading}</small></h3>
        <div className="rate-pane">
          <RateReferenceBand {...{result,selected,onSelect,mode,label}}/>
          {children}
        </div>
      </section>
    </div>
    {!!transitions.length&&<details data-transitions124="" style={{marginTop:8}}>
      <summary style={{cursor:'pointer'}}>{t('Changes from {left} to {right}').replace('{left}',()=>left).replace('{right}',()=>right)}</summary>
      <div className="abar">
        {transitions.map(({from,to,slots})=><button type="button" key={from+'-'+to}
          data-shift124={from+'-'+to} data-n={slots.length}
          aria-pressed={slots.every((i: number)=>selected.has(i))} onClick={e=>onSelect?.(slots,mode(e))}>
          {band(raw,from)} → {band(result,to)} · {slots.length}
        </button>)}
      </div>
    </details>}
    <p>{t('Spatial rate smoothing uses neighbor membership. For a distance-weighted rate, calculate separate spatial lags of the event and base variables, then divide them in Table → Calculator.')}</p>
  </div>;
}
