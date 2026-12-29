import type {BrowserContext} from '../../apps/web/app.tsx';
import type {LegacyRecord} from '../../apps/shared/types.ts';
// Exercise the actual React workspace under adapter unavailability, followed
// by a real device retry. Fault injection is confined to this test bundle.
import { mount } from '../../apps/web/app.tsx';

const send = (result: LegacyRecord) => fetch(location.pathname, { method: 'POST', body: JSON.stringify(result) });
const find = (q: string) => document.querySelector<HTMLElement>(q)!;
async function until(predicate: () => unknown, label: string) {
  for (let i = 0; i < 300; i++) {
    if (predicate()) return;
    await new Promise((resolve) => requestAnimationFrame(resolve));
  }
  throw Error('Timeout: ' + label);
}
async function run() {
  Object.defineProperty(navigator, 'gpu', { value: undefined, configurable: true });
  let ctx!: BrowserContext;
  await mount((session) => { ctx = session; });
  await until(() => find('.alert')?.textContent.includes('Table and statistics') &&
    (find('tbody') as HTMLTableElement)?.rows.length === 85, 'table mode');
  const row = find('tbody tr');
  row.click();
  await until(() => row.ariaSelected === 'true' && find('.metrics strong').textContent.startsWith('1 /'),
    'table selection without GPU');
  Reflect.deleteProperty(navigator, 'gpu');
  find('.alert button').click();
  await until(() => ctx && !find('.alert'), 'GPU retry');
  await ctx.settled();
  const { scene, selected } = ctx.state();
  if (selected.length !== 1 || scene.keys[selected[0]] !== row.dataset.key) throw Error('lost selection');
  const original = ctx.canvas.width;
  const board = find('.board');
  board.style.width = '1100px';
  await until(() => ctx.canvas.width !== original, 'resize');
  await ctx.settled();
  const { pixels } = await ctx.read();
  if (!pixels.some((r: number, i: number) => i % 4 === 0 && r > 220 && pixels[i+1] < 140 && pixels[i+2] < 70))
    throw Error('no selection pixels after retry');
  const box = ctx.boxes[1];
  const b = box.getBoundingClientRect();
  const drag = (kind: string, f: number) => box.dispatchEvent(new PointerEvent("pointer" + kind, {
    bubbles: true, pointerId: 5, button: 0, clientX: b.left + b.width*f, clientY: b.top + b.height*f,
  }));
  drag("down", .05);
  drag("move", .95);
  await ctx.settled();
  if (ctx.state().selected.length < 2) throw Error("No preview before blur");
  window.dispatchEvent(new Event("blur"));
  drag("up", .95);
  await ctx.settled();
  const restored = ctx.state().selected;
  if (restored.length !== 1 || restored[0] !== selected[0] || row.ariaSelected !== "true")
    throw Error("Blur did not roll back the unfinished preview");
  await send({ blurRollback: true, tableMode: true, retry: true, resized: true, key: row.dataset.key });
}
run().catch((e) => send({ error: String(e.stack || e) }));
