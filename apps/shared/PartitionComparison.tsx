import type {ClusterId} from './partition-matching.ts';
import type {StudyGeometry} from './types.ts';
import {errorMessage} from './errorMessage.ts';
import type {StudyData, SelectSlots, RunModel} from './types.ts';
import {usePlotText} from './locale.tsx';
import React,{useState} from 'react';
import {examplePair,partitionPair} from './partition-matching.ts';

type PartitionComparisonResult = import('./ClusterValidation.tsx').ClusterValidationResult;

type PartitionComparisonData = StudyData & {
  geometry: StudyGeometry[];
};

type PartitionComparisonPart = {
  ids: ClusterId[];
  values: number[];
};


const fixed=(x: number)=>x.toFixed(4);

export function PartitionComparisonMatrix({result,labels,current,choose}: {
  result: PartitionComparisonResult;
  labels: string[];
  current: number[];
  choose: (slots: number[]) => void;
}){
  const t=usePlotText();
  const parts=[result.origin,result.target,...result.matrix!.additional];
  const [measure,pick]=useState<'ari'|'nid'>('ari');
  const ari=measure==='ari';
  return <section>
    <div className="top21">
      <strong>{t('Compare solutions')}</strong>
      {(['ari','nid'] as const).map(key=><button type="button" key={key} data-index={key} aria-pressed={measure===key}
        onClick={()=>pick(key)}>{key.toUpperCase()}</button>)}
      <span>{ari?'Higher ARI':'Lower NID'} indicates closer agreement.</span>
    </div>
    <p>{t('Select a value to compare the two solutions.')}</p>
    <div style={{overflowX:'auto'}}>
      <table className="matrix22">
        <thead><tr><th>{t('Indicator')}</th><th>K</th><th>BSS / TSS</th><th>{t('Joins / neighbors')}</th>
          {labels.slice(1).map((name,i)=><th key={name} title={name}>{i+2}</th>)}</tr></thead>
        <tbody>{labels.map((name,i)=><tr key={name}>
          <th>{i+1} · {name}</th><td>{parts[i].ids.length}</td>
          <td>{parts[i].fit?fixed(parts[i].fit.betweenRatio):'—'}</td><td>{fixed(parts[i].ratio)}</td>
          {labels.map((_,j)=>{
            if(!j)return null;
            if(i>=j)return <td key={j}/>;
            const value=partitionPair(result,i,j).comparison[measure];
            const color=Math.max(0,ari?value:1-value);
            return <td key={j} style={{background:'rgba(0,137,142,'+color*.42+')'}}>
              <button type="button" style={{background:'transparent'}} data-compare={i+'-'+j}
                data-agreement={value} aria-pressed={current[0]===i&&current[1]===j}
                title={name+' × '+labels[j]} onClick={()=>choose([i,j])}>{value.toFixed(3)}</button></td>;
          })}
        </tr>)}</tbody>
      </table>
    </div>
  </section>;
}

const meanings={n11:'Same in both',n01:'Same only in origin',n10:'Same only in target',n00:'Different in both'};
export function PairAgreementCounts({r,data,focus,onSelect}: {
  r: PartitionComparisonResult;
  data: PartitionComparisonData;
  focus: number;
  onSelect: SelectSlots;
}){
  const [sample,set]=useState<number[] | null>(null);
  const c=r.comparison;
  if(!c.pairs)return null;
  const {n11,n01,n10,n00}=c.pairs;
  const ids=(slots: number[])=>slots.map((i)=>data.keys[i]).join(' and ');
  const assignments=(part: PartitionComparisonPart,slots: number[])=>slots.map((i)=>part.ids[part.values[i]-1]).join(' and ');
  function show(kind: string){
    const slots=examplePair(r,kind,focus);
    set(slots);
    onSelect(slots,'replace');
  }
  return <details data-derive="">
    <summary>Classic measures · inspect the {n11+n01+n10+n00} observation pairs</summary>
    <p>Click a count to link one example across the maps. The contrast starts in the active origin group when possible.</p>
    <div className="legend22">{Object.entries(meanings).map(([key,label])=>
      <button key={key} type="button" data-pair={key} data-pairs={c.pairs[key]} disabled={!c.pairs[key]}
        onClick={()=>show(key)}>{key.toUpperCase()} · {label} ({c.pairs[key]})</button>)}</div>
    {sample&&<p data-pair-ids={sample.join(',')}>IDs {ids(sample)} · Origin labels {assignments(r.origin,sample)} · Target labels {assignments(r.target,sample)}</p>}
    <p>Pairs together in origin = {n11+n01}, target = {n11+n10}. Expected together by chance = {fixed(c.expected)}.</p>
    <p>ARI = (observed − expected) / (average − expected) = ({n11} − {fixed(c.expected)}) / ({(n11+n01/2+n10/2)} − {fixed(c.expected)}) = {fixed(c.ari)}.</p>
    <p>NID = 1 − mutual information / larger entropy = 1 − {fixed(c.mi)} / max({c.entropy.map(fixed).join(', ')}) = {fixed(c.nid)}.</p>
    <small>Compare spatial cohesion, fit and membership separately. Agreement alone does not establish a spatial process.</small>
  </details>;
}

export function SavePartitionMatch({data,run,values,matchIds}: {
  data: PartitionComparisonData;
  run: RunModel;
  values: (ClusterId|null)[];
  matchIds?: ClusterId[];
}){
  const t=usePlotText();
  const [field,edit]=useState('CL_COM'),[busy,wait]=useState(false),[error,fail]=useState('');
  async function save(show: boolean){
    wait(true);fail('');
    try{
      await run({model:'save_mds',keys:data.keys,fields:[{field:field.trim(),values}],
        ...(show?{resultView:{kind:'clusterMap',method:'match22',field:field.trim(),matchIds}}:{})});
    }catch(e){fail(errorMessage(e))}
    finally{wait(false)}
  }
  return <section>
    <div className="top21">
      <label>{t('Save Common Cluster in Field')}<input data-match-field="" value={field} onChange={e=>edit(e.target.value)}/></label>
      <button type="button" data-match-save="" disabled={busy||!field.trim()} onClick={()=>save(false)}>{t('Save match')}</button>
      {matchIds&&data.geometry?.some(Boolean)&&<button type="button" data-match-publish="" disabled={busy||!field.trim()}
        onClick={()=>save(true)}>{t('Save / Show Map')}</button>}
      <span>{t('Target indicator IDs are saved. Unmatched rows remain empty.')}</span>
    </div>
    {error&&<p role="alert">{error}</p>}
  </section>;
}
