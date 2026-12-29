import type {BrowserContext} from '../../apps/web/app.tsx';
import type {LegacyRecord} from '../../apps/shared/types.ts';


// This runs inside the same app and uses the same GPU/table probes as browser.ts.
export async function roundtrip(ctx: BrowserContext, { check, until, q, frame, test, brush, records, report }: {
  check(condition: unknown, label: string): void;
  until(test: () => unknown): Promise<void>;
  q(selector: string): HTMLElement & {value?: string | number};
  frame(): Promise<unknown>;
  test(label: string, action?: () => void): Promise<void>;
  brush(view: number): void;
  records: unknown;
  report(value: LegacyRecord): Promise<unknown>;
}) {
  const { state, load, settled, editLayer, saveProject } = ctx;
  async function file(name: string) {
    const res = await fetch('./' + name);
    check(res.ok, name);
    return new File([await res.blob()], name);
  }
  const project = await file('desktop.gdan');
  const raw = await project.text();
  const options = { id: 'CODE_DE', x: 'East', y: 'North', epsg: 3857 };
  const csv = await file('Guerry-points.csv');
  await load([csv], options, true);
  await settled();
  const desktop = JSON.parse(raw);
  const imported = JSON.parse(await saveProject()).layers[1].dataset;
  const expected = desktop.layers[0].dataset;
  for (const key of ['rows', 'columns', 'types', 'keys', 'epsg'])
    check(JSON.stringify(imported[key]) === JSON.stringify(expected[key]), 'CSV ' + key);
  let projectionDelta = 0;
  for (const [i, g] of imported.geometries.entries())
    for (const j of [0, 1])
      projectionDelta = Math.max(projectionDelta, Math.abs(expected.geometries[i].Point[j] - g.Point[j]));
  check(projectionDelta < 1e-10, 'independent CSV projection');
  await load([project]);
  await settled();
  check((await saveProject()) === raw, 'desktop to web round trip bytes');
  check(
    q('#layer-active').value === '1' && state().scene.project.layers[0].opacity === 0.625,
    'restored order'
  );
  const prior = state();
  await load([new File([raw.replace('"version":1', '"version":99')], 'bad.gdan')]);
  await frame();
  check(q('.alert') && state() === prior, 'invalid project replaced workspace');
  q('.alert button').click();
  await frame();
  await editLayer({ action: 'camera', value: [0.5, 0.5, 1] });
  await settled();
  await test('restored scatter');
  await test('map Paris', () => brush(0));
  await test('scatter', () => brush(1));
  await test('histogram', () => brush(2));
  await test('table', () => q('tr[data-key="01"]').click());
  await editLayer({ action: 'activate', index: 0 });
  await settled();
  const keys = () => Array.from(state().selected as ArrayLike<number>, (i) => state().scene.keys[i]);
  check(
    keys().join() === '75' && q('tr[data-key="75"]').ariaSelected === 'true',
    'independent point selection'
  );
  q('tr[data-key="01"]').click();
  await settled();
  check(keys().join() === '01', 'changed point selection');
  await editLayer({ action: 'activate', index: 1 });
  await settled();
  for (const [field, v] of [
    ['field', 'Crm_prs'],
    ['k', 4],
    ['method', 'jenks'],
    ['x', 'Wealth'],
    ['y', 'Infants'],
  ]) {
    const el = q('#theme-' + field);
    el.value = v;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    await until(() => state().scene.theme[field] === v);
    await settled();
  }
  await test('new axes', () => brush(1));
  await editLayer({ action: 'opacity', index: 0, value: 0.75 });
  await editLayer({ action: 'camera', value: [0.55, 0.48, 1.25] });
  await editLayer({ action: 'background', value: false });
  await settled();
  const text = await saveProject();
  ctx.terminateWorker();
  await settled();
  check(ctx.workerInfo().restarts === 1 && (await saveProject()) === text, 'multi-layer recovery');
  await report({ text, records, projectionDelta, worker: ctx.workerInfo() });
}
