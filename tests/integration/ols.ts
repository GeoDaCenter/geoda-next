import { connect } from '../../apps/web/client.ts';
const post = (data: unknown) => fetch(location.pathname, { method: 'POST', body: JSON.stringify(data) });
async function run() {
  const core = await connect();
  const csv = await (await fetch('./chicago.csv')).blob();
  const { epoch } = await core.open([new File([csv], 'chicago.csv')], {});
  const { result } = await core.command({ op: 'ols', epoch, y: 'medinc', x: ['unemprt', 'lt_high'] });
  await post(result);
}
run().catch((e) => post({ error: String(e.stack || e) }));
