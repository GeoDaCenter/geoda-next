import {errorMessage} from './errorMessage.ts';
import type {SelectSlots, StudyData, RunModel} from './types.ts';
import React,{useState} from 'react';
import {Regions,swatch,optionsForRun} from './Advanced.tsx';

type EnclavePlan = {
  labels: number[];
  regions: EnclaveAssignmentRegionItem[];
  valid: boolean;
  affected: number;
  within: number;
};
type EnclaveAssignmentResult = {
  plans: EnclavePlan[];
  base: EnclavePlan;
  forced: number[];
  changing: number[];
  free: number[];
  best: number | null;
};

type EnclaveAssignmentRegionItem = {
  lower: number;
  reason: string;
};


function exercise(data: StudyData,azExample: boolean,values: number[]){
  if(!azExample||!data.columns.county_id)return values;
  const cores=[[6,2,11],[8],[3,14,7],[12,4,10]];
  return data.columns.county_id.map((v)=>1+cores.findIndex(group=>group.includes(v)));
}

// The worksheet owns a proposal. Neither editing nor comparing candidates
// replaces the optimizer's result or the active linked selection.
export function EnclaveAssignment({data,fields,params,run,result,azExample,...map}: {
  data: React.ComponentProps<typeof Regions>['data'];
  fields: string[];
  selected: Set<number>;
  mode: import('./types.ts').SelectionMode;
  params:Record<string,string|number>;
  run: RunModel;
  result:{values:number[]};
  azExample: boolean;
  onSelect: SelectSlots; [attribute: string]: unknown;
}){
  const start=()=>exercise(data,azExample,result.values);
  const [core,setCore]=useState(start);
  const [r,show]=useState<EnclaveAssignmentResult | null>(null),[pos,pick]=useState(-1);
  const [field,name]=useState('CLinit'),[busy,wait]=useState(false),[error,fail]=useState('');
  const plan=pos<0?r?.base:r!.plans[pos];
  const labels=plan?.labels||core;
  const ids=(slots: number[])=>slots.map((i)=>data.keys[i]).join(', ');
  const slots=(region: number)=>labels.flatMap((v: string | number,i: number)=>v===region?[i]:[]);
  function edit(next:number[]){setCore(next);show(null);pick(-1);fail('');}
  async function submit(save: boolean){
    wait(true);fail('');
    try{
      if(save){
        if(pos>=0&&plan!.valid)await run({model:'save_mds',keys:data.keys,fields:[{field:field.trim(),values:plan!.labels}]});
      }else{
        const next=await run({model:'cluster_tool',method:'maxp',x:fields,
          options:{...optionsForRun(params),enclaveCore:core}});
        pick(-1);show(next as EnclaveAssignmentResult);
      }
    }catch(e){fail(errorMessage(e));}
    finally{wait(false);}
  }
  return <details className="region-audit" data-enclave-exercise="">
    <summary>Assign enclaves · compare feasible initial regions</summary>
    <p>{azExample?'Figure 11.25 starts with four regions. ':''}Choose 0 for unassigned areas. Each region needs a label from 1 through p.
      Compare up to 128 combinations under the current settings. The Max-p solution above stays unchanged.</p>
    <div style={{display:'flex',flexWrap:'wrap',gap:6}}>
      {core.map((v: number,i: number)=><label key={i} style={{borderLeft:'4px solid '+(v?swatch(v-1):'#bbc4cc'),paddingLeft:5}}>
        {data.keys[i]} <select style={{width:56}} aria-label={'Region for '+data.keys[i]} data-core-id={data.keys[i]}
         disabled={busy} value={v} onChange={e=>edit(core.map((x: number,j: number)=>j===i?+e.target.value:x))}>
          {core.map((_: unknown,j: number)=><option key={j} value={j}>{j}</option>)}</select></label>)}
    </div>
    <div className="abar">
      <button type="button" disabled={busy} onClick={()=>edit(start())}>Reset cores</button>
      <button type="button" data-assign-enclaves="" disabled={busy} onClick={()=>submit(false)}>Compare assignments</button>
    </div>
    {error&&<p role="alert">{error}</p>}
    {r&&<section data-enclave-plans={r.plans.length} data-best={r.best??-1} data-free={ids(r.free)} data-forced={ids(r.forced)}>
      {r.forced.length>0&&<p>Only one neighboring region · {r.forced.map((i: number)=>data.keys[i]+' → R'+r.base.labels[i]).join(', ')}</p>}
      <p>Compare the sum of squared deviations for {r.changing.map((r: number)=>'R'+r).join(' + ')||'no varying regions'} and all regions.
        The starting sums omit unassigned observations.</p>
      {r.free.length>0&&<button type="button" data-show-free="" onClick={()=>map.onSelect(r.free,'replace')}>Select unassigned · {ids(r.free)}</button>}
      <div style={{overflow:'auto',maxHeight:225}}>
        <table><thead><tr><th>Plan</th>{r.free.map((i: number)=><th key={i}>ID {data.keys[i]}</th>)}
          <th>Affected SS</th><th>All SS</th><th>Checks</th></tr></thead>
          <tbody>{[r.base,...r.plans].map((item,j)=><tr key={j} style={{background:j===pos+1?'#d9f1f2':''}}
            data-plan={j-1} data-affected={item.affected} data-all={item.within} data-valid={item.valid}>
            <td><button type="button" aria-pressed={pos===j-1} onClick={()=>pick(j-1)}>{j?j===r.best!+1&&r.best!==null?'Best · '+j:j:'Start'}</button></td>
            {r.free.map((i: number)=><td key={i}>{item.labels[i]?'R'+item.labels[i]:'—'}</td>)}
            <td>{item.affected.toFixed(4)}</td><td>{item.within.toFixed(4)}</td>
            <td>{j===0?'Initial':item.valid?'Feasible':item.regions.flatMap((g: EnclaveAssignmentRegionItem,k: number)=>g.reason?['R'+(k+1)+' · '+g.reason]:[]).join(', ')}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <section data-current-plan={pos} data-assigned={labels.join(',')}>
        <Regions {...{data,values:labels,...map}}/>
        <p>Check each region against {params.boundField} ≥ {Number(params.bound).toLocaleString('en-US')}.</p>
        <div className="abar">{plan!.regions.map((g: EnclaveAssignmentRegionItem,i: number)=><button type="button" key={i} data-target={i+1} data-sum={g.lower}
          title={ids(slots(i+1))} onClick={()=>map.onSelect(slots(i+1),'replace')}
          style={{borderLeft:'5px solid '+swatch(i)}}>R{i+1} · {g.lower.toLocaleString('en-US')} {g.reason}</button>)}</div>
        {azExample&&params.boundField==='PO90'&&<p>Check the input table against Fig. 11.25. County 10 has 77,658 residents. The printed 120,739 belongs to county 7.</p>}
        {r.best===null&&<p>No feasible plan. Edit the core labels or try different bounds.</p>}
        <div className="abar">
          <label>Initial Regions <input value={field} onChange={e=>name(e.target.value)}/></label>
          <button type="button" data-save-plan="" disabled={busy||pos<0||!plan!.valid||!field.trim()} onClick={()=>submit(true)}>Save to Table</button>
        </div>
        <p>In Clusters → AZP, set the number of regions to {plan!.regions.length} and choose the saved field under Initial Regions.</p>
      </section>
    </section>}
  </details>;
}
