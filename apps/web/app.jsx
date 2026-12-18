import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Grid } from '../shared/Grid.jsx';
import { Legend, ThemeControls } from '../shared/Theme.jsx';
import { connect } from './client.js';
import { createRenderer } from './renderer.js';

const names = ['Map', 'Scatter plot', 'Histogram'];
const format = (v) => v.toLocaleString('en-US', { maximumSignificantDigits: 5 });
async function sample() {
  const response = await fetch('./Guerry.geojson');
  if (!response.ok) throw Error('Guerry sample unavailable.');
  return [new File([await response.blob()], 'Guerry.geojson')];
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
    [loading, setLoading] = useState(false);
  const { scene, statistics: s, selected, rev, epoch } = data;
  const { name, theme, rows, total } = scene;
  const input = useRef(),
    canvas = useRef(),
    gpu = useRef(),
    boxes = useRef([]),
    gesture = useRef(),
    latest = useRef(data);
  const [online, setOnline] = useState(false);
  const drawn = useRef();
  const report = (e) => setError(e.message || String(e));
  function apply(result) {
    if (!result) return;
    const next = { ...result, scene: result.scene || latest.current.scene };
    latest.current = next;
    setData(next);
  }
  function command(message) {
    try {
      apply(core.command(message));
    } catch (e) {
      report(e);
    }
  }
  const table = React.useMemo(() => {
    const listeners = new Set();
    return {
      onPage(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
      send(m) {
        try {
          const result = core.command(m);
          if (m.op === 'rows') apply(result);
          else listeners.forEach((f) => f(result));
        } catch (e) {
          report(e);
        }
      },
    };
  }, [core]);
  async function load(files) {
    if (loading || !files?.length) return;
    cancel();
    setLoading(true);
    try {
      apply(await core.open(files));
      setError('');
    } catch (e) {
      report(e);
    } finally {
      setLoading(false);
    }
  }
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
    const map = boxes.current[0],
      cell = map.parentElement;
    const [, , dx, dy] = latest.current.scene.extent;
    const scale = Math.min((cell.clientWidth - 34) / dx, (cell.clientHeight - 24) / dy);
    map.style.width = Math.max(1, dx * scale) + 'px';
    map.style.height = Math.max(1, dy * scale) + 'px';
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
      drawn.current = latest.current;
    } catch (e) {
      report(e);
    }
  }
  useLayoutEffect(draw, [data, online]);
  useEffect(() => {
    let unmounted = false;
    const loss = (e) => {
      if (!unmounted) {
        report(e);
        setOnline(false);
      }
    };
    createRenderer(canvas.current, loss)
      .then((renderer) => {
        if (unmounted) return renderer.destroy();
        gpu.current = renderer;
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
      observer.disconnect();
      window.removeEventListener('resize', resized);
      window.removeEventListener('blur', cancel);
      document.removeEventListener('visibilitychange', resized);
      gpu.current?.destroy();
    };
  }, []);
  useEffect(() => {
    if (online && ready)
      ready({
        renderer: gpu.current,
        drawn: () => drawn.current,
        state: () => latest.current,
        read: () => gpu.current.readback(),
        load,
        boxes: boxes.current,
        canvas: canvas.current,
      });
  }, [online]);
  function cancel() {
    const g = gesture.current;
    if (!g) return;
    if (g.raf) cancelAnimationFrame(g.raf);
    g.brush.remove();
    gesture.current = null;
    command({ op: 'cancel' });
  }
  function start(e, view) {
    if (!online || gesture.current || e.button !== 0) return;
    const el = e.currentTarget,
      r = el.getBoundingClientRect();
    const a = [e.clientX - r.left, e.clientY - r.top];
    const mode = e.altKey ? 'subtract' : e.ctrlKey || e.metaKey ? 'toggle' : e.shiftKey ? 'add' : 'replace';
    try {
      core.command({ op: 'begin', mode });
    } catch (err) {
      report(err);
      return;
    }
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
      if (g.raf) cancelAnimationFrame(g.raf);
      brush.remove();
      gesture.current = null;
      command({ op: 'finish', view, size, a, b, click });
    } else {
      Object.assign(brush.style, {
        left: Math.min(a[0], b[0]) + 'px',
        top: Math.min(a[1], b[1]) + 'px',
        width: Math.abs(dx) + 'px',
        height: Math.abs(dy) + 'px',
      });
      g.b = b;
      if (!g.raf && !click)
        g.raf = requestAnimationFrame(() => {
          g.raf = 0;
          if (g === gesture.current) command({ op: 'preview', view, size, a, b: g.b });
        });
    }
  }
  const stats = { selected: selected.length, rows: rows.length, epoch, rev, name, x: theme.x, y: theme.y };

  return (
    <>
      <div className="bar">
        <h1>
          GeoDa <span>Next</span>
        </h1>
        <button className="primary" disabled={loading} onClick={() => input.current.click()}>
          {loading ? 'Opening…' : 'Open data'}
        </button>
        <input
          ref={input}
          hidden
          multiple
          type="file"
          accept=".geojson,.json,.shp,.shx,.dbf,.cpg,.prj"
          onChange={(e) => {
            load([...e.target.files]);
            e.target.value = '';
          }}
        />
        <b title={name}>{name}</b>
        <div className="actions">
          {['Undo', 'Invert', 'Clear'].map((label) => (
            <button
              key={label}
              id={label.toUpperCase()}
              disabled={label === 'Undo' && !data.undo}
              onClick={() => command({ op: label.toLowerCase() })}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="metrics">
          <strong>
            {selected.length.toLocaleString()} / {rows.length.toLocaleString()} selected
          </strong>
          <span>Selected OLS &nbsp;{Number.isFinite(s[6]) ? s[6].toFixed(4) : '—'}</span>
        </div>
      </div>
      <div className="tools">
        <ThemeControls theme={theme} onChange={(settings) => command({ op: 'theme', ...settings })} />
      </div>
      {error && (
        <div className="alert" role="alert">
          {error}{' '}
          {online ? (
            <button onClick={() => setError('')}>Dismiss</button>
          ) : (
            'Table and statistics remain available.'
          )}
        </div>
      )}
      <div className="board">
        <canvas ref={canvas} aria-hidden="true" />
        {names.map((title, i) => (
          <div className="panel" key={title}>
            <div className="panel-title">
              {title}
              <small>{[theme.field, theme.y + ' × ' + theme.x, theme.x + ' · 8 bins'][i]}</small>
            </div>
            <div className={i === 0 ? 'map-window' : 'chart-window'}>
              <div
                className={'plot ' + (i === 0 ? 'map' : '')}
                ref={(el) => (boxes.current[i] = el)}
                role="application"
                aria-label={title}
                tabIndex={0}
                onPointerDown={(e) => start(e, i)}
                onPointerMove={(e) => move(e, false)}
                onPointerUp={(e) => move(e, true)}
                onLostPointerCapture={cancel}
                onPointerCancel={cancel}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') gesture.current ? cancel() : command({ op: 'clear' });
                }}
              >
                {i !== 0 && axes(s[0], s[1], 'x')}
                {i !== 0 && axes(i === 1 ? s[2] : 0, i === 1 ? s[3] : Math.max(...total), 'y')}
              </div>
            </div>
            {i === 0 && <Legend theme={theme} />}
          </div>
        ))}
        <div className="panel table-host">
          <Grid key={epoch} stats={stats} client={table} />
        </div>
      </div>
      <div className="hintbar">
        <span>Drag to brush · Shift add · ⌥ subtract · ⌘ toggle · Esc clear</span>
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
