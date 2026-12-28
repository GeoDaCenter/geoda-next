import type {ModelResult} from '../../apps/shared/types.ts';
// M3 import contract smoke test. The Python reference prepares the keyed
// CSV join. Restore the desktop settings and keys through a fresh Web Worker.
import { connect } from '../../apps/web/client.ts';

const post = (value: unknown) => fetch(location.pathname, { method: 'POST', body: JSON.stringify(value) });
async function run() {
  const core = await connect();
  const fixture = await (await fetch('./fixture.json')).json();
  const blob = await (await fetch('./joined.geojson')).blob();
  const { scene, epoch } = await core.open([new File([blob], 'joined.geojson')]);
  const { x, y, field, method, k } = fixture.theme;
  const themed = await core.command({ op: 'theme', x, y, field, method, k, epoch });
  const slots = fixture.selected.map((key: number) => scene.keys.indexOf(key)).sort((a: number,b: number) => a-b);
  const state = await core.command({ op: 'restore', slots, epoch });
  const keys = Array.from(state!.selected as ArrayLike<number>, (i) => scene.keys[i]).sort();
  function same(actual: ModelResult, expected: unknown, field: string) {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) throw Error('Project mismatch: ' + field);
  }
  same(scene.rowCount, fixture.rows, 'row count');
  same(keys, fixture.selected, 'row keys');
  same(themed!.scene.theme.breaks, fixture.theme.breaks, 'breaks');
  same(state!.bins, fixture.histogram, 'histogram');
  same(state!.statistics, fixture.statistics, 'OLS');
  await post({ rows: scene.rowCount, keys, x, y, field, matched: true, worker: core.workerInfo() });
}
run().catch((error) => post({ error: String(error.stack || error) }));
