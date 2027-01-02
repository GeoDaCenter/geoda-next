import {runModel} from './modelResults.ts';
import type {CanvasImageRef, PlotExport} from './CanvasImage.tsx';
import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord, SelectSlots, RunModel} from './types.ts';
import {defaultPlotAlpha,usePlotAlpha} from './PlotTransparency.tsx';
import {useDark,paper,darkPaper} from './Appearance.tsx';
import {plotNumber,histogramAxes} from './plot-number.ts';
import { arm, advance, inside } from './rectangle.ts';
import {schemes} from './colocation.ts';
import {matrixIntervals,matrixAxis} from './matrix-layout.ts';
import {boxSegments} from './plot-geometry.ts';
import { plotGPU } from './plot-gpu.ts';
import { standardAxes } from './plot-options.ts';
import {arcball} from './arcball.ts';
import {circleBrush} from './statistical-maps.ts';
import { cubeScene,bubbleScene,conditionalScene,swatch,strokeHit } from './multivariate-scenes.ts';
import conditional from './conditional.json';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

type ExploreOpts = ExploreOptions & import('./multivariate-scenes.ts').SceneOptions & {
  distribution: {
    summary: {text?: boolean; n: number};
    scale: ExploreScale;
    bins: {slots: number[]; count: number; label: string; color: string; lo: number; hi: number}[];
  };
  names: string[];
  columns: Record<string, number[]>;
  boxAxis: {ticks: number[]; labels: string[]; minimum: number; maximum: number};
  boxes: ExploreStats[];
  labels: string[];
  result: {
    color: {theme: {field: string}};
    axes: {min: number; max: number; mean: number; sd: number}[];
  };
  scales: {x: ExploreScale; y: ExploreScale; [index: number]: [number, number]};
  axisLabels: string[];
  sharedScale: {limits: number[]; ticks: number[]};
  curve: number[];
  night: boolean;
  t: (label: string) => string;
  axisDigits: number;
  axisFixed: boolean;
  kind: string;
  hinge: number;
  angles: number[];
  facet: string;
  standard: boolean;
  delta: number;
  intervals: number;
  multicolor: boolean;
  point: string;
  markColor: string;
  axes: boolean;
  unique: boolean;
  digits: number;
  displayFixed: boolean;
  showStats: boolean;
  limits: number[];
  fixed: boolean;
  box: ExploreStats;
  axisRange: {start: number; end: number};
  showAxes: boolean;
  origin: number;
  unselectedAlpha: number;
  outlines: boolean;
  highlight: string;
  opacity: number;
};

type ExploreSmooth = {
  request: {model: string; x: string[]; span: number; iterations: number; delta: number};
  values?: (number | null)[];
  error?: string;
};

type ExploreStats = {
  lower: number;
  upper: number;
  q1: number;
  q3: number;
  median: number;
  mean: number;
  min: number;
  max: number;
};
type ExploreScale = {minimum: number; maximum: number; ticks: number[]; labels: string[]};
type HistogramBar = {
  slots: number[];
  x: number;
  y: number;
  w: number;
  h: number;
  index?: number;
  name?: string;
  color?: string;
  preserveColor?: boolean;
};
type BoxMark = {
  center: number;
  width: number;
  top: number;
  bottom: number;
  lower: number;
  upper: number;
  median: number;
  mean?: number;
};
type PlotModel = ReturnType<typeof makeScene>;
type ExploreDriver = {
  gpu?: Awaited<ReturnType<typeof plotGPU>> | null;
  failed?: boolean;
  fallback?(error: unknown): void;
};
type ExploreScene = PlotModel & {
  driver: ExploreDriver;
  dpr: number;
  adjacent?: Set<number>;
  base?: HTMLCanvasElement | null;
  lastDrawn?: number[] | null;
  overlay?: (ctx: CanvasRenderingContext2D, axes: object) => void;
};
type ExploreGesture = ReturnType<typeof arm> & {
  box?: number[];
  rotation: {
    angles: number[];
    roll?: number;
    w: number;
    h: number;
    pan?: number[];
    zoom?: number;
  } | null;
  start: number[];
  current: number[];
  preview?: boolean;
  action: string;
  menu?: boolean;
};

type ExploreOptions = {
  kind: string;
  names: string[];
  columns: Record<string, (number | null)[]>;
  distribution?: {
    bins: {
      slots: number[];
      lo: number;
      hi: number;
      label: string;
      color: string;
      percent: number;
      count: number;
      sdDistance: number;
    }[];
  };
  axisLabels?: string[];
  unselectedAlpha?: number;
  t?: (label: string) => string;
  unique?: boolean;
  digits?: number;
  displayFixed?: boolean;
  paper?: string;
  quality?: number;
  reportBubbles?: ((report: {width: number; height: number; circles: number[][]}) => void) | null;
  shape?: string;
  angles?: number[];
  roll?: number;
  zoom?: number;
  pan?: number[];
  contextMenu?: boolean;
};

type ExploreData = {
  keys: string[];
  columns: Record<string, (number | null)[]>;
  x?: string;
  y?: string;
  name?: string;
};

// GeoDa HingeStats uses medians of halves including the center on odd samples.
export function boxStats(values: (number|null)[], hinge = 1.5) {
  const sorted = values.filter((v):v is number=>Number.isFinite(v)).sort((a: number, b: number) => a - b);
  const n = sorted.length;
  if (!n) return null;
  const at = (i: number) => (sorted[Math.floor(i)] + sorted[Math.ceil(i)]) / 2;
  const offset = (Math.ceil(n / 2) - 1) / 2;
  const q1 = at(offset),
    median = at((n - 1) / 2),
    q3 = at(n - 1 - offset);
  const iqr = q3 - q1;
  return {
    n,
    min: sorted[0],
    q1,
    median,
    q3,
    max: sorted[n - 1],
    iqr,
    lower: q1 - hinge * iqr,
    upper: q3 + hinge * iqr,
  };
}

const titles = {
  box: 'Box Plot',
  HISTOGRAM: 'Histogram',
  timebox: 'Box Plot over Time',
  multibox: 'Box Plot',
  SCATTER: 'Scatter Plot',
  pcp: 'Parallel Coordinate Plot',
  bubble: 'Bubble Chart',
  matrix: 'Scatter Plot Matrix',
  conditional: 'Conditional Plot',
  '3d': '3D Scatter Plot',
  lowess: 'Scatter Plot · LOWESS',
};
const ink = '#183e61',
  muted = '#53728b',
  blue = '#2c74b0',
  teal = '#007d75',
  orange = '#ff6809',
  grid = '#e4edf1';
const finite = Number.isFinite;
const fmt = (x: number|null) =>
  x!==null&&finite(x) ? Number(x.toPrecision(5)).toLocaleString('en-US', { maximumSignificantDigits: 5 }) : '—';
function domain(v: number[]): [number,number] {
  let min = Infinity,
    max = -Infinity;
  for (const a of v)
    if (finite(a)) {
      min = Math.min(min, a);
      max = Math.max(max, a);
    }
  if (!finite(min)) return [0, 1];
  if (min === max) {
    const d = Math.max(1, Math.abs(min) * 0.01);
    return [min - d, min + d];
  }
  return [min, max];
}
const unit = (x: number, [a, b]: number[]) => (x - a) / (b - a);
// A single display list supplies both visible marks and brush targets. Matrix
// duplicates and histogram bins resolve to sets of immutable source slots.
export const timeBoxInset=104; // also used by the aligned statistics columns
export function makeScene(ctx: CanvasRenderingContext2D, W: number, H: number, opts: ExploreOpts) {
  const ink=opts.night?'#dfebf7':'#183e61', muted=opts.night?'#afc5d9':'#53728b';
  const grid=opts.night?'#32475b':'#e4edf1';
  const t=opts.t??((s: string)=>s);
  const tickText=(x: number)=>opts.axisDigits==null?fmt(x):plotNumber(x,opts.axisDigits,opts.axisFixed);
  const { kind, columns, names, hinge, angles, facet, standard, curve, delta } = opts;
  const textHistogram=kind==='HISTOGRAM'&&opts.distribution.summary.text;
  // Text bins already carry their original slots. No fabricated numeric column.
  const vars = textHistogram?[[]]:names.map((k: string) => columns[k]);
  const [a, b, c, d] = vars;
  const ranges = vars.map(domain);
  // A four-variable matrix draws twelve point marks per row. Keep dense
  // geometry in typed arrays, with one exact source slot per mark.
  const boxSeries = kind === 'timebox' || kind === 'multibox';
  const multiplier = kind === 'matrix' ? vars.length * (vars.length - 1) :
    boxSeries ? vars.length : ['pcp','HISTOGRAM'].includes(kind) ? 0 : 1;
  const capacity = a.length * multiplier;
  const points = {
    count: 0,
    x: new Float32Array(capacity),
    y: new Float32Array(capacity),
    slots: new Uint32Array(capacity),
    radius: new Float32Array(capacity),
  };
  const palette: string[] = [],
    colors = new Uint8Array(capacity);
  const boxes: BoxMark[] = [],
    annotations: {text:string; x:number; y:number}[] = [],
    lines: {coords:number[][]; i:number; color:string}[] = [],
    bars: HistogramBar[] = [];
  let smooth: number[][] = [], axes: object | undefined;
  const visible = new Set<number>();
  function dot(x: number, y: number, i: number, r = 3, color = blue) {
    const j = points.count++;
    points.x[j] = x;
    points.y[j] = y;
    points.slots[j] = i;
    points.radius[j] = r;
    const swatch = palette.indexOf(color);
    colors[j] = swatch < 0 ? palette.push(color) - 1 : swatch;
    visible.add(i);
  }
  function path(vertices: number[][], color = grid, width = 1) {
    ctx.beginPath();
    for (const [x, y] of vertices) ctx.lineTo(x, y);
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  const line = (x1: number, y1: number, x2: number, y2: number, col?: string, width?: number) =>
    path(
      [
        [x1, y1],
        [x2, y2],
      ],
      col,
      width
    );
  function label(s: string, x: number, y: number, align: CanvasTextAlign = 'center', color = muted, size = 11, bold = false, limit = W) {
    ctx.font = (bold ? '600 ' : '') + size + 'px system-ui,sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(s, x, y, limit);
  }
  function frame(x: number, y: number, w: number, h: number) {
    ctx.fillStyle = opts.night?'#1d2937':'#f8fbfd';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = opts.night?'#3b5065':'#d3e2ec';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
  }
  function axis(x: number, y: number, w: number, h: number, dx: number[], dy: number[], ticks = [0,.25,.5,.75,1]) {
    for (const f of ticks) {
      if (dy) {
        const yp = y + h * (1 - f);
        line(x, yp, x + w, yp);
        const tick = dy[0] + f * (dy[1] - dy[0]);
        label(tickText(tick), x - 8, yp, 'right', muted, 11, false, x - 10);
      }
      if (dx) {
        const xp = x + w * f;
        line(xp, y, xp, y + h);
        label(tickText(dx[0] + f * (dx[1] - dx[0])), xp, y + h + 14, 'center', muted, 11, false, 70);
      }
    }
  }
  function histogram(rows: number[], v: number[], dx: number[], x: number, y: number, w: number, h: number) {
    const count=kind==='matrix'?(opts.intervals??matrixIntervals(a.length)):8;
    const bins: number[][] = Array.from({ length: count }, () => []);
    for (const i of rows) bins[Math.min(count-1, Math.max(0,Math.floor(unit(v[i], dx) * count)))].push(i);
    const top = Math.max(1, ...bins.map((bin) => bin.length));
    bins.forEach((slots, k) => {
      if (!slots.length) return;
      const height = (h * slots.length) / top;
      const bar: HistogramBar = { slots, x: x + (w * k) / count, y: y + h - height, w: Math.max(.4,w/count-Math.min(1,w/count/6)), h: height };
      if(kind==='matrix'&&opts.multicolor){
        const colors=schemes.unique.colors;
        bar.color=colors[k%colors.length];
        bar.preserveColor=true;
      }
      bars.push(bar);
      for (const i of slots) visible.add(i);
    });
  }
  function box(rows: number[], v: number[], dy: number[], x: number, y: number, w: number, h: number, stats: ExploreStats) {
    if (!stats) return;
    const center = x + w * 0.5,
      bw = kind==='box'||boxSeries&&vars.length===1?w*.78:Math.min(95, w * 0.4);
    const Y = (val: number) => y + h * (1 - unit(val, dy));
    const { lower, upper, q1, q3, median } = stats;
    boxes.push({
      center,
      width: bw,
      top: Y(q3),
      bottom: Y(q1),
      lower: Y(lower),
      upper: Y(upper),
      median: Y(median),
      ...(finite(stats.mean) ? {mean:Y(stats.mean)} : {}),
    });
    for (const i of rows) {
      const outlier = v[i] < lower || v[i] > upper;
      dot(center, Y(v[i]), i, outlier ? 4 : w < 240 ? 2.3 : 3, kind==='conditional'?opts.point:opts.markColor || blue);
    }
  }
  const ids = Array.from({ length: a.length }, (_, i) => i);
  const valid =
    boxSeries || ['matrix','conditional','HISTOGRAM'].includes(kind) ? [] : ids.filter((i) => vars.every((v: number[]) => finite(v[i])));
  let caption = '';
  if (kind === 'HISTOGRAM') {
    const { bins, summary } = opts.distribution;
    const x = opts.axes ? 63 : 12, y = 23;
    const w = W - x - 24, h = H - y - (opts.axes ? textHistogram?72:49 : 13);
    const scale = opts.distribution.scale??histogramAxes(bins,opts.axisDigits??1,opts.axisFixed??false,opts.unique);
    const peak = opts.axes?scale.maximum:Math.max(1,...bins.map((b: {count:number})=>b.count));
    const step = w / bins.length;
    const tickWidth=textHistogram?42:Math.max(30,...scale.labels.map((s: string)=>s.length*6.5+7));
    const stride = Math.max(1, Math.ceil(tickWidth / step));
    if (opts.axes) {
      ctx.save();
      ctx.translate(11,y+h/2);
      ctx.rotate(-Math.PI/2);
      label(t('Frequency'),0,0,'center',ink,12,false,h);
      ctx.restore();
      line(x-7,y,x-7,y+h,ink);
      line(x,y+h+3,x+w,y+h+3,ink);
      for(const tick of scale.ticks){
        const py=y+h*(1-tick/peak);
        line(x-11,py,x-7,py,ink);
        label(tick.toLocaleString('en-US'),x-14,py,'right',ink,11,false,30);
      }
      label(names[0], x + w / 2, H - 12, 'center', ink, 12, true, w);
    }
    bins.forEach(({ slots, count, lo, hi, label: name, color }, index: number) => {
      const left = x + index * step, mid = left + step / 2, height = h * count / peak;
      if (opts.axes && !(index % stride) && (scale.labels.length===bins.length||!index||bins.length-index>=stride)) {
        if(textHistogram){
          const words=(name||t('(empty)')).split(/\s+/);
          const rows=words.length>3?[words.slice(0,2).join(' '),words.slice(2).join(' ')]:words;
          rows.forEach((word: string,j: number)=>label(word,mid,y+h+13+12*j,'center',muted,11,false,step*stride-3));
        }else{
          const centered = opts.unique || name;
          const text = scale.labels[index];
          if(!centered)line(left,y+h+3,left,y+h+7,ink);
          label(text, centered ? mid : left, y + h + 14, 'center', muted, 11, false, stride * step - 2);
        }
      }
      if(opts.axes&&scale.labels.length>bins.length&&index===bins.length-1){
        line(x+w,y+h+3,x+w,y+h+7,ink);
        label(scale.labels.at(-1)!,x+w,y+h+14,'center',muted,11,false,46);
      }
      if (!count) return;
      bars.push({ index, slots, x: left, y: y + h - height, w: step - Math.min(1, step / 4), h: height,
        preserveColor:true, color: color || opts.markColor, name: textHistogram?(name||t('(empty)')):name || (opts.unique ? String(lo) :
          '[' + plotNumber(lo,opts.digits,opts.displayFixed) + ', ' + plotNumber(hi,opts.digits,opts.displayFixed) + (index === bins.length - 1 ? ']' : ')')) });
      for (const i of slots) visible.add(i);
    });
    caption = bins.length+' '+t(opts.unique?'unique values':'intervals')+' · '+summary.n+' '+t('valid observations');
  }
  function verticalScale(x: number,y: number,h: number,fallback: number[]){
    const scale=opts.boxAxis;
    if(!scale)return domain(fallback);
    const dy=[scale.minimum,scale.maximum];
    line(x,y,x,y+h,ink);
    scale.ticks.forEach((v: number,i: number)=>{
      const yp=y+h*(1-unit(v,dy));
      line(x-5,yp,x,yp,ink);
      label(scale.labels[i],x-8,yp,'right',ink,11,false,x-30);
    });
    if(kind==='box'){
      ctx.save();
      ctx.translate(14,y+h/2);
      ctx.rotate(-Math.PI/2);
      label(names[0],0,0,'center',ink,12,false,h);
      ctx.restore();
    }
    return dy;
  }
  if (boxSeries) {
    const x=opts.axes||opts.showStats?timeBoxInset:15, y=24, w=W-x-15, h=H-60, step=w/vars.length;
    const dy=verticalScale(x,y,h,opts.limits);
    vars.forEach((v: number[],i: number)=>{
      const rows=ids.filter(slot=>finite(v[slot]));
      box(rows,v,dy,x+step*i,y,step,h,opts.boxes[i]);
      label(opts.labels[i],x+(i+.5)*step,H-16,'center',ink,12,true,step-4);
    });
    caption=t(kind==='multibox'?'Shared scale':opts.fixed?'Fixed scale over time':'Scale for visible periods');
  }
  if (kind === 'box') {
    const stat = opts.box;
    if (stat) {
      const {min,max,lower,upper}=stat;
      const x=opts.axes===false?18:84, y=27, w=Math.max(10,W-x-24), h=H-67;
      const dy=verticalScale(x,y,h,[min,max,lower,upper]);
      box(valid, a, dy, x, y, w, h, stat);
      label(names[0], x + w / 2, H - 16, 'center', ink, 12, true, w);
      caption=t('Fences')+' '+[lower,upper].map(x=>opts.digits==null?fmt(x):plotNumber(x,opts.digits,opts.displayFixed)).join(' – ');
    }
  }
  if (kind === 'pcp') {
    const {start=0,end=names.length}=opts.axisRange??{};
    const page=names.slice(start,end);
    const x = 127,
      w = W - x - 50,
      y = (j: number) => 32 + (j * (H - 65)) / (page.length - 1);
    const limits = vars.map(v => domain(valid.map((i) => v[i])));
    const table=opts.result?.axes;
    const transforms = standardAxes(vars,valid,table);
    const parallelAxes: {name: string; values: number[]; labels: string[]}[] = [];
    axes=parallelAxes;
    const details=opts.showStats!==false&&table;
    const format=(v: number)=>plotNumber(v,opts.digits??4,opts.displayFixed||!Number.isInteger(v));
    const all = domain(limits.flatMap((pair: number[], j: number) => pair.map(transforms[j])));
    const X = (j: number, v: number) => x + w * (standard ? unit(transforms[j](v), all) : unit(v, limits[j]));
    if (standard&&opts.showAxes!==false) {
      const step=Math.max(1,Math.ceil(28*(all[1]-all[0])/Math.max(w,1)));
      ctx.setLineDash?.([6,5]);
      for(let z=Math.ceil(all[0]/step)*step;z<=all[1];z+=step){
        const edge=x+w*unit(z,all);
        line(edge,y(0),edge,y(page.length-1),muted,1);
        label(String(z),edge,y(page.length-1)+14,'center',ink,11);
      }
      ctx.setLineDash?.([]);
    }
    page.forEach((name: string, index: number) => {
      const j=start+index;
      const row = y(index);
      if(opts.showAxes===false)return;
      line(x,row,x+w,row,opts.night?'#a4dfae':'#285b31',1.5);
      const active=opts.result?.color?.theme.field===name;
      label(opts.labels?.[j]??name, x - 13, row-(details?18:0), 'right', active?teal:ink, 12, true, x - 40);
      if(details){
        const {min,max,mean,sd}=table[j];
        const values=standard?[transforms[j](min),transforms[j](max),0,sd===0?0:1]:[min,max,mean,sd];
        const [lo,hi,m,s]=values.map(format);
        const labels=['['+lo+', '+hi+']',t('mean')+'  '+m,t('s.d.')+'  '+s];
        labels.forEach((text,k)=>label(text,x-13,row-5+11*k,'right',muted,10,false,106));
        parallelAxes.push({name,values,labels});
      }
    });
    for (const i of valid) {
      const coords = page.map((_: unknown, j: number) => [X(j+start, vars[j+start][i]), y(j)]);
      lines.push({coords,i,color:swatch(opts.result?.color,i,opts.point)});
      visible.add(i);
    }
    caption=t(standard?'Standardized values':'Original values · each axis has its own range');
  }
  if (kind === 'matrix') {
    const k=vars.length,width=(W-92)/k,height=(H-50)/k;
    const extents=ranges.map((range,i)=>matrixAxis(range,opts.scales?.[i]??undefined).bounds);
    const cells: {row:number; col:number; x:number; y:number; w:number; h:number; dx:number[]; dy:number[]}[]=[];
    axes={names,cells,ranges,width,height};
    vars.forEach((v: number[],row: number)=>{
      const x0=80+row*width, y0=5+row*height;
      label(opts.axisLabels?.[row]??names[row],x0+(width-16)/2,H-11,'center',ink,12,true,width-10);
      if(ctx.rotate){
        ctx.save();
        ctx.translate(10,y0+height/2);
        ctx.rotate(-Math.PI/2);
        label(opts.axisLabels?.[row]??names[row],0,0,'center',ink,12,true,height-7);
        ctx.restore();
      }
      ctx.fillStyle=muted;
      ctx.fillRect(70,y0+20,1,height-28);
      ctx.fillRect(x0,H-44,width-16,1);
      vars.forEach((u: number[],col: number)=>{
        const x=80+col*width,y=y0+20,w=width-16,h=height-28;
        const rows=ids.filter(i=>finite(v[i])&&finite(u[i]));
        if(row===col){
          histogram(rows,v,ranges[row],x,y0+6,w,height-14);
          return;
        }
        const dx=extents[col],dy=extents[row];
        cells.push({row,col,x,y,w,h,dx,dy});
        for(const i of rows)dot(x+w*unit(u[i],dx),y+h*(1-unit(v[i],dy)),i,2.1,opts.point||blue);
      });
    });
    caption=t('Columns X · rows Y · ** p < 0.01 · * p < 0.05 · drag inside a selection to move it');
  }
  if (kind === 'conditional') {
    caption=conditionalScene({opts,W,H,vars,names,ranges,domain,dot,label,line,box,ctx,
      bar:(b: HistogramBar)=>{bars.push(b);for(const i of b.slots)visible.add(i)}});
  }
  if (kind === 'bubble') {
    ({axes,caption}=bubbleScene({dot,ctx,line,label,valid,vars,names,W,H,opts}));
  }
  if (kind === 'SCATTER') {
    // The independent scatter window supplies the same two scales to the
    // renderer and workspace tools. Moran views have their own shared domain.
    const scales=opts.scales;
    const limits=(scale: ExploreScale,values: () => number[])=>{
      if(opts.sharedScale)return opts.sharedScale.limits;
      if(scale)return [scale.minimum,scale.maximum];
      const [lo,hi]=domain(values()),pad=.1*(hi-lo);
      return [lo-pad,hi+pad];
    };
    const dx=limits(scales?.x,()=>valid.map(i=>a[i])),dy=limits(scales?.y,()=>[...valid.map(i=>b[i]),...curve]);
    const w = opts.fixed ? Math.min(W-125,H-86) : W-125,
      h = opts.fixed ? w : H-86, x = 80 + (W-125-w)/2, y = 34 + (H-86-h)/2;
    axes = {x,y,w,h,dx,dy};
    const X=(v: number)=>x+w*unit(v,dx), Y=(v: number)=>y+h*(1-unit(v,dy));
    if(scales){
      line(x,y,x,y+h,ink);
      line(x,y+h,x+w,y+h,ink);
      scales.x.ticks.forEach((v: number,i: number)=>{
        const xp=X(v);
        line(xp,y+h,xp,y+h+5,ink);
        label(scales.x.labels[i],xp,y+h+15,'center',ink,11,false,Math.max(9,w*(scales.x.ticks[1]-dx[0])/(dx[1]-dx[0])-3));
      });
      scales.y.ticks.forEach((v: number,i: number)=>{
        const yp=Y(v);
        line(x-5,yp,x,yp,ink);
        label(scales.y.labels[i],x-8,yp,'right',ink,11,false,49);
      });
      ctx.save();
      ctx.translate(x-66,y+h/2);
      ctx.rotate(-Math.PI/2);
      label(opts.labels[1],0,0,'center',ink,12,true,h);
      ctx.restore();
    }else axis(x,y,w,h,dx,dy,opts.sharedScale?.ticks);
    if (opts.origin) {
      ctx.setLineDash([6,4]);
      if (dx[0]<=0 && dx[1]>=0) line(X(0),y,X(0),y+h,muted);
      if (dy[0]<=0 && dy[1]>=0) line(x,Y(0),x+w,Y(0),muted);
      ctx.setLineDash([]);
    }
    label(opts.labels?.[0]??names[0],x+w/2,y+h+37,'center',ink,12,true,w);
    if(!scales)label(opts.labels?.[1]??names[1],x,y-19,'left',ink,12,true,w);
    for (const i of valid) dot(X(a[i]),Y(b[i]),i,3,opts.point);
    if (curve.length) smooth = valid.slice().sort((i,j)=>a[i]-a[j]).map(i=>[X(a[i]),Y(curve[i])]);
    caption = t(standard?'Standardized data':'Original data') +
      (smooth.length ? ' · LOWESS' : '') + ' · '+t('Drag to brush, drag inside to move, Esc to clear');
  }
  if (kind === 'lowess') {
    const dx = ranges[0],
      dy = domain([...b, ...curve]),
      x = 86,
      y = 32,
      w = W - 135,
      h = H - 86;
    axis(x, y, w, h, dx, dy);
    label(names[0], x + w / 2, H - 14, 'center', ink, 12, true, w);
    label(names[1], x, 12, 'left', ink, 12, true, w * 0.5);
    const X = (v: number) => x + w * unit(v, dx),
      Y = (v: number) => y + h * (1 - unit(v, dy));
    for (const i of valid) dot(X(a[i]), Y(b[i]), i, 3.5);
    smooth = valid
      .slice()
      .sort((i, j) => a[i] - a[j])
      .map((i) => [X(a[i]), Y(curve[i])]);
    caption = 'Teal curve · LOWESS smoother · delta ' + delta;
  }
  if (kind === '3d') {
    ({axes,caption}=cubeScene({opts,W,H,valid,dot,path,label,ranges,names,ctx}));
  }
  if (!visible.size && !(kind==='3d'&&valid.length))
    label('No complete observations for these variables', W / 2, H / 2, 'center', ink, 13, true);
  const lineAlpha = Math.min(0.64, Math.max(0.045, 6 / Math.sqrt(valid.length)));
  return {
    points,
    lines,
    bars,
    visible,
    caption,
    annotations,
    boxes,
    curve: smooth,
    axes,
    lineAlpha,pcp:kind==='pcp',
    scatter:kind==='SCATTER',fade:(opts.unselectedAlpha??defaultPlotAlpha)/255,
    classicBox:kind==='box'||boxSeries||kind==='conditional'&&facet==='box',
    hollow:kind==='conditional'||boxSeries||kind==='box'||kind==='SCATTER'||kind==='matrix',
    bubble:kind==='bubble',outlines:opts.outlines,
    sphere:kind==='3d',highlight:opts.highlight??'#ffec21',
    opacity:kind==='bubble'?opts.opacity:kind==='3d'?1:undefined,
    rows: a.length,
    palette,
    colors,
  };
}

// Construct a fallback layer only after a failed device request or device
// loss. The display list and brush coordinates remain exactly the same.
function sphereFill(ctx: CanvasRenderingContext2D,p: PlotModel['points'],j: number,color: string){
  const x=p.x[j],y=p.y[j],r=p.radius[j];
  const g=ctx.createRadialGradient(x-r*.3,y-r*.5,0,x,y,r);
  g.addColorStop(0,'#ffffff');g.addColorStop(.25,color);g.addColorStop(1,'#151515');
  ctx.fillStyle=g;
}

// Guides and fitted curves are not observations. Keep them legible even at zero opacity.
function drawGuides(ctx: CanvasRenderingContext2D,scene: ExploreScene) {
  const {boxes,curve}=scene;
  function stroke(coords: number[][], color: string, width: number) {
    ctx.beginPath();
    for (const [x, y] of coords) ctx.lineTo(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  for (const { center: x, width: w, top, bottom, upper, lower, median } of boxes) {
    stroke(
      [
        [x, upper],
        [x, lower],
      ],
      ink,
      1
    );
    const {cap,half}=boxSegments(w,scene.classicBox);
    for (const y of [lower, upper])
      stroke(
        [
          [x - cap, y],
          [x + cap, y],
        ],
        ink,
        1.4
      );
    ctx.fillStyle = scene.classicBox?'#801040':'#d5eaf8';
    ctx.fillRect(x - w / 2, top, w, bottom - top);
    ctx.strokeStyle = scene.classicBox?'#801040':blue;
    ctx.strokeRect(x - w / 2, top, w, bottom - top);
    stroke(
      [
        [x - half, median],
        [x + half, median],
      ],
      scene.classicBox?'#ff9f21':ink,
      2.5
    );
  }
  if (curve.length) stroke(curve, teal, 2.7);
}

function fallbackLayer(scene: ExploreScene, canvas: HTMLCanvasElement) {
  const {points,palette,colors,lines,bars} = scene;
  const base = document.createElement('canvas');
  base.width = canvas.width;
  base.height = canvas.height;
  const ctx = base.getContext('2d')!;
  ctx.scale(scene.dpr, scene.dpr);
  for (const b of bars) {
    ctx.fillStyle = b.color || blue;
    ctx.fillRect(b.x, b.y, b.w, b.h);
  }
  ctx.globalAlpha = scene.lineAlpha;
  ctx.lineWidth = 1.15;
  for (const l of lines) {
    ctx.beginPath();
    for(const [x,y] of l.coords)ctx.lineTo(x,y);
    ctx.strokeStyle=l.color||blue;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const dense = !scene.bubble && points.count > 50000;
  if (!dense) ctx.globalAlpha = scene.opacity ?? 0.72;
  for (let j = 0; j < points.count; j++) {
    const neighbor=scene.adjacent?.has(points.slots[j]);
    if(scene.bubble){paintBubble(ctx,scene,j);continue;}
    if(scene.sphere)ctx.globalAlpha=neighbor?.4:1;
    if (scene.sphere||!j || colors[j] !== colors[j - 1]) ctx.fillStyle = neighbor?scene.highlight:palette[colors[j]];
    if (dense) ctx.fillRect(points.x[j] - 1, points.y[j] - 1, 2, 2);
    else {
      ctx.beginPath();
      ctx.arc(points.x[j], points.y[j], points.radius[j], 0, Math.PI * 2);
      if(scene.sphere)sphereFill(ctx,points,j,neighbor?scene.highlight:palette[colors[j]]);
      if(scene.hollow){
        ctx.strokeStyle=ctx.fillStyle;
        ctx.lineWidth=1.1;
        ctx.stroke();
      }else ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  return base;
}

// Clip each PCP segment against the brush. Both of its endpoints may lie
// outside the selection, including when the brush sits between two axes.
function intersects([x, y]: number[], [xx, yy]: number[], left: number, top: number, right: number, bottom: number) {
  let start = 0,
    end = 1;
  for (const [dist, rate] of [
    [x - left, xx - x],
    [right - x, x - xx],
    [y - top, yy - y],
    [bottom - y, y - yy],
  ]) {
    if (!rate && dist < 0) return false;
    if (rate > 0) start = Math.max(start, -dist / rate);
    if (rate < 0) end = Math.min(end, -dist / rate);
  }
  return start <= end;
}
export function hits(scene: PlotModel, [x, y]: number[], [xx, yy]: number[], shape = 'rectangle') {
  const dx=xx-x, dy=yy-y, squaredLength=dx*dx+dy*dy;
  const single = Math.abs(x - xx) < 3 && Math.abs(y - yy) < 3;
  const selected = new Set<number>();
  const left = Math.min(x, xx),
    right = Math.max(x, xx),
    top = Math.min(y, yy),
    bottom = Math.max(y, yy);
  let nearest = Infinity,
    slot = -1;
  function pick(i: number, squaredDistance: number) {
    if (squaredDistance <= nearest) {
      slot = i;
      nearest = squaredDistance;
    }
  }
  const { points } = scene;
  if(scene.bubble){
    const touches=circleBrush(single?[x,y,x,y]:[x,y,xx,yy],shape);
    for(let j=0;j<points.count;j++)
      if(touches(points.x[j],points.y[j],points.radius[j]))selected.add(points.slots[j]);
    return [...selected].sort((a,b)=>a-b);
  }
  for (let j = 0; j < points.count; j++) {
    const u = points.x[j],
      v = points.y[j];
    if (single) {
      const squaredDistance = (x - u) ** 2 + (y - v) ** 2;
      if (squaredDistance <= (points.radius[j] + 4) ** 2) pick(points.slots[j], squaredDistance);
    } else if (shape==='circle') {
      if ((u-x)**2+(v-y)**2<=squaredLength) selected.add(points.slots[j]);
    } else if (u>=left && u<=right && v>=top && v<=bottom) {
      if (shape!=='line' || Math.abs((u-x)*dy-(v-y)*dx)<=3*Math.sqrt(squaredLength)) selected.add(points.slots[j]);
    }
  }
  for (const { coords, i } of scene.lines) {
    for (let j = 1; j < coords.length; j++) {
      const [u, v] = coords[j - 1],
        [a, b] = coords[j];
      if (!single) {
        const touched=shape==='circle'||shape==='line'?
          strokeHit(u,v,a,b,x,y,xx,yy,shape==='circle'):
          intersects(coords[j - 1],coords[j],left,top,right,bottom);
        if (touched) {
          selected.add(i);
          break;
        }
      } else {
        const dx = a - u,
          dy = b - v;
        const f = Math.max(0, Math.min(1, ((x - u) * dx + (y - v) * dy) / (dx * dx + dy * dy)));
        const squaredDistance = (x - u - f * dx) ** 2 + (y - v - f * dy) ** 2;
        if (squaredDistance <= 25) pick(i, squaredDistance);
      }
    }
  }
  if (slot >= 0) return [slot];
  for (const b of scene.bars) {
    const covered = shape === 'circle' && !single
      ? Math.max(b.x-x, x-b.x-b.w, 0)**2 + Math.max(b.y-y, y-b.y-b.h, 0)**2 <= squaredLength
      : shape === 'line' && !single
      ? intersects([x,y], [xx,yy], b.x, b.y, b.x+b.w, b.y+b.h)
      : b.x <= right && b.x + b.w >= left && b.y <= bottom && b.y + b.h >= top;
    if (covered) for (const i of b.slots) selected.add(i);
  }
  return Array.from(selected).sort((a, b) => a - b);
}

function paintBubble(ctx: CanvasRenderingContext2D,scene: ExploreScene,j: number){
  const {points,colors,palette,outlines,opacity}=scene;
  const fill=palette[colors[j]];
  ctx.beginPath();
  ctx.arc(points.x[j],points.y[j],points.radius[j],0,Math.PI*2);
  ctx.fillStyle=fill;
  ctx.globalAlpha=opacity??1;
  ctx.fill();
  if(outlines!==false){
    ctx.lineWidth=1;
    ctx.strokeStyle=fill.replace(/[a-f0-9]{2}/gi,(v)=>Math.round(parseInt(String(v),16)*.7).toString(16).padStart(2,'0'));
    ctx.globalAlpha=1;
    ctx.stroke();
  }
  ctx.globalAlpha=1;
}

function fallbackPaint(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, scene: ExploreScene, slots: Set<number>, n: number) {
  scene.base ??= fallbackLayer(scene, canvas);
  ctx.save();
  ctx.scale(scene.dpr, scene.dpr);
  drawGuides(ctx,scene);
  ctx.restore();
  ctx.globalAlpha = slots.size && !scene.sphere ? scene.fade : 1;
  ctx.drawImage(scene.base, 0, 0);
  ctx.globalAlpha = 1;
  ctx.scale(scene.dpr, scene.dpr);

  ctx.fillStyle = orange;
  ctx.strokeStyle = orange;
  ctx.lineWidth = 2;
  if (n) {
    for (const { i, coords, color } of scene.lines) {
      if (!slots.has(i)) continue;
      if(scene.pcp)ctx.strokeStyle=color||blue;
      ctx.beginPath();
      for (const [x, y] of coords) ctx.lineTo(x, y);
      ctx.stroke();
    }
    const { points } = scene;
    for (let j = 0; j < points.count; j++) {
      if (!slots.has(points.slots[j])) continue;
      if(scene.bubble){paintBubble(ctx,scene,j);continue;}
      if(scene.scatter){
        const color=scene.palette[scene.colors[j]];
        if(points.count>50000){
          ctx.fillStyle=color;
          ctx.fillRect(points.x[j]-1,points.y[j]-1,2,2);
        }else{
          ctx.beginPath();
          ctx.arc(points.x[j],points.y[j],points.radius[j],0,Math.PI*2);
          ctx.strokeStyle=color;
          ctx.lineWidth=1.1;
          ctx.stroke();
        }
        continue;
      }
      if(scene.sphere)ctx.fillStyle=scene.highlight;
      if (!scene.bubble && points.count > 50000) ctx.fillRect(points.x[j] - 1.5, points.y[j] - 1.5, 3, 3);
      else {
        ctx.beginPath();
        if(scene.sphere)sphereFill(ctx,points,j,scene.highlight);
        ctx.arc(points.x[j], points.y[j], points.radius[j] + 1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    for (const b of scene.bars) {
      let count = 0;
      for (const i of b.slots) if (slots.has(i)) count++;
      const dy = (b.h * count) / b.slots.length;
      if(b.preserveColor)ctx.fillStyle=b.color!;
      ctx.fillRect(b.x, b.y + b.h - dy, b.w, dy);
    }
  }
}

// Front layer owns pointer capture, tick labels and the drag outline.
// A device change never replaces that element or interrupts a gesture.
function paint(canvas: HTMLCanvasElement | null, scene: ExploreScene, selected: number[], gesture?: ExploreGesture | null) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d')!;
  const { driver } = scene;
  ctx.resetTransform();
  ctx.clearRect(0, 0, canvas!.width, canvas!.height);
  if (driver.gpu && scene.lastDrawn !== selected) {
    try {
      driver.gpu.draw(scene, selected);
      scene.lastDrawn = selected;
    } catch (error) {
      driver.fallback!(error);
      return;
    }
  }
  let n = 0;
  for (const i of selected) if (scene.visible.has(i)) n++;
  canvas.dataset.selected = String(n);
  canvas!.dataset.visible = String(scene.visible.size);
  // A new Electron renderer may need several frames to compile its first
  // pipeline. Keep classroom-size plots visible during setup and drop the
  // temporary bitmap when GPU rendering starts.
  if (driver.failed || (!driver.gpu && scene.visible.size<=10000)) {
    fallbackPaint(ctx, canvas, scene, new Set(selected), n);
  } else {
    scene.base=null;
    ctx.scale(scene.dpr, scene.dpr);
    if (!driver.gpu) {
      ctx.save();
      ctx.font='13px system-ui,sans-serif';
      ctx.fillStyle='#43667a';
      ctx.textAlign='center';
      ctx.fillText('Preparing plot…',canvas!.width/(2*scene.dpr),canvas!.height/(2*scene.dpr));
      ctx.restore();
    }
  }
  if (scene.annotations.length) {
    ctx.font = '11px system-ui,sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#fffffffa';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.fillStyle = ink;
    for (const { text, x, y } of scene.annotations) {
      ctx.strokeText(text, x, y);
      ctx.fillText(text, x, y);
    }
  }
  // Cluster means are annotations. Keep them out of selectable observation
  // buffers, including when the software renderer draws an exported image.
  for (const {center, mean} of scene.boxes) {
    if (!Number.isFinite(mean)) continue;
    ctx.beginPath();
    ctx.arc(center,mean!,4.5,0,Math.PI*2);
    ctx.fillStyle='#008146';
    ctx.strokeStyle='white';
    ctx.lineWidth=1.5;
    ctx.fill();
    ctx.stroke();
  }
  if (scene.axes && scene.overlay) scene.overlay(ctx,scene.axes);
  if (gesture?.box && !gesture.rotation) canvas!.dataset.brush = gesture.box.join(',');
  else delete canvas!.dataset.brush;
  if (gesture && !gesture.rotation) {
    const [x, y] = gesture.start,
      [u, v] = gesture.current;
    ctx.fillStyle = '#007d7520';
    ctx.strokeStyle = teal;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    if (gesture.shape==='circle') ctx.arc(x,y,Math.hypot(u-x,v-y),0,2*Math.PI);
    else if (gesture.shape==='line') { ctx.moveTo(x,y); ctx.lineTo(u,v); }
    else ctx.rect(x,y,u-x,v-y);
    if (gesture.shape!=='line') ctx.fill();
    ctx.stroke();
  }
}
function anchor(scene: PlotModel) {
  if (scene.points.count) {
    const x = scene.points.x[0],
      y = scene.points.y[0];
    return { x, y, slot: hits(scene, [x, y], [x, y])[0] };
  }
  if (scene.lines.length) {
    const [x, y] = scene.lines[0].coords[0];
    return { x, y, slot: hits(scene, [x, y], [x, y])[0] };
  }
  if (scene.bars.length) {
    const { x, y, w, h, slots } = scene.bars[0];
    return { x: x + w / 2, y: y + h / 2, slot: slots[0] };
  }
  return null;
}
const camera = [35, 23];
export function Plot<Axes extends object>({ options, data, probe, selected, onSelect, onPreview, onCancel, rotate, navigate, setAngles, exportPlot, overlay, adjacent, children }: {
  options: ExploreOptions;
  data: ExploreData;
  probe?: boolean;
  selected: number[];
  onSelect: SelectSlots;
  onPreview?: SelectSlots;
  onCancel: () => void;
  rotate?: boolean;
  navigate?: (rotation: {pan?:number[];zoom?:number;w:number;h:number}, action: string, dx: number, dy: number) => void;
  setAngles?: (next: number[], angle?: number) => void;
  exportPlot?: CanvasImageRef;
  overlay?: (ctx: CanvasRenderingContext2D, axes: Axes) => void;
  adjacent?: Set<number>;
  children?: React.ReactNode;
}) {
  const dark=useDark();
  const profile=usePlotAlpha();
  const unselectedAlpha=options.unselectedAlpha??profile;
  const canvas = useRef<HTMLCanvasElement>(null),
    layout = useRef<HTMLCanvasElement>(null),
    marks = useRef<HTMLCanvasElement>(null),
    engine = useRef<ExploreDriver | null>(null),
    scene = useRef<ExploreScene | null>(null),
    held = useRef<ExploreGesture | null>(null),
    drag = useRef<ExploreGesture | null>(null),
    tick = useRef(0);
  const [caption, setCaption] = useState(''),
    [hover, setHover] = useState<string | {index:number; name:string}>('');
  // Resolve counts at render time: other windows can brush while the
  // pointer stays in the same bin.
  let status=typeof hover==="string" && hover || caption;
  if(typeof hover==='object'){
    const bin=options.distribution?.bins?.[hover.index];
    status=caption;
    if(bin){
      const t=options.t??((s: string)=>s),marked=new Set(selected);
      const linked=bin.slots.reduce((sum: number,slot: number)=>sum+Number(marked.has(slot)),0);
      status=t('Bin')+' '+(hover.index+1)+' · '+(options.unique?t('Value')+' ':'')+hover.name+' · '+
        bin.count+' '+t('observations')+' · '+bin.percent.toFixed(1)+'% · '+linked+' '+t('selected');
      if(Number.isFinite(bin.sdDistance))status+=' · '+plotNumber(bin.sdDistance,options.digits,options.displayFixed)+' '+t('SD from mean');
    }
  }
  const latest = useRef<{selected: number[]; onCancel: () => void; overlay?: ExploreScene['overlay']; adjacent?: Set<number>} | null>(null);
  latest.current = { selected, onCancel, overlay: overlay as ExploreScene['overlay'], adjacent };
  // Read the shared display list on demand. GPU presentation textures may
  // already have been discarded by the time a menu command arrives.
  useLayoutEffect(() => {
    if (!exportPlot) return;
    exportPlot.current = ((background = paper(dark), asCanvas = false) => {
      if (!scene.current) throw Error('Waiting for the plot to be ready.');
      const layer = layout.current!, overlay = document.createElement('canvas');
      const image = document.createElement('canvas');
      image.width = overlay.width = layer.width;
      image.height = overlay.height = layer.height;
      const context = image.getContext('2d')!;
      context.fillStyle = background;
      context.fillRect(0, 0, image.width, image.height);
      context.drawImage(layer, 0, 0);
      paint(overlay, { ...scene.current, driver: { failed: true } }, latest.current!.selected, held.current);
      context.drawImage(overlay, 0, 0);
      if (asCanvas) return image;
      return new Promise<Blob>((resolve, reject) =>
        image.toBlob(blob => blob ? resolve(blob) : reject(Error('Could not encode the plot.')), 'image/png'));
    }) as PlotExport;
    // Rebuild the display list in logical coordinates at output resolution.
    // Freeze data, selected slots and fit at the moment Save Image is clicked.
    exportPlot.current.snapshot=()=>{
      const el=canvas.current!,width=el.clientWidth,height=el.clientHeight;
      if(!scene.current||!width||!height)return null;
      const {selected,overlay,adjacent}=latest.current!;
      const recipe={...options,unselectedAlpha,night:darkPaper(options.paper??paper(dark))};
      return {root:el.closest('.xp-root'),width,height,pixels:el.width,
        draw(ctx: CanvasRenderingContext2D,scale: number){
          ctx.save();
          const model=makeScene(ctx,width,height,recipe as ExploreOpts);
          ctx.restore();
          const marks=document.createElement('canvas');
          marks.width=Math.round(width*scale);marks.height=Math.max(1,Math.round(height*scale));
          paint(marks,{...model,dpr:scale,driver:{failed:true},overlay,adjacent},selected);
          ctx.drawImage(marks,0,0,width,height);
        }};
    };
    return () => { exportPlot.current = null; };
  }, [exportPlot,dark,options,unselectedAlpha]);
  function stop() {
    cancelAnimationFrame(tick.current);
    tick.current = 0;
    const g = drag.current;
    drag.current = null;
    if (g && g.preview) latest.current!.onCancel?.();
    if (canvas.current && scene.current)
      paint(canvas.current, scene.current, latest.current!.selected, held.current);
  }
  useLayoutEffect(() => {
    const el = canvas.current!,
      layer = marks.current!;
    let mounted = true;
    const driver: ExploreDriver = {
      fallback(error) {
        if (!mounted) return;
        driver.failed = true;
        driver.gpu?.dispose();
        driver.gpu = null;
        layer.hidden = true;
        el.dataset.renderer = 'canvas2d';
        el.dataset.gpuError = errorMessage(error);
        delete el.geodaPixels;
        delete el.geodaLoseDevice;
        if (scene.current) paint(el, scene.current, latest.current!.selected, drag.current || held.current);
      },
    };
    engine.current = driver;
    layer.hidden = false;
    el.dataset.renderer = 'pending';
    delete el.dataset.gpuError;
    plotGPU(layer, !!probe, driver.fallback!)
      .then((gpu) => {
        if (!mounted || driver.failed) return gpu.dispose();
        driver.gpu = gpu;
        if (probe) {
          el.geodaPixels = gpu.read;
          el.geodaLoseDevice = gpu.lose;
        }
        el.dataset.renderer = 'webgpu';
        if (scene.current) paint(el, scene.current, latest.current!.selected, drag.current || held.current);
      })
      .catch(driver.fallback!);
    return () => {
      mounted = false;
      driver.gpu?.dispose();
      driver.gpu = null;
      delete el.geodaPixels;
      delete el.geodaLoseDevice;
    };
  }, [probe]);
  useLayoutEffect(() => {
    const el = canvas.current!;
    function build() {
      const W = el.clientWidth,
        H = el.clientHeight;
      if (!W || !H) return;
      const dpr = Math.min(options.quality ?? 3, window.devicePixelRatio || 1);
      for (const layer of [el, layout.current, marks.current]) {
        if (!layer) continue;
        if (layer.width !== Math.round(W * dpr)) layer.width = Math.round(W * dpr);
        if (layer.height !== Math.round(H * dpr)) layer.height = Math.round(H * dpr);
      }
      held.current = null;
      if (drag.current && !drag.current.rotation) stop();
      const ctx = layout.current!.getContext('2d')!;
      ctx.resetTransform();
      ctx.clearRect(0, 0, el.width, el.height);
      ctx.scale(dpr, dpr);
      const model = makeScene(ctx, W, H, {...options,unselectedAlpha,night:darkPaper(options.paper??paper(dark))} as ExploreOpts);
      scene.current = { ...model, dpr, driver: engine.current!, overlay: latest.current!.overlay, adjacent: latest.current!.adjacent };
      if (model.axes && probe) el.dataset.axes = JSON.stringify(model.axes);
      if(model.bubble&&options.reportBubbles){
        const {points}=model;
        const circles=Array(model.rows).fill(null);
        for(let j=0;j<points.count;j++)circles[points.slots[j]]={x:points.x[j],y:points.y[j],radius:points.radius[j]};
        options.reportBubbles({width:W,height:H,circles});
      }
      el.dataset.anchor = JSON.stringify(anchor(model));
      if (probe && ['HISTOGRAM','matrix'].includes(options.kind)) el.dataset.intervals = JSON.stringify(
        model.bars.map(({index, x, y, w, h}, j) => [index ?? j, x + w / 2, y + h / 2]));
      setCaption(model.caption);
      setHover('');
      paint(el, scene.current, latest.current!.selected);
    }
    build();
    const observer = new ResizeObserver(([entry]) => {
      if (
        !scene.current ||
        Math.round(entry.target.clientWidth * scene.current.dpr) !== el.width ||
        Math.round(entry.target.clientHeight * scene.current.dpr) !== el.height
      )
        build();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [options, probe,dark,unselectedAlpha]);
  useLayoutEffect(() => {
    if (!scene.current) return;
    scene.current.overlay = overlay as ExploreScene['overlay'];
    if (scene.current.adjacent !== adjacent) {
      if (scene.current.adjacent?.size || adjacent?.size) {
        scene.current.base = null;
        scene.current.lastDrawn = null;
      }
      scene.current.adjacent = adjacent;
    }
    paint(canvas.current, scene.current, selected, drag.current || held.current);
  }, [selected,overlay,adjacent]);
  useLayoutEffect(() => {
    window.addEventListener('blur', stop);
    return () => {
      window.removeEventListener('blur', stop);
      stop();
    };
  }, []);
  function point(e: React.MouseEvent<HTMLElement | SVGElement>) {
    const rect = canvas.current!.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top];
  }
  const suppressMenu=useRef(0);
  function down(e: React.PointerEvent<HTMLElement | SVGElement>) {
    const auxiliary=navigate&&(e.button===2||e.button===1);
    if ((!auxiliary&&e.button!==0) || drag.current || !scene.current) return;
    if(auxiliary)e.preventDefault();
    suppressMenu.current=0;
    cancelAnimationFrame(tick.current);
    tick.current = 0;
    const pos = point(e);
    e.currentTarget.focus({ preventScroll: true });
    if (e.currentTarget.isConnected) {
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch (err) {
        if (e.isTrusted) throw err;
      }
    }
    drag.current = {
      ...arm(e, pos, rotate ? null : held.current?.box, options.shape),
      start: pos,
      current: pos,

      rotation: rotate||auxiliary ? {angles:options.angles!,roll:options.roll,zoom:options.zoom,pan:options.pan,
        w:e.currentTarget.clientWidth,h:e.currentTarget.clientHeight} : null,
      action:auxiliary?(e.button===1?'pan':'zoom'):'rotate',
    };
  }
  function update(g: ExploreGesture, p: number[]) {
    if (g.rotation) {
      g.moved ||= Math.hypot(p[0]-g.start[0],p[1]-g.start[1])>2;
      g.current = p;
      return;
    }
    g.box = advance(g, p);
    g.start = g.box.slice(0, 2);
    g.current = g.box.slice(2);
  }
  function dismiss() {
    held.current = null;
    stop();
  }
  function apply(g: ExploreGesture, finish: boolean) {
    if (g.rotation) {
      if(g.action!=='rotate'){
        if(g.moved)navigate!(g.rotation,g.action,g.current[0]-g.start[0],g.current[1]-g.start[1]);
        return;
      }
      const {angles,roll}=arcball(g.rotation,g.start,g.current);
      setAngles!(angles,roll);
      return;
    }
    const slots = hits(scene.current!, g.start, g.current, g.shape);
    if(finish&&scene.current!.bubble&&!g.moved&&g.mode==='replace'){
      const previous=new Set(selected);
      onSelect(slots.filter(slot=>!previous.has(slot)),'replace');
    }else if (finish) onSelect(slots, g.mode, !g.moved);
    else {
      if (onPreview) {
        g.preview = true;
        onPreview(slots, g.mode);
      }
      paint(canvas.current, scene.current!, selected, g);
    }
  }
  function move(e: React.PointerEvent<HTMLElement | SVGElement>) {
    const g = drag.current,
      p = point(e);
    if (!g && scene.current) {
      canvas.current!.style.cursor = rotate ? 'grab' : inside(held.current?.box, [p[0],p[1]], options.shape) ? 'move' : 'crosshair';
      if (tick.current) return;
      tick.current = requestAnimationFrame(() => {
        tick.current = 0;
        if (!canvas.current || !scene.current || drag.current) return;
        const slots = hits(scene.current, p, p);
        if (!slots.length) {
          setHover('');
          return;
        }
        const i = slots[0];
        if (options.kind === 'HISTOGRAM') {
          const bar = scene.current.bars.find((b: HistogramBar) => b.slots[0] === i);
          if (bar) {
            setHover({index:bar.index!,name:bar.name!});
            return;
          }
        }
        setHover(
          slots.length > 1
            ? slots.length + ' ' + (options.kind==='bubble'?options.t!('overlapping bubbles'):'observations in bin')
            : 'Key ' +
                data.keys[i] +
                ' · ' +
                options.names.map((k: string,j: number) => (options.axisLabels?.[j]??k) + ' ' + fmt(data.columns[k][i])).join(' · ')
        );
      });
      return;
    }
    if (!g || g.id !== e.pointerId) return;
    // Pointer Events reports a chord as pointermove, with no second
    // pointerdown. Keep the pan latched until the final button is released.
    if(navigate&&g.rotation&&(e.buttons&3)===3&&g.action!=='pan'){
      if(g.moved){
        g.start=g.current;
        g.rotation={...g.rotation,zoom:options.zoom,pan:options.pan};
      }
      g.action='pan';
    }
    update(g, p);
    if (!g.rotation && !g.moved) return;
    if (!tick.current)
      tick.current = requestAnimationFrame(() => {
        tick.current = 0;
        if (drag.current === g) apply(g, false);
      });
  }
  function up(e: React.PointerEvent<HTMLElement | SVGElement>) {
    const g = drag.current;
    if (!g || g.id !== e.pointerId) return;
    drag.current = null;
    cancelAnimationFrame(tick.current);
    tick.current = 0;
    update(g, point(e));
    if(g.rotation&&g.action!=='rotate'){
      if(g.moved)suppressMenu.current=performance.now()+400;
      else if(g.menu){
        // macOS may send contextmenu before pointerup. Replay a stationary
        // click on the plot container, never after a zoom or pan.
        e.currentTarget.parentElement!.dispatchEvent(new MouseEvent('contextmenu',{
          bubbles:true,cancelable:true,button:2,clientX:e.clientX,clientY:e.clientY}));
      }
    }
    if (!g.rotation) {
      if (g.moving && !g.moved) return;
      held.current = g.moved ? g : null;
    }
    paint(canvas.current, scene.current!, selected, held.current);
    apply(g, true);
  }
  return (
    <>
      <div className="xp-area">
        <canvas
          data-layer="fallback"
          ref={canvas}
          role="img"
          aria-label={titles[options.kind as keyof typeof titles] + ' · ' + (options.axisLabels??options.names).join(', ')}
          tabIndex={0}
          style={{ cursor: rotate ? 'grab' : 'crosshair' }}
          onPointerDown={down}
          onContextMenu={(e) => {
            e.preventDefault();
            if(navigate&&drag.current?.rotation){
              drag.current.menu=true;
              e.stopPropagation();
            }else if(navigate&&performance.now()<suppressMenu.current)e.stopPropagation();
            if (!options.contextMenu) dismiss();
          }}
          onPointerMove={move}
          onPointerUp={up}
          onPointerLeave={() => setHover('')}
          onPointerCancel={stop}
          onLostPointerCapture={() => {
            if (drag.current) stop();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              if (drag.current) stop();
              else {
                dismiss();
                onSelect([], 'replace');
              }
            }
            if (
              options.kind === '3d' &&
              ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)
            ) {
              e.preventDefault();
              const [a, b] = options.angles!;
              setAngles!([
                (a + (e.key === 'ArrowLeft' ? -5 : e.key === 'ArrowRight' ? 5 : 0)) % 360,
                Math.max(-90, Math.min(90, b + (e.key === 'ArrowDown' ? 5 : e.key === 'ArrowUp' ? -5 : 0))),
              ]);
            }
          }}
        />
        <canvas ref={marks} aria-hidden="true" data-layer="marks" />
        <canvas ref={layout} aria-hidden="true" data-layer="layout" />
        {children}
      </div>
      <div className="xp-caption" title={status}>
        {status}
      </div>
    </>
  );
}

export const style = `
.xp-root,.xp-root *{box-sizing:border-box;-webkit-app-region:no-drag}
.xp-root{display:flex;flex-direction:column;width:100%;height:100%;min-width:0;min-height:0;background:white;font:13px system-ui,sans-serif;color:#173f60;user-select:none;font-variant-numeric:tabular-nums}
.xp-root .xp-row{display:flex;gap:9px;align-items:center;flex-wrap:wrap;padding:9px 14px;border-bottom:1px solid #d9e3eb}
.xp-root .xp-title{font-size:16px;font-weight:650;letter-spacing:-.25px}
.xp-root .xp-file{max-width:22%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:#52738a}
.xp-root .xp-count{color:#984012;font-weight:600;margin-left:auto;font-size:12px}
.xp-root .xp-controls{background:#f6fafc;font-size:12px;gap:6px 12px}
.xp-root label{display:inline-flex;align-items:center;gap:5px}
.xp-root button,.xp-root select{color:#143e5a;background:white;border:1px solid #bfd1df;font:500 12px system-ui;padding:4px 7px;border-radius:5px;max-width:113px;cursor:pointer;min-height:27px}
.xp-root button:hover,.xp-root select:hover{border-color:#00857d}
.xp-root button[aria-pressed=true]{background:#067770;color:white;border-color:#067770}
.xp-root .xp-area{flex:1;min-height:155px;position:relative;margin:4px 8px 0}
.xp-root .xp-area canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:auto;touch-action:none;z-index:0;outline-offset:-2px}
.xp-root canvas[data-layer="fallback"]{z-index:2}
.xp-root canvas[data-layer="marks"]{z-index:1;pointer-events:none}
.xp-root canvas[data-layer="layout"]{pointer-events:none}
.xp-root .xp-caption{font-size:12px;line-height:27px;height:28px;padding:0 15px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:#3f617e}
.xp-root .xp-foot{display:flex;align-items:center;gap:13px;padding:8px 14px;border-top:1px solid #d9e3eb;font-size:11px;color:#476580}
.xp-root .xp-foot button{margin-left:auto}
.xp-root .xp-foot span:before{content:'';display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--cube-selection,#ff6809);margin-right:5px}
.xp-root .xp-empty{margin:auto;padding:1rem}
`;

export function Explore({
  initialFacet = 'scatter',
  kind,
  data,
  selected = [],
  onSelect,
  onPreview,
  onCancel,
  onClose,
  onStatistics,
  run,
}: {
  initialFacet?: string;
  kind: string;
  data: ExploreData;
  selected?: number[];
  onSelect: SelectSlots;
  onPreview: SelectSlots;
  onCancel: () => void;
  onClose: () => void;
  onStatistics?: (statistics: LegacyRecord | null) => void;
  run: RunModel;
}) {
  const cols = Object.keys(data.columns);
  const multi = kind === 'pcp' || kind === 'matrix';
  const min = kind === 'box' ? 1 : kind === '3d' || kind === 'conditional' ? 3 : 2;
  const max = kind === 'pcp' ? 6 : 4;
  const choices = Array.from(new Set([...[data.x, data.y].filter((c): c is string => !!c && cols.includes(c)), ...cols]));
  const [names, setNames] = useState(() => choices.slice(0, multi || kind === 'conditional' ? 4 : min));
  const [hinge, setHinge] = useState(1.5),
    [standard, setStandard] = useState(false);
  const [facet, setFacet] = useState(initialFacet);
  const [angles, setAngles] = useState(camera),
    [rotate, setRotate] = useState(false);
  const [delta, setDelta] = useState(0.02);
  const [span, setSpan] = useState(0.2),
    [iterations, setIterations] = useState(5);
  const ready = names.length >= min && names.every((name) => cols.includes(name));
  // Keep fit requests off the render thread. Serialize rapid edits and discard
  // superseded requests before dispatch or before showing a late response.
  const queue = useRef(Promise.resolve()),
    submit = useRef(run);
  submit.current = run;
  const [smooth, setSmooth] = useState<ExploreSmooth | null>(null);
  const request = useMemo(
    () => (kind === 'lowess' && ready ? { model: 'lowess' as const, x: names, span, iterations, delta } : null),
    [kind, names, span, iterations, delta, ready]
  );
  useEffect(() => {
    if (!request) return;
    let obsolete = false;
    queue.current = queue.current.then(async () => {
      if (obsolete) return;
      try {
        const values = await runModel(submit.current,request);
        if (!obsolete) setSmooth({ request, values });
      } catch (e) {
        if (!obsolete) setSmooth({ request, error: errorMessage(e) });
      }
    });
    return () => {
      obsolete = true;
    };
  }, [request]);
  const response = smooth?.request === request ? smooth : null;
  const curve = response?.values;
  const box = useMemo(
    () => (kind === 'box' && ready ? boxStats(data.columns[names[0]], hinge) : null),
    [data.columns, kind, names, hinge, ready]
  );
  const options = useMemo(
    () => ({ kind, columns: data.columns, names, hinge, standard, angles, facet, curve, delta, box }),
    [kind, data.columns, names, hinge, standard, angles, facet, curve, delta, box]
  );
  // Emit the same computed values that the canvas consumes. Selection and
  // camera-only repaints cannot trigger a second numerical fit.
  const listener = useRef(onStatistics);
  listener.current = onStatistics;
  useEffect(() => {
    if (!box && !curve) return;
    const values = box ? [box.min, box.q1, box.median, box.q3, box.max] : curve;
    listener.current?.({ kind, names, values });
  }, [kind, names, box, curve]);

  function change(j: number, v: string) {
    const next = names.slice();
    const prev = next.indexOf(v);
    if (prev >= 0) next[prev] = names[j];
    next[j] = v;
    setNames(next);
  }
  function select(title: string, value: number | string, values: (number | string)[], fn: (value: string) => void, label: (x: string) => React.ReactNode = x => x) {
    return (
      <label>
        {title}
        <select aria-label={title} value={value} onChange={(e) => fn(e.target.value)}>
          {values.map((v) => (
            <option value={v} key={v}>
              {label(String(v))}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <div data-explore={kind} className="xp-root">
      <style>{style}</style>
      <div className="xp-row">
        <div className="xp-title">{titles[kind as keyof typeof titles]}</div>
        <div className="xp-file" title={data.name}>
          {data.name}
        </div>
        <span className="xp-count">
          {selected.length} / {data.keys.length} selected
        </span>
        {onClose && (
          <button onClick={onClose} aria-label="Close plot">
            Close
          </button>
        )}
      </div>
      {!ready ? (
        <div className="xp-empty">Choose a layer with at least {min} numeric variables.</div>
      ) : (
        <>
          <div className="xp-row xp-controls">
            {names.map((n, j) => {
              if (kind === 'conditional' && facet !== 'scatter' && j === 1) return null;
              const label = multi
                ? 'Axis ' + (j + 1)
                : kind === 'box'
                ? 'Variable'
                : kind === 'conditional'
                ? ['X', 'Y', 'Columns', 'Rows'][j]
                : ['X', 'Y', 'Z'][j];
              return (
                <label key={j}>
                  {multi ? j + 1 : label}
                  <select
                    aria-label={label}
                    data-field={j}
                    value={n}
                    onChange={(e) => change(j, e.target.value)}
                  >
                    {cols.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
              );
            })}
            {multi && names.length < Math.min(cols.length, max) && (
              <button onClick={() => setNames([...names, cols.find((v) => !names.includes(v))!])}>
                + Axis
              </button>
            )}
            {multi && names.length > min && (
              <button onClick={() => setNames(names.slice(0, -1))}>− Axis</button>
            )}
            {kind === 'conditional' &&
              select('Plot', facet, Object.keys(conditional), setFacet, (v) => conditional[v as keyof typeof conditional])}
            {(kind === 'box' || (kind === 'conditional' && facet === 'box')) &&
              select('Hinge', hinge, [1.5, 3], v => setHinge(+v))}
            {kind === 'pcp' && (
              <label>
                <input type="checkbox" checked={standard} onChange={(e) => setStandard(e.target.checked)} />
                Standardized data
              </label>
            )}
            {kind === 'lowess' && (
              <>
                {select('Span', span, [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1], v => setSpan(+v))}
                {select('Delta', delta, [0.01, 0.02, 0.05, 0.1], v => setDelta(+v))}
                {select('Iterations', iterations, [0, 1, 2, 3, 4, 5, 10], v => setIterations(+v))}
              </>
            )}
            {kind === '3d' && (
              <>
                <button aria-pressed={!rotate} onClick={() => setRotate(false)}>
                  Brush
                </button>
                <button aria-pressed={rotate} onClick={() => setRotate(true)}>
                  Rotate
                </button>
                <button onClick={() => setAngles(camera)}>Reset view</button>
              </>
            )}
          </div>
          {request && !curve ? (
            <div className="xp-empty" role={response?.error ? 'alert' : 'status'}>
              {response?.error || 'Fitting LOWESS…'}
            </div>
          ) : (
            <Plot
              probe={Boolean(onStatistics)}
              {...{ data, options, selected, onSelect, onPreview, onCancel, rotate, setAngles }}
            />
          )}
          <div className="xp-foot">
            <span>Linked selection</span>
            {rotate
              ? 'Drag or use arrow keys to rotate'
              : 'Drag inside a box to move · Shift add · Alt subtract · Ctrl / ⌘ toggle'}
            <button onClick={() => onSelect([], 'replace')} disabled={!selected.length}>
              Clear
            </button>
          </div>
        </>
      )}
    </div>
  );
}
