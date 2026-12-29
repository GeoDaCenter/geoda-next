import { renderCluster } from './render-cluster.tsx';
import { connect } from '../../apps/web/client.ts';

type ClusterScaleModels = {
  webMs: number;
  sha256: string;
  render?: Awaited<ReturnType<typeof renderCluster>>;
};


const post = (value: unknown) => fetch(location.pathname, { method: 'POST', body: JSON.stringify(value) });
async function hash(text: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
async function run() {
  const core = await connect();
  let seed = 12345;
  function draw() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed >>> 8;
  }
  const text = 'x,y\n' + Array.from({ length: 100000 }, () => draw() + ',' + draw() + '\n').join('');
  const { epoch, scene } = await core.open([new File([text], 'cluster.csv')], {});
  const models: Record<string,ClusterScaleModels> = {};
  let ward;
  for (const model of ['ward', 'kmeans', 'lowess']) {
    const spec = { model, x: ['x', 'y'], k: 3, seed: 12345 };
    const start = performance.now();
    const { result } = await core.command({ op: 'study', epoch, spec });
    const webMs = performance.now() - start;
    if (model === 'ward') ward = result;
    models[model] = { webMs, sha256: await hash(JSON.stringify(result)) };
  }
  const { result: sample } = await core.command({ op: 'study', epoch, spec: { model: 'data' } });
  if (!ward) throw Error('Missing Ward analysis');
  models.ward.render = await renderCluster(ward as Parameters<typeof renderCluster>[0], sample as Parameters<typeof renderCluster>[1]);
  await post({ rows: scene.rowCount, csv: await hash(text), worker: core.workerInfo(), models });
}
run().catch((e) => post({ error: String(e.stack || e) }));
