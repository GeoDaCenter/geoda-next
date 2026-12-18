import React, { useState, useMemo, useRef, useEffect } from 'react';

const models = {
  ols: 'Classic',
  lag: 'Spatial Lag',
  error: 'Spatial Error',
  kmeans: 'K-Means',
  ward: 'Hierarchical Clustering',
};
const titles = {
  ols: 'Ordinary Least Squares Estimation',
  lag: 'Spatial Lag Model · Maximum Likelihood',
  error: 'Spatial Error Model · Maximum Likelihood',
  kmeans: 'K-Means Clustering',
  ward: 'Hierarchical Clustering · Ward',
};
const choices = {
  none: 'No weights',
  queen: 'Queen contiguity',
  rook: 'Rook contiguity',
  active: 'Active spatial weights',
};
const colors = [
  '#1275b7',
  '#bc3c67',
  '#21967f',
  '#6746af',
  '#ad7425',
  '#278eac',
  '#a74325',
  '#889c2d',
  '#312491',
  '#d6808b',
  '#365958',
  '#764e41',
  '#8879be',
  '#465c93',
  '#85bea7',
  '#a95077',
  '#8b916b',
  '#70aadc',
  '#c6aa83',
  '#614576',
];
const highlight = '#ff681d';
const fmt = (x) => {
  if (!Number.isFinite(x)) return '—';
  const v = Math.abs(x);
  return v >= 1e8 || (v > 0 && v < 1e-5) ? x.toExponential(4) : Number(x.toPrecision(6)).toString();
};
const mode = (e) =>
  e.altKey ? 'subtract' : e.metaKey || e.ctrlKey ? 'toggle' : e.shiftKey ? 'add' : 'replace';
const dot = (label) => colors[(label - 1) % colors.length];

function download(name, body) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(
    new Blob([body], { type: name.endsWith('.csv') ? 'text/csv;charset=utf-8' : 'text/plain;charset=utf-8' })
  );
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function tableData(keys, r) {
  const headings = r.labels
    ? ['Key', 'Cluster']
    : ['Key', 'Predicted', 'Residual', ...(r.pred_error ? ['Pred. error'] : [])];
  const row = (i) =>
    r.labels
      ? [keys[i], r.labels[i]]
      : [keys[i], r.fitted[i], r.residuals[i], ...(r.pred_error ? [r.pred_error[i]] : [])];
  return { headings, row };
}
function exportCSV(keys, r) {
  const { headings, row } = tableData(keys, r);
  // Quote untrusted row keys and neutralize spreadsheet formulas.
  function quote(s) {
    return typeof s === 'string'
      ? '"' + (/^\s*[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
      : s;
  }
  download(
    r.model + '-results.csv',
    [headings.join(','), ...keys.map((_, i) => row(i).map(quote).join(','))].join('\r\n') + '\r\n'
  );
}
function report(name, config, r) {
  const { model, y, x, weights } = config;
  const lines = [
    'SUMMARY OF OUTPUT  ' + titles[model].toUpperCase(),
    'Data set  ' + name,
    'Observations  ' + r.n,
    'Variables  ' + x.join(', '),
  ];
  if (r.labels) {
    lines.push('Transformation  Standardize (Z)', 'Distance  Euclidean', 'Number of clusters  ' + r.k);
    if (model === 'kmeans')
      lines.push(
        'KMeans++  Seed ' + config.seed + '  Starts ' + r.starts + '  Maximum iterations ' + r.max_iterations
      );
    lines.push(
      'Total sum of squares  ' + r.total,
      'Within-cluster sum of squares  ' + r.within,
      'Between-cluster sum of squares  ' + r.between,
      'Between / Total  ' + r.ratio,
      '',
      'Cluster centers (original units)',
      ['Cluster', 'Count', 'Within SS', ...x].join('\t')
    );
    r.centers.forEach((v, i) => lines.push([i + 1, r.sizes[i], r.groups[i], ...v].join('\t')));
  } else {
    lines.push('Dependent Variable  ' + y, 'Weights File  ' + choices[weights]);
    summary(r).forEach(([label, v]) => lines.push(label + '  ' + v));
    lines.push(
      '',
      [
        'Variable',
        'Coefficient',
        'Std.Error',
        model === 'ols' ? 't-Statistic' : 'z-value',
        'Probability',
      ].join('\t')
    );
    r.names.forEach((v, i) => lines.push([v, r.beta[i], r.se[i], r.stat[i], r.p[i]].join('\t')));
    lines.push('', 'REGRESSION DIAGNOSTICS', ['Test', 'Value', 'DF', 'Statistic', 'Probability'].join('\t'));
    r.diagnostics.forEach((d) => lines.push([d.name, d.value, d.df, d.stat, d.p].join('\t')));
  }
  download(model + '-report.txt', lines.join('\n') + '\n');
}

function summary(r) {
  return (
    r.labels
      ? [
          ['Total SS', r.total],
          ['Within SS', r.within],
          ['Between SS', r.between],
          ['Between / Total', r.ratio],
        ]
      : [
          ['R-squared', r.r2],
          ['Adjusted R²', r.adjusted_r2],
          ['Log likelihood', r.loglik],
          ['Akaike (AIC)', r.aic],
          ['Schwarz (BIC)', r.bic],
          ['Residual SS', r.sse],
          ['Sigma-square', r.sigma2],
          ['Sigma-square ML', r.ml_sigma2],
          ['Condition number', r.condition],
          ['Degrees of freedom', r.df],
        ]
  ).filter(([, v]) => Number.isFinite(v));
}
function Numbers({ result: r }) {
  return (
    <dl className="md-metrics">
      {summary(r).map(([label, v]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd title={String(v)}>{fmt(v)}</dd>
        </div>
      ))}
    </dl>
  );
}
function Probability({ value }) {
  return (
    <td title={String(value)} className={Number.isFinite(value) && value <= 0.05 ? 'md-sig' : ''}>
      {fmt(value)}
    </td>
  );
}
function RegressionTables({ result: r }) {
  return (
    <>
      <section className="md-scroll">
        <table id="model-coefficients">
          <thead>
            <tr>
              <th>Variable</th>
              <th>Coefficient</th>
              <th>Std. Error</th>
              <th>{r.model === 'ols' ? 't-Statistic' : 'z-value'}</th>
              <th>Probability</th>
            </tr>
          </thead>
          <tbody>
            {r.names.map((name, i) => (
              <tr key={i}>
                <td>{name}</td>
                <td title={String(r.beta[i])}>{fmt(r.beta[i])}</td>
                <td title={String(r.se[i])}>{fmt(r.se[i])}</td>
                <td>{fmt(r.stat[i])}</td>
                <Probability value={r.p[i]} />
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <h3>Regression diagnostics</h3>
      <section className="md-scroll">
        <table id="model-diagnostics">
          <thead>
            <tr>
              <th>Test</th>
              <th>Value</th>
              <th>DF</th>
              <th>Statistic</th>
              <th>Probability</th>
            </tr>
          </thead>
          <tbody>
            {r.diagnostics.map((d, i) => (
              <tr key={i}>
                <td>{d.name}</td>
                <td>{fmt(d.value)}</td>
                <td>{d.df ?? '—'}</td>
                <td title={String(d.stat)}>{fmt(d.stat)}</td>
                <Probability value={d.p} />
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

// Place all marks in a common SVG coordinate system. Point selection and
// source-table order remain independent of sorting and highlighting.
function box(values) {
  let lo = Infinity,
    hi = -Infinity;
  for (const x of values)
    if (Number.isFinite(x)) {
      lo = Math.min(lo, x);
      hi = Math.max(hi, x);
    }
  return Number.isFinite(lo) ? [lo, hi] : [0, 1];
}
function scale([lo, hi], a, b) {
  return (x) => (hi === lo ? (a + b) / 2 : a + ((x - lo) / (hi - lo)) * (b - a));
}
function Marks({ keys, x, y, xName, yName, labels, selected, onSelect, onPreview, onCancel, chartId }) {
  const [drag, setDrag] = useState(null);
  const gesture = useRef(null);
  const [xb, yb, points] = useMemo(() => {
    const xb = box(x),
      yb = box(y);
    const sx = scale(xb, 59, 482),
      sy = scale(yb, 194, 15);
    return [
      xb,
      yb,
      keys.flatMap((key, i) =>
        Number.isFinite(x[i]) && Number.isFinite(y[i]) ? [{ key, i, a: sx(x[i]), b: sy(y[i]) }] : []
      ),
    ];
  }, [x, y, keys]);
  function local(e) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(e.currentTarget.getScreenCTM().inverse());
    return [p.x, p.y];
  }
  function start(e) {
    if (e.button !== 0 || gesture.current) return;
    if (e.currentTarget.hasPointerCapture?.(e.pointerId) === false && e.isTrusted)
      e.currentTarget.setPointerCapture(e.pointerId);
    e.currentTarget.focus({ preventScroll: true });
    const [a, b] = local(e);
    gesture.current = { a, b, id: e.pointerId, mode: mode(e), slot: e.target.dataset.slot };
  }
  function rect(e) {
    const { a, b } = gesture.current;
    const [u, v] = local(e);
    return { x: Math.min(u, a), y: Math.min(v, b), width: Math.abs(u - a), height: Math.abs(v - b) };
  }
  const rollback = useRef();
  rollback.current = onCancel;
  function clearDrag() {
    gesture.current = null;
    setDrag(null);
  }
  function cancel() {
    if (gesture.current?.preview) rollback.current?.();
    clearDrag();
  }
  useEffect(() => {
    window.addEventListener('blur', cancel);
    return () => {
      if (gesture.current?.preview) rollback.current?.();
      window.removeEventListener('blur', cancel);
    };
  }, []);
  function hits({ x, y, width, height }) {
    if (width + height < 4) {
      if (gesture.current.slot != null) return [Number(gesture.current.slot)];
      let best = 25,
        slot = null;
      for (const p of points) {
        const d = (p.a - x) ** 2 + (p.b - y) ** 2;
        if (d < best) {
          best = d;
          slot = p.i;
        }
      }
      return slot == null ? [] : [slot];
    }
    return points
      .filter((p) => p.a >= x && p.a <= x + width && p.b >= y && p.b <= y + height)
      .map((p) => p.i);
  }
  function move(e) {
    if (e.pointerId !== gesture.current?.id) return;
    const box = rect(e);
    setDrag(box);
    if (onPreview && (box.width + box.height >= 4 || gesture.current.preview)) {
      gesture.current.preview = true;
      onPreview(hits(box), gesture.current.mode);
    }
  }
  function end(e) {
    if (e.pointerId !== gesture.current?.id) return;
    const ids = hits(rect(e)),
      mode = gesture.current.mode;
    clearDrag();
    onSelect(ids, mode);
  }
  // Combine dense marks of the same color into one SVG path. Hit testing
  // always uses the original slots, including overlapping observations.
  const dense = points.length > 3000;
  const batches = new Map();
  if (dense)
    for (const { i, a, b } of points) {
      const key = selected.has(i) ? highlight : labels ? dot(labels[i]) : '#176ca3';
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key).push('M' + a.toFixed(2) + ' ' + b.toFixed(2) + 'h.1');
    }
  const marks = dense
    ? []
    : points.map(({ key, i, a, b }) => (
        <circle
          key={i}
          data-slot={i}
          cx={a}
          cy={b}
          r={selected.has(i) ? 4.4 : 3.5}
          fill={selected.has(i) ? highlight : labels ? dot(labels[i]) : '#176ca3'}
          stroke="white"
          strokeWidth=".6"
          opacity={selected.size && !selected.has(i) ? 0.42 : 0.92}
          onClick={(e) => {
            if (e.detail === 0) onSelect([i], mode(e));
          }}
        >
          <title>{key + ' · ' + fmt(x[i]) + ' / ' + fmt(y[i])}</title>
        </circle>
      ));
  return (
    <svg
      className="md-plot"
      id={chartId}
      viewBox="0 0 500 235"
      aria-label={yName + ' against ' + xName}
      onPointerDown={start}
      tabIndex={0}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
      onKeyDown={(e) => {
        if (e.key === 'Escape') cancel();
      }}
    >
      <rect x="59" y="15" width="423" height="179" fill="#f8fafc" stroke="#d4e1e9" />
      {yb[0] < 0 && yb[1] > 0 && (
        <path d={'M59 ' + scale(yb, 194, 15)(0) + 'h423'} stroke="#7292a9" strokeDasharray="4 4" />
      )}
      <g fontSize="10" fill="#537185">
        <text x="60" y="209">
          {fmt(xb[0])}
        </text>
        <text x="482" textAnchor="end" y="209">
          {fmt(xb[1])}
        </text>
        <text x="53" textAnchor="end" y="18">
          {fmt(yb[1])}
        </text>
        <text x="53" textAnchor="end" y="194">
          {fmt(yb[0])}
        </text>
        <text x="270" y="226" textAnchor="middle">
          {xName}
        </text>
        <text transform="translate(18,105) rotate(-90)" textAnchor="middle">
          {yName}
        </text>
      </g>
      {[...batches]
        .sort(([a], [b]) => Number(a === highlight) - Number(b === highlight))
        .map(([color, paths]) => (
          <path
            key={color}
            d={paths.join('')}
            fill="none"
            strokeLinecap="round"
            strokeWidth={color === highlight ? 4 : 2.5}
            stroke={color}
            opacity={selected.size && color !== highlight ? 0.25 : 0.85}
          />
        ))}
      {marks.filter((_, i) => !selected.has(points[i].i))}
      {marks.filter((_, i) => selected.has(points[i].i))}
      {drag && <rect {...drag} fill="#2b89bd22" stroke="#177ba4" pointerEvents="none" />}
    </svg>
  );
}

function ResultsTable({ keys, result: r, selected, onSelect }) {
  const [page, go] = useState(0),
    [focus, filter] = useState(false);
  const { headings, row } = tableData(keys, r);
  const slots = focus ? Array.from(selected) : keys.map((_, i) => i);
  const pages = Math.max(1, Math.ceil(slots.length / 100));
  const at = Math.min(page, pages - 1);
  return (
    <>
      <div className="md-line">
        <h3>{r.labels ? 'Cluster membership' : 'Pred. Val. and Res.'}</h3>
        <label className="md-inline">
          <input
            type="checkbox"
            checked={focus}
            onChange={(e) => {
              filter(e.target.checked);
              go(0);
            }}
          />
          Selected only
        </label>
      </div>
      <section className="md-scroll md-rows">
        <table id="model-rows">
          <thead>
            <tr>
              {headings.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slots.slice(at * 100, (at + 1) * 100).map((i) => (
              <tr
                key={i}
                data-slot={i}
                aria-selected={selected.has(i)}
                tabIndex={0}
                onClick={(e) => onSelect([i], mode(e))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect([i], mode(e));
                  }
                }}
              >
                {row(i).map((v, j) => (
                  <td key={j} title={String(v)}>
                    {j ? fmt(v) : v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {!slots.length && <p>No rows selected.</p>}
      {pages > 1 && (
        <div className="md-line">
          <button type="button" disabled={!at} onClick={() => go(at - 1)}>
            Previous
          </button>
          {at + 1} / {pages}
          <button type="button" disabled={at + 1 === pages} onClick={() => go(at + 1)}>
            Next
          </button>
        </div>
      )}
    </>
  );
}

function buildGeometry(geometry) {
  const rows = (geometry || []).map((g) =>
    g?.type === 'Polygon'
      ? g.coordinates
      : g?.type === 'MultiPolygon'
      ? g.coordinates.flat()
      : g?.type === 'Point'
      ? [[g.coordinates]]
      : []
  );
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  const project = ([lon, lat]) => [
    lon,
    (-Math.asinh(Math.tan((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180)) * 180) / Math.PI,
  ];
  for (const row of rows)
    for (const ring of row)
      for (const point of ring) {
        const [x, y] = project(point);
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
  if (!Number.isFinite(minX)) return [];
  const zoom = maxX === minX && maxY === minY ? 1 : Math.min(480 / (maxX - minX), 235 / (maxY - minY));
  const xy = (p) => {
    const [x, y] = project(p);
    return [250 + (x - (minX + maxX) / 2) * zoom, 125 + (y - (minY + maxY) / 2) * zoom].map(
      (v) => Math.round(v * 100) / 100
    );
  };
  return rows.map((row, i) =>
    geometry[i]?.type === 'Point'
      ? xy(row[0][0])
      : row.map((ring) => 'M' + ring.map((p) => xy(p).join(',')).join('L') + 'Z').join('')
  );
}
function ClusterView({ data, result: r, selected, onSelect, onPreview, onCancel }) {
  const shapes = useMemo(() => buildGeometry(data.geometry), [data.geometry]);
  const groups = r.sizes.map(() => []);
  r.labels.forEach((g, i) => groups[g - 1].push(i));
  return (
    <>
      {shapes.length > 0 ? (
        <>
          <h3>Cluster Map</h3>
          <svg id="model-chart" className="md-map" viewBox="0 0 500 250" aria-label="Cluster Map">
            {shapes.map((shape, i) => {
              if (!shape) return null;
              const style = {
                stroke: 'white',
                strokeWidth: 0.55,
                fill: selected.has(i) ? highlight : dot(r.labels[i]),
                opacity: selected.size && !selected.has(i) ? 0.48 : 1,
                'data-slot': i,
                onClick: (e) => onSelect([i], mode(e)),
              };
              const label = (
                <title>
                  {data.keys[i]} · Cluster {r.labels[i]}
                </title>
              );
              return Array.isArray(shape) ? (
                <circle key={i} {...style} cx={shape[0]} cy={shape[1]} r={3}>
                  {label}
                </circle>
              ) : (
                <path key={i} {...style} d={shape} fillRule="evenodd">
                  {label}
                </path>
              );
            })}
          </svg>
        </>
      ) : (
        <Marks
          {...{ onPreview, onCancel }}
          keys={data.keys}
          x={data.columns[r.x[0]]}
          y={data.columns[r.x[1] || r.x[0]]}
          xName={r.x[0]}
          yName={r.x[1] || r.x[0]}
          labels={r.labels}
          selected={selected}
          onSelect={onSelect}
          chartId="model-chart"
        />
      )}
      <div id="cluster-legend">
        {groups.map((slots, i) => (
          <button type="button" data-label={i + 1} key={i} onClick={(e) => onSelect(slots, mode(e))}>
            <span style={{ background: dot(i + 1) }} />
            Cluster {i + 1} · {slots.length}
          </button>
        ))}
      </div>
      {r.merges?.length > 0 && <WardTree result={r} selected={selected} onSelect={onSelect} />}
      <h3>Cluster centers · original units</h3>
      <section className="md-scroll">
        <table>
          <thead>
            <tr>
              {['Cluster', 'Count', 'Within SS', ...r.x].map((c, i) => (
                <th key={i}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {r.centers.map((row, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td>{r.sizes[i]}</td>
                <td>{fmt(r.groups[i])}</td>
                {row.map((v, j) => (
                  <td key={j}>{fmt(v)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

function WardTree({ result: r, selected, onSelect }) {
  const { n, merges, labels } = r;
  // Tree IDs 0..n-1 denote source slots. Each subsequent ID joins two nodes.
  const nodes = useMemo(() => {
    const order = [];
    const pending = [2 * n - 2];
    while (pending.length) {
      const id = pending.pop();
      if (id < n) order.push(id);
      else {
        const [a, b] = merges[id - n];
        pending.push(b, a);
      }
    }
    const nodes = [];
    order.forEach(
      (id, j) => (nodes[id] = { x: 8 + (484 * j) / (n - 1), y: 172, label: labels[id], start: j, end: j + 1 })
    );
    const maximum = merges.at(-1)[2] || 1;
    for (const [i, j, d] of merges) {
      const left = nodes[i],
        right = nodes[j];
      nodes.push({
        x: (left.x + right.x) / 2,
        y: 172 - 160 * Math.sqrt(d / maximum),
        start: left.start,
        end: right.end,
        label: left.label === right.label ? left.label : null,
      });
    }
    return { nodes, order };
  }, [n, merges, labels]);
  const prefix = [0];
  for (const slot of nodes.order) prefix.push(prefix.at(-1) + Number(selected.has(slot)));
  return (
    <>
      <h3>Dendrogram</h3>
      <svg className="md-tree" viewBox="0 0 500 186" aria-label="Select a branch">
        {merges.map(([i, j], m) => {
          const a = nodes.nodes[i],
            b = nodes.nodes[j],
            p = nodes.nodes[m + n];
          function edge(node) {
            const active = prefix[node.end] > prefix[node.start];
            return (
              <path
                d={'M' + node.x + ' ' + node.y + 'V' + p.y + 'H' + p.x}
                strokeWidth={active ? 2 : 1.2}
                stroke={active ? highlight : node.label ? dot(node.label) : '#7b91a1'}
                fill="none"
                onClick={(e) => onSelect(nodes.order.slice(node.start, node.end), mode(e))}
              >
                <title>{node.end - node.start} rows</title>
              </path>
            );
          }
          return (
            <g key={m}>
              {edge(a)}
              {edge(b)}
            </g>
          );
        })}
      </svg>
    </>
  );
}
function Output({ data, reportData, selected, onSelect, changed, onPreview, onCancel }) {
  const { result: r, config } = reportData;
  return (
    <article id="model-output" data-model={config.model}>
      <div className="md-line">
        <strong>Summary of Output</strong>
        <div>
          <button type="button" id="model-export" onClick={() => report(data.name, config, r)}>
            Save to File
          </button>{' '}
          <button type="button" id="model-csv" onClick={() => exportCSV(data.keys, r)}>
            Results CSV
          </button>
        </div>
      </div>
      <h2>{titles[config.model]}</h2>
      <p>
        {r.labels
          ? config.x.join(', ') + ' · Standardize (Z)'
          : config.y + ' ~ 1 + ' + config.x.join(' + ') + ' · ' + choices[config.weights]}{' '}
        · {r.n} observations
      </p>
      {changed && <p className="md-notice">Inputs changed. Run to update these results.</p>}
      <Numbers result={r} />
      {r.labels ? (
        <ClusterView
          {...{ onPreview, onCancel }}
          data={data}
          result={r}
          selected={selected}
          onSelect={onSelect}
        />
      ) : (
        <>
          <RegressionTables result={r} />
          <h3>Residual plot</h3>
          <Marks
            {...{ onPreview, onCancel }}
            keys={data.keys}
            x={r.fitted}
            y={r.residuals}
            xName="Predicted value"
            yName="Residual"
            chartId="model-chart"
            selected={selected}
            onSelect={onSelect}
          />
          <p>Drag to brush observations. Highlighted probabilities are ≤ 0.05.</p>
        </>
      )}
      <ResultsTable keys={data.keys} result={r} selected={selected} onSelect={onSelect} />
    </article>
  );
}

export function Models({ kind, data, selected, onSelect, onClose, run, onPreview, onCancel }) {
  const reg = kind === 'regression';
  const names = Object.keys(data.columns);
  const startY = names.includes(data.y) ? data.y : names.at(-1);
  const startX = [...new Set([data.x, data.y].filter((v) => names.includes(v) && (!reg || v !== startY)))];
  const [model, setModel] = useState(reg ? 'ols' : kind);
  const [x, setX] = useState(startX);
  const [y, setY] = useState(startY);
  const [weights, setWeights] = useState(data.hasWeights ? 'active' : 'none');
  const [k, setK] = useState(3),
    [seed, setSeed] = useState(12345);
  const [latest, setLatest] = useState(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const selection = new Set(selected);
  const rhs = useRef(null);
  const config = reg ? { model, y, x, weights } : { model, x, k: +k, seed: +seed };
  const changed = latest && JSON.stringify(latest.config) !== JSON.stringify(config);
  function inputs(e) {
    const now = Array.from(e.target.selectedOptions, (opt) => opt.value);
    // Retain insertion order for regression coefficients, independent of
    // alphabetical presentation in the source list.
    setX([...x.filter((c) => now.includes(c)), ...now.filter((c) => !x.includes(c))]);
  }
  function choose(next) {
    setModel(next);
    if (reg && next !== 'ols' && weights === 'none') setWeights(data.hasWeights ? 'active' : 'queen');
  }
  function reset() {
    setModel(reg ? 'ols' : kind);
    setX(startX);
    setY(startY);
    setK(3);
    setSeed(12345);
    setWeights(data.hasWeights ? 'active' : 'none');
    setError('');
    setLatest(null);
  }
  async function execute(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await run(config);
      setLatest({ result, config });
      if (rhs.current) rhs.current.scrollTop = 0;
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setBusy(false);
    }
  }
  const a = x[0],
    b = reg ? y : x[1];
  const preview = a && b;
  return (
    <div className="gdn-models">
      <style>{styles}</style>
      <header>
        <div>
          <strong>
            {reg
              ? 'Regression'
              : model === 'ward'
              ? 'Hierarchical Clustering Settings'
              : 'K-Means Clustering Settings'}
          </strong>
          <span>
            {data.name} · {data.keys.length} observations
          </span>
        </div>
        <output aria-live="polite">{selection.size} selected</output>
        <button type="button" onClick={onClose} id="model-close">
          Close
        </button>
      </header>
      <div className="md-body">
        <form onSubmit={execute}>
          <fieldset disabled={busy}>
            <div className="md-options">
              <label>
                {reg ? 'Models' : 'Method'}
                <select id="model-method" value={model} onChange={(e) => choose(e.target.value)}>
                  {(reg ? ['ols', 'lag', 'error'] : ['kmeans', 'ward']).map((v) => (
                    <option key={v} value={v}>
                      {v === 'ols' ? 'Classic (OLS)' : v === 'ward' ? 'Hierarchical · Ward' : models[v]}
                    </option>
                  ))}
                </select>
              </label>
              {reg && (
                <label>
                  Dependent Variable
                  <select
                    id="model-y"
                    value={y}
                    onChange={(e) => {
                      setY(e.target.value);
                      setX(x.filter((v) => v !== e.target.value));
                    }}
                  >
                    {names.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
              )}
              <label>
                {reg ? 'Covariates' : 'Select Cluster Variables'}
                <select id="model-x" size={6} multiple value={x} onChange={inputs} aria-describedby="md-help">
                  {names
                    .filter((v) => !reg || v !== y)
                    .map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                </select>
              </label>
              <small id="md-help">⌘ / Ctrl + click to select multiple variables.</small>
              <div className="md-tags">
                {x.map((v, i) => (
                  <span key={v}>
                    {i > 0 && (
                      <button
                        type="button"
                        aria-label={'Move ' + v + ' earlier'}
                        onClick={() => {
                          const next = [...x];
                          [next[i - 1], next[i]] = [next[i], next[i - 1]];
                          setX(next);
                        }}
                      >
                        ‹
                      </button>
                    )}
                    <button
                      type="button"
                      title={'Remove ' + v}
                      onClick={() => setX(x.filter((c) => c !== v))}
                    >
                      {v} ×
                    </button>
                  </span>
                ))}
              </div>
              {reg ? (
                <>
                  <label>
                    Weights File
                    <select id="model-weights" value={weights} onChange={(e) => setWeights(e.target.value)}>
                      {Object.entries(choices)
                        .filter(
                          ([w]) => (w !== 'active' || data.hasWeights) && (w !== 'none' || model === 'ols')
                        )
                        .map(([w, label]) => (
                          <option key={w} value={w}>
                            {label}
                          </option>
                        ))}
                    </select>
                  </label>
                  <p>
                    {model === 'ols'
                      ? 'Includes a constant. Select weights for spatial diagnostics.'
                      : 'Maximum likelihood · Symmetric weights with no isolates required.'}
                  </p>
                </>
              ) : (
                <>
                  <div className="md-pair">
                    <label>
                      Number of Clusters
                      <input
                        id="model-k"
                        type="number"
                        min="2"
                        max={Math.min(20, data.keys.length)}
                        value={k}
                        required
                        onChange={(e) => setK(e.target.value)}
                      />
                    </label>
                    {model === 'kmeans' && (
                      <label>
                        Seed
                        <input
                          id="model-seed"
                          type="number"
                          min={0}
                          max={2147483647}
                          value={seed}
                          required
                          onChange={(e) => setSeed(e.target.value)}
                        />
                      </label>
                    )}
                  </div>
                  <p>
                    Standardize (Z) · Euclidean
                    <br />
                    {model === 'kmeans'
                      ? 'KMeans++ · 150 starts · 1,000 iterations max.'
                      : 'Ward minimum variance · Up to 1,200 rows.'}
                  </p>
                </>
              )}
            </div>
            <div className="md-submit">
              <button type="button" id="model-reset" onClick={reset}>
                Reset
              </button>
              <button type="submit" id="model-run" disabled={!x.length}>
                {busy ? 'Calculating…' : 'Run'}
              </button>
            </div>
          </fieldset>
        </form>
        <div className="md-report" ref={rhs}>
          {error && <p role="alert">{error}</p>}
          {latest ? (
            <Output
              {...{ onPreview, onCancel }}
              data={data}
              reportData={latest}
              selected={selection}
              onSelect={onSelect}
              changed={changed}
            />
          ) : (
            <>
              <div className="md-line">
                <strong>Input preview</strong>
              </div>
              <h2>{titles[model]}</h2>
              <p>{reg ? y + ' ~ 1' + x.map((v) => ' + ' + v).join('') : x.join(' · ')}</p>
              {preview && (
                <Marks
                  {...{ onPreview, onCancel }}
                  keys={data.keys}
                  x={data.columns[a]}
                  y={data.columns[b]}
                  xName={a}
                  yName={b}
                  selected={selection}
                  onSelect={onSelect}
                  chartId="model-preview"
                />
              )}
              <h3>Variables</h3>
              <section className="md-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Variable</th>
                      <th>Minimum</th>
                      <th>Maximum</th>
                      <th>Missing</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(reg ? [y, ...x] : x).map((v) => {
                      const col = data.columns[v],
                        bounds = box(col),
                        n = col.filter(Number.isFinite).length;
                      return (
                        <tr key={v}>
                          <td>{v}</td>
                          <td>{n ? fmt(bounds[0]) : '—'}</td>
                          <td>{n ? fmt(bounds[1]) : '—'}</td>
                          <td>{col.length - n}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </section>
              <p>
                {x.length
                  ? 'Run uses all observations. Brush the plot to locate rows in linked views.'
                  : 'Choose at least one variable to run.'}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const styles = `
.gdn-models,.gdn-models *{box-sizing:border-box}
.gdn-models{display:flex;flex-direction:column;min-height:0;min-width:0;width:100%;height:100%;background:white;text-align:left;font:13px/1.45 system-ui,-apple-system,sans-serif;color:#183b51;font-variant-numeric:tabular-nums;letter-spacing:normal}
.gdn-models header,.gdn-models .md-line,.gdn-models .md-submit{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.gdn-models header{position:static;color:#16364a;background:white;padding:10px 16px;height:auto;min-height:0;border-bottom:1px solid #ccdbe6}
.gdn-models header strong{font-size:16px;margin-right:14px}
.gdn-models header span,.gdn-models p,.gdn-models small{color:#597386;font-size:12px}
.gdn-models header output{color:#ac4500;margin-left:auto;font-weight:650}
.gdn-models .md-body{display:grid;grid-template-columns:clamp(257px,30%,316px) minmax(0,1fr);min-height:0;flex:1}
.gdn-models form,.gdn-models fieldset{padding:0;margin:0;border:0;min-width:0;min-height:0;display:flex;flex-direction:column}
.gdn-models form{background:#f5f8fa;border-right:1px solid #dbe4eb}
.gdn-models fieldset{height:100%}
.gdn-models .md-options,.gdn-models .md-report{overflow:auto;padding:15px 18px;min-width:0;min-height:0}
.gdn-models .md-options{flex:1}
.gdn-models button,.gdn-models select,.gdn-models input{background:white;border:1px solid #bbcfdd;color:#153954;border-radius:6px;font:500 12px/1.4 system-ui;min-height:0;height:auto;margin:0;padding:6px 10px;cursor:pointer;max-width:100%}
.gdn-models input,.gdn-models select{display:block;margin:5px 0 11px;width:100%;font-size:13px}
.gdn-models select[multiple]{padding:0;margin-bottom:2px;height:118px}
.gdn-models option{padding:3px 7px}
.gdn-models select[multiple] option:checked{background:#cdebe8;color:#104a53}
.gdn-models button:hover,.gdn-models tr[data-slot]:hover{background:#edf6fa}
.gdn-models :focus-visible{outline:2px solid #067e85;outline-offset:1px}
.gdn-models button:disabled{opacity:.5;cursor:default}
.gdn-models label{font-size:12px;color:#24435b;font-weight:600;display:block}
.gdn-models .md-options small{font-size:11px}
.gdn-models .md-tags,.gdn-models #cluster-legend{display:flex;flex-wrap:wrap;gap:5px;margin:6px 0 12px}
.gdn-models .md-tags span{display:flex;background:#dcf0ed;border-radius:6px;max-width:100%}
.gdn-models .md-tags button{padding:2px 6px;font-size:12px;color:#076464;background:transparent;border:0;overflow-wrap:anywhere}
.gdn-models .md-tags button:hover{background:#c7e7e3}
.gdn-models .md-submit{border-top:1px solid #dbe4eb;padding:10px 18px}
.gdn-models #model-run{background:#006d71;color:white;font-weight:650;flex:1;border-color:#006065}
.gdn-models #model-run:hover{background:#00595f}
.gdn-models .md-line{justify-content:space-between}
.gdn-models .md-line strong{font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#087476}
.gdn-models .md-pair{display:grid;grid-template-columns:3fr 2fr;gap:10px;align-items:end}
.gdn-models h2{margin:10px 0 4px;font-size:17px;font-weight:650}
.gdn-models h3{margin:18px 0 7px;font-size:13px;font-weight:650}
.gdn-models p{margin:5px 0 12px;overflow-wrap:anywhere}
.gdn-models p[role=alert],.gdn-models .md-notice{background:#fff4df;border-left:3px solid #c66919;padding:7px 10px;color:#844510}
.gdn-models .md-metrics{display:flex;flex-wrap:wrap;gap:1px;background:#dce8ee;border:1px solid #dce8ee;border-radius:6px;overflow:hidden;margin:14px 0}
.gdn-models .md-metrics div{flex:1 0 120px;min-width:max-content;padding:7px 10px;background:#f6fafc}
.gdn-models dt{font-size:11px;color:#48697d}
.gdn-models dd{font-weight:600;font-size:14px;margin:1px 0 0;color:#0a5260}
.gdn-models .md-scroll{overflow:auto;border:1px solid #dce5eb;border-radius:7px}
.gdn-models table{border-spacing:0;border-collapse:separate;table-layout:auto;width:100%;font-size:12px}
.gdn-models th,.gdn-models td{border:0;border-bottom:1px solid #e3eaf0;text-align:right;padding:6px 8px;white-space:nowrap;color:inherit;font-size:12px;background:transparent}
.gdn-models th{position:sticky;top:0;background:#edf4f8;font-size:11px}
.gdn-models th:first-child,.gdn-models td:first-child{text-align:left}
.gdn-models td.md-sig{color:#076758;background:#e5f5ef}
.gdn-models .md-rows{max-height:270px}
.gdn-models tr[data-slot]{cursor:pointer}
.gdn-models tr[data-slot][aria-selected=true]{background:#ffe6cf;color:#733311}
.gdn-models .md-inline{display:flex;gap:6px;align-items:center}
.gdn-models .md-inline input{margin:0;width:auto}
.gdn-models .md-plot,.gdn-models .md-map,.gdn-models .md-tree{width:100%;display:block;max-height:350px}
.gdn-models .md-plot{touch-action:none;cursor:crosshair;user-select:none}
.gdn-models .md-map{background:#f3f7fa;border-radius:8px}
.gdn-models svg [data-slot],.gdn-models .md-tree path{cursor:pointer}
.gdn-models svg [data-slot]:hover,.gdn-models .md-tree path:hover{stroke:#183b51;stroke-width:2}
.gdn-models #cluster-legend span{display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:6px}
`;
