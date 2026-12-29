import {errorMessage} from './errorMessage.ts';
import type {LegacyRecord} from './types.ts';
import React, { useEffect, useMemo, useRef, useState } from 'react';

type SpatialConfig = LegacyRecord & {
  field: string;
  method: string;
  k?: number;
  distance?: number;
  permutations: number;
  seed: number;
  alpha: number;
  gal?: string | null;
};

type SpatialStats = LegacyRecord & {
  cluster: number[];
  significance: number[];
  z: number[];
  lag: number[];
  local: number[];
  p: number[];
  moran: number;
  global_p: number;
};

export type SpatialAnalysis = LegacyRecord & {
  config: SpatialConfig;
  inference: LegacyRecord & {bonferroni: number; fdr: number; tested: number};
  stats: SpatialStats;
  significance_legend: Parameters<typeof labels>[0];
  keys: string[];
  weights: LegacyRecord & {min: number; max: number; links: number; islands: number; gal: string};
  cluster_legend: {code: number; label: string; color: string}[];
};

type SpatialTheme = LegacyRecord & {
  columns: string[];
  field: string;
};

type SpatialRecentItem = LegacyRecord & {
  config: SpatialConfig;
  links: number;
};

const methods = {
  queen: 'Queen contiguity',
  rook: 'Rook contiguity',
  knn: 'K nearest neighbors',
  distance: 'Distance band',
  gal: 'Import GAL',
  gwt: 'Import binary GWT',
};
const show = (n: number) => (Number.isFinite(n) ? Number(n.toPrecision(6)).toString() : '—');

function download(name: string, text: string) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(
    new Blob([text], { type: name.endsWith('.csv') ? 'text/csv;charset=utf-8' : 'text/plain;charset=utf-8' })
  );
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const labels = (legend: {code: number; label: string}[]) => new Map<number,string>(legend.map(({ code, label }: { code: number; label: string }) => [code, label]));
function csv({ config, stats, keys, cluster_legend, significance_legend }: { config: SpatialConfig; stats: SpatialStats; keys: string[]; cluster_legend: Parameters<typeof labels>[0]; significance_legend: Parameters<typeof labels>[0] }, selected: number[]|Uint32Array) {
  const clusters = labels(cluster_legend),
    significance = labels(significance_legend);
  // IDs are untrusted text. Protect formulas when opened with a spreadsheet.
  const quote = (v: string|number|undefined) => {
    if (typeof v !== 'string') return v;
    const text = /^\s*[=+@-]/.test(v) ? "'" + v : v;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  const rows = [
    'key,field,z,lag_z,local_i,p,cluster_code,cluster,significance_code,significance,raw_significance_code,selected,method,k,distance_km,permutations,seed,alpha,global_i,global_p',
  ];
  const selection = new Set(selected);
  keys.forEach((key, i) => {
    const c = stats.cluster[i],
      band = c === 0 ? 0 : stats.significance[i];
    rows.push(
      [
        key,
        config.field,
        stats.z[i],
        stats.lag[i],
        stats.local[i],
        stats.p[i],
        c,
        clusters.get(c),
        band,
        significance.get(band),
        stats.significance[i],
        +selection.has(i),
        config.method,
        config.k,
        config.distance,
        config.permutations,
        config.seed,
        config.alpha,
        stats.moran,
        stats.global_p,
      ]
        .map(quote)
        .join(',')
    );
  });
  return rows.join('\r\n') + '\r\n';
}

// Serialize only on demand. A GWT triple repeats the origin for every edge.
// Canonical GAL always contains two lines per slot, including isolated rows.
function binaryGwt(gal: string) {
  const lines = gal.split('\n');
  const output = [lines[0]];
  for (let i = 1; i + 1 < lines.length; i += 2) {
    if (!lines[i + 1]) continue;
    const origin = lines[i].split(' ')[0];
    output.push(
      lines[i + 1]
        .split(' ')
        .map((id) => `${origin} ${id} 1`)
        .join('\n')
    );
  }
  return output.join('\n') + '\n';
}

// Inspect the directed neighborhood without publishing a brush transaction.
// For dense graphs keep the full ID list below the bounded preview.
function NeighborGraph({ origin, names, inspect }: { origin: string; names: string[]; inspect: (name: string) => void }) {
  const shown = names.slice(0, 12);
  if (!shown.length) return null;
  const node = (id: string, x: number, y: number, center = false) => (
    <g
      key={id}
      transform={`translate(${x} ${y})`}
      role={center ? undefined : 'button'}
      aria-label={center ? undefined : 'Inspect ' + id}
      tabIndex={center ? undefined : 0}
      style={{ cursor: center ? 'default' : 'pointer' }}
      onClick={() => inspect(id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          inspect(id);
        }
      }}
    >
      <title>{id}</title>
      <rect
        x="-32"
        y="-13"
        width="64"
        height="26"
        rx="8"
        stroke="#007975"
        fill={center ? '#007975' : '#eff8fa'}
      />
      <text textAnchor="middle" y="4" fill={center ? 'white' : '#164561'} fontSize="11">
        {id.length > 8 ? id.slice(0, 7) + '…' : id}
      </text>
    </g>
  );
  const nodes = shown.map((name, i): [string,number,number] => {
    const angle = ((i + 0.5) * 2 * Math.PI) / shown.length;
    return [name, 225 + 180 * Math.cos(angle), 100 + 83 * Math.sin(angle)];
  });
  return (
    <>
      <svg id="neighbor-graph" width="100%" viewBox="0 0 450 200" aria-label="Outgoing neighbors">
        {nodes.map(([id, x, y]: [string, number, number]) => (
          <path d={`M225,100 L${x},${y}`} key={id} stroke="#81a5b3" />
        ))}
        {nodes.map(([id, x, y]: [string, number, number]) => node(id, x, y))}
        {node(origin, 225, 100, true)}
      </svg>
      <small>
        Choose a neighbor to inspect its links. {names.length > shown.length ? 'First 12 shown.' : ''}
      </small>
    </>
  );
}
function Neighbors({ keys, gal, first }: { keys: string[]; gal: string; first: number }) {
  const [key, setKey] = useState(keys[first]);
  const lines = useMemo(() => gal.split('\n'), [gal]);
  const i = keys.indexOf(key);
  const row = i >= 0 ? lines[2 + i * 2].trim() : '';
  const ids = row ? row.split(' ') : [];
  const names = lines[0].endsWith(' ogc_fid') ? ids.map((id) => keys[+id - 1]) : ids;
  return (
    <details className="sp-neighbors">
      <summary>Inspect neighbors</summary>
      <label>
        Row key
        <input id="spatial-key" value={key} onChange={(e) => setKey(e.target.value)} />
      </label>
      <NeighborGraph origin={key} names={names} inspect={setKey} />
      <p id="spatial-neighbors">
        {i < 0
          ? 'Unknown key'
          : names.length
          ? names.length + ' neighbors · ' + names.join(', ')
          : 'No neighbors'}
      </p>
    </details>
  );
}
function sameWeights(a:SpatialConfig,b:SpatialConfig) {
  return ['method', 'k', 'distance', 'gal'].every((key) => a[key] === b[key]);
}
function SignificanceFilter({ analysis, apply }: { analysis: SpatialAnalysis; apply: (value: SpatialConfig) => void }) {
  const { config, inference } = analysis;
  const [kind, set] = useState('fdr');
  const [custom, edit] = useState(String(config.alpha));
  const [error, fail] = useState('');
  if (!inference) return null;
  const cutoff = kind === 'custom' ? +custom : inference[kind as 'bonferroni'|'fdr'];
  const valid = cutoff > 0 && cutoff <= 0.05;
  return (
    <details style={{margin: '10px 0'}}>
      <summary id="significance-filter" style={{ cursor: 'pointer' }}>Significance Filter</summary>
      <label>Custom Inference
        <select id="inference-method" value={kind} onChange={e => set(e.target.value)}>
          <option value="alpha">Unadjusted · 0.05</option>
          <option value="bonferroni">Bonferroni · {show(inference.bonferroni)}</option>
          <option value="fdr">False Discovery Rate · {show(inference.fdr)}</option>
          <option value="custom">Custom p-value</option>
        </select>
      </label>
      {kind === 'custom' && <input type="number" aria-label="Custom p-value" min="0" max="0.05"
        step="any" value={custom} onChange={e => edit(e.target.value)}/>}
      <p>{inference.tested} tests · α = 0.05 · {valid ? analysis.stats.p.filter((v: number) =>
        Number.isFinite(v) && v <= cutoff).length + ' significant' : 'Enter a p-value in (0, 0.05]'}</p>
      {valid && cutoff < 1 / (1 + config.permutations) &&
        <p>Below permutation resolution. Increase Permutations for finer inference.</p>}
      <button type="button" id="inference-apply" disabled={!valid}
        onClick={async () => {
          fail('');
          try { await apply({ ...config, alpha: cutoff }); }
          catch(e) { fail(errorMessage(e) || String(e)); }
        }}>Apply to current analysis</button>
      {error && <p role="alert">{error}</p>}
    </details>
  );
}

function Results({ analysis, selected, onDownload, onViews, onClear, onApply }: {
  analysis: SpatialAnalysis;
  selected: number[]|Uint32Array;
  onDownload: (name: string, text: string) => void;
  onViews?: (() => void) | null;
  onClear: () => void;
  onApply: (config: SpatialConfig) => Promise<void>;
}) {
  const { config, stats, keys, weights } = analysis;
  const clusters = labels(analysis.cluster_legend);
  const preview = selected.length ? selected.slice(0, 50) : keys.slice(0, 50).map((_: unknown, i: number) => i);
  return (
    <div className="sp-results">
      <h3>
        {config.field} · {methods[config.method as keyof typeof methods]}
      </h3>
      <div className="sp-numbers">
        <div>
          Global Moran’s I<output id="spatial-i">{show(stats.moran)}</output>
        </div>
        <div>
          Permutation p<output>{show(stats.global_p)}</output>
        </div>
        <div>
          Neighbors
          <output>
            {weights.min} – {weights.max}
          </output>
        </div>
        <div>
          Directed links<output>{weights.links}</output>
        </div>
        <div>
          Islands<output>{weights.islands}</output>
        </div>
      </div>
      <p>
        {config.permutations} permutations · Seed {config.seed} · α = {config.alpha} · Row-standardized
      </p>
      <p>
        {selected.length ? selected.length + ' selected' : keys.length + ' rows'} · First {preview.length}{' '}
        shown
      </p>
      <SignificanceFilter analysis={analysis} apply={onApply} />
      <div className="sp-preview">
        <table aria-label="Local Moran results">
          <thead>
            <tr>
              <th>Key</th>
              <th>z</th>
              <th>Lag z</th>
              <th>Local I</th>
              <th>p</th>
              <th>Cluster</th>
            </tr>
          </thead>
          <tbody>
            {Array.from(preview as ArrayLike<number>, (i) => (
              <tr key={i}>
                <td>{keys[i]}</td>
                <td>{show(stats.z[i])}</td>
                <td>{show(stats.lag[i])}</td>
                <td>{show(stats.local[i])}</td>
                <td>{show(stats.p[i])}</td>
                <td>{clusters.get(stats.cluster[i])}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {weights.gal && <Neighbors keys={keys} gal={weights.gal} first={selected[0] ?? 0} />}
      <div className="sp-actions">
        {onViews && (
          <button type="button" id="spatial-views" onClick={onViews}>
            Show plots
          </button>
        )}
        <button
          type="button"
          id="spatial-export"
          onClick={() => onDownload('local-moran.csv', csv(analysis as Parameters<typeof csv>[0], selected))}
        >
          Results CSV
        </button>
        {weights.gal && (
          <button
            type="button"
            id="spatial-export-gal"
            onClick={() => onDownload('weights.gal', weights.gal)}
          >
            Weights GAL
          </button>
        )}
        {weights.gal && (
          <button
            type="button"
            id="spatial-export-gwt"
            onClick={() => onDownload('weights.gwt', binaryGwt(weights.gal))}
          >
            Weights GWT
          </button>
        )}
        <button type="button" id="spatial-clear" onClick={onClear}>
          Clear analysis
        </button>
      </div>
    </div>
  );
}

function Form({ theme, analysis, onRun, recent, forget }: {
  theme: SpatialTheme;
  analysis: SpatialAnalysis|null;
  onRun: (config: SpatialConfig) => Promise<void>;
  recent: SpatialRecentItem[];
  forget: () => void;
}) {
  const [fields, setFields] = useState({
    field: theme.columns.includes('Litercy') ? 'Litercy' : theme.field,
    method: 'queen',
    permutations: 999,
    seed: 12345,
    alpha: 0.05,
    ...analysis?.config,
    k: analysis?.config.k ?? 4,
    distance: analysis?.config.distance ?? 100,
  });
  const { method } = fields;
  const imported = method === 'gal' || method === 'gwt';
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  function control(key: 'field'|'method'|'k'|'distance'|'permutations'|'alpha'|'seed') {
    return {
      id: 'spatial-' + key,
      value: fields[key],
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        if (key === 'method') setFile(null);
        setFields({ ...fields, [key]: e.target.value, ...(key === 'method' ? { gal: null } : {}) });
        setError('');
      },
    };
  }
  const reuse = fields.gal || (analysis?.config.method === method ? analysis.config.gal : undefined);
  async function submit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    try {
      const config: {field:string; method:string; seed:number; alpha:number; permutations:number; k?:number; distance?:number; gal?:string} = {
        field: fields.field,
        method,
        seed: +fields.seed,
        alpha: +fields.alpha,
        permutations: +fields.permutations,
      };
      if (method === 'knn') config.k = +fields.k;
      if (method === 'distance') config.distance = +fields.distance;
      if (imported) {
        if (file && file.size > 8 * 1024 * 1024) throw Error('Weights file exceeds 8 MiB.');
        config.gal = file
          ? new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
          : reuse??undefined;
        if (!config.gal) throw Error('Choose a weights file.');
      }
      await onRun(config);
    } catch (e) {
      setError(errorMessage(e) || String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit}>
      <fieldset disabled={busy}>
        <label>
          Variable
          <select {...control('field')}>
            {theme.columns.map((v: string) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Spatial weights
          <select {...control('method')}>
            {Object.entries(methods).map(([v, title]) => (
              <option key={v} value={v}>
                {title}
              </option>
            ))}
          </select>
        </label>
        {recent.length > 0 && (
          <div className="sp-recent">
            <select
              id="spatial-recent"
              aria-label="Reuse recent weights"
              value=""
              onChange={(e) => {
                if (!e.target.value) return;
                const { method, k, distance, gal } = recent[+e.target.value].config;
                setFields({ ...fields, method, k: k ?? 4, distance: distance ?? 100, gal });
                setFile(null);
                setError('');
              }}
            >
              <option value="">Reuse recent weights…</option>
              {recent.map(({ config, links }: SpatialRecentItem, i) => (
                <option key={i} value={i}>
                  {methods[config.method as keyof typeof methods]}
                  {config.k
                    ? ' · k = ' + config.k
                    : config.distance
                    ? ' · ' + config.distance + ' km'
                    : ''} · {links} links
                </option>
              ))}
            </select>
            <button type="button" onClick={forget} title="Forget recent weights for this layer">
              Forget
            </button>
          </div>
        )}
        {method === 'knn' && (
          <label>
            Number of neighbors
            <input type="number" {...control('k')} min="1" required />
          </label>
        )}
        {method === 'distance' && (
          <label>
            Distance in km
            <input type="number" {...control('distance')} min="0.000001" step="any" required />
          </label>
        )}
        {imported && (
          <label>
            {reuse ? 'Use current file or replace' : 'Weights file'}
            <input
              type="file"
              id="spatial-file"
              key={method + '-' + Boolean(reuse)}
              accept={'.' + method}
              required={!reuse}
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
        )}
        <p>
          {imported
            ? 'Row IDs must match this layer. GWT accepts binary weights only.'
            : ['knn', 'distance'].includes(method)
            ? 'Great-circle distance in km. Polygons use bounding-box centers.'
            : method === 'queen'
            ? 'Neighbors share at least one vertex.'
            : 'Neighbors share a complete boundary segment.'}{' '}
          Weights are row-standardized.
        </p>
        <div className="sp-pair">
          <label>
            Permutations
            <select {...control('permutations')}>
              {[99, 999, 9999].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label>
            Significance
            <select {...control('alpha')}>
              {![0.05, 0.01, 0.001].includes(+fields.alpha) && (
                <option value={fields.alpha}>Custom · {show(+fields.alpha)}</option>
              )}
              {[0.05, 0.01, 0.001].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Random seed
          <input {...control('seed')} type="number" min="1" max="2147483647" required />
        </label>
        {error && <div role="alert">{error}</div>}
        <button type="submit" id="spatial-run">
          {busy ? 'Calculating…' : 'Run Moran & LISA'}
        </button>
      </fieldset>
    </form>
  );
}

export function Spatial({
  theme,
  analysis,
  selected = [],
  onRun,
  onCancel,
  canCancel = true,
  progress,
  onClear,
  onViews,
  standalone=false,onExpand,
  onDownload = download,
  disabled = false,
}: {
  theme: SpatialTheme;
  analysis: SpatialAnalysis | null;
  selected?:number[]|Uint32Array;
  onRun: (config: SpatialConfig, signal: AbortSignal) => Promise<void>;
  onCancel?: () => void;
  canCancel?: boolean;
  progress?: number;
  onClear: () => void;
  onViews?: () => void;
  standalone?: boolean;
  onExpand?: (enabled: boolean) => void;
  onDownload?: (name: string, text: string) => void;
  disabled?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [recent, remember] = useState<SpatialRecentItem[]>([]);
  const [task, setTask] = useState<AbortController|null>(null);
  useEffect(() => {
    if (!analysis) return;
    const { config, weights } = analysis;
    remember((prev) =>
      [{ config, links: weights.links }, ...prev.filter((item) => !sameWeights(config, item.config))].slice(
        0,
        4
      )
    );
  }, [analysis]);
  const [open, setOpen] = useState(standalone);
  useEffect(() => {
    if (open) dialog.current?.showModal();
  }, [open]);
  async function start(config: SpatialConfig) {
    if (!dialog.current?.open) return;
    const controller = new AbortController();
    setTask(controller);
    try {
      await onRun(config, controller.signal);
      if (!controller.signal.aborted) close();
    } finally {
      setTask(null);
    }
  }
  function cancel(event?: React.FormEvent) {
    if (task && !canCancel) {
      event?.preventDefault();
      return;
    }
    if (task) {
      task.abort();
      onCancel?.();
    }
    close();
  }
  function close() {
    dialog.current?.close();
    setOpen(false);
    onExpand?.(false);
  }
  return (
    <>
      {!standalone&&<button
        type="button"
        id="spatial-open"
        disabled={disabled || !theme}
        title="Spatial weights, Moran scatter plot and LISA maps"
        onClick={() => {
          onExpand?.(true);
          setOpen(true);
        }}
      >
        {onExpand && <span aria-hidden="true">∴</span>}Spatial
      </button>}
      {open && (
        <dialog className="sp-dialog" ref={dialog} aria-labelledby="sp-title" onCancel={cancel}>
          <style>{`.sp-dialog, .sp-dialog *{box-sizing:border-box;-webkit-app-region:no-drag}
.sp-dialog{width:min(940px,95vw);max-height:95vh;padding:0 22px 22px;border:1px solid #b8ccd9;border-radius:12px;overflow:auto;font:13px/1.45 system-ui;color:#16364a;font-variant-numeric:tabular-nums;box-shadow:0 25px 80px #0c29493a;background:white}
.sp-dialog::backdrop{background:#0d2a475a}
.sp-dialog .sp-heading,.sp-dialog .sp-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.sp-dialog .sp-heading{justify-content:space-between;padding:16px 0}
.sp-dialog h2,.sp-dialog h3{font:650 18px system-ui;margin:0;color:#16456a;overflow-wrap:anywhere}
.sp-dialog h3{font-size:16px}
.sp-dialog .sp-body{display:grid;grid-template-columns:295px minmax(0,1fr);gap:22px}
.sp-dialog form,.sp-dialog fieldset{padding:0;border:0;min-width:0;margin:0}
.sp-dialog fieldset{display:grid;gap:12px}
.sp-dialog .sp-pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.sp-dialog label{font-weight:550;display:grid;gap:4px;min-width:0}
.sp-dialog input,.sp-dialog select,.sp-dialog button{width:100%;min-width:0;border:1px solid #b8ccd9;border-radius:6px;padding:7px;background:white;color:#153b5b;font:13px system-ui}
.sp-dialog button{display:inline-block;width:auto;font-weight:600;padding:8px 10px;cursor:pointer}
.sp-dialog button:hover{background:#edf7fa}
.sp-dialog #spatial-run{background:#006c70;color:white;border-color:#006c70}
.sp-dialog #spatial-clear{color:#a13728}
.sp-dialog [role=alert]{color:#983c20;overflow-wrap:anywhere}
.sp-dialog p{margin:0;color:#536a80;font-size:12px}
.sp-dialog .sp-intro,.sp-dialog .sp-results{border:1px solid #d8e5ed;border-radius:8px;background:#f5f9fc;padding:16px;min-width:0}
.sp-dialog .sp-intro{display:grid;align-content:center;gap:12px;padding:28px;line-height:1.6}
.sp-dialog .sp-intro li{margin:6px 0}
.sp-dialog .sp-results{display:grid;gap:12px;align-content:start}
.sp-dialog .sp-numbers{display:flex;flex-wrap:wrap;gap:8px 18px;font-size:11px;color:#536a80}
.sp-dialog output{font-size:16px;font-weight:650;display:block;color:#056469}
.sp-dialog .sp-neighbors{font-size:12px;color:#145878}
.sp-dialog summary{cursor:pointer;font-weight:600}
.sp-dialog .sp-neighbors label{display:flex;align-items:center;gap:10px;margin:6px 0}
.sp-dialog .sp-neighbors input{width:130px}
.sp-dialog .sp-neighbors p{max-height:65px;overflow:auto;overflow-wrap:anywhere;user-select:text}
.sp-dialog .sp-recent{display:flex;gap:6px}
.sp-dialog .sp-progress{display:flex;align-items:center;gap:6px;color:#16456a}
.sp-dialog .sp-preview{max-height:185px;overflow:auto;border:1px solid #ccdce8;background:white;border-radius:6px;user-select:text}
.sp-dialog table{min-width:100%;border-spacing:0;font:12px system-ui}
.sp-dialog th,.sp-dialog td{padding:6px;white-space:nowrap;text-align:right;border-bottom:1px solid #e0e8ed}
.sp-dialog th{position:sticky;top:0;background:#e4eef7}
.sp-dialog th:first-child,.sp-dialog td:first-child{text-align:left}
@media(max-width:800px){.sp-dialog .sp-body{grid-template-columns:minmax(0,1fr)}}`}</style>
          <div className="sp-heading">
            <h2 id="sp-title">Spatial weights &amp; local Moran</h2>
            {task && (
              <div className="sp-progress" role="status">
                Calculating…{' '}
                <progress
                  aria-label="Permutation progress"
                  max={100}
                  value={Number.isFinite(progress) ? progress : undefined}
                />
              </div>
            )}
            <button
              type="button"
              onClick={cancel}
              disabled={!!task && !canCancel}
              id={task ? 'spatial-cancel' : 'spatial-close'}
            >
              {task ? 'Cancel analysis' : 'Close'}
            </button>
          </div>
          <div className="sp-body">
            <Form
              theme={theme}
              analysis={analysis!}
              onRun={start}
              recent={recent.filter((r) => !analysis || !sameWeights(r.config, analysis.config))}
              forget={() => remember([])}
            />
            <div inert={!!task}>
              {analysis ? (
                <Results
                  onApply={start}
                  analysis={analysis}
                  selected={selected}
                  onDownload={onDownload}
                  onViews={
                    onViews
                      ? () => {
                          cancel();
                          onViews();
                        }
                      : null
                  }
                  onClear={() => {
                    cancel();
                    onClear();
                  }}
                />
              ) : (
                <div className="sp-intro">
                  <h3>Explore spatial association</h3>
                  <p>
                    Run the analysis on the active layer. Select a point in any plot, a region on a map, or a
                    table row to highlight the same records across all views.
                  </p>
                  <ol>
                    <li>Moran scatter plot of standardized values and their spatial lag</li>
                    <li>LISA cluster map of significant local associations</li>
                    <li>Significance map of local permutation p-values</li>
                  </ol>
                  <p>Return here after a run to inspect weights, view selected results and export data.</p>
                </div>
              )}
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}
