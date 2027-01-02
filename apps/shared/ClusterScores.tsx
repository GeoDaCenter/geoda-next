import type {SelectSlots, SelectionMode} from './types.ts';
import {usePlotText} from './locale.tsx';
import React, {useEffect, useRef, useState} from 'react';

export type ClusterScoresHierarchy = {
  membership: number[];
  outlier: number[];
  scoreBreaks: Record<string, number[]>;
};

type ClusterScoresScore = {
  bins: {max: number; slots: number[]; color: string}[];
  name: string;
  values: number[];
};


const palettes={
  membership:['#e2f4ef','#b4e3d8','#6ec8c4','#319ba7','#146887','#103a60'],
  outlier:['#ffedcd','#fbd398','#f8a965','#ea6b46','#bf3542','#7c2040'],
};
const labels={membership:'Membership probability',outlier:'GLOSH outlier score'};

export function scoreMap(hierarchy: ClusterScoresHierarchy,layer?: string){
  if(layer!=="outlier" && layer!=="membership")return null;
  const cuts=hierarchy?.scoreBreaks?.[layer];
  if(!cuts)return null;
  const values=hierarchy[layer],steps=palettes[layer];
  const bins=[...cuts,Math.max(...values)].map((max,i)=>({
    slots:[] as number[],max,color:steps[cuts.length?Math.round(5*i/cuts.length):3],
  }));
  const colors=values.map((v: number,slot: number)=>{
    const bin=bins.find(b=>v<=b.max) ?? bins[bins.length - 1];
    bin.slots.push(slot);
    return bin.color;
  });
  return {colors,values,bins,name:labels[layer]};
}

export function ScoreLegend({score,selected,onSelect,mode}: {
  score: ClusterScoresScore;
  selected: Set<number>;
  onSelect: SelectSlots;
  mode: SelectionMode;
}){
  const t=usePlotText();
  const {bins,name,values}=score;
  const min=Math.min(...values);
  const fmt=(v: number)=>Number(v.toPrecision(5));
  return <section className="d30-panel" data-scores78="">
    <strong>{t(name)}</strong> · {t('Natural Breaks')} · {bins.length} {t(bins.length===1?'class':'classes')}
    <div className="d30-choices">
      {bins.map(({slots,max,color}: { slots: number[]; max: number; color: string },i: number)=>{
        const lo=i?bins[i-1].max:min;
        const count=slots.reduce((n,j)=>n+Number(selected.has(j)),0);
        return <button key={i} data-score78={i} data-limit={max} data-n={slots.length} data-hits={count}
          title={(i?'(':'[')+lo+', '+max+'] · '+count+' of '+slots.length+' selected'}
          aria-pressed={count===slots.length} onClick={e=>onSelect(slots,mode(e))}>
          <i style={{background:color}}/>{max===lo?fmt(max):(i?'(':'[')+fmt(lo)+', '+fmt(max)+']'}
          {' '}({count?count+' / ':''}{slots.length})</button>;
      })}
    </div>
    <small>{t('Select an interval to locate its points in the map and tree. Noise is included.')}</small>
  </section>;
}

// Preserve the point under the pointer, even when the SVG is letterboxed.
// Register a non-passive listener so scrolling magnifies only this view.
export function ZoomTree({width,children,hasSelection,onClear}: { width: number; children: React.ReactNode; hasSelection: boolean; onClear: () => void }){
  const t=usePlotText();
  const ref=useRef<SVGSVGElement>(null);
  const [view,set]=useState({z:1,x:0,y:0});
  const zoom=(ratio: number,at?: DOMPoint)=>set(old=>{
    const z=Math.min(16,Math.max(1,old.z*ratio));
    const anchor=(span: number,key: "x" | "y")=>{
      const p=at?at[key]:old[key as keyof typeof old]+span/(2*old.z);
      return Math.max(0,Math.min(span-span/z,p-(p-old[key as keyof typeof old])*old.z/z));
    };
    return {z,x:anchor(width,'x'),y:anchor(240,'y')};
  });
  useEffect(()=>{
    const svg=ref.current!;
    const wheel=(e: WheelEvent)=>{
      const m=svg.getScreenCTM();
      if(!m||!e.deltaY||e.ctrlKey||e.metaKey)return;
      const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());
      e.preventDefault();
      zoom(e.deltaY<0?1.25:0.8,p);
    };
    svg.addEventListener('wheel',wheel,{passive:false});
    return ()=>svg.removeEventListener('wheel',wheel);
  },[width]);
  const reset=()=>set({z:1,x:0,y:0});
  return <>
    <div className="d30-choices" data-zoom78={view.z}>
      <button aria-label="Zoom out" disabled={view.z===1} onClick={()=>zoom(.8)}>−</button>
      <button aria-label="Reset zoom" onClick={reset}>{Math.round(view.z*100)}% · {t('Reset')}</button>
      <button aria-label="Zoom in" disabled={view.z===16} onClick={()=>zoom(1.25)}>+</button>
      <button data-clear-tree="" disabled={!hasSelection} onClick={onClear}>{t('Clear Selection')}</button>
      <small>{t('Scroll over a branch to zoom in or out around the pointer.')}</small>
    </div>
    <svg data-condensed="" ref={ref} aria-label={t('Condensed Tree')}
      onClick={e=>{if(hasSelection&&e.target===e.currentTarget)onClear()}}
      style={{aspectRatio:width+'/240'}}
      viewBox={[view.x,view.y,width/view.z,240/view.z].join(' ')} onDoubleClick={reset}>{children}</svg>
  </>;
}
