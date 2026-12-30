import type {BrowserContext} from '../../apps/web/app.tsx';
// Real Chrome, one WebGPU canvas and six linked viewports. The four-view
// Guerry regression remains separate so a missing analysis can't silently pass.
import { mount } from '../../apps/web/app.tsx';
import { witnesses } from '../../tools/witness.mts';


type SpatialLegendItem = {code: number; label: string; count: number; color: string};

type SpatialEntryItem = {code: number; color: string};

type SpatialMapItem = {
  value: number;
};

const report = (value: unknown) => fetch(location.pathname, { method: 'POST', body: JSON.stringify(value) });
const q = (s: string) => document.querySelector<HTMLElement>(s)!;
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
let step = 'startup';
function check(c: unknown, msg: string) {
  if (!c) throw Error(msg);
}
const fail = (e: Error) => report({ error: step + ' ' + String(e instanceof Error ? e.stack ?? e.message : e) });
window.addEventListener('error', (e) => fail(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => fail(e.reason));
async function until(predicate: () => unknown) {
  for (let n = 0; n < 300; n++) {
    const alert = q('.alert,.sp-dialog [role=alert]');
    if (alert) throw Error(alert.textContent);
    if (predicate()) return;
    await frame();
  }
  throw Error('Timeout ' + step);
}

function brush(ctx: BrowserContext, i: number) {
  const el = ctx.boxes[i],
    r = el.getBoundingClientRect();
  let a = [0.26, 0.22],
    b = [i === 2 ? 0.34 : 0.59, 0.66];
  if ([0, 4, 5].includes(i)) {
    const [x, y, w, h] = ctx.state().scene.extent;
    a = b = [((2.35 * Math.PI) / 180 - x) / w, (-Math.asinh(Math.tan((48.855 * Math.PI) / 180)) - y) / h];
  }
  for (const [event, [u, v]] of [
    ['down', a],
    ['move', b],
    ['up', b],
  ] as const) {
    el.dispatchEvent(
      new PointerEvent('pointer' + event, {
        pointerId: 5,
        bubbles: true,
        button: 0,
        clientX: r.x + u * r.width,
        clientY: r.y + v * r.height,
      })
    );
  }
}

async function verify(ctx: BrowserContext, places: number[][]) {
  await ctx.settled();
  const { scene, selected, bins } = ctx.state();
  check(ctx.boxes.length === 6 && scene.analysis, 'missing spatial views');
  const { moran_rows, cluster_colors, significance_colors, summary } = scene.analysis;
  const keys = Array.from(selected as ArrayLike<number>, (i) => scene.keys[i]).sort();
  const body = q('.table-host tbody')!;
  check((body as HTMLTableElement).rows.length === 85, 'table row count');
  check(body.dataset.analysis === summary.id, 'stale analysis table');
  const lines = summary.weights.gal.split('\n');
  const labels = (legend: SpatialLegendItem[]) => new Map(legend.map((l: SpatialLegendItem) => [l.code, l.label]));
  const clusters = labels(summary.cluster_legend),
    significance = labels(summary.significance_legend),
    stats = summary.stats;
  for (const row of (body as HTMLTableElement).rows) {
    const i = scene.keys.indexOf(row.dataset.key!),
      c = stats.cluster[i];
    const neighbors = Number(lines[2 * i + 1].split(' ')[1]);
    const expected = [
      stats.local[i],
      stats.p[i],
      clusters.get(c),
      significance.get(c === 0 ? 0 : stats.significance[i]),
      stats.z[i],
      stats.lag[i],
      neighbors,
    ];
    const cells = row.querySelectorAll('[data-metric]');
    check(
      cells.length === 7 && expected.every((v, j) => cells[j].getAttribute('title') === String(v)),
      'table values ' + row.dataset.key
    );
  }
  const shown = Array.from((body as HTMLTableSectionElement).querySelectorAll<HTMLElement>('[aria-selected=true]'), (r) => r.dataset.key).sort();
  check(JSON.stringify(shown) === JSON.stringify(keys), 'table highlights');
  const img = await ctx.read(),
    box = ctx.canvas.getBoundingClientRect(),
    dpi = devicePixelRatio;
  const panels = ctx.boxes.map((el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    return [r.x - box.x, r.y - box.y, r.width, r.height].map((v) => Math.round(v * dpi));
  });
  function sample(view: number, u: number, v: number) {
    const [x, y, w, h] = panels[view];
    const at = 4 * ((y + Math.floor(v * h)) * img.width + x + Math.floor(u * w));
    return img.pixels.subarray(at, at + 3);
  }
  const orange = ([r, g, b]: Uint8Array) => r > 220 && g < 140 && b < 70;
  const close = (p: Uint8Array|number[], rgb: number[]) => p.every((v: number, i) => Math.abs(v - rgb[i]) <= 2);
  function scatter(i: number, view: number) {
    return view === 1 ? [scene.rows[4 * i + 2], scene.rows[4 * i + 3]] : moran_rows[i].slice(2);
  }
  const category = (entries: SpatialEntryItem[], code: number) => {
    const entry = entries.find((v: SpatialEntryItem) => v.code === code);
    check(!!entry, 'missing class ' + code);
    return entry!.color
      .slice(1)
      .match(/../g)!
      .map((d: string) => parseInt(d, 16));
  };
  // Distinguish the line through the origin from the zero axes and grid.
  // Probe many locations since selected point glyphs can cover the line.
  const lineHits = (f: (x: number) => [number,number], color: number[]) =>
    Array.from({ length: 81 }, (_, i) => (i + 10) / 100).filter((x) => close(sample(3, ...f(x)), color))
      .length;
  check(lineHits((x: number) => [x, 0.5], [107, 125, 140]) > 15, 'Moran horizontal origin');
  check(lineHits((y: number) => [0.5, y], [107, 125, 140]) > 15, 'Moran vertical origin');
  const slope = summary.stats.moran;
  check(lineHits((x: number) => [x, 0.5 - (x - 0.5) * slope], [23, 87, 128]) > 15, 'Moran regression line');
  const colors = Array.from(scene.colors as ArrayLike<number>, (v) => [v & 255, (v >> 8) & 255, (v >> 16) & 255]);
  for (let i = 0; i < 85; i++) {
    const hit = selected.includes(i),
      key = scene.keys[i];
    const c = summary.stats.cluster[i],
      sig = c === 0 ? 0 : summary.stats.significance[i];
    check(close(cluster_colors[i], category(summary.cluster_legend, c)), 'cluster class ' + key);
    check(
      close(significance_colors[i], category(summary.significance_legend, sig)),
      'significance class ' + key
    );
    const x = 0.5 + summary.stats.z[i] / (2 * summary.range);
    const y = 0.5 - summary.stats.lag[i] / (2 * summary.range);
    check(
      Math.abs(moran_rows[i][2] - x) < 1e-6 && Math.abs(moran_rows[i][3] - y) < 1e-6,
      'Moran coordinates ' + key
    );
    for (const [view, palette] of [
      [0, colors],
      [4, cluster_colors],
      [5, significance_colors],
    ] as const) {
      const pixel = sample(view, ...places[i] as [number,number]);
      check(orange(pixel) === hit, 'map ' + view + ' ' + key + ' ' + pixel);
      if (!keys.length) {
        // Boundary pixels mix with white in the ID-edge shader.
        const color = palette[i];
        check(
          close(pixel, color) ||
            close(
              pixel,
              color.map((v: number) => v * 0.24 + 255 * 0.76)
            ),
          'map class ' + view + ' ' + key + ' ' + pixel + ' expected ' + color
        );
      }
    }
    for (const view of [1, 3]) {
      const [x, y] = scatter(i, view);
      const occluded =
        !hit &&
        selected.some((j: number) => {
          const [u, v] = scatter(j, view);
          return Math.hypot((x - u) * panels[view][2], (y - v) * panels[view][3]) < 7 * dpi;
        });
      if (!occluded) check(orange(sample(view, x, y)) === hit, 'scatter ' + view + ' ' + key);
    }
  }
  const max = Math.max(...scene.total);
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < max; j++)
      check(orange(sample(2, (i + 0.5) / 8, 1 - (j + 0.5) / max)) === j < bins[i], 'histogram ' + i);
  for (const [view, legend] of [
    [4, summary.cluster_legend],
    [5, summary.significance_legend],
  ] as const) {
    const nodes = ctx.boxes[view].closest('.panel')!.querySelectorAll('[data-legend-item]');
    const rendered = Array.from(nodes as NodeListOf<HTMLElement>, (el) => [el.dataset.color, +el.dataset.count!]);
    check(
      JSON.stringify(rendered) === JSON.stringify(legend.map((l: SpatialLegendItem) => [l.color, l.count])),
      'legend ' + view
    );
  }
  return keys;
}

async function run(ctx: BrowserContext) {
  const { features } = await (await fetch('./Guerry.geojson')).json();
  const places = witnesses(features);
  const summary = () => ctx.state().scene.analysis.summary;
  await ctx.settled();
  step = 'Queen controls';
  q('#spatial-open').click();
  await until(() => q('#spatial-run'));
  for (const [name, value] of Object.entries({
    method: 'queen',
    field: 'Litercy',
    seed: 12345,
    alpha: 0.05,
    permutations: 999,
  }))
    check((q('#spatial-' + name) as HTMLInputElement).value === String(value), 'default ' + name);
  q('#spatial-run').click();
  await until(() => ctx.state().scene.analysis && !q('#spatial-run'));
  const queen = summary();
  check((await verify(ctx, places)).length === 0, 'nonempty initial selection');
  const links: Record<string,string[]> = {};
  for (const [label, view] of [
    ['map', 0],
    ['scatter', 1],
    ['histogram', 2],
    ['table', null],
    ['cluster', 4],
    ['moran', 3],
    ['significance', 5],
  ] as const) {
    step = label;
    const before = ctx.state();
    if (view === null) q('.table-host tbody tr').click();
    else brush(ctx, view);
    await until(() => ctx.state() !== before);
    links[label] = await verify(ctx, places);
    check(ctx.state().rev !== before.rev, label + ' must change the selection');
    check(links[label].length > 0 && links[label].length < 85, label + ' empty/full');
    if (view!=null && [0, 4, 5].includes(view)) check(links[label].join() === '75', 'Paris click');
    if (view === null) check(links.table.join() === '01', 'first table row');
    check(summary() === queen, 'selection changed analytical model');
  }
  step = 'Custom Inference';
  q('#spatial-open').click();
  await until(() => q('#significance-filter'));
  q('#significance-filter').click();
  await until(() => q('#inference-apply').offsetWidth > 0);
  q('#inference-apply').click();
  await until(() => !q('#spatial-run') && summary()?.config.alpha === 0.05 / 85);
  check((await verify(ctx,places)).join()==='75','FDR selection');
  const filtered=summary();
  check(filtered.stats.cluster.every((v: number)=>v===0),'FDR threshold');
  step = 'Rook';
  await ctx.analyze({ field: 'Crm_prs', method: 'rook', permutations: 999, seed: 54321, alpha: 0.01 });
  check((await verify(ctx, places)).join() === '75', 'selection reset on reanalysis');
  const rook = summary();
  const text = await ctx.saveProject();
  const nativeFile = await (await fetch('./spatial.gdan')).text();
  check(nativeFile === text, 'native/Web Rook project bytes differ');
  step = 'preview';
  q('#spatial-open').click();
  await until(() => q('#spatial-export'));
  check((q('.sp-preview tbody') as HTMLTableElement).rows.length === 1 && q('.sp-preview td').textContent === '75', 'preview key');
  q('#spatial-clear').click();
  await until(() => !ctx.state().scene.analysis);
  await ctx.settled();
  check(ctx.boxes.length === 3, 'clear analysis');
  step = 'project';
  await ctx.load([new File([nativeFile], 'lisa.gdan')]);
  check(
    (await verify(ctx, places)).join() === '75' && JSON.stringify(summary()) === JSON.stringify(rook),
    'restore project'
  );
  step = 'restart';
  const epoch = ctx.state().epoch;
  ctx.terminateWorker();
  await ctx.settled();
  check(ctx.workerInfo().restarts === 1 && ctx.state().epoch !== epoch, 'Worker did not restart');
  check(
    (await verify(ctx, places)).join() === '75' && JSON.stringify(summary()) === JSON.stringify(rook),
    'Worker recovery'
  );
  check((await ctx.saveProject()) === text, 'recovery changed project bytes');
  step = 'restored table sort';
  q('.alert button')?.click();
  await frame();
  const sort = q('.table-host [data-column="Local I"]')!;
  check(sort, 'Local I column');
  const index = sort.closest('th')!.cellIndex;
  const request = q('.table-host tbody').dataset.request;
  sort.click();
  await until(() => q('.table-host tbody').dataset.request !== request);
  await ctx.settled();
  const body = q('.table-host tbody')!;
  const sorted = Array.from((body as HTMLTableElement).rows as HTMLCollectionOf<HTMLTableRowElement>, (row) => row.dataset.key);
  const expected = summary()
    .keys.map((key: string, i: number) => ({ key, value: summary().stats.local[i] }))
    .sort((a: SpatialMapItem, b: SpatialMapItem) => a.value - b.value);
  for (const [i, key] of sorted.entries()) {
    const value = Number((body as HTMLTableElement).rows[i].cells[index].title);
    check(
      value === expected[i].value && value === summary().stats.local[summary().keys.indexOf(key!)],
      'wrong Local I cell ' + key
    );
  }
  (body as HTMLTableElement).rows[0].click();
  await until(
    () => ctx.state().selected.length === 1 && ctx.state().scene.keys[ctx.state().selected[0]] === sorted[0]
  );
  check((await verify(ctx, places)).join() === sorted[0], 'sorted Local I table to maps');
  brush(ctx, 5);
  await until(() => ctx.state().scene.keys[ctx.state().selected[0]] === '75');
  await ctx.settled();
  check((await verify(ctx, places)).join() === '75', 'map back to sorted table');
  step = 'MainCty';
  await ctx.analyze({ field: 'MainCty', method: 'queen', seed: 12345, alpha: 0.05, permutations: 999 });
  check((await verify(ctx, places)).join() === '75', 'MainCty selection');
  const main = summary();
  step = 'weight management';
  const select = (name: string, value: number | string) => {
    const el = q('#spatial-' + name)!;
    (el as HTMLInputElement).value = String(value);
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  q('#spatial-open').click();
  await until(() => q('#spatial-key'));
  check((q('#spatial-key') as HTMLInputElement).value === '75', 'preview row');
  q('.sp-neighbors summary').click();
  const key = q('#spatial-key')!;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(key, '01');
  key.dispatchEvent(new Event('input', { bubbles: true }));
  await until(() => q('#spatial-neighbors').textContent.includes('38, 39, 69, 71'));
  check(q('#neighbor-graph').querySelectorAll('[role=button]').length === 4, 'wrong graph degree');
  q('#neighbor-graph [role=button]').dispatchEvent(new MouseEvent('click', { bubbles: true }));
  await until(() => (key as HTMLInputElement).value === '38');
  check(ctx.state().scene.keys[ctx.state().selected[0]] === '75', 'preview modified selection');

  // Capture each download Blob at its URL, then pass the bytes back
  // through the real file input. Keep document CSP intact.
  const files = new Map(),
    blobs = new Map();
  const click = HTMLAnchorElement.prototype.click;
  const create = URL.createObjectURL;
  try {
    URL.createObjectURL = function (blob) {
      const url = create.call(URL, blob);
      blobs.set(url, blob);
      return url;
    };
    HTMLAnchorElement.prototype.click = function () {
      files.set(this.download, blobs.get(this.href).text());
    };
    q('#spatial-export-gal').click();
    q('#spatial-export-gwt').click();
    q('#spatial-export').click();
  } finally {
    HTMLAnchorElement.prototype.click = click;
    URL.createObjectURL = create;
  }
  const gal = await files.get('weights.gal'),
    csv = await files.get('local-moran.csv');
  check(gal === main.weights.gal && csv.trimEnd().split('\n').length === 86, 'analysis downloads');
  select('method', 'gal');
  await until(() => q('#spatial-file'));
  const transfer = new DataTransfer();
  transfer.items.add(new File([gal], 'weights.gal'));
  (q('#spatial-file') as HTMLInputElement).files = transfer.files;
  q('#spatial-file').dispatchEvent(new Event('change', { bubbles: true }));
  await frame();
  q('#spatial-run').click();
  await until(() => !q('#spatial-run'));
  await ctx.settled();
  check(
    summary().config.method === 'gal' && JSON.stringify(summary().stats) === JSON.stringify(main.stats),
    'GAL numerical round trip'
  );
  q('#spatial-open').click();
  await until(() => q('#spatial-recent'));
  select('recent', 0);
  await until(() => (q('#spatial-method') as HTMLInputElement).value === 'queen');
  q('#spatial-close').click();
  await frame();
  // Abort in the same task as dispatch. Even on a very fast machine this
  // guarantees the previous committed project and selected slot are tested.
  step = 'cancel analysis';
  const stable = await ctx.saveProject();
  const controller = new AbortController();
  const interrupted = ctx.analyze({ ...main.config, permutations: 9999 }, controller.signal);
  controller.abort();
  check(
    await interrupted.then(
      () => false,
      () => true
    ),
    'cancellation'
  );
  await ctx.settled();
  check(ctx.workerInfo().restarts === 2 && (await ctx.saveProject()) === stable, 'cancel lost project');
  check((await verify(ctx, places)).join() === '75', 'cancel lost selection');
  step = 'Binary GWT';
  const gwt = await files.get('weights.gwt');
  check(gwt.trimEnd().split('\n').length === 421, 'GWT header + 420 directed links');
  await ctx.analyze({ ...main.config, method: 'gwt', gal: gwt });
  await ctx.settled();
  check(JSON.stringify(summary().stats) === JSON.stringify(main.stats), 'binary GWT mismatch');
  const previous = ctx.state();
  await ctx.analyze({ ...main.config, method: 'gwt', gal: gwt + '\n01 02 0.5' }).then(
    () => {
      throw Error('accepted non-binary GWT');
    },
    (e: Error) => check(e.message.includes('binary'), 'unexpected GWT error')
  );
  check(ctx.state() === previous, 'failed import replaced analysis');
  step = 'distance band and kNN';
  await ctx.analyze({ ...main.config, method: 'distance', distance: 120, permutations: 99 });
  await ctx.settled();
  check(summary().weights.links > 0 && summary().weights.links < 85 * 84, 'distance weights');
  await ctx.analyze({ ...main.config, method: 'knn', k: 4, permutations: 99 });
  await ctx.settled();
  const w = summary().weights;
  check(w.links === 340 && w.min === 4 && w.max === 4 && w.islands === 0, 'kNN weights');
  await report({
    queen,
    rook,
    main,
    filtered,
    links,
    recovered: true,
    exchange: true,
    cancelled: true,
    sorted: sorted[0],
  });
}
mount((ctx) => run(ctx).catch(fail)).catch(fail);
