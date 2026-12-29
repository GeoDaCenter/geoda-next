import {errorMessage} from './errorMessage.ts';
import type {StudyData, SelectSlots} from './types.ts';
import {usePlotText} from './locale.tsx';
import React,{useState} from 'react';
import {inspectCuts119} from './bounds119.mjs';

type FurtherCuts119Result = {
  n: number;
  k: number;
};

type FurtherCuts119Options = {
  bound: number;
  minSize: number;
  boundField: string;
};

type FurtherCuts119Report = {
  cuts: {
    edge: number[];
    valid: boolean;
    group: number;
    children: {slots: number[]; size: number; sum: number; short: number; deficit: number}[];
  }[];
  eligible: number;
  blocked: number;
};


export function FurtherCuts119({data,result:r,options:o,onSelect,onEdge}: {
  data: StudyData;
  result: FurtherCuts119Result;
  options: FurtherCuts119Options;
  onSelect: SelectSlots;
  onEdge: (value: number[] | null) => void;
}){
  const t=usePlotText();
  const [report,show]=useState<FurtherCuts119Report | null>(null),[index,move]=useState(0),[error,fail]=useState('');
  if(!o||r.n>512||r.k>=r.n||!(o.bound>0||o.minSize>1))return null;
  const cur=report?.cuts[index];
  function inspect(){
    fail('');
    if(report){show(null);move(0);onEdge(null);return}
    try{
      const next=inspectCuts119(r,o,data.columns[o.boundField]);
      show(next);onEdge(next.cuts[0].edge);
    }catch(e){fail(errorMessage(e))}
  }
  return <section>
    <button type="button" data-inspect119="" aria-expanded={Boolean(cur)} onClick={inspect}>
      {t(cur?'Hide remaining cuts':'Check remaining cuts')}
    </button>
    {error&&<p role="alert">{error}</p>}
    {cur&&<section data-cuts119={report.eligible} data-blocked={report.blocked} data-edge={cur.edge.join(',')}>
      <p><strong>{report.eligible} {t('eligible')} · {report.blocked} {t('blocked')}</strong>
        {' '}{t(report.eligible===0?'Every further split would violate a minimum. A different tree or earlier cut could change this.':
        'Inspect the minimums before the algorithm chooses a cut by its reduction in within SS.')}</p>
      <label>{t('Tree edge · highest minimum coverage first')}
        <select data-edge119="" value={index} onChange={e=>{
          const i=Number(e.target.value);move(i);onEdge(report.cuts[i].edge);
        }}>{report.cuts.map(({edge,valid,group}: { edge: number[]; valid: boolean; group: number },i: number)=><option key={i} value={i}>
          {t(valid?'Eligible':'Blocked')} · C{group} · {edge.map(slot=>data.keys[slot]).join(' ↔ ')}
        </option>)}</select>
      </label>
      <table>
        <thead><tr><th>{t('Select')}</th><th>{t('Rows')} ≥ {o.minSize}</th>
          {o.bound>0&&<th>{o.boundField} ≥ {Number(o.bound).toLocaleString()}</th>}
          <th>{t('Still needed')}</th></tr></thead>
        <tbody>{cur.children.map(({slots,size,sum,short,deficit}: { slots: number[]; size: number; sum: number; short: number; deficit: number },i: number)=><tr key={i} data-count={size}
          data-sum={sum} data-short={short} data-deficit={deficit}>
          <td><button type="button" data-child119={i} onClick={()=>onSelect(slots,'replace')}>{t('Side')} {i+1}</button></td>
          <td>{size}</td>{o.bound>0&&<td>{sum.toLocaleString()}</td>}
          <td>{[short>0&&short+' '+t('rows'),deficit>0&&deficit.toLocaleString()+' '+o.boundField].filter(Boolean).join(', ')||t('None')}</td>
        </tr>)}</tbody>
      </table>
      <button type="button" data-link119="" onClick={()=>onSelect(cur.edge,'replace')}>{t('Select edge endpoints')}</button>
      <small>{t('Coverage is the smallest ratio of either side’s size or total to its required minimum. Select a side to preview the split.')}</small>
    </section>}
  </section>;
}
