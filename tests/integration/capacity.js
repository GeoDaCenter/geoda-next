import { mount } from '../../apps/web/app.jsx';
const post = (value) => fetch(location.pathname, { method: 'POST', body: JSON.stringify(value) });
const fail = (e) => post({ error: String(e?.stack || e) });
const expect = (ok, label) => {
  if (!ok) throw Error(label);
};
const paint = () => new Promise((resolve) => requestAnimationFrame(resolve));
const metrics = (times) => {
  const sorted = times.slice().sort((a, b) => a - b);
  return {
    n: times.length,
    p50: sorted[Math.ceil(0.5 * times.length) - 1],
    p95: sorted[Math.ceil(0.95 * times.length) - 1],
  };
};
async function run({ load, state, drawn, boxes, canvas, renderer }) {
  const raw = await (await fetch('./Points.geojson')).blob();
  const start = performance.now();
  await load([new File([raw], 'Points.geojson')]);
  await paint();
  await paint();
  await renderer.completed();
  const scene = state().scene;
  expect(scene.rows.length === 100000, '100k import failed');
  const importMs = performance.now() - start;
  const el = boxes[1],
    b = el.getBoundingClientRect();
  function pointer(type, x, y) {
    const event = new PointerEvent('pointer' + type, {
      bubbles: true,
      pointerId: 9,
      button: 0,
      clientX: b.left + x * b.width,
      clientY: b.top + y * b.height,
    });
    el.dispatchEvent(event);
    return [Math.fround(event.clientX - b.left), Math.fround(event.clientY - b.top)];
  }
  // End outside the previous preview. A late animation frame must not
  // overwrite the final selection, and cancelling must restore it.
  pointer('down', 0.1, 0.2);
  pointer('move', 0.9, 0.8);
  await paint();
  await paint();
  const preview = state().selected.length;
  pointer('move', 0.8, 0.6);
  pointer('up', 0.4, 0.5);
  await paint();
  await paint();
  expect(preview > state().selected.length && state().selected.length > 0, 'preview or final state lost');
  const saved = state().selected.join(',');
  pointer('down', 0.3, 0.2);
  pointer('move', 0.8, 0.6);
  await paint();
  await paint();
  pointer('cancel', 0.8, 0.6);
  await paint();
  expect(saved === state().selected.join(','), 'cancel changed selection');
  const coalesced = [],
    snapshots = [];
  const { fround: f } = Math,
    W = f(b.width),
    H = f(b.height);
  const xy = scene.rows.map((r) => [f(f(r[2]) * W), f(f(r[3]) * H)]);
  const rows = document.querySelector('tbody');
  const flags = [];
  for (let i = 0; i < 66; i++) {
    await paint();
    const t = performance.now(),
      x = ((i * 7) % 31) / 50;
    const [l, top] = pointer('down', x, 0.21);
    pointer('move', x + 0.25, 0.71);
    const [right, bottom] = pointer('up', x + 0.34, 0.79);
    // Drain React's discrete events, then wait for the GPU and table.
    await Promise.resolve();
    for (let j = 0; j < 5 && (drawn() !== state() || rows.dataset.rev !== state().rev); j++) await paint();
    await renderer.completed();
    const elapsed = performance.now() - t;
    const s = state();
    expect(drawn() === s && rows.dataset.rev === s.rev, 'stale final frame');
    const actual = s.selected;
    let count = 0;
    for (let n = 0; n < xy.length; n++) {
      const [u, v] = xy[n];
      if (u >= l && u <= right && v >= top && v <= bottom)
        expect(actual[count++] === n, 'selection mismatch at ' + n);
    }
    expect(actual.length === count, 'extra selections');
    for (const p of rows.rows)
      expect(
        (p.ariaSelected === 'true') === actual.includes(Number(p.dataset.key.slice(4)) - 1),
        'stale table row'
      );
    if (i >= 6) {
      coalesced.push(elapsed);
      snapshots.push(s);
      flags.push(count);
    }
  }
  const capacity = [];
  for (const [n, cols] of [
    [4, 2],
    [12, 4],
    [24, 6],
  ]) {
    const w = Math.floor(canvas.width / cols),
      h = Math.floor(canvas.height / (n / cols));
    const rects = Array.from({ length: n }, (_, i) => ({
      kind: i % 2,
      x: (i % cols) * w,
      y: Math.floor(i / cols) * h,
      width: w,
      height: h,
    }));
    const times = [];
    for (const s of [...snapshots.slice(0, 6), ...snapshots]) {
      const t = performance.now();
      renderer.draw(scene, s, rects);
      await renderer.completed();
      times.push(performance.now() - t);
    }
    const { pixels, width } = await renderer.readback();
    for (const r of rects) {
      let orange = 0;
      for (let y = r.y; y < r.y + h; y++)
        for (let x = r.x; x < r.x + w; x++) {
          const k = (y * width + x) * 4;
          if (pixels[k] > 220 && pixels[k + 1] < 140 && pixels[k + 2] < 70) orange++;
        }
      expect(orange > 20, 'missing selected pixels');
    }
    capacity.push({ views: n, width: w, height: h, renderQueueMs: metrics(times.slice(6)) });
  }
  await post({
    browser: navigator.userAgent,
    canvas: [canvas.width, canvas.height],
    dpr: devicePixelRatio,
    importMs,
    rows: scene.rows.length,
    matchedMasks: flags.length,
    brushThroughTableAndQueueMs: metrics(coalesced),
    capacity,
  });
}
mount((ctx) => run(ctx).catch(fail)).catch(fail);
