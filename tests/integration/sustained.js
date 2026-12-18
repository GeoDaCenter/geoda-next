// Browser-only instrumentation. Exercise React's pointer handlers, the
// dedicated Worker, Grid and one three-view WebGPU submission per revision.
import { mount } from '../../apps/web/app.jsx';

const post = (value) => fetch(location.pathname, { method: 'POST', body: JSON.stringify(value) });
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const paint = () => new Promise((resolve) => requestAnimationFrame(resolve));
const check = (ok, msg) => {
  if (!ok) throw Error(msg);
};
const fail = (e) => post({ error: String(e?.stack || e) });
window.addEventListener('error', (e) => fail(e.error || e.message));
window.addEventListener('unhandledrejection', (e) => fail(e.reason));

function geometry(boxes) {
  // Match the native test window and exact scatter hit area in logical pixels.
  const board = document.querySelector('.board');
  board.style.flex = '0 0 668px';
  board.style.width = '1180px';
  for (const box of boxes.slice(1))
    Object.assign(box.style, { flex: '0 0 512px', height: '256px', margin: '8px 18px 0 52px' });
}
const inside = ({ left, top, right, bottom, width, height }) =>
  left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight && width > 0 && height > 0;
const position = (i) => 160 + 3 * Math.abs((i % 200) - 100);
function fingerprint(slots) {
  let h = 2166136261;
  for (let j = 0; j < slots.length; j++) h = Math.imul(h ^ slots[j], 16777619);
  return h >>> 0;
}
function validateTable(body, state) {
  const { selected, scene } = state;
  check(body.rows.length === 100 && body.dataset.start === '0', 'Missing first page');
  let index = 0;
  for (let k = 0; k < body.rows.length; k++) {
    const row = body.rows[k];
    const chosen = selected[index] === k;
    check(row.dataset.key === scene.keys[k] && (row.ariaSelected === 'true') === chosen, 'Stale row ' + k);
    if (chosen) index++;
  }
}
async function run(ctx) {
  const { boxes, canvas, state, settled, renderer, workerInfo } = ctx;
  geometry(boxes);
  const windows = [];
  if (GEODA_MULTI) {
    window.resizeTo(1470,960);
    window.moveTo(screen.availLeft+screen.availWidth-1470, screen.availTop+screen.availHeight-960);
    for (let i = 0; i < 23; i++) {
      const kind = i % 3;
      const [w,h] = i === 1 ? [584,328] : [285,199];
      const left = screen.availLeft + Math.floor(screen.availWidth / 6) * (i % 6);
      const top = screen.availTop + Math.floor(screen.availHeight / 4) * Math.floor(i/6);
      const child = window.open('', 'geoda' + i, 'popup,width=' + w + ',height=' + h + ',left=' + left + ',top=' + top);
      check(child && child.opener === window, 'Popup refused ' + i);
      child.resizeTo(w+2,h+66);
      child.moveTo(left, top);
      const label = ['Map', 'Scatter', 'Histogram'][kind];
      child.document.title = label + ' · ' + (i+1);
      child.document.body.style = 'margin:0; overflow:hidden';
      const target = child.document.createElement('canvas');
      target.width = w * devicePixelRatio;
      target.height = h * devicePixelRatio;
      target.style = 'width:100vw;height:100vh';
      child.document.body.append(target);
      const pad = kind === 0 ? 0 : 36 * devicePixelRatio;
      const rect = {kind,x:pad,y:pad,width:target.width-2*pad,height:target.height-2*pad};
      windows.push({child, canvas:target, rect, label});
    }
    renderer.attachWindows(windows);
    canvas.style.opacity = '0';
    // Keep the table in the exposed corner of the controller window.
    Object.assign(document.querySelector('.table-host').closest('.panel').style,
      {position:'fixed',right:'0',bottom:'0',width:'584px',height:'328px'});
    for (const el of boxes) el.parentElement.style.opacity = '0';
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
  const body = document.querySelector('tbody');
  validateTable(body, state());
  const adapter = await navigator.gpu.requestAdapter();
  const [map, scatter, histogram] = boxes;
  const plotRect = scatter.getBoundingClientRect();
  const plot = [plotRect.width, plotRect.height];
  check(plot[0] === 512 && plot[1] === 256, 'Wrong scatter area ' + plot);
  const panels = [...document.querySelectorAll('.panel')];
  const inView = () => windows.every(({child}) => !child.closed && !child.document.hidden &&
      child.innerWidth > 0 && child.innerHeight > 0 && child.devicePixelRatio === 2) && !document.hidden && panels.length === 4 &&
    [...panels, map, scatter, histogram].every((e) => inside(e.getBoundingClientRect()));
  let visible = !GEODA_OCCLUDED && inView();
  document.addEventListener('visibilitychange', () => { visible = false; });
  window.addEventListener('resize', () => { visible = false; });
  const visibility = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.intersectionRatio < 1)) visible = false;
  }, { threshold: 1 });
  panels.forEach((panel) => visibility.observe(panel));
  check(visible || GEODA_OCCLUDED, JSON.stringify([document.hidden, innerWidth, innerHeight, panels.map(e=>e.getBoundingClientRect()), windows.map(({child})=>[child.screenX, child.screenY, child.innerWidth, child.innerHeight, child.document.hidden,child.devicePixelRatio])]));

  function pointer(type, x, y, tag) {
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
    for (const type of ['pointerdown','pointermove','pointerup']) {
      target.addEventListener(type, e => {
        const linked = new PointerEvent(type, {bubbles:true, pointerId:e.pointerId,
          clientX:plotRect.left + e.clientX - 36, clientY:plotRect.top + e.clientY - 36});
        linked.geodaTag = e.geodaTag;
        scatter.dispatchEvent(linked);
      });
    }
  }
  await post({ phase: 'ready' });
  await wait(600);
  await post({ phase: 'warmup' });
  for (let i = 0; i < 6; i++) {
    pointer('down', 64, 48);
    pointer('up', position(i), 192, -1);
    await settled();
    await renderer.completed();
  }

  const frames = GEODA_FRAMES;
  const starts = new Array(frames);
  const samples = [];
  let pending = 0, peakGpuPending = 0, maxPending = 0;
  let current, origin;
  const deadline = (i) => origin + (i * 1000) / 60;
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
    const sample = { i, start: starts[i], gpu: null, dom: null, count: state.selected.length };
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

  const interruptions = [];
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
      epoch: state().epoch, table: body.dataset.rev, visible, alert: document.querySelector('.alert')?.innerText,
    }));
  check(ctx.drawn() === state() && body.dataset.rev === state().rev, 'Stale drawing or table after release');
  await wait(3200);
  check(ctx.renderer === renderer, 'GPU replaced during measurement');
  check((visible && inView()) || GEODA_OCCLUDED, 'Workspace visibility changed');
  check(!document.querySelector('.alert') && current.state === state(), 'Workspace error or late update');
  validateTable(body, state());
  await post({
    rows, frames, plot, dpr: devicePixelRatio,
    visible: visible && inView(),
    canvas: [canvas.width, canvas.height],
    surfaces: windows.map(({label,canvas})=>[label,canvas.width,canvas.height]),
    panelSizes: panels.map((e) => [e.offsetWidth, e.offsetHeight]),
    browser: navigator.userAgent,
    adapter: adapter.info.vendor,
    architecture: adapter.info.architecture,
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
