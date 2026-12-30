import type {RegionData} from './SpatialClustering.tsx';
import type {AdvancedMapStyle} from './Advanced.tsx';
import type {LegacyRecord, SelectSlots} from './types.ts';
import React,{useState} from 'react';
import {usePlotText} from './locale.tsx';
import {Regions} from './Advanced.tsx';
import {clusterSwatch as swatch} from './clusterViews.ts';

export type SpatialRepairResult = {
  spatial: {
    moves: {
      components: number[];
      withinSS: number;
      slots: number[];
      targets: SpatialRepairTargetItem[];
      to: number;
      from: number;
      choice: number;
    }[];
    before: {values: number[]; metrics: {components: number[]; withinSS: number; totalSS: number}};
  };
  groups: {slots: number[]}[];
};

type SpatialRepairState = {
  withinSS: number;
};

type SpatialRepairItem = {
  slots: number[];
  from: number;
  to: number;
};

type SpatialRepairTargetItem = {
  slots: number[];
  group: number;
};


const mode=(e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>)=>e.shiftKey?'add':e.metaKey||e.ctrlKey?'toggle':'replace';
const sum=(values: number[])=>values.reduce((s,x)=>s+x,0);
export function SpatialRepair({result:r,data,onSelect,onPreview,onCancel,selected,preview,previewStep,style}: {
  result: SpatialRepairResult;
  data: RegionData;
  onSelect?: SelectSlots;
  onPreview?: SelectSlots;
  onCancel?: () => void;
  selected: Set<number>;
  preview: number;
  previewStep: (value: number) => void;
  style: LegacyRecord;
}){
  const t=usePlotText();
  const {before:start,moves}=r.spatial;
  const [index,pick]=useState(0);
  if(!moves.length)return <p>{t('All original clusters are connected. No moves are needed.')}</p>;
  const m=moves[index],prev=index?moves[index-1]:start.metrics;
  const before=start.values.slice();
  for(let i=0;i<index;i++)for(const slot of moves[i].slots)before[slot]=moves[i].to;
  const after=before.slice();
  for(const slot of m.slots)after[slot]=m.to;
  const total=start.metrics.totalSS;
  const ratio=(state: SpatialRepairState)=>1-state.withinSS/total;
  const select=(slots: number[])=>onSelect?.(slots,'replace');
  const steps=moves.map((item,i)=>({item,i}));
  const related=steps.filter(({item}: { item: SpatialRepairItem })=>item.from===m.from);
  const affected=m.slots.filter((i: number)=>start.values[i]!==m.from);
  const initial=start.values.flatMap((g: number,i: number)=>g===m.from?[i]:[]);
  return <section data-repair-step={index+1} data-repair-length={moves.length} data-repair-from={m.from} data-repair-to={m.to}>
    <h3>{t('Make Spatial')} · {t('component moves')}</h3>
    <p>{t('Small disconnected parts join their largest adjoining part. A part can grow before it moves again. Ties use a fixed order that can differ from GeoDa.')}</p>
    <div className="top21">
      <button type="button" data-previous-move="" disabled={!index} onClick={()=>pick(index-1)}>{t('Previous')}</button>
      <label>{t('Move')} <select data-move111="" value={index+1} onChange={e=>pick(+e.target.value-1)}>
        {steps.map(({item,i}: { item: SpatialRepairItem; i: number })=><option key={i} value={i+1}>{i+1} · C{item.from} → C{item.to} ({item.slots.length})</option>)}
      </select></label>
      <button type="button" data-next-move="" disabled={index===moves.length-1} onClick={()=>pick(index+1)}>{t('Next')}</button>
      <button type="button" data-final-move="" onClick={()=>pick(moves.length-1)}>{t('Last')}</button>
    </div>
    <div className="top21">
      {['Before','After','Final partition'].map((title,i)=><button type="button" key={i} data-preview-step={i}
        aria-pressed={preview===i} onClick={()=>previewStep(i)}>{t(title)}</button>)}
    </div>
    {[prev,m].map((state,i)=>{
      const values=i?after:before,counts=r.groups.map(()=>0);
      for(const id of values)counts[id-1]++;
      return <div key={i} hidden={preview!==i} data-tree123={t(i?'After':'Before')+' · '+(index+1)} data-counts={counts.join()}
        data-move-map={i} data-ratio={ratio(state)} data-parts={sum(state.components)}>
        <strong>{t('Connected parts')} · {sum(state.components)}　BSS/TSS {ratio(state).toFixed(5)}</strong>
        <Regions pointColors={values.map((v: number)=>swatch(v-1))} mapStyle={style as AdvancedMapStyle} {...{data,onSelect,onPreview,onCancel,mode,selected,values}}/>
      </div>
    })}
    {m.from===m.to&&<p className="note21">{t('Both parts already belong to the same cluster. Labels do not change.')}</p>}
    <div className="top21">
      <button type="button" data-move-slots={m.slots.length} onClick={()=>select(m.slots)}>{t('Moving part')} · {m.slots.length}</button>
      <button type="button" data-start111={initial.length} onClick={()=>select(initial)}>{t('Original')} C{m.from} · {initial.length}</button>
      {affected.length>0&&<button type="button" data-arrivals111={affected.length} onClick={()=>select(affected)}>{t('Joined earlier')} · {affected.length}</button>}
    </div>
    <p>{t('Select a neighboring part to inspect the destination.')}</p>
    <div className="top21">
      {m.targets.map((target: SpatialRepairTargetItem,i: number)=><button type="button" key={i} data-destination={i} data-size={target.slots.length}
        aria-pressed={i===m.choice} onClick={()=>select(target.slots)}
        style={{borderLeft:'5px solid '+swatch(target.group-1),fontWeight:m.choice===i?700:400}}>
        {m.choice===i?t('Chosen')+' · ':''}C{target.group} ({target.slots.length})</button>)}
    </div>
    <div className="top21" style={{maxHeight:92,overflow:'auto',marginTop:10}}>
      <strong>{t('All moves from')} C{m.from}</strong>
      {related.map(({i,item}: { i: number; item: SpatialRepairItem })=><button type="button" key={i} data-related={i+1} disabled={i===index} onClick={()=>pick(i)}>
        {i+1} → C{item.to}</button>)}
    </div>
    <p>{t('The final partition and its save controls follow below.')}</p>
  </section>;
}
