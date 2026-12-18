// End-to-end checks run in Electron main with the real toolbar, table and
// three Metal surfaces. Expectations are derived independently of Rust.
const assert = require('node:assert/strict');
const { nativeImage } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(check, label) {
  for (let i = 0; i < 200; i++) {
    const result = await check();
    if (result) return result;
    await delay(25);
  }
  throw Error('Timed out: ' + label);
}
const bin = (p) => Math.min(7, Math.floor(((p.Litercy - 12) * 8) / 62));
const bins = (rows) =>
  rows.reduce((a, p) => {
    a[bin(p)]++;
    return a;
  }, Array(8).fill(0));
const project = ([x, y]) => [(x * Math.PI) / 180, -Math.asinh(Math.tan((y * Math.PI) / 180))];

// Use a wide interior scanline interval in each department. None of the
// witnesses depends on the app's tessellation, picking or row order.
function witnesses(features) {
  const shapes = features.map((f) => f.geometry.coordinates.map((poly) => poly.map((r) => r.map(project))));
  const pts = shapes.flat(3);
  const bounds = (i) => [Math.min(...pts.map((p) => p[i])), Math.max(...pts.map((p) => p[i]))];
  const [x0, x1] = bounds(0),
    [y0, y1] = bounds(1);
  return shapes.map((parts) => {
    let best = 0,
      point;
    for (const rings of parts) {
      const ys = rings[0].map((p) => p[1]);
      const lo = Math.min(...ys),
        hi = Math.max(...ys);
      for (let i = 1; i < 40; i++) {
        const y = lo + ((hi - lo) * i) / 40,
          xs = [];
        for (const r of rings)
          for (let j = 1; j < r.length; j++) {
            const [[a, b], [c, d]] = [r[j - 1], r[j]];
            if (b > y !== d > y) xs.push(a + ((c - a) * (y - b)) / (d - b));
          }
        xs.sort((a, b) => a - b);
        for (let j = 1; j < xs.length; j += 2) {
          const score = Math.min((xs[j] - xs[j - 1]) / 2, y - lo, hi - y);
          if (score > best) {
            best = score;
            point = [((xs[j] + xs[j - 1]) / 2 - x0) / (x1 - x0), (y - y0) / (y1 - y0)];
          }
        }
      }
    }
    assert(point);
    return point;
  });
}
function surface(kind, n, layouts) {
  const image = nativeImage.createFromPath(path.join(process.env.GEODA_CAPTURE, kind + '-' + n + '.png'));
  assert(!image.isEmpty(), kind);
  const pixels = image.toBitmap(),
    { width } = image.getSize();
  const { origin, scale, dpi } = layouts[kind];
  function orange([u, v]) {
    const x = Math.floor((origin[0] + u * scale[0]) * dpi),
      y = Math.floor((origin[1] + v * scale[1]) * dpi);
    const k = (y * width + x) * 4;
    return pixels[k + 2] > 220 && pixels[k + 1] < 140 && pixels[k] < 70;
  }
  return orange;
}
module.exports = async ({
  getTable,
  getState,
  click,
  send,
  openFile,
  evidence,
  errors,
  allVisible,
  brush,
  demo,
}) => {
  const { features } = JSON.parse(fs.readFileSync(demo('Guerry.geojson')));
  const places = witnesses(features);
  const props = features.map((f) => f.properties);
  const max = Math.max(...bins(props));
  assert.equal(props.length, 85);
  const js = (script) => getTable().webContents.executeJavaScript(script);
  const snapshot = () =>
    js(`(()=>{
    const b=document.querySelector('tbody');
    if(!b||b.closest('table').ariaBusy==='true')return null;
    const rows=Array.from(b.rows);
    return {rev:b.dataset.rev,epoch:b.dataset.epoch,first:rows[0]?.dataset.key,
      keys:rows.filter(r=>r.getAttribute('aria-selected')==='true').map(r=>r.dataset.key).sort(),count:rows.length};
  })()`);
  async function check(label, keys, operation) {
    const before = getState().seq;
    if (operation) {
      await operation();
      await until(() => getState().seq > before, label + ' Rust');
    }
    const state = getState();
    const page = await until(async () => {
      const v = await snapshot();
      return v?.rev === state.rev && v.epoch === state.epoch && v;
    }, label + ' table');
    assert.equal(page.count, 85);
    assert.equal(state.selected, keys.length, label);
    const frame = evidence.at(-1);
    assert.deepEqual(page.keys, keys, label + ' table keys');
    assert.deepEqual(frame.keys.slice().sort(), keys, label + ' mask');
    const counts = bins(props.filter((p) => keys.includes(p.CODE_DE)));
    assert.deepEqual(frame.bins, counts);
    assert.equal(frame.drawn, 3);
    const map = surface('Map', keys.length, frame.layouts);
    const scatter = surface('Scatter', keys.length, frame.layouts);
    const hist = surface('Histogram', keys.length, frame.layouts);
    props.forEach((p, i) => {
      const expected = keys.includes(p.CODE_DE);
      assert.equal(map(places[i]), expected, label + ' polygon ' + p.CODE_DE);
      const xy = [(p.Litercy - 12) / 62, (37014 - p.Crm_prs) / 31131];
      // Selected points are drawn last. Unselected centers can be occluded.
      const occluded =
        !expected &&
        props.some(
          (q) =>
            keys.includes(q.CODE_DE) &&
            Math.hypot(
              ((p.Litercy - q.Litercy) * frame.layouts.Scatter.scale[0]) / 62,
              ((p.Crm_prs - q.Crm_prs) * frame.layouts.Scatter.scale[1]) / 31131
            ) < 7
        );
      if (!occluded) assert.equal(scatter(xy), expected, label + ' scatter ' + p.CODE_DE);
    });
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < max; j++) {
        assert.equal(hist([(i + 0.5) / 8, 1 - (j + 0.5) / max]), j < counts[i], label + ' bin ' + i);
      }
    assert(getTable().isVisible());
    console.log('PASS', label, 'epoch', state.epoch, 'rev', state.rev, 'keys', keys.join(','));
  }
  await check('initial', []);
  await until(allVisible, 'three distinct native windows (strict mode requires an unlocked display)');
  await check('map Paris', ['75'], () => brush('MAP'));
  const scatter = [
    '01',
    '15',
    '16',
    '17',
    '31',
    '32',
    '33',
    '38',
    '42',
    '45',
    '47',
    '59',
    '61',
    '64',
    '69',
    '71',
    '76',
    '79',
    '89',
  ];
  await check('scatter', scatter, () => brush('SCATTER'));
  const hist = ['11', '12', '15', '31', '38', '40', '42', '47', '66', '71', '72', '85'];
  await check('histogram', hist, () => brush('BIN'));
  await js(`document.querySelector('[data-column="Litercy"]').click()`);
  await until(async () => (await snapshot())?.first === '19', 'ascending Litercy');
  await check('sorted view', hist);
  await check('table first row', ['19'], () => js('document.querySelector("tbody tr").click()'));
  await check('table Shift range', ['03', '18', '19'], () =>
    js(
      `document.querySelectorAll('tbody tr')[2].dispatchEvent(new MouseEvent('click',{bubbles:true,shiftKey:true}))`
    )
  );
  assert(Math.abs(getState().slope - 9078.5) < 1e-9);
  const capture = await getTable().webContents.capturePage();
  fs.writeFileSync(path.join(process.env.GEODA_CAPTURE, 'Table-3.png'), capture.toPNG());
  await check('undo', ['19'], () => click('UNDO'));
  await check('table toggle', ['03', '19'], () =>
    js(
      `document.querySelectorAll('tbody tr')[1].dispatchEvent(new MouseEvent('click',{bubbles:true,metaKey:true}))`
    )
  );
  await check('table subtract', ['03'], () =>
    js(`document.querySelector('tbody tr').dispatchEvent(new MouseEvent('click',{bubbles:true,altKey:true}))`)
  );
  getTable().close();
  await until(() => !getTable(), 'close table');
  await click('TABLE');
  await until(() => getTable(), 'reopen table');
  await check('table reopened', ['03']);
  openFile(demo('4/7/4.pbf'));
  await until(() => errors.length, 'bad import');
  assert.equal(errors.shift().op, 'open');
  await check('rejected import retained dataset', ['03']);
  await check('clear', [], () => click('CLEAR'));
  openFile(demo('Points.geojson'));
  await until(() => getState().rows === 100000, 'import 100k');
  await until(async () => (await snapshot())?.first === 'row:1', 'first point');
  await js('document.querySelector("#next-page").click()');
  await until(async () => (await snapshot())?.first === 'row:101', 'page two');
  await js('document.querySelector("tbody tr").click()');
  await until(async () => (await snapshot())?.keys[0] === 'row:101', 'point selection');
  assert.deepEqual(evidence.at(-1).keys, ['row:101']);
  await check('re-import Guerry', [], () => openFile(demo('Guerry.geojson')));
  assert.equal(getState().epoch, '3');
  send({ op: 'rows', epoch: '1', base: '0', mode: 'replace', keys: ['01'] });
  await until(() => errors.length, 'old epoch');
  assert.equal(errors.shift().error, 'StaleEpoch');
  await check('stale input ignored', []);
  assert.deepEqual(errors, []);
  console.log('PASS 12 directed links, GPU pixels, sorted table, undo, paging, reload, stale input');
};
