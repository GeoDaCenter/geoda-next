import type {SelectSlots} from './types.ts';
import {usePlotText} from './locale.tsx';
import React,{useState} from 'react';
import {LinkageFormula55} from './LinkageComparison.tsx';

type MergeRound = {
  costs: number[][];
  pair: number[];
  available: boolean[][];
  groups: number[][];
};
type CutRound = {
  edge: number;
  reduction: number;
  candidates: {
    edge: number;
    a: number[];
    b: number[];
    sa: number;
    sb: number;
    reduction: number;
    eligible: boolean;
  }[];
};
export type TreeStepsResult = {
  steps: {merges: MergeRound[]; fields: string[]; transformed: number[][]; adjacency: number[][]};
  edges: number[][];
  trace: CutRound[];
  options: {linkage: string};
};

const number=(x: number)=>x.toFixed(4);
const style=`
.steps33{background:white;border:1px solid #c9dae6;border-radius:8px;margin:12px 0;padding:12px}
.steps33 .scroll33{max-height:315px;overflow:auto;margin-top:10px}
.steps33 thead th{position:sticky;top:0;z-index:1}
.steps33 tbody th{position:sticky;left:0}
.steps33 td button{padding:2px 5px;border:0}
.steps33 td button:focus-visible{outline:2px solid #003e42}
.steps33 button[data-adjacent=false]{color:#67798c}
.steps33 button[data-adjacent=true]{background:#e6f5f3;color:#006962;font-weight:600}
.steps33 tr[data-picked=true] td,.steps33 button[data-picked=true]{background:#ffe1bd;color:#893f00}
.steps33 [data-minimum=true]{box-shadow:inset 0 -3px #e79b29}
.steps33 .top21{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.steps33 .edge33{border:1px solid #dfb078;background:#fff2df}
.steps33 .top21 label{display:flex;align-items:center;gap:7px}
.steps33 .top21 select{width:auto}
.steps33 .plain33{background:#eaf1f6;border:0;padding:2px 4px}
`;
export function TreeSteps({result:r,keys,onSelect}: { result: TreeStepsResult; keys: string[]; onSelect: SelectSlots }){
  const t=usePlotText();
  const {merges,adjacency,transformed,fields}=r.steps;
  const [stage,change]=useState(merges.length?'merge':'cut');
  const [index,go]=useState(0);
  const join=stage==='merge';
  const spatial=!!adjacency;
  const list=join?merges:r.trace;
  const round=merges[index], cut=r.trace?.[index];
  const cost=join&&round?round.costs[round.pair[0]][round.pair[1]]:null;
  const eligible=(i: number,j: number)=>!spatial||round.available[i][j];
  const minimum=(i: number,j: number)=>eligible(i,j)&&Math.abs(round.costs[i][j]-cost!)<=1e-12*Math.max(1,cost!);
  const ties=join&&round?round.costs.reduce((n: number,row: number[],i: number)=>n+row.filter((_: unknown,j)=>j<i&&minimum(i,j)).length,0):0;
  const label=(slots: number[])=>slots.map((i)=>keys[i]).join(', ');
  const select=(slots: number[])=>onSelect(slots,'replace');
  const edge=(id: number)=>r.edges[id].slice(0,2);
  const pair=join?round?.pair.flatMap(i=>round.groups[i]):cut&&edge(cut.edge);
  const side=(slots: number[],id: string)=>(
    <button type="button" data-side={id} onClick={()=>select(slots)} title={label(slots)}>
      {slots.length} · {label(slots)}
    </button>);
  return <section className="steps33" data-tree-steps="" aria-label="Step by step">
    <style>{style}</style>
    <div className="top21">
      <strong>{t("Step by step")}</strong>
      {merges.length>0&&r.trace?.length>0&&<select aria-label="Tree operation" style={{width:'auto'}}
        value={stage} onChange={e=>{change(e.target.value);go(0)}}>
        <option value="merge">{t("Build tree")}</option><option value="cut">{t("Cut tree")}</option>
      </select>}
      {round&&<>
        <button type="button" data-previous-step="" disabled={index===0} onClick={()=>go(index-1)}>{t("Previous")}</button>
        <label>{t("Step")}<select data-step-number="" value={index+1} onChange={e=>go(+e.target.value-1)}>
          {list.map((_: unknown,i: number)=><option key={i}>{i+1}</option>)}
        </select> / {list.length}</label>
        <button type="button" data-next-step="" disabled={index===list.length-1} onClick={()=>go(index+1)}>{t("Next")}</button>
      </>}
    </div>
    <details><summary>{t("Input values after transformation")}{spatial?t(' and spatial neighbors'):''}</summary>
      <div className="scroll33"><table><thead><tr><th>ID</th>{fields.map((c: string)=><th key={c}>{c}</th>)}{spatial&&<th>{t('Neighbors')}</th>}</tr></thead>
        <tbody>{keys.map((key,i)=><tr key={key}><th><button type="button" className="plain33" onClick={()=>select([i])}>{key}</button></th>
          {transformed[i].map((x: number,j: number)=><td key={j}>{number(x)}</td>)}{spatial&&<td>{side(adjacency[i],'neighbors')}</td>}
        </tr>)}</tbody>
      </table></div>
    </details>
    {!list[index]?<p>{t("No split satisfies the constraints.")}</p>:<>
      <p><button type="button" className="edge33" data-step-pick={label(pair)} onClick={()=>select(pair)}>
        {t(join?'Merge':'Cut')} {join?round.pair.map((i: number)=>label(round.groups[i])).join(' + '):pair.map((i: number)=>keys[i]).join(' – ')}
      </button> · {t(join?'Linkage cost':'Reduction in within SS')} <strong data-step-cost={join?round.costs[round.pair[0]][round.pair[1]]:cut.reduction}>
        {number(join?round.costs[round.pair[0]][round.pair[1]]:cut.reduction)}
      </strong>{join&&<span data-tied-pairs={ties}> · {ties===1?t('Unique minimum'):ties+t(' pairs share the minimum')}</span>}</p>
      {join&&!spatial&&<LinkageFormula55 key={index} step={round} next={merges[index+1]} linkage={r.options.linkage} {...{keys,onSelect}}/>}
      <small>{join?(spatial?t('Teal cells are eligible adjacent pairs. '):'')+t('Orange marks the chosen pair. Underlines mark all minima. Select a cell to highlight both groups.'):
        t('The largest eligible decrease determines the cut. Choose a side to highlight its members.')}</small>
      <div className="scroll33">
        {join?<table aria-label="Linkage matrix"><thead><tr><th>ID</th>
          {round.groups.map((slots: number[],i: number)=><th key={i}>{label(slots)}</th>)}
        </tr></thead><tbody>{round.groups.map((slots: number[],i: number)=><tr key={i}>
          <th><button type="button" className="plain33" onClick={()=>select(slots)}>{label(slots)}</button></th>
          {round.groups.map((other: number[],j: number)=><td key={j}>{i===j?'—':
            <button type="button" data-adjacent={eligible(i,j)} data-minimum={minimum(i,j)} data-picked={round.pair.includes(i)&&round.pair.includes(j)}
              title={label(slots)+' × '+label(other)} onClick={()=>select([...slots,...other])}>{number(round.costs[i][j])}</button>}
          </td>)}
        </tr>)}</tbody></table>:<table aria-label="Candidate cuts">
          <thead><tr><th>{t("Edge")}</th><th>{t("Side A")}</th><th>SS(A)</th><th>{t("Side B")}</th><th>SS(B)</th><th>{t("Reduction")}</th></tr></thead>
          <tbody>{cut.candidates.map(({edge:id,a,b,sa,sb,reduction,eligible}: { edge: number; a: number[]; b: number[]; sa: number; sb: number; reduction: number; eligible: boolean })=>
            <tr key={id} data-picked={cut.edge===id} data-eligible={eligible}>
              <th><button type="button" className="plain33" onClick={()=>select(edge(id))}>{edge(id).map((i: number)=>keys[i]).join(' – ')}</button></th>
              <td>{side(a,'A')}</td><td>{number(sa)}</td>
              <td>{side(b,'B')}</td><td>{number(sb)}</td>
              <td>{number(reduction)}{eligible?'':t(' · bound')}</td>
            </tr>)}</tbody>
        </table>}
      </div>
    </>}
  </section>;
}
