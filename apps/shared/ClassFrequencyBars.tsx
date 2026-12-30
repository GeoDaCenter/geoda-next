import React,{useMemo} from 'react';
import {useBrush} from './Brush.tsx';

type ClassFrequencyBarsStyle = {
  legend: ClassFrequencyBarsLegendItem[];
  classes: number[];
};

type ClassFrequencyBarsLinks = {
  onSelect: (slots: number[], mode: string) => void;
};

type ClassFrequencyBarsLegendItem = {
  color: string;
  label: string;
  count: number;
};

type ClassFrequencyBarsBarItem = ClassBar & {
  slots: number[];
  x: number;
  w: number;
  y: number;
  count: number;
  h: number;
  color: string;
};

type ClassFrequencyBarsFilterItem = {
  slots: number[];
};

type ClassBar = {
  slots: number[];
  label: string;
  count: number;
};


// Equal intervals use the same bins as the independent histogram. For
// unequal intervals label this as a chart of category frequencies instead.
export function ClassBars({title,style,method,links,selected,keys,inspect}: {
  title: string;
  style: ClassFrequencyBarsStyle;
  method: string | null | undefined;
  links: ClassFrequencyBarsLinks;
  selected: Set<number>;
  keys: string[];
  inspect: (value: string | null) => void;
}){
  const {classes,legend}=style;
  const bars=useMemo(()=>{
    const dx=532/legend.length;
    const scale=366/Math.max(...legend.map((l: ClassFrequencyBarsLegendItem)=>l.count),1);
    const slots=legend.map(():number[]=>[]);
    classes.forEach((c: number,i: number)=>slots[c].push(i));
    return legend.map(({label,color,count}: { label: string; color: string; count: number },i: number)=>({
      label,color,count,slots:slots[i],x:65+i*dx,w:dx-2,h:count*scale,y:428-count*scale
    }));
  },[style]);
  const hits=([x1,y1,x2,y2]: number[])=>bars.filter((b: ClassFrequencyBarsBarItem)=>b.x+b.w>=x1&&b.x<=x2&&428>=y1&&b.y<=y2).flatMap((b: ClassFrequencyBarsFilterItem)=>b.slots);
  const {bind,overlay}=useBrush(bars,hits,links,(_: unknown,index?: string)=>bars[Number(index)]?.slots||[]);
  const max=Math.max(...bars.map((b: ClassFrequencyBarsBarItem)=>b.count));
  const histogram=method==='geoequal';
  const headline=histogram?'Histogram':'Class frequencies';
  const key=(e: Pick<MouseEvent, 'shiftKey' | 'altKey' | 'ctrlKey' | 'metaKey'>)=>e.shiftKey?'add':e.altKey?'subtract':e.metaKey||e.ctrlKey?'toggle':'replace';
  const caption=(b: ClassBar)=>b.slots.length?b.label+' · '+b.count+' records':'Empty category';
  return <svg data-bars73="" viewBox="0 0 620 500" aria-label={headline+' · '+title} {...bind}>
    <text x="65" y="25" fontSize="17" fill="#496478">{headline} · {keys.length} records</text>
    {[0,1,2,3,4].map(v=>{
      const val=Math.round(max*v/4);
      const y=428-val*366/(max||1);
      return <g key={v} stroke="#dce6ec">
        <line x1="60" x2="598" y1={y} y2={y}/>
        <text x="52" y={y+6} fontSize="16" textAnchor="end" stroke="none" fill="#526b80">{val}</text>
      </g>
    })}
    {bars.map((b: ClassFrequencyBarsBarItem,i: number)=>{
      const n=b.slots.reduce((sum: number,s: number)=>sum+Number(selected.has(s)),0);
      const h=n*b.h/(b.count||1);
      return <g key={i} data-bar73={i} data-n={b.count} data-hits={n} role="button"
          tabIndex={b.count?0:-1} aria-label={caption(b)+' · '+n+' selected'}
          onKeyDown={e=>{
            if((e.key==='Enter'||e.key===' ')&&b.count){e.preventDefault();links.onSelect(b.slots,key(e))}
          }}
          onPointerEnter={()=>inspect(caption(b))} onPointerLeave={()=>inspect(null)}>
        <title>{caption(b)}</title>
        <rect data-slot={i} x={b.x} y={b.y} width={b.w} height={b.h} fill={b.color}/>
        <g pointerEvents="none">
          <rect x={b.x} width={b.w} height={h} y={428-h} fill="#ff6818"/>
          <text textAnchor="middle" x={b.x+b.w/2} y={b.y-8} fill="#17354d" fontSize="17">{n?n+'/'+b.count:b.count}</text>
          <text textAnchor="middle" x={b.x+b.w/2} y="455" fill="#536b7e" fontSize="17">{i+1}</text>
        </g>
      </g>;
    })}
    <text x="324" y="488" textAnchor="middle" fill="#17354d" fontSize="18">{title} · {histogram?'Interval':'Category'}</text>
    {overlay}
  </svg>;
}
