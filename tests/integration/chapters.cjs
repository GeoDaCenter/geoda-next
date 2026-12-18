// Actions only. The validation process reads the independent textbook key
// after BOTH hosts have reported values from their rendered controls.
const samples = [
  [
    'Guerry',
    85,
    ['knn', 'lagmean', 'bivariate', 'correlogram', 'geary', 'localproduct', 'joins', 'correction'],
  ],
  ['SIDS', 100, ['rate', 'change']],
  ['Spirals', 300, ['dbscan']],
  [
    'Chicago',
    77,
    ['scale', 'pca', 'mds', 'sne', 'medoids', 'ncut', 'connected', 'constrained', 'relocate', 'agreement'],
  ],
];
const cases = require('../../apps/shared/analysis-tools.json');

async function inspect(kind, action, params) {
  // Also executed inside an isolated Electron window. Do not use host APIs.
  const root = () => document.querySelector('[data-study="' + kind + '"]');
  const q = (s) => root()?.querySelector(s);
  const all = (s) => Array.from(root().querySelectorAll(s));
  const frame = () => new Promise((r) => requestAnimationFrame(r));
  async function wait(f, tag) {
    const end = performance.now() + 8000;
    do {
      const err = document.querySelector('[role=alert]');
      if (err) throw Error(kind + ' ' + err.textContent);
      if (f()) return;
      await frame();
    } while (performance.now() < end);
    throw Error(kind + ' ' + action + ' timeout ' + tag);
  }
  const change = async (el, v) => {
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set;
    setter.call(el, String(v));
    el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
    await frame();
    if (el.value !== String(v)) throw Error(kind + ' setting not applied: ' + v);
  };
  const visible = (el) => el?.getClientRects().length && getComputedStyle(el).visibility !== 'hidden';
  const metric = () =>
    Object.fromEntries(
      all('[data-metric]').map((d) => {
        if (!visible(d)) throw Error('Hidden metric');
        return [d.dataset.metric, Array.from(d.querySelectorAll('span'), (s) => s.innerText)];
      })
    );
  await wait(() => q('form button[type=submit]'), 'form');
  if (action === 'run') {
    const { x, options } = params;
    for (const [i, v] of x.entries()) {
      const el = q('[data-variable="' + i + '"]');
      const other = Array.from(el.options, (o) => o.value).find((a) => a !== v);
      if (other) await change(el, other);
      await change(el, v);
    }
    for (const [k, v] of Object.entries(options)) {
      const el = q('[data-setting="' + k + '"]');
      await change(el, k === 'keys' ? '01' : Number(v) + 1);
      await change(el, v);
    }
    const submit = q('button[type=submit]');
    submit.scrollIntoView({ block: 'nearest' });
    if (!visible(submit) || submit.disabled) throw Error('Run unavailable');
    submit.click();
    await wait(() => q('[data-metric]'), 'metrics');
    const result = {
      id: q('[data-chapter]').dataset.chapter,
      title: q('h2').innerText,
      fields: all('[data-variable]').map((el) => el.value),
      params: Object.fromEntries(all('[data-setting]').map((el) => [el.dataset.setting, el.value])),
      metrics: metric(),
      groups: all('[data-group]').map((el) => el.innerText),
      points: all('[data-scatter] circle').length,
      polygons: all('[data-rate-map] path').length,
    };
    if (kind === 'change') {
      const palette = () =>
        all('[data-rate-map] path')
          .map((el) => el.getAttribute('fill'))
          .join();
      const snapshots = new Set();
      for (const i of [0, 1, 2]) {
        q('[data-period="' + i + '"]').click();
        await wait(() => q('[data-period="' + i + '"]').ariaPressed === 'true', 'period');
        snapshots.add(palette());
      }
      result.periods = snapshots.size;
    }
    return result;
  }
  if (action === 'brush') {
    const el = q('[data-group]:enabled');
    el.scrollIntoView({ block: 'center' });
    if (!visible(el)) throw Error(kind + ' group unavailable');
    el.click();
    await wait(() => el.ariaPressed === 'true', 'class highlight');
    return { label: el.innerText, count: Number(root().dataset.count) };
  }
  if (action === 'reverse') {
    await wait(
      () =>
        root().dataset.count === '1' &&
        all('[data-record]').some((el) => el.dataset.record === params && el.ariaPressed === 'true'),
      'table to study'
    );
    const row = q('[data-record][aria-pressed=true]');
    row.scrollIntoView({ block: 'nearest' });
    const marks = all('svg [data-slot]').filter((el) => el.getAttribute('fill') === '#ff6313');
    if (q('svg [data-slot]') && marks.length !== 1) throw Error('Plot selection not visible');
    return { key: row.dataset.record, marked: marks.map((m) => +m.dataset.slot), metrics: metric() };
  }
  if (action === 'mark') {
    const dots = all('[data-scatter] circle');
    let slot = 2;
    if (dots.length) {
      const xy = dots.map((d) => [+d.getAttribute('cx'), +d.getAttribute('cy')]);
      slot = xy.findIndex(
        ([x, y], i) => i >= 2 && xy.every(([u, v], j) => i === j || Math.hypot(u - x, v - y) > 8)
      );
      if (slot < 0) throw Error('Need an isolated point');
      const svg = q('[data-scatter]');
      svg.scrollIntoView({ block: 'center' });
      await frame();
      const { x, y } = new DOMPoint(...xy[slot]).matrixTransform(svg.getScreenCTM());
      for (const type of ['pointerdown', 'pointerup']) {
        svg.dispatchEvent(
          new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0, pointerId: 42 })
        );
        await frame();
      }
    } else {
      const path = all('[data-rate-map] path')[slot];
      path.scrollIntoView({ block: 'center' });
      path.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
    await wait(
      () =>
        q('svg [data-slot="' + slot + '"]').getAttribute('fill') === '#ff6313' &&
        root().dataset.count === '1',
      'plot to table'
    );
    return slot;
  }
  if (action === 'close') {
    q('[data-close]').click();
    return true;
  }
  throw Error('Unknown operation');
}

async function exercise(host, sensitivity = false) {
  const results = [];
  const schedule = sensitivity
    ? [
        ['Guerry', 85, ['knn']],
        ['Chicago', 77, ['knn']],
      ]
    : samples;
  for (const [sample, rows, methods] of schedule) {
    await host.load(sample, rows);
    for (const method of methods) {
      const config = cases[method];
      const drive = await host.open(config.menu, method);
      for (const k of sensitivity ? [1, 4, 8] : [null]) {
        const settings =
          k === null ? config : { ...config, options: { k, keys: sample === 'Guerry' ? '01, 02' : '1, 2' } };
        const entry = await drive('run', settings);
        const first = await drive('brush');
        const group = await host.check(first.count);
        const key = await host.reverse(group.keys);
        const reverse = await drive('reverse', key);
        const table = await host.check(1);
        if (table.keys[0] !== key || JSON.stringify(reverse.metrics) !== JSON.stringify(entry.metrics))
          throw Error(method + ' reverse selection');
        if (entry.points || entry.polygons) {
          entry.clicked = await drive('mark');
          entry.fromPlot = await host.check(1);
        }
        results.push({ ...entry, sample, rows, method, menu: config.menu, first, group, reverse, table });
      }
      await host.close(drive);
    }
  }
  return { passed: true, results };
}
module.exports = { inspect, exercise };
