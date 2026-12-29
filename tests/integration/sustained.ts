import type {BrowserContext} from '../../apps/web/app.tsx';
// Browser-only instrumentation. Exercise React's pointer handlers, the
// dedicated Worker, Grid and one three-view WebGPU submission per revision.
import views from './views.json';
import { mount } from '../../apps/web/app.tsx';

type SustainedState = ReturnType<BrowserContext['state']>;
type SustainedFrame = Awaited<ReturnType<BrowserContext['read']>>;
type SustainedTarget = {
  rect: {kind: number; x: number; y: number; width: number; height: number};
  view?: number[];
};
type SustainedWindows = SustainedTarget & {
  child: Window & typeof globalThis;
  canvas: HTMLCanvasElement;
  label: string;
};
type SustainedSamples = Record<string, number | null> & {i: number; dom: number | null};
type SustainedCurrent = {state: SustainedState; sample: SustainedSamples};

const post = (value: unknown) => fetch(location.pathname, { method: 'POST', body: JSON.stringify(value) });
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const paint = () => new Promise((resolve) => requestAnimationFrame(resolve));
const check = (ok: unknown, msg: string) => {
  if (!ok) throw Error(msg);
};
const fail = (e: unknown) => post({ error: String(e instanceof Error ? e.stack ?? e.message : e) });
window.addEventListener('error', (e) => fail(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => fail(e.reason));

function geometry(boxes: HTMLElement[]) {
  // Match the native test window and exact scatter hit area in logical pixels.
  const board = document.querySelector<HTMLElement>('.board');
  board!.style.flex = '0 0 668px';
  board!.style.width = '1180px';
  for (const box of boxes.slice(1))
    Object.assign(box.style, { flex: '0 0 512px', height: '256px', margin: '8px 18px 0 52px' });
}
const inside = ({ left, top, right, bottom, width, height }: { left: number; top: number; right: number; bottom: number; width: number; height: number }) =>
  left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight && width > 0 && height > 0;
const position = (i: number) => 160 + 3 * Math.abs((i % 200) - 100);
function fingerprint(slots: ArrayLike<number>) {
  let h = 2166136261;
  for (let j = 0; j < slots.length; j++) h = Math.imul(h ^ slots[j], 16777619);
  return h >>> 0;
}
function validateTable(body: HTMLTableSectionElement | null, state: SustainedState) {
  const { selected, scene } = state;
  check(body!.rows.length === 100 && body!.dataset.start === '0', 'Missing first page');
  let index = 0;
  for (let k = 0; k < body!.rows.length; k++) {
    const row = body!.rows[k];
    const chosen = selected[index] === k;
    check(row.dataset.key === scene.keys[k] && (row.ariaSelected === 'true') === chosen, 'Stale row ' + k);
    if (chosen) index++;
  }
}
// Inspect the actual swap-chain textures after the narrow audit stroke.
function validateHighlight(frame: SustainedFrame, target: SustainedTarget, { scene, selected, bins }: SustainedState) {
  const [cx, cy, zoom] = scene.project?.camera ?? [.5, .5, 1];
  const standard = [[0, zoom * 100, cx * 100, cy * 100], [1, 2, 3], [2]];
  const [kind, a, b, c] = target.view ?? standard[target.rect.kind];
  const { x, y, width, height } = target.rect;
  const orange = (u: number, v: number) => {
    const j = 4 * (Math.floor(v) * frame.width + Math.floor(u));
    const d = frame.pixels;
    return d[j] > 225 && d[j+1] >= 83 && d[j+1] <= 117 && d[j+2] < 53 && d[j+3] === 255;
  };
  const rows = scene.rows;
  if (kind === 2) {
    const total = target.view ? Array(8).fill(0) : scene.total;
    const chosen = target.view ? Array(8).fill(0) : bins;
    if (target.view) {
      const bin = (i: number) => Math.min(7, Math.floor(Math.fround(rows[i*4+a] + rows[i*4+b]) * 4));
      for (let i = 0; i < scene.rowCount; i++) total[bin(i)]++;
      for (const i of selected) chosen[bin(i)]++;
    }
    for (let k = 0; k < 8; k++) {
      const expected = chosen[k] ? Math.max(2, height * chosen[k] / Math.max(...total)) : 0;
      let observed = 0;
      for (let j = 0; j < height; j++) observed += +orange(x + (k + .5) * width / 8, y + j);
      check(Math.abs(observed - expected) <= .51, 'Incorrect linked bar height ' + target.view);
    }
    return;
  }
  let visible = 0;
  for (const i of selected) {
    const u = kind ? rows[i*4+a] : (rows[i*4] - b/100) * a/100 + .5;
    const v = kind ? rows[i*4+b] : (rows[i*4+1] - c/100) * a/100 + .5;
    if (u <= 0 || u >= 1 || v <= 0 || v >= 1) continue;
    check(orange(x + u * width, y + v * height), 'Missing highlight ' + target.view + ' slot ' + i);
    visible++;
  }
  check(visible > 100, 'Insufficient visible selected points');
}
async function run(ctx: BrowserContext) {
  const { boxes, canvas, state, settled, renderer, workerInfo } = ctx;
  geometry(boxes);
  const windows: SustainedWindows[] = [];
  if (GEODA_MULTI) {
    window.resizeTo(1470,960);
    window.moveTo(screen.availLeft+screen.availWidth-1470, screen.availTop+screen.availHeight-960);
    for (let i = 0; i < 23; i++) {
      const view = GEODA_HETERO ? views[i] : undefined;
      const kind = i % 3;
      if (GEODA_HETERO) check(view?.[0] === kind, 'Invalid detached view ' + i);
      const [w,h] = i === 1 ? [584,328] : [285,199];
      const left = screen.availLeft + Math.floor(screen.availWidth / 6) * (i % 6);
      const top = screen.availTop + Math.floor(screen.availHeight / 4) * Math.floor(i/6);
      const child = window.open('', 'geoda' + i, 'popup,width=' + w + ',height=' + h + ',left=' + left + ',top=' + top);
      check(child && child.opener === window, 'Popup refused ' + i);
      child!.resizeTo(w+2,h+66);
      child!.moveTo(left, top);
      const label = ['Map', 'Scatter', 'Histogram'][kind];
      child!.document.title = label + ' · ' + (i+1);
      child!.document.body.style = 'margin:0; overflow:hidden';
      const target = child!.document.createElement('canvas');
      target.width = w * devicePixelRatio;
      target.height = h * devicePixelRatio;
      target.style = 'width:100vw;height:100vh';
      child!.document.body.append(target);
      const pad = kind === 0 ? 0 : 36 * devicePixelRatio;
      const rect = {kind,x:pad,y:pad,width:target.width-2*pad,height:target.height-2*pad};
      windows.push({child:child! as Window & typeof globalThis, canvas:target, rect, label, view});
    }
    renderer.attachWindows(windows, { capture: GEODA_PIXEL_CHECK });
    canvas.style.opacity = '0';
    // Keep the table in the exposed corner of the controller window.
    Object.assign(document.querySelector<HTMLElement>('.table-host')!.closest<HTMLElement>('.panel')!.style,
      {position:'fixed',right:'0',bottom:'0',width:'584px',height:'328px'})!;
    for (const el of boxes) el.parentElement!.style.opacity = '0';
    await wait(900);
  }
  const data = await (await fetch('./Points.geojson')).blob();
  await ctx.load([new File([data], 'Points.geojson')]);
  await paint();
  await paint();
  await settled();
  await renderer.completed();
  const worker = workerInfo();
  check(worker.dedicated && worker.wasm, 'Missing dedicated Wasm worker');
  const rows = state().scene.rowCount;
  check(rows === 100000, 'Expected 100k imported points');
  const body = document.querySelector('tbody')!;
  validateTable(body, state());
  const adapter = await navigator.gpu.requestAdapter();
  const [map, scatter, histogram] = boxes;
  // The pixel control also reproduces a 22px status-line shift seen
  // between sampling the plot and pressing down in the M10 trials.
  if (GEODA_PIXEL_CHECK) scatter.style.transform = 'translateY(-22px)';
  let plotRect = scatter.getBoundingClientRect();
  if (GEODA_PIXEL_CHECK) scatter.style.transform = '';
  const plot = [plotRect.width, plotRect.height];
  check(plot[0] === 512 && plot[1] === 256, 'Wrong scatter area ' + plot);
  const panels = [...document.querySelectorAll<HTMLElement>('.panel')];
  const inView = () => windows.every(({child}) => !child.closed && !child.document.hidden &&
      child.innerWidth > 0 && child.innerHeight > 0 && child.devicePixelRatio === 2) && !document.hidden && panels.length === 4 &&
    [...panels, map, scatter, histogram].every((e) => inside(e.getBoundingClientRect()));
  // macOS can finish arranging popups after the load callback. Give
  // occluded child windows a chance to surface before starting the trial.
  if (GEODA_MULTI && !GEODA_OCCLUDED) {
    for (let attempt=0; attempt<20 && !inView(); attempt++) {
      for (const {child} of windows)
        if (!child.closed && child.document.hidden) child.focus();
      await wait(150);
    }
  }
  let visible = !GEODA_OCCLUDED && inView();
  // Preserve why an otherwise complete trace was rejected, including
  // interruptions during the idle memory sample. Never relax visibility.
  let interruption;
  const invalidate = (reason: string) => {
    visible = false;
    interruption ??= reason;
  };
  document.addEventListener('visibilitychange', () => invalidate('document visibility'));
  window.addEventListener('resize', () => invalidate('resize'));
  const visibility = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.intersectionRatio < 1)) invalidate('clipped panel');
  }, { threshold: 1 });
  panels.forEach((panel) => visibility.observe(panel));
  check(visible || GEODA_OCCLUDED, JSON.stringify([document.hidden, innerWidth, innerHeight, panels.map(e=>e.getBoundingClientRect()), windows.map(({child})=>[child.screenX, child.screenY, child.innerWidth, child.innerHeight, child.document.hidden,child.devicePixelRatio])]));

  function pointer(type: string, x: number, y: number, tag?: number) {
    // Loading/status rows can reflow after the first paint. The React
    // handler pins its local coordinates at pointerdown. Do the same for
    // the detached-window bridge and verify the actual gesture extent.
    if (type === 'down') {
      // Each run begins a fresh corner-to-corner drag. Dismiss the previous
      // rectangle using the public gesture without changing the selection.
      scatter.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true, cancelable:true}));
      plotRect = scatter.getBoundingClientRect();
      check(plotRect.width === plot[0] && plotRect.height === plot[1], 'Scatter resized before drag');
    }
    const source = GEODA_MULTI ? windows[1].child : window;
    const event = new source.PointerEvent('pointer' + type, {
      bubbles: true,
      pointerId: 7,
      button: 0,
      clientX: (GEODA_MULTI ? 36 : plotRect.left) + x,
      clientY: (GEODA_MULTI ? 36 : plotRect.top) + y,
    });
    event.geodaTag = tag;
    (GEODA_MULTI ? windows[1].canvas : scatter).dispatchEvent(event);
  }
  if (GEODA_MULTI) {
    const {canvas:target, child} = windows[1];
    for (const type of ['pointerdown','pointermove','pointerup'] as const) {
      target.addEventListener(type, (e: PointerEvent) => {
        const linked = new PointerEvent(type, {bubbles:true, pointerId:e.pointerId,
          clientX:plotRect.left + e.clientX - 36, clientY:plotRect.top + e.clientY - 36});
        linked.geodaTag = e.geodaTag;
        scatter.dispatchEvent(linked);
      });
    }
  }
  await post({ phase: 'ready' });
  await wait(600);
  const hashes = async (verify = false) => {
    const frames = await renderer.readWindows(state());
    if (state().selected.length) {
      check(renderer.layers() === (GEODA_HETERO ? 16 : 3), 'Expected independent cached layers');
      const full = await renderer.readWindows(state(), true);
      for (let i = 0; i < frames.length; i++) {
        const a = new Uint32Array(frames[i].pixels.buffer), b = new Uint32Array(full[i].pixels.buffer);
        for (let j = 0; j < a.length; j++)
          if (a[j] !== b[j]) throw Error('Layer mismatch view ' + i + ' pixel ' + j + ' ' + a[j] + ' vs ' + b[j]);
      }
    }
    check(renderer.copied() === (GEODA_HETERO ? 0 : 19), 'Incorrect surface reuse');
    return frames.map((frame, i: number) => {
      if (verify) validateHighlight(frame, windows[i], state());
      if (!GEODA_HETERO) {
        // Independent layout oracle. The large primary scatter is unique.
        const source = i === 1 ? 1 : [0, 4, 2][i % 3];
        if (i !== source) {
          const actual = new Uint32Array(frame.pixels.buffer);
          const expected = new Uint32Array(frames[source].pixels.buffer);
          check(actual.length === expected.length, 'Wrong texture size ' + i);
          for (let j = 0; j < actual.length; j++)
            if (actual[j] !== expected[j]) throw Error('Texture copy mismatch at window ' + i + ' pixel ' + j);
        }
      }
      return fingerprint(frame.pixels);
    });
  };
  const pixels: {before:unknown[]; wide?:unknown[]; after?:unknown[]; identicalCopies?:number} | undefined = GEODA_PIXEL_CHECK ? { before: await hashes() } : undefined;
  await post({ phase: 'warmup' });
  for (let i = 0; i < 6; i++) {
    pointer('down', 64, 48);
    pointer('up', position(i), 192, -1);
    await settled();
    await renderer.completed();
  }

  if (pixels) {
    pixels.wide = await hashes();
    // A wide selection can saturate dense maps. Audit a narrow brush as well.
    pointer('down', 64, 48);
    pointer('up', position(100), 192, -1);
    await settled();
    await renderer.completed();
    pixels.after = await hashes(true);
    if (!GEODA_HETERO) {
      check([pixels.before, pixels.after].every(values => new Set(values).size === 4), 'Expected 4 sources');
      pixels.identicalCopies = 38;
    }
    check(pixels.before.length === 23 && pixels.after!.every((hash, i) => hash !== pixels.before[i]),
      'Missing highlight on a detached surface');
  }
  const frames = GEODA_FRAMES;
  const starts = new Array(frames);
  const samples: SustainedSamples[] = [];
  let pending = 0, peakGpuPending = 0, maxPending = 0;
  let current!: SustainedCurrent, origin: number;
  const deadline = (i: number) => origin + (i * 1000) / 60;
  // A revision can be drawn before the table worker reply arrives.
  // Never assign the DOM time of a later revision to a superseded one.
  function tableReady() {
    if (!current || current.sample.dom !== null || body.dataset.rev !== current.state.rev) return;
    const { sample, state } = current;
    sample.dom = performance.now() - deadline(sample.i);
    validateTable(body, state);
  }
  const table = new MutationObserver(tableReady);
  table.observe(body, { attributes: true, attributeFilter: ['data-rev'] });
  ctx.observe(({ state, tag: i, completed, depth }) => {
    check(Number.isInteger(i) && i >= 0 && i < frames && i > (samples.at(-1)?.i ?? -1),
      'Missing or stale input tag ' + i);
    const sample: SustainedSamples = { i, start: starts[i], gpu: null, dom: null, count: state.selected.length };
    if (GEODA_MULTI) { sample.copied = renderer.copied(); sample.layers = renderer.layers(); }
    samples.push(sample);
    current = { state, sample };
    maxPending = Math.max(maxPending, depth);
    peakGpuPending = Math.max(peakGpuPending, ++pending);
    completed.then(() => {
      sample.gpu = performance.now() - deadline(i);
      pending--;
    });
    tableReady();
    sample.hash = fingerprint(state.selected);
  });

  const interruptions: [string,number][] = [];
  for (const type of ['blur', 'resize', 'visibilitychange', 'pointercancel', 'lostpointercapture']) {
    window.addEventListener(type, () => interruptions.push([type, samples.length]), true);
  }
  await post({ phase: 'measure' });
  pointer('down', 64, 48);
  origin = performance.now();
  // Absolute deadlines, independent of animation frames, worker replies
  // and GPU completions. Late inputs are still dispatched and timed.
  for (let i = 0; i < frames; i++) {
    const target = deadline(i);
    while (performance.now() < target) await wait(Math.ceil(target - performance.now()));
    starts[i] = performance.now() - target;
    pointer(i === frames - 1 ? 'up' : 'move', position(i), 192, i);
  }
  // Wait explicitly for the release tag, including the microtask reporting
  // GPU completion. An idle Worker alone cannot prove the final input arrived.
  while (performance.now() - deadline(frames - 1) < 250 &&
         (current?.sample.i !== frames - 1 || current?.sample.dom == null || pending)) await wait(1);
  await settled();
  await renderer.completed();
  await post({ phase: 'pause' });
  table.disconnect();
  const last = samples.at(-1);
  check(last?.i === frames - 1 && last.dom !== null && pending === 0 && current.state === state(),
    'Final linked frame incomplete ' + JSON.stringify({
      last, pending, rev: state().rev, tag: state().inputSeq, samples: samples.length, interruptions,
      epoch: state().epoch, table: body.dataset.rev, visible, alert: document.querySelector<HTMLElement>('.alert')?.innerText,
    }));
  check(ctx.drawn() === state() && body.dataset.rev === state().rev, 'Stale drawing or table after release');
  await wait(3200);
  check(ctx.renderer === renderer, 'GPU replaced during measurement');
  if (!GEODA_OCCLUDED && !(visible && inView())) {
    const hidden = windows.flatMap(({child}, i) => child.closed || child.document.hidden ? [i] : []);
    throw Error('Workspace visibility changed: ' + JSON.stringify({interruption, hidden, controller:document.hidden}));
  }
  check(!document.querySelector<HTMLElement>('.alert') && current.state === state(), 'Workspace error or late update');
  validateTable(body, state());
  await post({
    rows, frames, plot, dpr: devicePixelRatio,
    ...(GEODA_HETERO ? renderer.detachedStats() : {}),
    gpuTiming: GEODA_GPU_TIMING ? await renderer.gpuTiming() : undefined,
    pixels,
    visible: visible && inView(),
    canvas: [canvas.width, canvas.height],
    surfaces: windows.map(({label,canvas})=>[label,canvas.width,canvas.height]),
    panelSizes: panels.map((e) => [e.offsetWidth, e.offsetHeight]),
    browser: navigator.userAgent,
    adapter: adapter!.info.vendor,
    architecture: adapter!.info.architecture,
    worker: workerInfo(), maxPending, peakGpuPending,
    samples, starts, final: Array.from(state().selected),
    bins: state().bins, statistics: state().statistics,
  });
}

let launched = false;
mount((ctx) => {
  if (launched) return fail('Renderer restarted during measurement');
  launched = true;
  run(ctx).catch(fail);
}).catch(fail);
setTimeout(() => {
  if (!launched) fail(document.body.innerText.slice(0, 400));
}, 9000);
