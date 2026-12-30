import type {StudyGeometry} from './types.ts';
import type {LegacyRecord, StudyData, SelectSlots, SelectionMode} from './types.ts';
import {ReportTextArea} from './TextReport.tsx';
import {ClassicIcon} from './ClassicIcon.tsx';
import {SeedControl} from './SeedControl.tsx';
import {clusterSwatch} from './clusterViews.ts';
import {usePlotText} from './locale.tsx';
import { useMapBrush } from './Brush.tsx';
import { TsneErrorTrace } from './TsneErrorTrace.tsx';
import React, { useEffect, useMemo, useState } from 'react';
import { buildGeometry } from './Models.tsx';

export type AdvancedParams = Record<string, string | number> & {
  boundField: string;
  search: string;
  upperField: string;
  affinity: string;
  minSize: number;
  maxSize: number;
  bound: number;
  upperBound: number;
};

type SearchControls = LegacyRecord & {
  seeded: boolean;
  change: (changes: LegacyRecord) => void;
  auto?: number;
  serial?: boolean;
  trace?: boolean;
};

type AdvancedData = StudyData & {
  geometry: StudyGeometry[];
};

export type AdvancedMapStyle = {
  categoryLabels?: Record<number | string, string> | (string | null)[];
  shape?: string;
  background?: string;
};

type AdvancedResult = LegacyRecord & {
  metrics: LegacyRecord & {sizes: number[]; kl: number; lowerSums: number[]; upperSums: number[]};
  groups: (LegacyRecord & {slots: number[]})[];
  frames: AdvancedFrameItem[];
  trace: {iteration: number; error: number}[];
};

type AdvancedPauseRef = {
  current: (() => void) | null;
};

type AdvancedFrameItem = LegacyRecord & {
  iteration: number;
  points: number[][];
};


const choices = {
  fastSwap: { on: 'On', off: 'Off' },
  affinity: { knn: 'K-NN', mutual: 'Mutual K-NN', gaussian: 'Gaussian' },
  transform: {
    zscore: 'Standardize (Z)',
    raw: 'Raw',
    range: 'Range Standardize',
    adjust: 'Range Adjust',
    mad: 'Standardize (MAD)',
    demean: 'Demean',
  },
  init: { 'kmeans++': 'K-Means++', random: 'Random' },
  distance: { euclidean: 'Euclidean', manhattan: 'Manhattan' },
  search: { azp: 'AZP', tabu: 'AZP-Tabu', sa: 'AZP-SA' },
  weights: { queen: 'Queen', rook: 'Rook' },
};
const labels = {
  fastSwap: 'Fast Swap',
  alpha: 'Significance level',
  permutations: 'Permutations',
  perplexity: 'Perplexity',
  theta: 'Theta',
  iterations: 'Max Iteration',
  learningRate: 'Learning Rate',
  momentum: 'Momentum',
  finalMomentum: 'Final Momentum',
  switch: 'Iteration Switch Momentum',
  seed: 'Use Specified Seed',
  affinity: 'Affinity',
  neighbors: 'Number of Neighbors',
  sigma: 'Sigma',
  transform: 'Transformation',
  init: 'Initialization',
  starts: 'Re-runs',
  distance: 'Distance Function',
  weights: 'Weights',
  search: 'Method',
  tabu: 'Tabu Length',
  cooling: 'Cooling Rate',
  minSize: 'Min Region Size',
  maxSize: 'Max Region Size (0 = none)',
  upperField: 'Upper Bound Variable',
  upperBound: 'Maximum Sum',
  bound: 'Minimum Sum',
  boundField: 'Bound Variable',
  initialField: 'Initial Regions',
};
export function optionsForRun(params: Record<string,string|number>) {
  return Object.fromEntries(
    Object.entries(params as Record<string,string|number>).map(([k, v]) => [
      k,
      choices[k as keyof typeof choices] || ['boundField', 'upperField', 'initialField'].includes(k) ? v : Number(v),
    ])
  );
}

export function Parameters({ kind, params, change, columns, searchControls, data, labelFor=f=>f, manageWeights }: {
  kind: string;
  params: Record<string,string|number>;
  change: (k: string, value: number | string) => void;
  columns: string[];
  searchControls?: SearchControls | false | null;
  data: AdvancedData | null;
  labelFor?: (field: string) => string;
  manageWeights: (() => Promise<void | LegacyRecord>) | undefined;
}) {
  const t=usePlotText();
  const weights=data?.hasWeights?{...choices.weights,active:'Active spatial weights'}:choices.weights;
  const total=data&&params.boundField?data.columns[params.boundField].reduce((s,v)=>s+v,0):0;
  const disabled = (k: string) =>
    (data && k==='minSize' && !!params.boundField) ||

    (k === 'iterations' && params.search === 'azp') ||
    (k === 'bound' && !params.boundField) ||
    (k === 'upperBound' && !params.upperField)
      ? true
      : k === 'neighbors'
      ? params.affinity === 'gaussian'
      : k === 'sigma'
      ? params.affinity !== 'gaussian'
      : k === 'tabu'
      ? params.search !== 'tabu'
      : k === 'cooling' && params.search !== 'sa';
  return Object.entries(params as Record<string,string|number>).map(([k, v]) => {
    const seed=!!searchControls && k==='seed';
    if(seed&&kind==='tsne')return <SeedControl key={k} fixed={searchControls.seeded} seed={+v}
      onFixed={seeded=>searchControls.change({seeded})} onSeed={value=>change(k,value)}/>;
    const auto=kind==='azp' && k==='iterations' && params.search==='tabu';
    const binding = {
      'data-setting': k,
      value: v,
      disabled: disabled(k)||(seed&&!searchControls.seeded),
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => change(k, e.target.value),
    };
    return (
      <React.Fragment key={k}>
      {seed&&<label><input type="checkbox" data-seed-check="" style={{width:'auto'}} checked={searchControls.seeded}
          onChange={e=>searchControls.change({seeded:e.target.checked})}/>{t('Use Specified Seed')}</label>}
      <label>
        {k === 'minSize' && <span className="region-divider">{t('Region constraints')}</span>}
        {k === 'k'
          ? kind === 'azp'
            ? t('Number of Regions')
            : t('Number of Clusters')
          : k==='starts' && kind==='maxp' ? t('Number of Iterations')
          : k==='starts' && kind==='azp' ? t('ARiSeL Re-runs')
          : k==='iterations' && params.search==='sa' ? t('Maxit')
          : k === 'iterations' && params.search === 'tabu'
          ? t('ConvTabu')
          : kind==='spectral'&&k==='starts'?t('Initialization Re-runs')
          : kind==='spectral'&&k==='iterations'?t('Maximum Iterations')
          : kind==='maxp'&&k==='search'?t('Local Search')
          : seed ? t('Random seed') : t(labels[k as keyof typeof labels])}
        {['boundField', 'upperField', 'initialField'].includes(k) ? (
          <select {...binding}>
            <option value="">{t('None')}</option>
            {columns.map((c: string) => (
              <option key={c} value={c}>{labelFor(c)}</option>
            ))}
          </select>
        ) : choices[k as keyof typeof choices] ? (
          <select {...binding}>
            {Object.entries<string>(k==='weights'?weights:kind==='maxp'&&k==='search'?{azp:'Greedy',tabu:'Tabu Search',sa:'Simulated Annealing'}:searchControls && k==='search'?{azp:'AZP',tabu:'AZP-Tabu Search',sa:'AZP-Simulated Annealing'}:choices[k as keyof typeof choices]).map(([key, name]) => (
              <option key={key} value={key}>
                {t(name)}
              </option>
            ))}
          </select>
        ) : (
          <input {...binding} required={!auto} type="number" step={seed?1:'any'} min={seed?0:undefined} max={seed?4294967295:undefined} placeholder={auto&&searchControls?'Auto · '+searchControls.auto:undefined} />
        )}
        {data&&k==='bound'&&total>0&&<span>{t('Percent of total')} · {(100*Number(v)/total).toFixed(2)}%
          <input type="range" data-zone-percent="" min="0" max="100" step=".1" value={Number(v)*100/total}
            onChange={e=>change('bound',total*+e.target.value/100)}/></span>}
        {auto && <span>{t('Leave blank to use max(10, rows ÷ regions) rounded down.')}</span>}
        {searchControls&&k==='initialField'&&<span>{t('Choose a saved cluster indicator with labels from 1 to the number of regions.')}</span>}
      </label>
      {k==='weights'&&manageWeights&&<button type="button" data-zone-manager="" onClick={manageWeights}>
        <ClassicIcon id="weights22" size={17}/> {t('Weights Manager')}…
      </button>}
      {seed&&kind!=='maxp'&&params.search==='sa'&&<label>
        <input type="checkbox" data-serial-order="" style={{width:'auto'}} checked={!!searchControls.serial}
          onChange={e=>searchControls.change({serial:e.target.checked,...(e.target.checked?{trace:true}:{})})}/>
        {t('Use GeoDa serial search order')}
        <span>{t('Reproduce the Boost 1.90 candidate order and rounding. This can take longer on large data.')}</span>
      </label>}
      {seed&&kind!=='maxp'&&<label><input type="checkbox" data-search-trace="" style={{width:'auto'}} checked={searchControls.trace}
        onChange={e=>searchControls.change({trace:e.target.checked})}/> {t('Inspect search steps')}</label>}
      </React.Fragment>
    );
  });
}

const palette = ['#227f89', '#a74970', '#6b67b5', '#c19235', '#277aa9', '#659144', '#8d5036', '#526181'];
export const swatch = (i: number) => palette[i] || 'hsl(' + Math.round((i * 137.5) % 360) + ' 47% 46%)';

export function Regions({ data, values, selected, onSelect, onPreview, onCancel, mode, medoids, children, pointColors, fit=false, mapStyle }: {
  data: AdvancedData;
  values: (number | string)[];
  selected: Set<number>;
  onSelect?: SelectSlots;
  onPreview?: SelectSlots;
  onCancel?: () => void;
  mode: SelectionMode;
  medoids?: number[];
  children?: React.ReactNode;
  pointColors?: string[] | null;
  fit?: boolean;
  mapStyle?: AdvancedMapStyle;
}) {
  const shapes = useMemo(() => buildGeometry(data.geometry), [data.geometry]);
  const viewBox=useMemo(()=>{
    if(!fit)return '0 0 500 250';
    let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;
    function add(x: number,y: number){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y)}
    for(const shape of shapes){
      if(Array.isArray(shape))add(...shape as [number,number]);
      else if(shape)for(const [,x,y] of shape.matchAll(/[ML]([^,]+),([^MLZ]+)/g))add(+x,+y);
    }
    const pad=Math.max(6,(r-l)*.035,(b-t)*.035);
    return [l-pad,t-pad,r-l+2*pad,b-t+2*pad].join(' ');
  },[shapes,fit]);
  const brush = useMapBrush(shapes, { onSelect, onPreview, onCancel,shape:mapStyle?.shape });
  if (!shapes.some(Boolean)) return null;
  return (
    <div className="aplot">
      <svg {...brush.bind} aria-label="Cluster Map" data-regions="" viewBox={viewBox} data-cluster-map={mapStyle?'':undefined}
        style={mapStyle?.background?{...brush.bind.style,background:mapStyle.background}:brush.bind.style}>
        {shapes.map((shape, i) => {
          if (!shape) return null;
          const props = {
            'data-slot': i,
            'data-medoid': medoids?.includes(i) || undefined,
            'data-selected': selected.has(i),
            fill: medoids?.includes(i) ? '#13202b' : pointColors?pointColors[i]:values[i] === 0 ? '#bcc5cc' : swatch((values[i] as number) - 1),
            stroke: selected.has(i)?'#ff7315':pointColors&&values[i]===0?'#8796a6':'white',
            strokeWidth: selected.has(i)?1.35:0.55,
            opacity: selected.size && !selected.has(i) ? 0.28 : 1,
            onClick: (e: React.MouseEvent) => onSelect?.([i], mode(e)),
          };
          const title = (
            <title>
              {data.keys[i]+' · '+(mapStyle?.categoryLabels?.[+values[i]]??values[i])}
            </title>
          );
          return Array.isArray(shape) ? (
            <circle key={i} {...props} cx={shape[0]} cy={shape[1]} r={3}>
              {title}
            </circle>
          ) : (
            <path key={i} {...props} d={shape} fillRule="evenodd">
              {title}
            </path>
          );
        })}
        {children}
        {brush.overlay}
      </svg>
    </div>
  );
}

export function RegionAudit({ labelFor=f=>f, result, params, selected, onSelect, mode }: {
  labelFor?: (field: string) => string;
  result: AdvancedResult;
  params: Record<string,string|number>;
  selected: Set<number>;
  onSelect: SelectSlots;
  mode: SelectionMode;
}) {
  const t=usePlotText();
  const { sizes, lowerSums, upperSums } = result.metrics;
  const cols = [
    [t('Members'), sizes, Number(params.minSize), Number(params.maxSize) || Infinity],
    ...(lowerSums ? [[labelFor(String(params.boundField))+' · '+t('Sum'), lowerSums, Number(params.bound), Infinity]] : []),
    ...(upperSums ? [[labelFor(String(params.upperField))+' · '+t('Sum'), upperSums, 0, Number(params.upperBound)]] : []),
  ] as [string, number[], number, number][];
  return (
    <details className="region-audit">
      <summary>{t('Check constraints')} · {sizes.length} {t('regions')}</summary>
      <table>
        <thead>
          <tr>
            <th>{t('Region')}</th>
            {cols.map(([name, , lo, hi], i) => (
              <th key={i}>
                {name}
                <br />
                {lo>0&&<span title={String(lo)}>≥ {+lo.toPrecision(6)}</span>}{' '}
                {isFinite(hi)&&<span title={String(hi)}>≤ {+hi.toPrecision(6)}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sizes.map((_: unknown, i: number) => {
            const slots = result.groups[i].slots;
            return (
              <tr key={i} data-region={i + 1}>
                <th>
                  <button
                    type="button"
                    aria-pressed={slots.length === selected.size && slots.every((j: number) => selected.has(j))}
                    onClick={(e) => onSelect(slots, mode(e))}
                  >
                    <i className="akey" style={{ '--swatch': clusterSwatch(i) }} />
                    {i + 1}
                  </button>
                </th>
                {cols.map(([, values, lo, hi], j) => {
                  const v = values[i],
                    pass = v >= lo && v <= hi;
                  return (
                    <td key={j} data-sum={v} data-pass={pass} title={String(v)}>
                      {Number(v.toPrecision(10)).toLocaleString('en-US', { maximumSignificantDigits: 10 })}
                      {!pass && <strong> {t('Out of bounds')}</strong>}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </details>
  );
}

export function Playback({ epoch, iterationLog, result, children, comparison, index, set, pauseRef, exact }: {
  epoch: number|string;
  iterationLog: string | null;
  result: AdvancedResult;
  children: (points: number[][], iteration: number, pause: () => void) => React.ReactNode;
  comparison?: ((points: number[][]) => React.ReactNode) | null;
  index: number;
  set: (index: number) => void;
  pauseRef: AdvancedPauseRef;
  exact: (step: number) => void;
}) {
  const t=usePlotText();
  const [step,setStep]=useState('');
  const frames = result.frames;
  const last = frames.length - 1;
  const [playing, play] = useState(false),
    [speed, delay] = useState(400);
  const [stop,freeze]=useState<number | null>(null);
  const [pair,showMap]=useState(false);
  useEffect(()=>{
    pauseRef.current=()=>play(false);
    return ()=>{pauseRef.current=null};
  },[pauseRef]);
  const limit=stop??last;
  const seek=(i: number)=>{play(false);set(i)};
  useEffect(() => {
    if (!playing) return;
    if (index === last) {
      play(false);
      return;
    }
    const timer = setTimeout(() => set(index + 1), speed);
    return () => clearTimeout(timer);
  }, [index, playing, speed, last]);
  return (
    <div className="aplot">
      <div className="abar">
        <button
          data-play="" disabled={stop!==null}
          onClick={() => {
            if (index === last) set(0);
            play(!playing);
          }}
        >
          {t(playing ? 'Pause' : 'Play')}
        </button>
        <button type="button" data-stop-replay="" disabled={stop!==null||index===last}
          onClick={()=>{play(false);freeze(index)}}>{t('Stop replay')}</button>
        <button type="button" disabled={index===0} data-previous-frame="" onClick={()=>seek(index-1)}>{t('Previous')}</button>
        <button type="button" disabled={index===limit} data-next-frame="" onClick={()=>seek(index+1)}>{t('Next')}</button>
        <button type="button" data-final-frame="" disabled={!playing && index===last}
          onClick={()=>{freeze(null);seek(last)}}>{t('Final')}</button>
        {comparison&&<label><input type="checkbox" style={{width:16,minHeight:15}} data-replay-map=""
          checked={pair} onChange={e=>showMap(e.target.checked)}/>{t('Compare with map')}</label>}
      </div>
      <div className="abar">
        <span data-iteration={frames[index].iteration}>
          {t('Iteration')} {frames[index].iteration} / {frames[last].iteration}
        </span>
        <input
          type="range"
          style={{ flex: 1, minWidth: 90 }}
          aria-label={t('Iteration')}
          min="0"
          max={limit}
          value={index}
          onChange={(e) => {
            play(false);
            set(+e.target.value);
          }}
        />
        <select
          aria-label={t('Speed')}
          value={speed}
          style={{ width: 78 }}
          onChange={(e) => delay(+e.target.value)}
        >
          <option value={800}>0.5×</option>
          <option value={400}>1×</option>
          <option value={200}>2×</option>
        </select>
      </div>
      <div className="abar">
        <input data-exact-iteration="" aria-label={t('Exact iteration')} type="number" min="1" max={frames[limit].iteration}
          placeholder={String(frames[index].iteration)} value={step} onChange={e=>setStep(e.target.value)} style={{width:86}}/>
        <button type="button" data-go-iteration="" disabled={!Number.isInteger(+step)||+step<1||+step>frames[limit].iteration}
          onClick={()=>{
            const at=frames.findIndex((f: AdvancedFrameItem)=>f.iteration===+step);
            if(at<0||at!==last&&frames[at].rank==null)exact(+step);
            else seek(at);
            setStep('');
          }}>{t('Go to iteration')}</button>
        <small>{t('Recompute with the same seed to inspect an unsaved step or its rank.')}</small>
      </div>
      {stop!==null&&<p role="status">{t('Replay stopped')} · {frames[stop].iteration}</p>}
      <div onPointerDownCapture={()=>play(false)} style={pair?{display:'grid',gap:8,gridTemplateColumns:'repeat(auto-fit,minmax(min(240px,100%),1fr))'}:{}}>
        <div style={{minWidth:0}}>{children(frames[index].points,frames[index].iteration,()=>play(false))}</div>
        {pair&&comparison?.(frames[index].points)}
      </div>
      {result.trace?.length>0&&<TsneErrorTrace trace={result.trace} frames={frames}
        index={index} limit={limit} seek={seek} final={result.metrics.kl}/>}
      <small>{frames.length} {t('sampled frames. Drag to pause and select.')}</small>
      {iterationLog&&<details className="region-audit" data-iteration-log="">
        <summary>{t('Iteration log')}</summary>
        <ReportTextArea title={t('Iteration log')} name="t-SNE" text={iterationLog} epoch={epoch}/>
      </details>}
      {result.trace && <details className="region-audit" data-trace="">
        <summary>{t('Iteration errors')} · {t('Final cost')} {result.metrics.kl.toFixed(6)}</summary>
        <p>{t('Only entries with saved coordinates can be opened.')}</p>
        <div style={{maxHeight:155,overflowY:'auto'}}>
          <table style={{width:'100%',fontVariantNumeric:'tabular-nums'}}>
            <thead><tr><th>{t('Iteration')}</th><th>{t('Error')}</th></tr></thead>
            <tbody>{result.trace.map(({iteration,error}: { iteration: number; error: number })=>{
              const at=frames.findIndex((f: AdvancedFrameItem)=>f.iteration===iteration);
              return <tr key={iteration} data-error-step={iteration}>
                <td>{at<0 ? iteration : <button disabled={at>limit} aria-pressed={index===at}
                  onClick={()=>{play(false);set(at)}}>{iteration}</button>}</td>
                <td>{error.toFixed(6)}</td>
              </tr>
            })}</tbody>
          </table>
        </div>
      </details>}
      {index !== last && (
        <p>{t('Save uses the displayed coordinates. Fit diagnostics and groups describe the final iteration.')}</p>
      )}
    </div>
  );
}
