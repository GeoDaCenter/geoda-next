import { connect } from '../../apps/web/client.ts';

const post = (body: unknown) => fetch(location.pathname, { method: 'POST', body: JSON.stringify(body) });
async function run() {
  const core = await connect();
  const recipe: Record<string, Record<string, unknown>> = await (await fetch('./study.json')).json();
  const file = new File([await (await fetch('./rook.geojson')).blob()], 'rook.geojson');
  const openStartedAt = performance.now();
  const { epoch, scene } = await core.open([file]);
  const openMs = performance.now() - openStartedAt;
  const hashes: Record<string,string> = {},
    timeMs: Record<string,number> = {};
  for (const [key, spec] of Object.entries(recipe)) {
    const start = performance.now();
    const { result } = await core.command({ op: 'study', epoch, spec });
    timeMs[key as keyof typeof timeMs] = performance.now() - start;
    const bytes = new TextEncoder().encode(JSON.stringify(result));
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    hashes[key as keyof typeof hashes] = [...hash].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  await post({ worker: core.workerInfo(), rows: scene.rowCount, openMs, timeMs, hashes });
}
run().catch((e) => post({ error: String(e.stack || e) }));
