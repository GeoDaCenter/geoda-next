import { Studies } from './Studies.jsx';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CsvDialog } from '../shared/Csv.jsx';
import { Layers } from '../shared/Layers.jsx';
import { Spatial } from '../shared/Spatial.jsx';
import { Grid } from '../shared/Grid.jsx';
import { Legend, ThemeControls } from '../shared/Theme.jsx';
import { connect } from './client.js';
import { createRenderer } from './renderer.js';

const names = ['Map', 'Scatter plot', 'Histogram'];
const spatialNames = [...names, 'Moran scatter plot', 'LISA cluster map', 'Significance map'];
const isMap = (i) => i === 0 || i === 4 || i === 5;
const format = (v) => v.toLocaleString('en-US', { maximumSignificantDigits: 5 });
async function sample(name = 'Guerry') {
  const response = await fetch('./' + name + '.geojson');
  if (!response.ok) throw Error(name + ' sample unavailable.');
  return [new File([await response.blob()], name + '.geojson')];
}
function axes(lo, hi, axis) {
  return [0, 0.25, 0.5, 0.75, 1].map((p) => (
    <span
      key={p}
      className={'tick ' + axis}
      style={axis === 'x' ? { left: 100 * p + '%' } : { top: 100 * (1 - p) + '%' }}
    >
      {format(lo + p * (hi - lo))}
    </span>
  ));
}
function Workspace({ core, initial, ready }) {
  const [data, setData] = useState(initial),
    [error, setError] = useState(''),
    [loading, setLoading] = useState(false),
    [csv, setCsv] = useState(null);
  const { scene, statistics: s, selected, rev, epoch } = data;
  const { name, theme, rowCount, total, project } = scene;
  const analysis = scene.analysis?.summary;
  const hasSpatial = Boolean(analysis);
  const [running, setRunning] = useState(false);
  const active = project.layers.find((layer) => layer.active);
  const mapDisabled =
    !active.epsg || (!scene.hasMapPoints && !scene.polygons.length)
      ? 'No geometry on active layer'
      : !active.visible || !active.opacity
      ? 'Active layer hidden'
      : '';
  const input = useRef(),
    adding = useRef(false),
    canvas = useRef(),
    gpu = useRef(),
    boxes = useRef([]),
    gesture = useRef(),
    latest = useRef(data);
  const [online, setOnline] = useState(false);
  const [attempt, retry] = useState(0);
  const [gpuError, setGpuError] = useState('');
  const [workerError, setWorkerError] = useState('');
  const opening = useRef(false),
    notified = useRef(false),
    observer = useRef();
  const recoveries = useRef(0);
  const drawn = useRef();
  const studyProbe = useRef();
  const report = (e) => setError(e.message || String(e));
  function apply(result, inputSeq) {
    if (!result) return;
    const next = { ...result, inputSeq, scene: result.scene || latest.current.scene };
    latest.current = next;
    setData(next);
  }
  async function command(message, inputSeq) {
    if (opening.current) return;
    try {
      apply(await core.command({ epoch: latest.current.epoch, ...message }), inputSeq);
    } catch (e) {
      report(e);
    }
  }
  const table = React.useMemo(() => {
    const listeners = new Set();
    // Keep only a page worth of key-to-slot mappings. Worker selection
    // buffers are sorted, so flags never need a full scan or a second RPC.
    let cached;
    const contains = (selected, slot) => {
      let lo = 0,
        hi = selected.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (selected[mid] < slot) lo = mid + 1;
        else hi = mid;
      }
      return selected[lo] === slot;
    };
    return {
      onPage(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
      async send(m) {
        if (m.op === 'rows') return command(m);
        try {
          const { epoch, selected, rev } = latest.current;
          if (m.epoch !== epoch) return;
          if (m.op === 'flags' && cached?.epoch === epoch && m.keys.every((k) => cached.slots.has(k))) {
            const flags = m.keys.map((k) => contains(selected, cached.slots.get(k)));
            listeners.forEach((f) => f({ ...m, rev, flags }));
            return;
          }
          const result = await core.command(m);
          if (result.epoch !== latest.current.epoch) return;
          if (result.items)
            cached = { epoch, slots: new Map(result.items.map(({ key }, i) => [key, result.slots[i]])) };
          listeners.forEach((f) => f(result));
        } catch (e) {
          if (m.epoch === latest.current.epoch) report(e);
        }
      },
    };
  }, [core]);
  async function analyze(config, signal) {
    if (opening.current) throw Error('Wait for the current file to load.');
    cancel();
    signal?.throwIfAborted();
    const abort = () => {
      if (core.canRestore?.() !== false) core.terminate();
    };
    signal?.addEventListener('abort', abort, { once: true });
    setRunning(true);
    try {
      const result = await core.command({ op: 'analyze', config, epoch: latest.current.epoch });
      apply(result);
      setError('');
    } finally {
      signal?.removeEventListener('abort', abort);
      setRunning(false);
    }
  }
  const clearAnalysis = () => command({ op: 'clear_analysis' });
  function editLayer(edit) {
    return command({ op: 'layer', edit });
  }
  async function saveProject() {
    const result = await core.command({ op: 'save', epoch: latest.current.epoch });
    return result.text;
  }
  async function download() {
    try {
      const text = await saveProject();
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = name + '.gdan';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      report(e);
    }
  }
  function choose(add) {
    adding.current = add;
    input.current.click();
  }
  async function pick(files, add) {
    if (files.length !== 1 || !/\.(csv|tsv)$/i.test(files[0].name)) return load(files, undefined, add);
    try {
      const text = await files[0].slice(0, 65536).text();
      setCsv({ files, text, add });
    } catch (e) {
      report(e);
    }
  }
  async function load(files, options, add = false) {
    if (opening.current || !files?.length) return;
    cancel();
    opening.current = true;
    setLoading(true);
    try {
      apply(await core.open(files, options, add));
      setError('');
    } catch (e) {
      report(e);
    } finally {
      opening.current = false;
      setLoading(false);
    }
  }
  async function recoverWorker() {
    opening.current = true;
    cancel();
    setLoading(true);
    setWorkerError('');
    try {
      apply(await core.restore());
      setError('Worker restarted. Restored the last committed selection. Undo history was reset.');
    } catch (e) {
      setWorkerError(e.message);
    } finally {
      opening.current = false;
      setLoading(false);
    }
  }
  useLayoutEffect(() => {
    core.onFailure(recoverWorker);
    return () => core.onFailure(null);
  }, [core]);

  function draw() {
    const el = canvas.current;
    if (!el || !gpu.current || document.hidden) return;
    const outer = el.getBoundingClientRect(),
      dpi = window.devicePixelRatio || 1;
    const width = Math.round(outer.width * dpi),
      height = Math.round(outer.height * dpi);
    if (!width || !height) return;
    if (el.width !== width) el.width = width;
    if (el.height !== height) el.height = height;
    // Share the same projected dimensions across maps, even when legend
    // labels wrap differently. This lets all maps reuse one GPU row-ID raster.
    const maps = boxes.current.filter((box, i) => box && isMap(i));
    const [, , dx, dy] = latest.current.scene.extent;
    const scale = Math.min(
      ...maps.map((map) => {
        const cell = map.parentElement;
        return Math.min((cell.clientWidth - 34) / dx, (cell.clientHeight - 24) / dy);
      })
    );
    for (const map of maps) {
      map.style.width = Math.max(1, dx * scale) + 'px';
      map.style.height = Math.max(1, dy * scale) + 'px';
    }
    const rects = boxes.current.map((box) => {
      const r = box.getBoundingClientRect();
      return {
        x: Math.round((r.left - outer.left) * dpi),
        y: Math.round((r.top - outer.top) * dpi),
        width: Math.round(r.width * dpi),
        height: Math.round(r.height * dpi),
      };
    });
    try {
      gpu.current.draw(latest.current.scene, latest.current, rects);
      const state = latest.current;
      if (observer.current && drawn.current !== state && state.inputSeq !== undefined) {
        const notify = observer.current;
        const frame = {
          tag: state.inputSeq,
          state,
          completed: gpu.current.completed(),
          depth: core.workerInfo().maxDepth,
        };
        // Layout updates to the flags of the current table page run
        // synchronously in the same React commit.
        queueMicrotask(() => notify(frame));
      }
      drawn.current = state;
    } catch (e) {
      report(e);
    }
  }
  useLayoutEffect(() => {
    boxes.current.length = hasSpatial ? 6 : 3;
    draw();
  }, [data, online]);
  useEffect(() => {
    const watcher = new ResizeObserver(draw);
    for (const box of boxes.current) watcher.observe(box.parentElement);
    return () => watcher.disconnect();
  }, [hasSpatial]);
  useEffect(() => {
    let unmounted = false;
    let failed = false,
      stable;
    const loss = (e) => {
      if (unmounted || failed) return;
      failed = true;
      cancel();
      setOnline(false);
      setGpuError(e.message);
      // Retain the Worker and the current CPU scene through device loss.
      // Give up on a repeatedly failing GPU, leaving the table usable.
      if (gpu.current && recoveries.current++ < 2) retry((n) => n + 1);
      gpu.current = null;
    };
    createRenderer(canvas.current, loss)
      .then((renderer) => {
        if (unmounted || failed) return renderer.destroy();
        gpu.current = renderer;
        stable = setTimeout(() => {
          recoveries.current = 0;
        }, 5000);
        setGpuError('');
        setOnline(true);
      })
      .catch(loss);
    const resized = () => {
      cancel();
      draw();
    };
    const observer = new ResizeObserver(resized);
    boxes.current.forEach((box) => observer.observe(box));
    observer.observe(canvas.current);
    observer.observe(boxes.current[0].parentElement);
    window.addEventListener('resize', resized);
    window.addEventListener('blur', cancel);
    document.addEventListener('visibilitychange', resized);
    return () => {
      unmounted = true;
      clearTimeout(stable);
      observer.disconnect();
      window.removeEventListener('resize', resized);
      window.removeEventListener('blur', cancel);
      document.removeEventListener('visibilitychange', resized);
      gpu.current?.destroy();
      gpu.current = null;
    };
  }, [attempt]);
  useEffect(() => {
    if (online && ready && !notified.current) {
      notified.current = true;
      ready({
        get renderer() {
          return gpu.current;
        },
        observeStudy(fn) {
          studyProbe.current = fn;
        },
        workerInfo: core.workerInfo,
        terminateWorker: core.terminate,
        observe(fn) {
          observer.current = fn;
          return () => {
            observer.current = null;
          };
        },
        async settled() {
          // Includes asynchronous sort/page requests after a scene change.
          const start = performance.now();
          do {
            await Promise.resolve();
            const tbody = document.querySelector('.table-host tbody');
            const state = latest.current;
            if (
              gpu.current &&
              !core.depth() &&
              drawn.current === state &&
              tbody?.dataset.rev === state.rev &&
              tbody.dataset.epoch === state.epoch &&
              tbody.closest('table').ariaBusy === 'false'
            ) {
              await gpu.current.completed();
              if (state === latest.current && !core.depth()) return;
            }
            await new Promise((resolve) => setTimeout(resolve, 0));
          } while (performance.now() - start < 10000);
          throw Error('Workspace failed to settle.');
        },
        drawn: () => drawn.current,
        state: () => latest.current,
        read: () => gpu.current.readback(),
        load,
        editLayer,
        analyze,
        clearAnalysis,
        saveProject,
        boxes: boxes.current,
        canvas: canvas.current,
      });
    }
  }, [online]);
  function cancel() {
    const g = gesture.current;
    if (!g) return;
    g.brush.remove();
    gesture.current = null;
    command({ op: 'cancel' });
  }
  useEffect(() => {
    const maps = boxes.current.filter((box, i) => isMap(i));
    // Keep the geographic point under the pointer fixed as the scale changes.
    // React's delegated wheel listener is passive, so register on the map.
    let pending;
    const wheel = (e) => {
      const { project } = latest.current.scene;
      if (opening.current || !gpu.current || !project.layers.some((l) => l.epsg)) return;
      e.preventDefault();
      if (gesture.current || !e.deltaY) return;
      const r = e.currentTarget.getBoundingClientRect();
      const [x, y, z] = pending ?? project.camera;
      const unit = e.deltaMode === 1 ? 10 : e.deltaMode === 2 ? r.height : 1;
      const scale = Math.max(1, Math.min(24, z * Math.exp(-0.006 * e.deltaY * unit)));
      if (scale === z) return;
      const clamp = (v) => Math.max(0.5 / scale, Math.min(1 - 0.5 / scale, v));
      const delta = 1 / z - 1 / scale;
      const camera = [
        clamp(x + ((e.clientX - r.left) / r.width - 0.5) * delta),
        clamp(y + ((e.clientY - r.top) / r.height - 0.5) * delta),
        scale,
      ];
      pending = camera;
      editLayer({ action: 'camera', value: camera }).finally(() => {
        if (pending === camera) pending = null;
      });
    };
    for (const map of maps) map.addEventListener('wheel', wheel, { passive: false });
    return () => maps.forEach((map) => map.removeEventListener('wheel', wheel));
  }, [hasSpatial]);
  function start(e, view) {
    if (isMap(view) && mapDisabled) return;
    if (opening.current || !online || gesture.current || e.button !== 0) return;
    const el = e.currentTarget,
      r = el.getBoundingClientRect();
    const a = [e.clientX - r.left, e.clientY - r.top];
    const mode = e.altKey ? 'subtract' : e.ctrlKey || e.metaKey ? 'toggle' : e.shiftKey ? 'add' : 'replace';
    command({ op: 'begin', mode });
    if (e.isTrusted) el.setPointerCapture(e.pointerId);
    const brush = document.createElement('div');
    brush.className = 'brush';
    el.appendChild(brush);
    gesture.current = { el, view, brush, id: e.pointerId, a, r, size: [r.width, r.height] };
  }
  function move(e, final) {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId || g.el !== e.currentTarget) return;
    const { view, a, r, size, brush } = g;
    const b = [e.clientX - r.left, e.clientY - r.top];
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      click = Math.hypot(dx, dy) < 3;
    if (final) {
      brush.remove();
      gesture.current = null;
      command({ op: 'finish', view, size, a, b, click }, e.nativeEvent.geodaTag);
    } else {
      Object.assign(brush.style, {
        left: Math.min(a[0], b[0]) + 'px',
        top: Math.min(a[1], b[1]) + 'px',
        width: Math.abs(dx) + 'px',
        height: Math.abs(dy) + 'px',
      });
      if (!click || g.moved) {
        g.moved = true;
        command({ op: 'preview', view, size, a, b }, e.nativeEvent.geodaTag);
      }
    }
  }
  const stats = {
    analysisId: analysis?.id,
    selected: selected.length,
    rows: rowCount,
    epoch,
    rev,
    name,
    x: theme.x,
    y: theme.y,
  };

  return (
    <>
      {csv && (
        <CsvDialog
          text={csv.text}
          name={csv.files[0].name}
          onCancel={() => setCsv(null)}
          onImport={(options) => {
            setCsv(null);
            load(csv.files, options, csv.add);
          }}
        />
      )}
      <div className="bar" inert={!!csv}>
        <h1>
          GeoDa <span>Next</span>
        </h1>
        <button className="primary" disabled={loading} onClick={() => choose(false)}>
          {loading ? 'Opening…' : 'Open data or project'}
        </button>
        <button id="project-save" disabled={loading} onClick={download}>
          Save project
        </button>
        <input
          ref={input}
          hidden
          multiple
          type="file"
          accept=".geojson,.json,.shp,.shx,.dbf,.cpg,.prj,.csv,.tsv,.gdan"
          onChange={(e) => {
            pick([...e.target.files], adding.current);
            adding.current = false;
            e.target.value = '';
          }}
        />
        <Studies
          key={'views-' + epoch}
          state={{
            probe: Boolean(ready),
            epoch,
            rev,
            x: theme.x,
            y: theme.y,
            name,
            selectedSlots: selected,
            hasAnalysis: hasSpatial,
          }}
          onSample={(name) =>
            sample(name)
              .then((files) => load(files))
              .catch(report)
          }
          disabled={loading || running}
          query={async (spec) => {
            const { result } = await core.command({ op: 'study', epoch, spec });
            if (spec.model !== 'data') studyProbe.current?.(spec, result);
            return result;
          }}
          send={(brush) => command({ op: 'brush', epoch, brush })}
        />
        <Spatial
          key={epoch}
          theme={theme}
          analysis={analysis}
          selected={selected}
          canCancel={core.canRestore?.() !== false}
          onRun={analyze}
          disabled={loading || running}
          onClear={clearAnalysis}
        />
        <b title={name}>{name}</b>
        <div className="actions">
          {['Undo', 'Invert', 'Clear'].map((label) => (
            <button
              key={label}
              id={label.toUpperCase()}
              disabled={loading || (label === 'Undo' && !data.undo)}
              onClick={() => command({ op: label.toLowerCase() })}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="metrics">
          <strong>
            {selected.length.toLocaleString()} / {rowCount.toLocaleString()} selected
          </strong>
          <span>Selected OLS &nbsp;{Number.isFinite(s[6]) ? s[6].toFixed(4) : '—'}</span>
        </div>
      </div>
      <div className="tools" inert={loading || !!csv}>
        <ThemeControls theme={theme} onChange={(settings) => command({ op: 'theme', ...settings })} />
      </div>
      <div inert={loading || !!csv}>
        <Layers project={project} onChange={editLayer} onAdd={() => choose(true)} />
      </div>
      {error && (
        <div className="alert" role="alert">
          {error} <button onClick={() => setError('')}>Dismiss</button>
        </div>
      )}
      {workerError && (
        <div className="alert" role="alert">
          {workerError} <button onClick={recoverWorker}>Retry Worker</button>
        </div>
      )}
      {gpuError && (
        <div className="alert" role="alert">
          {gpuError} Table and statistics remain available.{' '}
          <button onClick={() => retry((n) => n + 1)}>Retry WebGPU</button>
        </div>
      )}
      <div className={hasSpatial ? 'board spatial-board' : 'board'} inert={loading || !!csv || running}>
        <canvas ref={canvas} aria-hidden="true" />
        {(hasSpatial ? spatialNames : names).map((title, i) => (
          <div className="panel" key={title}>
            <div className="panel-title">
              {title}
              <small>
                {
                  [
                    mapDisabled || theme.field,
                    theme.y + ' × ' + theme.x,
                    theme.x + ' · 8 bins',
                    analysis &&
                      analysis.config.field +
                        ' · I = ' +
                        format(analysis.stats.moran) +
                        ' · p = ' +
                        format(analysis.stats.global_p),
                    mapDisabled || 'α = ' + analysis?.config.alpha,
                    mapDisabled || analysis?.config.field,
                  ][i]
                }
              </small>
            </div>
            <div className={isMap(i) ? 'map-window' : 'chart-window'}>
              <div
                className={'plot ' + (isMap(i) ? 'map' : '')}
                ref={(el) => (boxes.current[i] = el)}
                role="application"
                aria-label={title}
                aria-disabled={isMap(i) && !!mapDisabled}
                tabIndex={isMap(i) && mapDisabled ? -1 : 0}
                onPointerDown={(e) => start(e, i)}
                onPointerMove={(e) => move(e, false)}
                onPointerUp={(e) => move(e, true)}
                onLostPointerCapture={cancel}
                onPointerCancel={cancel}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') gesture.current ? cancel() : command({ op: 'clear' });
                }}
              >
                {(i === 1 || i === 2) && axes(s[0], s[1], 'x')}
                {i === 3 && axes(-analysis.range, analysis.range, 'x')}
                {i === 3 && axes(-analysis.range, analysis.range, 'y')}
                {i === 3 && (
                  <>
                    <span className="sp-axis-x">z</span>
                    <span className="sp-axis-y">Lag z</span>
                  </>
                )}
                {(i === 1 || i === 2) && axes(i === 1 ? s[2] : 0, i === 1 ? s[3] : Math.max(...total), 'y')}
              </div>
            </div>
            {i === 0 && !mapDisabled && <Legend theme={theme} selected={data.legendCounts}
              onSelect={index => command({op:'legend',base:data.rev,field:theme.field,method:theme.method,k:theme.k,index})} />}
            {i >= 4 && !mapDisabled && (
              <Legend
                theme={{
                  field: analysis.config.field,
                  legend: i === 4 ? analysis.cluster_legend : analysis.significance_legend,
                }}
              />
            )}
          </div>
        ))}
        <div className="panel table-host">
          <Grid key={epoch} stats={stats} client={table} />
        </div>
      </div>
      <div className="hintbar">
        <span>Drag to brush · Scroll map to zoom · Shift add · ⌥ subtract · ⌘ toggle · Esc clear</span>
        <b>{online ? 'WebGPU' : 'Table mode'} · Rust / Wasm</b>
      </div>
    </>
  );
}
export async function mount(ready) {
  const core = await connect();
  const initial = await core.open(await sample());
  createRoot(document.getElementById('app')).render(
    <Workspace core={core} initial={initial} ready={ready} />
  );
}
