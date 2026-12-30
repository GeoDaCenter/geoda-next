import type {BrowserContext} from '../../apps/web/app.tsx';
import {selectionPixels} from './plot-pixels.cjs';
import drive from './drive-models.cjs';
// One real browser workspace, six heterogeneous views open at the same time.
// This extra probe is independent of the frozen 24-window workload.
import { mount } from '../../apps/web/app.tsx';


type PlotWorkspaceWorker = {
  restarts: number;
  dedicated: boolean;
  wasm: boolean;
};


const kinds = ['box', 'pcp', 'matrix', 'conditional', '3d', 'lowess'];
const rows = DENSE_PLOTS ? 100000 : 77;
const post = (value: unknown) => fetch(location.pathname, { method: 'POST', body: JSON.stringify(value) });
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
const assert = (ok: unknown, label: string) => {
  if (!ok) throw Error(label);
};
const q = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const plot = (kind: string) => q('[data-study="' + kind + '"] [data-explore] canvas');
async function wait(fn: () => unknown, label: string) {
  const end = performance.now() + 20000;
  while (performance.now() < end) {
    const error = q('.alert,[role=alert]');
    if (error) throw Error(error.textContent);
    if (fn()) return;
    await frame();
  }
  throw Error(
    label +
      ' ' +
      kinds.map((k) => k + '=' + plot(k)?.dataset.renderer + ':' + plot(k)?.dataset.selected).join(' ')
  );
}
async function run(ctx: BrowserContext) {
  const name = DENSE_PLOTS ? 'Points' : 'Chicago';
  const data = await (await fetch('./' + name + '.geojson')).json();
  // Expose coordinates as two additional numeric columns for 3D/facets.
  if (DENSE_PLOTS)
    for (const row of data.features) {
      [row.properties.lon, row.properties.lat] = row.geometry.coordinates;
    }
  await ctx.load([new File([JSON.stringify(data)], name + '.geojson')]);
  await ctx.settled();
  assert(ctx.state().scene.rowCount === rows, 'wrong dataset');
  const started = performance.now();
  for (const kind of kinds) {
    q('[data-menu=Explore]').click();
    const selector = '[data-command="' + kind + '"]';
    await wait(() => q(selector), 'Explore menu');
    q(selector).click();
    if (kind === 'conditional') {
      await frame();
      q('[data-command="conditional-scatter"]').click();
    }
    await drive(kind,'configure',undefined,{dense:DENSE_PLOTS});
    await wait(
      () => plot(kind)?.dataset.renderer === 'webgpu' && Number(plot(kind).dataset.visible) === rows,
      'GPU unavailable ' + kind
    );
  }
  const read = async () => {
    const result: Record<string, Awaited<ReturnType<NonNullable<HTMLCanvasElement['geodaPixels']>>>> = {};
    for (const kind of kinds) result[kind] = await (plot(kind) as HTMLCanvasElement).geodaPixels!();
    return result;
  };
  const before = await read();
  const setupMs = performance.now() - started;
  const devices = new Set(Object.values(before).map((p) => p.device));
  assert(devices.size === 1 && before.box.device, 'expected one shared plot device');
  async function select(i: number) {
    const tbody = q('.table-host tbody')!;
    (tbody as HTMLTableElement).rows[i].click();
    await wait(
      () =>
        ctx.state().selected.length === 1 &&
        ctx.state().selected[0] === i &&
        kinds.every((k) => plot(k).dataset.selected === '1') &&
        (tbody as HTMLTableElement).rows[i].ariaSelected === 'true',
      'linked row ' + i
    );
    await ctx.settled();
  }
  await select(5);
  const selected = await read();
  const plots: Record<string,{primitives:ReturnType<typeof import('../../apps/shared/plot-geometry.ts').describe>['primitives'];ink:number;orange:number;highlights:number;uploads:number}> = {};
  for (const k of kinds) {
    const a = before[k],
      b = selected[k];
    const highlights=selectionPixels(k,b);
    assert(a.ink>0 && highlights>selectionPixels(k,a) && b.hash!==a.hash, 'GPU selection '+k);
    assert(
      a.device === b.device && a.uploads === b.uploads && b.submissions > a.submissions,
      're-upload or device change ' + k
    );
    plots[k as keyof typeof plots] = { primitives: a.primitives, ink: a.ink, orange: b.orange, highlights, uploads: b.uploads };
  }
  const report: {
    rows: number; setupMs: number; plots: typeof plots; devices: number; worker: PlotWorkspaceWorker;
    brushes?: {slot: number; hashes: Record<string, number>}[];
    fallback?: {views: number; slot: number};
  } = { rows, setupMs, plots, devices: devices.size, worker: ctx.workerInfo() };
  if (DENSE_PLOTS) {
    // Move a singleton selection without changing its cardinality. Stale
    // frames and accidentally re-uploaded layouts must both fail this probe.
    let previous = selected;
    report.brushes = [];
    for (const i of [12, 21, 36, 53, 74, 5]) {
      await select(i);
      const next = await read();
      for (const k of kinds) {
        const a = previous[k],
          b = next[k];
        assert(
          a.hash !== b.hash && selectionPixels(k,b)>selectionPixels(k,before[k]) && b.submissions > a.submissions,
          'stale brush ' + k + ' ' + i
        );
        assert(a.device === b.device && a.uploads === b.uploads, 'unstable layout ' + k + ' ' + i);
        if (i === 5) assert(b.hash === selected[k].hash, 'selection replay drift ' + k);
      }
      report.brushes.push({ slot: i, hashes: Object.fromEntries(kinds.map((k) => [k, next[k].hash])) });
      previous = next;
    }
    report.worker = ctx.workerInfo();
  } else {
    (plot('matrix') as HTMLCanvasElement).geodaLoseDevice!();
    await wait(() => kinds.every((k) => plot(k).dataset.renderer === 'canvas2d'), 'device loss fallback');
    assert(ctx.state().selected[0] === 5, 'lost selection on device loss');
    q('#CLEAR').click();
    await wait(() => kinds.every((k) => plot(k).dataset.selected === '0'), 'clear after device loss');
    await select(6);
    for (const k of kinds) {
      const fallback = q('[data-study="' + k + '"] canvas[data-layer="fallback"]')!;
      const pixels = (fallback as HTMLCanvasElement).getContext('2d')!.getImageData(0, 0, (fallback as HTMLCanvasElement).width, (fallback as HTMLCanvasElement).height).data;
      const highlighted=pixels.some((r,j)=>{
        if(j%4) return false;
        const g=pixels[j+1],b=pixels[j+2];
        if(k==='pcp') return pixels[j+3]===255 && r===50 && g===158 && b===85;
        if(k==='3d') return r>=245 && g>=245 && b<30;
        return r>230 && g<150 && b<70;
      });
      assert(highlighted,'fallback pixels '+k);
    }
    report.fallback = { views: 6, slot: 6 };
  }
  assert(!report.worker.restarts && report.worker.dedicated && report.worker.wasm, 'worker failure');
  await post({ ...report, passed: true });
}
mount((ctx) => run(ctx).catch((error) => post({ error: String(error.stack || error) }))).catch((error) =>
  post({ error: String(error) })
);
