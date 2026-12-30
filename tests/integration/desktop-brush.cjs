const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { views, steps, config } = require('./brush-trajectory.cjs');

module.exports = async ({
  brush,
  brushReports,
  evidence,
  errors,
  until,
  getState,
  snapshot,
  send,
  reports,
  spatialVisible,
  surface,
}) => {
  send({ op: 'analyze', epoch: getState().epoch, config });
  await until(() => reports.length && evidence.at(-1)?.drawn === 6, 'six linked surfaces');
  await until(spatialVisible, 'visible native windows');
  const records = [];
  for (const [i, kind] of views.entries()) {
    const title = ['Map', 'Scatter', 'Histogram', 'Moran', 'Cluster', 'Significance'][i];
    for (const [phase, x = 0, y = 0, mode = 'replace'] of steps) {
      const n = brushReports.length;
      brush(['BRUSH', kind, phase, x, y, mode].join(' '));
      await until(() => brushReports.length > n || errors.length, kind + ' ' + phase);
      assert.deepEqual(errors, []);
      const r = brushReports.at(-1);
      assert.equal(r.kind, kind);
      assert.equal(r.phase, phase);
      const page = await until(async () => {
        const p = await snapshot();
        return p?.rev === getState().rev && p.epoch === getState().epoch && p;
      }, 'brush table');
      const frame = evidence.at(-1);
      assert.equal(new Set(frame.windows).size, 6);
      assert(frame.windows.every((id) => id > 0));
      assert.equal(frame.drawn, 6);
      assert.deepEqual(frame.keys, r.keys);
      assert.deepEqual(page.keys, r.keys.slice().sort());
      if (r.box && phase === 'up') {
        const [a, b, c, d] = r.box;
        const dx = 0.65 / frame.layouts[title].scale[0];
        const sample = surface(title, r.keys.length, frame.layouts).rgb([a + dx, (b + d) / 2]);
        assert(sample[0] < 35 && sample[1] > 75 && sample[2] > 165, title + ' outline ' + sample);
      }
      records.push({ ...r, bins: frame.bins, table: page.keys });
    }
    console.log('PASS', kind, 'retained rectangle, previews, rollback and outline');
  }
  fs.writeFileSync(
    path.join(process.env.GEODA_RESULTS, 'native-brush12.json'),
    JSON.stringify({ passed: true, windows: 6, records }, null, 2) + '\n'
  );
};
