import React,{useState} from 'react';
import {inspectCuts119} from './bounds119.mjs';

export function FurtherCuts119({data,result:r,options:o,onSelect,onEdge}){
  const [report,show]=useState(null),[index,move]=useState(0),[error,fail]=useState('');
  if(!o||r.n>512||r.k>=r.n||!(o.bound>0||o.minSize>1))return null;
  const cur=report?.cuts[index];
  function inspect(){
    fail('');
    if(report){show(null);move(0);onEdge(null);return}
    try{
      const next=inspectCuts119(r,o,data.columns[o.boundField]);
      show(next);onEdge(next.cuts[0].edge);
    }catch(e){fail(e.message)}
  }
  return <section>
    <button type="button" data-inspect119="" aria-expanded={Boolean(cur)} onClick={inspect}>
      {cur?'Hide remaining cuts':'Check remaining cuts'}
    </button>
    {error&&<p role="alert">{error}</p>}
    {cur&&<section data-cuts119={report.eligible} data-blocked={report.blocked} data-edge={cur.edge.join(',')}>
      <p><strong>{report.eligible} eligible · {report.blocked} blocked</strong>
        {' '}in the current forest. {report.eligible===0?'Every further split would violate a minimum. A different tree or earlier cut could change this.':
        'Inspect the minimums before the algorithm chooses a cut by its reduction in within SS.'}</p>
      <label>Tree edge · highest minimum coverage first
        <select data-edge119="" value={index} onChange={e=>{
          const i=Number(e.target.value);move(i);onEdge(report.cuts[i].edge);
        }}>{report.cuts.map(({edge,valid,group},i)=><option key={i} value={i}>
          {valid?'Eligible':'Blocked'} · C{group} · {edge.map(slot=>data.keys[slot]).join(' ↔ ')}
        </option>)}</select>
      </label>
      <table>
        <thead><tr><th>Select</th><th>Rows ≥ {o.minSize}</th>
          {o.bound>0&&<th>{o.boundField} ≥ {Number(o.bound).toLocaleString()}</th>}
          <th>Still needed</th></tr></thead>
        <tbody>{cur.children.map(({slots,size,sum,short,deficit},i)=><tr key={i} data-count={size}
          data-sum={sum} data-short={short} data-deficit={deficit}>
          <td><button type="button" data-child119={i} onClick={()=>onSelect(slots,'replace')}>Side {i+1}</button></td>
          <td>{size}</td>{o.bound>0&&<td>{sum.toLocaleString()}</td>}
          <td>{[short>0&&short+' rows',deficit>0&&deficit.toLocaleString()+' '+o.boundField].filter(Boolean).join(', ')||'None'}</td>
        </tr>)}</tbody>
      </table>
      <button type="button" data-link119="" onClick={()=>onSelect(cur.edge,'replace')}>Select edge endpoints</button>
      <small>Coverage is the smallest ratio of either side’s size or total to its required minimum. Select a side to preview the split.</small>
    </section>}
  </section>;
}
