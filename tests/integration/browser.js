// Test-only entry point. Never bundled into dist/web.
import { mount } from '../../apps/web/app.jsx';
import { witnesses } from '../../tools/witness.cjs';

const report = (value) => fetch(location.pathname, { method: 'POST', body: JSON.stringify(value) });
let step = 'startup';
const fail = (e) => report({ error: step + ' ' + String(e?.stack || e) });
window.addEventListener('error', (e) => fail(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => fail(e.reason));
function check(test, why) {
  if (!test) throw Error(why);
}
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
async function until(fn) {
  for (let i = 0; i < 150; i++) {
    const alert = document.querySelector('.alert');
    if (alert) throw Error(alert.textContent);
    if (fn()) return;
    await frame();
  }
  throw Error('loading ' + step);
}
async function run({ state, read, boxes, canvas }) {
  const { features } = await (await fetch('./Guerry.geojson')).json();
  const places = witnesses(features);
  const records = {};
  const q = (s) => document.querySelector(s);
  function brush(view) {
    const el = boxes[view],
      r = el.getBoundingClientRect();
    let a = [0.26, 0.22],
      b = [view === 2 ? 0.34 : 0.59, 0.66];
    if (view === 0) {
      const [x, y, w, h] = state().scene.extent;
      a = b = [((2.35 * Math.PI) / 180 - x) / w, (-Math.asinh(Math.tan((48.855 * Math.PI) / 180)) - y) / h];
    }
    const pointer = (type, at) =>
      el.dispatchEvent(
        new PointerEvent('pointer' + type, {
          clientX: r.left + at[0] * r.width,
          clientY: r.top + at[1] * r.height,
          bubbles: true,
          pointerId: 7,
          button: 0,
        })
      );
    pointer('down', a);
    pointer('move', b);
    pointer('up', b);
  }
  const row = (i, mods) =>
    q('tbody').rows[i].dispatchEvent(new MouseEvent('click', { bubbles: true, ...mods }));
  async function test(label, action) {
    step = label;
    const prior = state();
    if (action) {
      action();
      await until(() => state() !== prior);
    }
    await until(
      () =>
        q('tbody')?.dataset.rev === state().rev &&
        q('tbody').dataset.epoch === state().epoch &&
        q('table').ariaBusy === 'false'
    );
    await frame();
    const { scene, selected, bins, statistics, rev } = state();
    const { theme, colors, total } = scene;
    const keys = selected.map((i) => scene.keys[i]).sort();
    const rowKeys = Array.from(
      q('tbody').querySelectorAll('[aria-selected=true]'),
      (r) => r.dataset.key
    ).sort();
    check(JSON.stringify(keys) === JSON.stringify(rowKeys), 'table disagreement');
    check(q('tbody').rows.length === 85, 'missing table rows');
    const legend = Array.from(document.querySelectorAll('[data-legend-item]'), (e) => [
      e.dataset.color,
      +e.dataset.count,
    ]);
    const img = await read(),
      box = canvas.getBoundingClientRect(),
      dpi = devicePixelRatio;
    const panels = boxes.map((el) => {
      const r = el.getBoundingClientRect();
      return [
        Math.round((r.x - box.x) * dpi),
        Math.round((r.y - box.y) * dpi),
        Math.round(r.width * dpi),
        Math.round(r.height * dpi),
      ];
    });
    function rgb(i, u, v) {
      const [x, y, w, h] = panels[i];
      const clamp = (t, n) => Math.min(n - 1, Math.max(0, Math.floor(t * n)));
      const off = 4 * ((y + clamp(v, h)) * img.width + x + clamp(u, w));
      return img.pixels.subarray(off, off + 3);
    }
    const orange = ([r, g, b]) => r > 220 && g < 140 && b < 70;
    for (let i = 0; i < 85; i++) {
      const hit = selected.includes(i),
        key = scene.keys[i];
      const p = rgb(0, ...places[i]);
      check(orange(p) === hit, 'map pixel ' + key + ' ' + p);
      if (!selected.length)
        check(
          p.every((v, j) => Math.abs(v - colors[i][j]) <= 1),
          'wrong map class ' + key + ' ' + p + ' ' + colors[i]
        );
      const [, , x, y] = scene.rows[i];
      const occluded =
        !hit &&
        selected.some(
          (j) =>
            Math.hypot((x - scene.rows[j][2]) * panels[1][2], (y - scene.rows[j][3]) * panels[1][3]) < 7 * dpi
        );
      if (!occluded) check(orange(rgb(1, x, y)) === hit, 'scatter ' + key);
    }
    const max = Math.max(...total);
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < max; j++)
        check(orange(rgb(2, (i + 0.5) / 8, 1 - (j + 0.5) / max)) === j < bins[i], 'histogram ' + i);
    records[label] = { keys, statistics, total, bins, colors, theme, legend, rev };
  }
  await test('initial');
  await test('map Paris', () => brush(0));
  await test('scatter', () => brush(1));
  await test('histogram', () => brush(2));
  q('[data-column=Litercy]').click();
  await until(() => q('tbody tr')?.dataset.key === '19');
  await test('sorted view');
  await test('table first row', () => row(0));
  await test('table Shift range', () => row(2, { shiftKey: true }));
  await test('undo', () => q('#UNDO').click());
  await test('table toggle', () => row(1, { metaKey: true }));
  await test('table subtract', () => row(0, { altKey: true }));
  await test('clear', () => q('#CLEAR').click());
  const transfer = new DataTransfer();
  for (const ext of ['shp', 'dbf', 'prj', 'cpg', 'shx']) {
    const name = 'Guerry.' + ext;
    transfer.items.add(new File([await (await fetch('./guerry/' + name)).blob()], name));
  }
  await test('shp', () => {
    const file = q('input[type=file]');
    file.files = transfer.files;
    file.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await test('shp map', () => brush(0));
  await test('shp scatter', () => brush(1));
  await test('shp histogram', () => brush(2));
  await test('shp table', () => row(0));
  await test('shp clear', () => q('#CLEAR').click());
  for (const [field, v] of [
    ['field', 'Crm_prs'],
    ['k', 4],
    ['method', 'equal'],
    ['method', 'jenks'],
    ['x', 'Wealth'],
    ['y', 'Infants'],
  ]) {
    await test('theme ' + v, () => {
      const el = q('#theme-' + field);
      el.value = v;
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
  }
  await test('new axes', () => brush(1));
  const adapter = await navigator.gpu.requestAdapter();
  await report({
    records,
    browser: navigator.userAgent,
    adapter: adapter.info.vendor,
    architecture: adapter.info.architecture,
    dpr: devicePixelRatio,
  });
}
let launched = false;
mount((ctx) => {
  launched = true;
  run(ctx).catch(fail);
}).catch(fail);
setTimeout(() => {
  if (!launched) fail(document.body.innerText.slice(0, 300));
}, 7000);
