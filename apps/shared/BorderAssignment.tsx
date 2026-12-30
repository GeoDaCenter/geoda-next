import type {SelectSlots, SelectionMode} from './types.ts';
import React,{useState} from 'react';
import {Regions} from './Advanced.tsx';

export type BorderAssignmentResult = {
  groups: number[][];
  borders: {conflicts: BorderAssignmentConflictItem[]; seeds: number[][]};
  values: number[];
};

type BorderOptions = {
  minPts: number;
};

type BorderAssignmentConflictItem = {
  contacts: [number, number, number][];
  reverse: number;
  slot: number;
};

type BorderAssignmentAlteredItem = {
  slot: number;
};

type BorderAssignmentAccessibleItem = {
  slot: number;
};


export function BorderAssignment({result:r,data,o,colorForCluster,mode,selected,onSelect,...link}: {
  result: BorderAssignmentResult;
  data: React.ComponentProps<typeof Regions>['data'];
  o: BorderOptions;
  colorForCluster: (i: number) => string;
  mode: SelectionMode;
  selected: Set<number>;
  onSelect: SelectSlots;
  [attribute: string]: unknown;
}){
  const {seeds,conflicts}=r.borders;
  const [reverse,flip]=useState(false);
  const [focus,view]=useState(()=>Math.max(1,r.groups.length));
  const altered=conflicts.filter((c: BorderAssignmentConflictItem)=>c.reverse!==r.values[c.slot]);
  const values=r.values.slice();
  if(reverse)for(const c of conflicts)values[c.slot]=c.reverse;
  const slots=values.flatMap((g: number,i: number)=>g===focus?[i]:[]);
  const accessible=conflicts.filter((c: BorderAssignmentConflictItem)=>c.contacts.some(([g]: number[])=>g===focus)&&values[c.slot]!==focus);
  const [first,last,core]=seeds[focus-1]||[];
  const seed=reverse?last:first;
  const select=(ids: number[])=>(e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>)=>onSelect(ids,mode(e));
  if(!seeds.length)return null;
  return <details className="d30-panel" data-border-audit="">
    <summary>Border points and search order · {conflicts.length} shared · {altered.length} change in reverse</summary>
    <p>Min Points includes the focal observation. A core can expand a cluster. A border point joins the first
      cluster that reaches it and cannot expand the search. Display IDs here follow the original core groups in both orders.</p>
    <div className="d30-choices">
      <button data-search-order="source" aria-pressed={!reverse} onClick={()=>flip(false)}>Source order</button>
      <button data-search-order="reverse" aria-pressed={reverse} onClick={()=>flip(true)}>Reverse order</button>
      <button disabled={!conflicts.length} data-all-shared="" onClick={select(conflicts.map((c: BorderAssignmentConflictItem)=>c.slot))}>Select shared</button>
      <button disabled={!altered.length} data-all-changed="" onClick={select(altered.map((c: BorderAssignmentAlteredItem)=>c.slot))}>Select changed</button>
    </div>
    <div className="d30-maps">
      <section><h3>{reverse?'Reverse':'Source'} order · preview</h3>
        <Regions pointColors={values.map(colorForCluster)} {...{data,values,mode,selected,onSelect,...link}}/>
      </section>
      <div>
        <label>Core group <select data-focus-component="" value={focus} onChange={e=>view(+e.target.value)}>
          {seeds.map((_: unknown,k: number)=><option key={k} value={k+1}>C{k+1}</option>)}</select></label>
        <p data-first-core={seed} data-num-core={core}>First core ID {data.keys[seed]} · {core} core · {slots.length-core} border</p>
        <div className="d30-choices">
          <button data-audit-members={slots.length} onClick={select(slots)}>Members ({slots.length})</button>
          <button data-already-assigned={accessible.length} disabled={!accessible.length} onClick={select(accessible.map((c: BorderAssignmentAccessibleItem)=>c.slot))}>Reached earlier ({accessible.length})</button>
        </div>
        {slots.length<o.minPts&&<p>Only {slots.length} members remain. The density threshold of {o.minPts} applies to the neighborhood before assignment.</p>}
        <p>This preview leaves the fitted solution and Save Results unchanged.</p>
      </div>
    </div>
    {conflicts.length>0&&<div style={{maxHeight:220,overflow:'auto'}}><table>
      <thead><tr><th>Border ID</th><th>Source</th><th>Reverse</th><th>Nearest core in each group · distance</th></tr></thead>
      <tbody>{conflicts.map(({slot,contacts,reverse:other}: { slot: number; contacts: [number,number,number][]; reverse: number })=>
        <tr key={slot} data-ambiguous={slot} style={{background:selected.has(slot)?'#ffe6d2':'white'}}>
          <th><button onClick={select([slot])}>{data.keys[slot]}</button></th>
          <td>C{r.values[slot]}</td><td>C{other}</td>
          <td><div className="d30-choices">
            {contacts.map(([g,j,d]: [number, number, number])=><button key={g} data-contact={g} data-distance={d} title="Select this border and core"
              aria-pressed={g===values[slot]} onClick={select([slot,j])}>C{g} · ID {data.keys[j]} · {d.toFixed(3)}</button>)}
          </div></td>
        </tr>
      )}</tbody>
    </table></div>}
  </details>;
}
