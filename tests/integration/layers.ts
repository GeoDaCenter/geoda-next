import type {RendererLayerItem} from '../../apps/web/renderer.ts';
import type {BrowserContext} from '../../apps/web/app.tsx';
import type {LegacyRecord} from '../../apps/shared/types.ts';
// Run via node tests/integration/chrome.cjs <report.json> --layers after build:web.
// Pin the compositing contract independently of the Rust thematic palettes.
import { createRenderer } from '../../apps/web/renderer.ts';
import { mount } from '../../apps/web/app.tsx';

const send = (data: LegacyRecord) => fetch(location.pathname, { method: 'POST', body: JSON.stringify(data) });
const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const check = (ok: unknown, label: string) => {
  if (!ok) throw Error(label);
};

export async function pixels() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const renderer = await createRenderer(canvas, (e) => send({ error: e.message }));
  const ring = [
    [0.2, 0.2],
    [0.8, 0.2],
    [0.8, 0.8],
    [0.2, 0.8],
    [0.2, 0.2],
  ];
  const polygons = [{ slot: 0, rings: [ring] }];
  const sea = { land: [], rivers: [], cities: [] };
  const layer = { visible: true, opacity: 1, epsg: 4326 };
  const red = { ...layer, active: true };
  const blue = { rows: [[-1, -1, 0.4, 0.2]], polygons, colors: [[0, 0, 255]] };
  const scene = {
    rowCount: 1,
    rows: new Float32Array(blue.rows[0]),
    polygons,
    colors: new Uint32Array([255]),
    hasMapPoints: false,
    total: Array(8).fill(0),
    tiles: sea,
  };
  const project = { camera: [0.5, 0.5, 1], background: true, coverage: true };
  const results: Record<string, number[]> = {};
  async function test(id: string, expected: number[], layers: RendererLayerItem[], options = {}, extra = {}, selected: number[] = [], pt = 64) {
    renderer.draw(
      {
        ...scene,
        project: { baseMap: null, ...project, ...options, layers },
        overlays: layers.map((l: RendererLayerItem) => (l.active ? null : blue)),
        ...extra,
      },
      { selected:new Uint32Array(selected), bins: Array(8).fill(0) },
      [{ x: 0, y: 0, width: 128, height: 128 }]
    );
    const { pixels } = await renderer.readback();
    const at = 4 * (pt * 128 + pt);
    const rgb = Array.from(pixels.slice(at, at + 3));
    check(
      expected.every((v: number, i) => Math.abs(v - rgb[i]) <= 2),
      id + ' expected ' + expected + ', got ' + rgb
    );
    results[id as keyof typeof results] = rgb;
  }
  const hidden = { ...red, visible: false };
  const zoom = { camera: [0.25, 0.25, 2] };
  try {
    await test('active', [255, 0, 0], [red]);
    await test('brush', [255, 0, 0], [red], {}, {}, [0]);
    const theme={mapStyle:{selectionAlpha:[153,51]}};
    await test('selectedPolygon', [230,88,95], [red], {}, {theme}, [0]);
    await test('selectedPoint', [230,88,95], [red], {}, {
      theme,rows:new Float32Array([.5,.5,0,0]),hasMapPoints:true,polygons:[],
    }, [0]);
    const pair={
      rowCount:2, rows:new Float32Array([.5,.5,0,0,.25,.25,0,0]),
      colors:new Uint32Array([255,255]),hasMapPoints:true,polygons:[],
    };
    await test('unselectedPoint', [205,177,190], [red], {}, {...pair,theme}, [1]);
    await test('unselectedPolygon', [212,152,163], [red], {}, {...pair,hasMapPoints:false,polygons}, [1]);
    await test('sea', [193, 221, 237], [hidden]);
    const dark=document.documentElement.dataset.appearance==='dark';
    await test('paper', dark?[20,29,39]:[255,255,255], [hidden], { background: false });
    await test('above', [0, 0, 255], [red, layer]);
    await test('aboveAlpha', [128, 0, 128], [red, { ...layer, opacity: 0.5 }]);
    await test('activeAlpha', [128, 0, 128], [layer, { ...red, opacity: 0.5 }]);
    await test('lower', [0, 0, 255], [layer, hidden]);
    await test('land', [246, 246, 230], [hidden], {}, { tiles: { ...sea, land: [[ring]] } });
    await test('zoomPoint', [255, 0, 0], [red], zoom, {
      rows: new Float32Array([0.25, 0.25, 0.4, 0.2]),
      hasMapPoints: true,
      polygons: [],
    });
    await test('zoomPolygon', [193, 221, 237], [red], zoom, {}, [], 15);
    await test('zoomAbove', [0, 0, 255], [hidden, layer], zoom);
  } finally {
    renderer.destroy();
  }
  return results;
}

async function until(condition: () => unknown, label: string) {
  for (let i = 0; i < 400; i++) {
    if (find('.alert')) throw Error(find('.alert').textContent);
    if (condition()) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw Error(label);
}

async function controls() {
  let ctx!: BrowserContext;
  await mount((value) => {
    ctx = value;
  });
  await until(() => ctx, 'Workspace did not start');
  await ctx.settled();
  const project = () => ctx.state().scene.project;
  const map = ctx.boxes[0];
  const click = async (id: string) => {
    find('#layer-' + id).click();
    await ctx.settled();
  };
  const rect = map.getBoundingClientRect();
  map.dispatchEvent(
    new WheelEvent('wheel', {
      bubbles: true,
      deltaY: -60,
      clientX: rect.left + rect.width * 0.3,
      clientY: rect.top + rect.height * 0.3,
    })
  );
  await ctx.settled();
  const [x, y, z] = project().camera;
  check(x < 0.5 && y < 0.5 && z > 1, 'Wheel did not zoom about the cursor');
  await click('fit');
  check(project().camera.join() === '0.5,0.5,1', 'Fit failed');
  await click('visible');
  check(map.ariaDisabled === 'true', 'Hidden layer still selectable');
  await click('visible');
  check(map.ariaDisabled === 'false', 'Visible layer not selectable');
  // Exercise the actual chooser, CSV dialog and project stack in table mode.
  const input = find('input[type=file]');
  input.addEventListener('click', (e) => e.preventDefault(), { once: true });
  find('#layer-add').click();
  await until(() => find('#connect-file'), 'Add layer chooser missing');
  find('#connect-file').click();
  const transfer = new DataTransfer();
  transfer.items.add(new File(['id,age,amount\na,1,4\nb,2,9\nc,3,6\nd,4,8\n'], 'table.csv'));
  (input as HTMLInputElement).files = transfer.files;
  input.dispatchEvent(new Event('change', { bubbles: true }));
  await until(() => find('#csv-import'), 'CSV preview missing');
  find('#csv-import').click();
  await until(() => project().layers.length === 2, 'Missing second layer');
  await ctx.settled();
  // Adding an overlay preserves the current layer. Activate the new table explicitly.
  await until(() => find('#layer-settings-close'), 'Layer settings missing');
  find('#layer-settings-close').click();
  check(project().layers[1].active && ctx.state().scene.rowCount === 85, 'Overlay changed the active layer');
  const active = find('#layer-active') as HTMLSelectElement;
  active.value = '0';
  active.dispatchEvent(new Event('change', { bubbles: true }));
  await ctx.settled();
  check(map.ariaDisabled === 'true' && ctx.state().scene.rowCount === 4, 'Table-only map not disabled');
  await click('up');
  check(project().layers[1].active, 'Raise failed');
  await click('down');
  check(project().layers[0].active, 'Lower failed');
  await click('remove');
  check(project().layers.length === 1 && ctx.state().scene.rowCount === 85, 'Remove failed');
  // Save a non-default, zoomed camera and two spatial layers. Compare actual
  // color buffers after re-open, including basemap, selected points and plots.
  const csv = 'id,lon,lat,value\nA,2.35,48.855,10\nB,3.08,45.78,12\nC,4.84,45.76,15\nD,-1.55,47.22,20\n';
  await ctx.load(
    [new File([csv], 'places.csv')],
    { delimiter: ',', id: 'id', x: 'lon', y: 'lat', epsg: 4326 },
    true
  );
  await ctx.settled();
  check(project().layers.length === 2 && project().background, 'Missing overlay or offline basemap');
  const opacity = find('#layer-opacity');
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set;
  opacity.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
  setValue!.call(opacity, '.625');
  opacity.dispatchEvent(new Event('input', { bubbles: true }));
  opacity.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0 }));
  await ctx.settled();
  check(project().layers[1].opacity === 0.625, 'Opacity drag failed');
  await ctx.editLayer({ action: 'camera', value: [0.47, 0.39, 1.5] });
  await ctx.settled();
  const [cx, cy, scale] = project().camera;
  const [u, v] = ctx.state().scene.rows;
  if (find('.table-host').hidden) find('[data-tool=TABLE]').click();
  await until(() => !find('.table-host').hidden, 'Table did not open');
  await ctx.settled();
  const box = map.getBoundingClientRect();
  const [fitWidth, fitHeight] = map.fit ?? [box.width, box.height];
  for (const type of ['pointerdown', 'pointerup']) {
    map.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        pointerId: 1,
        button: 0,
        clientX: box.left + box.width / 2 + (u - cx) * scale * fitWidth,
        clientY: box.top + box.height / 2 + (v - cy) * scale * fitHeight,
      })
    );
  }
  await ctx.settled();
  const selection = () => Array.from(ctx.state().selected, (i) => ctx.state().scene.keys[i]).join();
  check(
    selection() === 'A' && find('tbody tr[aria-selected=true]')?.dataset.key === 'A',
    `Zoomed map click did not select A in the table (selection: ${selection()})`
  );
  // Opening a spatial project starts with the table closed. Compare the same viewport.
  find('.table-close').click();
  await until(() => find('.table-host').hidden, 'Table did not close');
  await ctx.settled();
  const metadata = JSON.stringify(project()),
    selected = selection();
  const digest = async () => {
    const { pixels } = await ctx.read();
    const sha = await crypto.subtle.digest('SHA-256', pixels.slice());
    return Array.from(new Uint8Array(sha), (b) => b.toString(16).padStart(2, '0')).join('');
  };
  const before = await digest();
  const text = await ctx.saveProject();
  await click('background');
  check(!project().background && before !== (await digest()), 'Stale basemap after toggle');
  await click('remove');
  await ctx.load([new File([text], 'snapshot.gdan')]);
  await ctx.settled();
  check(
    metadata === JSON.stringify(project()) && selected === selection(),
    'Lost layer or selection settings'
  );
  check(
    (find('#layer-opacity') as HTMLInputElement).valueAsNumber === 0.625 && find('.gda-layers output').textContent === '62.5%',
    'Opacity slider rounded the restored setting'
  );
  check((await ctx.saveProject()) === text, 'Saved project bytes changed');
  check(before === (await digest()), 'WebGPU frame changed after restoring the project');
  const el = find('.gda-layers');
  el.style.width = '1010px';
  el.style.padding = '0';
  check(el.scrollWidth <= 1010 && el.offsetHeight <= 34, 'Toolbar overflows desktop constraints');
  return {
    wheel: [x, y, z],
    csvTable: true,
    snapshotSha256: before,
    selected,
    toolbar: [el.scrollWidth, el.offsetHeight],
  };
}

async function run() {
  const rgb = await pixels();
  await send({ pixels: rgb, controls: await controls() });
}
if(!GEODA_MAP_PIXELS)run().catch((e) => send({ error: String(e.stack || e) }));
