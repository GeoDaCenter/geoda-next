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
  const marked = el => el.closest('[data-regions],[data-rate-map]')
    ? el.dataset.selected === 'true' : el.getAttribute('fill') === '#ff6313';
  const frame = () => new Promise((r) => requestAnimationFrame(r));
  async function wait(f, tag) {
    const end = performance.now() + (params?.stage === 'panel' ? 65000 : 25000);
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
    if (params.advanced) {
      if (q('[data-metric]')) {
        all('form button')
          .find((el) => el.textContent === 'Reset')
          .click();
        await frame();
      }
    }
    if(q('.variable-picker')){
      q('[data-clear-variables]').click();
      await frame();
      for(const name of x){
        const field=all('[data-candidate]').find(el=>el.value===name);
        if(!field||field.disabled)throw Error('Cannot select '+name);
        field.click();
        await frame();
      }
    }else for (const [i, v] of x.entries()) {
      const el = q('[data-variable="' + i + '"]');
      const other = Array.from(el.options, (o) => o.value).find((a) => a !== v);
      if (other) await change(el, other);
      await change(el, v);
    }
    // A Gaussian profile retains the previous K-NN value in the disabled control.
    if (kind === 'spectral' && options.affinity === 'gaussian')
      await change(q('[data-setting=neighbors]'), options.neighbors);
    for (const [k, v] of Object.entries(options)) {
      const el = q('[data-setting="' + k + '"]');
      if (!el) throw Error(kind + ' missing control ' + k);
      if (params.advanced && el.disabled) {
        if (el.value !== String(v)) throw Error('Inactive setting changed: ' + k);
        continue;
      }
      if (el.tagName !== 'SELECT') await change(el, k === 'keys' ? '01' : Number(v) + 1);
      await change(el, v);
    }
    if (params.advanced && q('[data-metric]')) throw Error('Stale results after parameter change');
    const submit = q('button[type=submit]');
    submit.scrollIntoView({ block: 'nearest' });
    if (!visible(submit) || submit.disabled) throw Error('Run unavailable');
    submit.click();
    await wait(() => q('[data-metric]'), 'metrics');
    const result = {
      id: q('[data-chapter]').dataset.chapter,
      title: q('h2').innerText,
      fields: all('[data-variable]').sort((a,b)=>a.dataset.variable-b.dataset.variable).map((el) => el.value),
      params: Object.fromEntries(all('[data-setting]').map((el) => [el.dataset.setting, el.value])),
      metrics: metric(),
      groups: all('[data-group]').map((el) => el.innerText),
      points: all('[data-scatter] circle').length,
      polygons: all('[data-rate-map] path').length,
    };
    if (params.advanced) {
      const metrics = Object.fromEntries(
        all('[data-metric]').map((el) => [el.dataset.metric, JSON.parse(el.title)])
      );
      // Read the actual downloadable CSV without writing to a user's Downloads folder.
      const original = HTMLAnchorElement.prototype.click;
      const create = URL.createObjectURL;
      let contents, blob;
      URL.createObjectURL = (b) => {
        blob = b;
        return create.call(URL, b);
      };
      try {
        HTMLAnchorElement.prototype.click = function () {
          if (this.download !== kind + '-results.csv') throw Error('Unexpected CSV filename');
          contents = blob.text();
        };
        q('[data-export]').click();
      } finally {
        HTMLAnchorElement.prototype.click = original;
        URL.createObjectURL = create;
      }
      const [header, ...lines] = (await contents).trim().split(/\r?\n/);
      const keys = [],
        exported = [];
      for (const line of lines) {
        const [key, ...values] = line.split(',');
        keys.push(JSON.parse(key));
        exported.push(values.map(Number));
      }
      result.output = { metrics, header, keys, values: exported.map((r) => r[0]) };
      if (kind === 'pam')
        result.output.representatives = q('[data-medoids]').innerText.split(' · ')[1].split(' / ');
      if (kind === 'inference') {
        result.output.warning = root().innerText.includes('below permutation resolution');
        result.output.probabilities = [];
        do {
          for (const el of all('[data-record]'))
            result.output.probabilities.push(+el.innerText.split('p ')[1]);
          const next = all('button').find((b) => b.textContent === 'Next');
          if (next.disabled) break;
          next.click();
          await frame();
        } while (result.output.probabilities.length <= keys.length);
        const prev = all('button').find((b) => b.textContent === 'Previous');
        while (!prev.disabled) {
          prev.click();
          await frame();
        }
      }
      if (kind === 'tsne') {
        const coordinates = () =>
          all('[data-scatter] circle').map((dot) => dot.dataset.coordinate.split(',').map(Number));
        const slider = q('[aria-label=Iteration]'),
          last = slider.max;
        if (JSON.stringify(exported) !== JSON.stringify(coordinates()))
          throw Error('Scatter differs from CSV');
        result.output.points = exported;
        q('[data-play]').click();
        await wait(() => q('[data-iteration]').dataset.iteration === '1', 'first iteration');
        q('[data-play]').click();
        await frame();
        result.output.first = coordinates();
        await change(slider, last);
        if (JSON.stringify(exported) !== JSON.stringify(coordinates()))
          throw Error('Replay differs from CSV');
      } else if (params.stage === 'rates') {
        result.map = all('[data-rate-map] path').map((el) => Number(el.dataset.value));
      } else {
        const marks = all('[data-regions] [data-slot]');
        result.polygons = marks.length;
        result.map = marks.map((el) => Number(el.querySelector('title').textContent.split(' · ')[1]));
      }
      q('form').scrollTop = 0;
      q('article').scrollTop = 0;
      await frame();
      await frame();
    }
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
  if (action === 'scoreMaps') {
    const pairs=all('[data-scatter] circle').map(dot=>dot.dataset.coordinate.split(',').map(Number));
    if (pairs.length!==77) throw Error('Missing Chicago component scores');
    for (const axis of [0,1]) {
      const button=q('[data-dimension="'+axis+'"]');
      button.scrollIntoView({block:'nearest'});
      button.click();
      await wait(()=>button.ariaPressed==='true' && all('[data-rate-map] path').length===pairs.length,'score map');
      const paths=all('[data-rate-map] path');
      if (!paths.every((el,i)=>+el.dataset.value===pairs[i][axis]) ||
          paths[params].dataset.selected!=='true') throw Error('Wrong score or lost plot selection');
    }
    const slot=(params+1)%pairs.length;
    q('[data-rate-map] path[data-slot="'+slot+'"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));
    await wait(()=>q('[data-rate-map] path[data-slot="'+slot+'"]').dataset.selected==='true','map pick');
    q('[data-dimension="-1"]').click();
    await wait(()=>q('[data-scatter] [data-slot="'+slot+'"]')?.getAttribute('fill')==='#ff6313','score scatter');
    return {pairs,slot};
  }
  if (action === 'secondary') {
    const el = all('[data-group]').find((g) => g.innerText.startsWith(params + ' ·'));
    if (!el || el.disabled) throw Error('No secondary group ' + params);
    el.click();
    await wait(() => el.ariaPressed === 'true', 'secondary highlight');
    return Number(root().dataset.count);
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
    const marks = all('svg [data-slot]').filter(marked);
    if (q('svg [data-slot]') && marks.length !== 1) throw Error('Plot selection not visible');
    return { key: row.dataset.record, marked: marks.map((m) => +m.dataset.slot), metrics: metric() };
  }
  if (action === 'audit') {
    const details = q('.region-audit');
    if (!details.open) details.querySelector('summary').click();
    await frame();
    const rows = all('[data-region]');
    const values = rows.map((row, i) => {
      const cells = Array.from(row.querySelectorAll('[data-sum]'));
      if (
        +row.dataset.region !== i + 1 ||
        !cells.length ||
        cells.some(
          (td) =>
            !visible(td) ||
            td.dataset.pass !== 'true' ||
            +td.textContent.replaceAll(',', '') !== +td.dataset.sum
        )
      )
        throw Error('Constraint audit cells');
      return cells.map((td) => +td.dataset.sum);
    });
    rows.at(-1).querySelector('button').click();
    await wait(() => rows.at(-1).querySelector('button').ariaPressed === 'true', 'last region linked');
    details.querySelector('summary').click();
    return values;
  }
  if (action === 'invalid') {
    const el = q('[data-setting=minSize]');
    await change(el, 1000);
    q('button[type=submit]').click();
    for (let i = 0; i < 150; i++) {
      const error = q('[role=alert]');
      if (error && !q('[data-metric]') && !q('[data-export]')) {
        const text = error.textContent;
        all('form button')
          .find((el) => el.textContent === 'Reset')
          .click();
        await frame();
        return text;
      }
      await frame();
    }
    throw Error('Infeasible region settings were not rejected');
  }
  if (action === 'mark') {
    const dots = all('[data-scatter] circle');
    let slot = 2;
    if (dots.length) {
      const xy = dots.map((d) => [+d.getAttribute('cx'), +d.getAttribute('cy')]);
      slot = xy.findIndex(
        ([x, y], i) => i >= 2 && xy.every(([u, v], j) => i === j || Math.hypot(u - x, v - y) > 8)
      );
      if (slot < 0 && xy.length > 1500) {
        // Dense click goes to the nearest mark. Avoid ties and pixel rounding.
        slot = xy.findIndex(
          ([x, y], i) => i >= 2 && xy.every(([u, v], j) => i === j || Math.hypot(u - x, v - y) > 2)
        );
      }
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
      const path = all('[data-rate-map] path, [data-regions] [data-slot]')[slot];
      path.scrollIntoView({ block: 'center' });
      path.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
    await wait(
      () =>
        marked(q('svg [data-slot="' + slot + '"]')) &&
        root().dataset.count === '1',
      'plot to table'
    );
    return slot;
  }
  if (action === 'slide') {
    const svg = q('[data-scatter]');
    const expected = all('[data-scatter] circle').filter((c) => {
      const x = +c.getAttribute('cx');
      return x >= 20 + params.dx && x <= 250 + params.dx;
    });
    function pointer(type, dx) {
      const { x, y } = new DOMPoint(105 + dx, 100).matrixTransform(svg.getScreenCTM());
      svg.dispatchEvent(
        new PointerEvent('pointer' + type, {
          bubbles: true,
          clientX: x,
          clientY: y,
          button: 0,
          pointerId: 72,
        })
      );
    }
    if (params.start) pointer('down', 0);
    pointer(params.finish ? 'up' : 'move', params.dx);
    await wait(() => {
      const rect = q('[data-scatter] [data-brush]');
      return (
        rect &&
        rect.dataset.brush === (params.finish ? 'held' : 'active') &&
        Math.abs(+rect.getAttribute('x') - 20 - params.dx) < 0.002 &&
        Math.abs(+rect.getAttribute('width') - 230) < 0.002 &&
        +root().dataset.count === expected.length
      );
    }, 'translate retained t-SNE rectangle');
    if (expected.some((c) => c.getAttribute('fill') !== '#ff6313')) throw Error('Missing translated mark');
    return expected.length;
  }
  if (action === 'drag' || action === 'release') {
    const svg = q('[data-scatter]');
    const pointer = async (type, u, v) => {
      const { x, y } = new DOMPoint(u, v).matrixTransform(svg.getScreenCTM());
      svg.dispatchEvent(
        new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0, pointerId: 44 })
      );
      await frame();
    };
    if (action === 'drag') {
      svg.scrollIntoView({ block: 'center' });
      await frame();
      await pointer('pointerdown', 20, 5);
      await pointer('pointermove', 250, 253);
      await wait(() => Number(root().dataset.count) > 1, 'drag preview');
    } else {
      await pointer('pointerup', 250, 253);
      await wait(() => q('[data-scatter] [data-brush=held]'), 'retained brush on release');
    }
    return Number(root().dataset.count);
  }
  if (action === 'row') {
    const el = all('[data-record]')[2];
    el.scrollIntoView({ block: 'nearest' });
    el.click();
    await wait(() => el.ariaPressed === 'true' && root().dataset.count === '1', 'result to table');
    return el.dataset.record;
  }
  if (action === 'close') {
    q('[data-close]').click();
    return true;
  }
  throw Error('Unknown operation');
}

/** @param {Record<string, unknown> | null} [plan] */
async function exercise(host, sensitivity = false, plan = null) {
  const results = [];
  const schedule = plan
    ? [[plan.sample, plan.rows, Object.keys(plan.methods)]]
    : sensitivity
    ? [
        ['Guerry', 85, ['knn']],
        ['Chicago', 77, ['knn']],
      ]
    : samples;
  for (const [sample, rows, methods] of schedule) {
    await host.load(sample, rows);
    for (const method of methods) {
      const config = plan
        ? { menu: plan.menu || (plan.stage === 'rates' ? 'Map' : 'Clusters') }
        : cases[method];
      const drive = await host.open(config.menu, method);
      for (const k of plan ? plan.methods[method] : sensitivity ? [1, 4, 8] : [null]) {
        const settings = plan
          ? { ...k, advanced: true, stage: plan.stage }
          : k === null
          ? config
          : { ...config, options: { k, keys: sample === 'Guerry' ? '01, 02' : '1, 2' } };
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
          if (['pca','mds'].includes(method) && sample==='Chicago' && !plan) {
            entry.scoreMaps=await drive('scoreMaps',entry.clicked);
            entry.fromScoreMap=await host.check(1);
          }
        }
        if (method === 'tsne') {
          entry.preview = await host.check(await drive('drag'));
          entry.release = await host.check(await drive('release'));
          entry.slides = [];
          for (const step of [{ dx: 61, start: true }, { dx: 163 }, { dx: 163, finish: true }])
            entry.slides.push(await host.check(await drive('slide', step)));
        }
        if (plan) {
          entry.rowKey = await drive('row');
          entry.fromRow = await host.check(1);
          if (method === 'pam' || method === 'inference')
            entry.secondary = await host.check(
              await drive('secondary', method === 'pam' ? 'Medoids' : 'All unadjusted')
            );
        }
        if (plan && ['regions', 'transfer12'].includes(plan.stage)) {
          entry.audit = await drive('audit');
          entry.lastRegion = await host.check(entry.audit.at(-1)[0]);
          if (k === plan.methods[method].at(-1)) entry.infeasible = await drive('invalid');
        }
        results.push({ ...entry, sample, rows, method, menu: config.menu, first, group, reverse, table });
      }
      await host.close(drive);
    }
  }
  return { passed: true, results };
}
module.exports = { inspect, exercise };
