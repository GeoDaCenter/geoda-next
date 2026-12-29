import type {LegacyRecord} from '../../apps/shared/types.ts';
import { connect } from '../../apps/web/client.ts';
const send = (data: LegacyRecord) => fetch(location.pathname, { method: 'POST', body: JSON.stringify(data) });
async function run() {
  const core = await connect();
  const file = await (await fetch('./returned.gdan')).blob();
  const { epoch } = await core.open([new File([file], 'returned.gdan')]);
  const out: Record<string,LegacyRecord> = {};
  for (const kind of ['queen', 'rook']) {
    const reply = await core.command({ op: 'weights', epoch, kind, field: 'Litercy' });
    out[kind as keyof typeof out] = reply!.result;
  }
  const { text } = await core.command({ op: 'save', epoch });
  if (text !== (await file.text())) throw Error('Spatial analysis modified the restored project');
  await send(out);
}
run().catch((e) => send({ error: String(e.stack || e) }));
