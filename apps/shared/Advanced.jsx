import { useMapBrush } from './Brush.jsx';
import React, { useEffect, useMemo, useState } from 'react';
import { buildGeometry } from './Models.jsx';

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
export function optionsForRun(params) {
  return Object.fromEntries(
    Object.entries(params).map(([k, v]) => [
      k,
      choices[k] || ['boundField', 'upperField', 'initialField'].includes(k) ? v : Number(v),
    ])
  );
}

export function Parameters({ kind, params, change, columns }) {
  const disabled = (k) =>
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
  return Object.entries(params).map(([k, v]) => {
    const binding = {
      'data-setting': k,
      value: v,
      disabled: disabled(k),
      onChange: (e) => change(k, e.target.value),
    };
    return (
      <label key={k}>
        {k === 'minSize' && <span className="region-divider">Region constraints</span>}
        {k === 'k'
          ? kind === 'azp'
            ? 'Number of Regions'
            : 'Number of Clusters'
          : k==='starts' && kind==='maxp' ? 'Number of Iterations'
          : k==='starts' && kind==='azp' ? 'ARiSeL Re-runs'
          : k==='iterations' && params.search==='sa' ? 'Maxit'
          : k === 'iterations' && params.search === 'tabu'
          ? 'ConvTabu'
          : labels[k]}
        {['boundField', 'upperField', 'initialField'].includes(k) ? (
          <select {...binding}>
            <option value="">None</option>
            {columns.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        ) : choices[k] ? (
          <select {...binding}>
            {Object.entries(choices[k]).map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
        ) : (
          <input {...binding} required type="number" step="any" />
        )}
      </label>
    );
  });
}

const palette = ['#227f89', '#a74970', '#6b67b5', '#c19235', '#277aa9', '#659144', '#8d5036', '#526181'];
export const swatch = (i) => palette[i] || 'hsl(' + Math.round((i * 137.5) % 360) + ' 47% 46%)';

export function Regions({ data, values, selected, onSelect, onPreview, onCancel, mode, medoids, children }) {
  const shapes = useMemo(() => buildGeometry(data.geometry), [data.geometry]);
  const brush = useMapBrush(shapes, { onSelect, onPreview, onCancel });
  if (!shapes.some(Boolean)) return null;
  return (
    <div className="aplot">
      <svg {...brush.bind} aria-label="Cluster Map" data-regions="" viewBox="0 0 500 250">
        {shapes.map((shape, i) => {
          if (!shape) return null;
          const props = {
            'data-slot': i,
            'data-medoid': medoids?.includes(i) || undefined,
            fill: selected.has(i) ? '#ff6313' : medoids?.includes(i) ? '#13202b' : values[i] === 0 ? '#bcc5cc' : swatch(values[i] - 1),
            stroke: 'white',
            strokeWidth: 0.55,
            opacity: selected.size && !selected.has(i) ? 0.55 : 1,
            onClick: (e) => onSelect([i], mode(e)),
          };
          const title = (
            <title>
              {data.keys[i]+' · '+values[i]}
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

export function RegionAudit({ result, params, selected, onSelect, mode }) {
  const { sizes, lowerSums, upperSums } = result.metrics;
  const cols = [
    ['Members', sizes, Number(params.minSize), Number(params.maxSize) || Infinity],
    ...(lowerSums ? [[params.boundField + ' sum', lowerSums, Number(params.bound), Infinity]] : []),
    ...(upperSums ? [[params.upperField + ' sum', upperSums, 0, Number(params.upperBound)]] : []),
  ];
  return (
    <details className="region-audit">
      <summary>Check constraints · {sizes.length} regions</summary>
      <table>
        <thead>
          <tr>
            <th>Region</th>
            {cols.map(([name, , lo, hi], i) => (
              <th key={i}>
                {name}
                <br />
                {lo > 0 ? '≥ ' + lo : ''} {isFinite(hi) ? '≤ ' + hi : ''}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sizes.map((_, i) => {
            const slots = result.groups[i].slots;
            return (
              <tr key={i} data-region={i + 1}>
                <th>
                  <button
                    type="button"
                    aria-pressed={slots.length === selected.size && slots.every((j) => selected.has(j))}
                    onClick={(e) => onSelect(slots, mode(e))}
                  >
                    <i className="akey" style={{ '--swatch': swatch(i) }} />
                    {i + 1}
                  </button>
                </th>
                {cols.map(([, values, lo, hi], j) => {
                  const v = values[i],
                    pass = v >= lo && v <= hi;
                  return (
                    <td key={j} data-sum={v} data-pass={pass} title={String(v)}>
                      {Number(v.toPrecision(10)).toLocaleString('en-US', { maximumSignificantDigits: 10 })}
                      {!pass && <strong> Out of bounds</strong>}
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

export function Playback({ result, children }) {
  const frames = result.frames;
  const last = frames.length - 1;
  const [index, set] = useState(last),
    [playing, play] = useState(false),
    [speed, delay] = useState(400);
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
          data-play=""
          onClick={() => {
            if (index === last) set(0);
            play(!playing);
          }}
        >
          {playing ? 'Pause' : 'Play'}
        </button>
        <button disabled={!playing && index===last} onClick={()=>{play(false);set(last)}}>Final</button>
        <span data-iteration={frames[index].iteration}>
          Iteration {frames[index].iteration} / {frames[last].iteration}
        </span>
        <input
          type="range"
          style={{ flex: 1, minWidth: 90 }}
          aria-label="Iteration"
          min="0"
          max={last}
          value={index}
          onChange={(e) => {
            play(false);
            set(+e.target.value);
          }}
        />
        <select
          aria-label="Speed"
          value={speed}
          style={{ width: 78 }}
          onChange={(e) => delay(+e.target.value)}
        >
          <option value={800}>0.5×</option>
          <option value={400}>1×</option>
          <option value={200}>2×</option>
        </select>
      </div>
      {children(frames[index].points,frames[index].iteration,()=>play(false))}
      {result.trace && <details className="region-audit" data-trace="">
        <summary>Iteration errors · final cost {result.metrics.kl.toFixed(6)}</summary>
        <p>Errors are measured before each update. Plots show the updated coordinates. Play replays saved steps.</p>
        <div style={{maxHeight:155,overflowY:'auto'}}>
          <table style={{width:'100%',fontVariantNumeric:'tabular-nums'}}>
            <thead><tr><th>Iteration</th><th>Error</th></tr></thead>
            <tbody>{result.trace.map(({iteration,error})=>{
              const at=frames.findIndex(f=>f.iteration===iteration);
              return <tr key={iteration} data-error-step={iteration}>
                <td>{at<0 ? iteration : <button aria-pressed={index===at}
                  onClick={()=>{play(false);set(at)}}>{iteration}</button>}</td>
                <td>{error.toFixed(6)}</td>
              </tr>
            })}</tbody>
          </table>
        </div>
      </details>}
      {index !== last && (
        <p>Preview only. Statistics, groups and saved coordinates use the final iteration.</p>
      )}
    </div>
  );
}
