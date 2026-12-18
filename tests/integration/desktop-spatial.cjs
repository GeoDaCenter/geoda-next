// Real winit windows and Electron DOM. The ordinary views use link.cjs probes.
// Expected Moran coordinates are derived from z and lag, not GPU row buffers.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
module.exports = async function spatial({
  getState,
  send,
  openFile,
  saveFile,
  saved,
  evidence,
  errors,
  js,
  snapshot,
  until,
  check,
  brush,
  scatter,
  hist,
  toolbar,
  reports,
  cancelAnalysis,
  spatialVisible,
  click,
  surface,
  places,
}) {
  const output = (name) => path.join(process.env.GEODA_RESULTS, name);
  const queenConfig = { method: 'queen', field: 'Litercy', permutations: 999, seed: 12345, alpha: 0.05 };
  const rookConfig = { method: 'rook', field: 'Crm_prs', permutations: 999, seed: 54321, alpha: 0.01 };
  async function analyze(config, action) {
    const n = reports.length;
    const before = getState().seq;
    await action();
    await until(
      () => errors.length || (reports.length > n && getState().seq > before && evidence.at(-1).drawn === 6),
      config.method + ' analysis'
    );
    assert.deepEqual(errors, []);
    await until(spatialVisible, 'six distinct visible native windows');
    const report = reports.at(-1);
    for (const [k, v] of Object.entries(config)) assert.equal(report.config[k], v, k);
    assert.equal(report.keys.length, 85);
    assert.equal(report.weights.links, 420);
    assert.equal(report.weights.islands, 0);
    assert(getState().hasAnalysis);
    assert.deepEqual(report.selected, getState().selectedSlots);
    return report;
  }
  const links = {};
  let windows;
  function spatialPixels(report, label, keys) {
    const { layouts, moranRows, clusterColors, significanceColors, drawn } = evidence.at(-1);
    assert.equal(drawn, 6);
    const points = report.keys.map((_, i) => [
      0.5 + report.stats.z[i] / (2 * report.range),
      0.5 - report.stats.lag[i] / (2 * report.range),
    ]);
    const moran = surface('Moran', keys.length, layouts);
    const cluster = surface('Cluster', keys.length, layouts);
    const significance = surface('Significance', keys.length, layouts);
    const selected = new Set(keys);
    const slots = report.keys.flatMap((key, i) => (selected.has(key) ? [i] : []));
    assert.deepEqual(getState().selectedSlots, slots, label + ' toolbar selection');
    const [w, h] = layouts.Moran.scale;
    const rgb = (legend, code) =>
      Array.from(Buffer.from(legend.find((l) => l.code === code).color.slice(1), 'hex'));
    for (const [i, key] of report.keys.entries()) {
      const hit = selected.has(key);
      const [x, y] = points[i];
      assert(Math.abs(moranRows[i][2] - x) < 1e-6 && Math.abs(moranRows[i][3] - y) < 1e-6, 'Moran XY ' + key);
      const covered =
        !hit && slots.some((j) => Math.hypot((points[j][0] - x) * w, (points[j][1] - y) * h) < 7);
      if (!covered) assert.equal(moran(points[i]), hit, label + ' Moran ' + key);
      assert.equal(cluster(places[i]), hit, label + ' cluster ' + key);
      assert.equal(significance(places[i]), hit, label + ' significance ' + key);
      if (!keys.length) {
        const clusterCode = report.stats.cluster[i];
        const sigCode = clusterCode === 0 ? 0 : report.stats.significance[i];
        assert.deepEqual(clusterColors[i], rgb(report.cluster_legend, clusterCode));
        assert.deepEqual(significanceColors[i], rgb(report.significance_legend, sigCode));
        assert.deepEqual(cluster.rgb(places[i]), clusterColors[i], label + ' cluster color ' + key);
        assert.deepEqual(
          significance.rgb(places[i]),
          significanceColors[i],
          label + ' significance color ' + key
        );
      }
    }
  }
  async function save(name) {
    const count = saved.length;
    const project = output(name);
    saveFile(project);
    await until(() => errors.length || saved.length > count, 'save analysis');
    assert.deepEqual(errors, []);
    assert(saved.at(-1).ok);
    return project;
  }
  const queen = await analyze(queenConfig, async () => {
    await click('spatial-open');
    await until(() => toolbar('!!document.querySelector("#spatial-run")'), 'Moran controls');
    await click('spatial-run');
  });
  await check('M4 Queen', []);
  spatialPixels(queen, 'queen', []);
  await save('Guerry-LISA.gdan');
  for (const kind of ['Moran', 'Cluster', 'Significance']) {
    fs.copyFileSync(path.join(process.env.GEODA_CAPTURE, kind + '-0.png'), output(kind + '.png'));
  }
  const moranKeys = queen.keys
    .filter((key, i) => {
      const x = 0.5 + queen.stats.z[i] / (2 * queen.range),
        y = 0.5 - queen.stats.lag[i] / (2 * queen.range);
      return 0.26 <= x && x <= 0.59 && 0.22 <= y && y <= 0.66;
    })
    .sort();
  assert(moranKeys.length > 1 && moranKeys.length < 85);
  for (const [source, keys, command] of [
    ['map', ['75'], 'MAP'],
    ['scatter', scatter, 'SCATTER'],
    ['histogram', hist, 'BIN'],
    ['table', ['01'], null],
    ['cluster', ['75'], 'CLUSTER'],
    ['moran', moranKeys, 'MORAN'],
    ['significance', ['75'], 'SIGNIFICANCE'],
  ]) {
    const previousRevision = getState().rev;
    await check('M4 ' + source, keys, () =>
      command ? brush(command) : js('document.querySelector(\'tr[data-key="01"]\').click()')
    );
    assert.notEqual(getState().rev, previousRevision, source + ' must change the selection');
    const frame = evidence.at(-1);
    assert.equal(new Set(frame.windows).size, 6);
    assert(frame.windows.every((w) => w > 0));
    windows ??= frame.windows;
    assert.deepEqual(frame.windows, windows);
    spatialPixels(queen, source, keys);
    links[source] = [...frame.keys].sort();
  }
  await check('M4 GPU recovery', ['75'], () => brush('DEVICE'));
  spatialPixels(queen, 'GPU recovery', ['75']);
  assert.deepEqual(evidence.at(-1).windows, windows);
  const filtered = await analyze({ ...queenConfig, alpha: 0.05 / 85 }, async () => {
    await click('spatial-open');
    await until(() => toolbar('!!document.querySelector("#significance-filter")'), 'custom inference');
    await click('significance-filter');
    await until(() => toolbar('document.querySelector("#inference-apply").offsetWidth > 0'), 'apply FDR');
    await click('inference-apply');
  });
  await check('M11 FDR', ['75']);
  spatialPixels(filtered, 'FDR', ['75']);
  assert.deepEqual(filtered.stats.p, queen.stats.p);
  assert(filtered.stats.cluster.every(v=>v===0));
  const mainConfig = { ...queenConfig, field: 'MainCty' };
  const main = await analyze(mainConfig, () =>
    send({ op: 'analyze', epoch: getState().epoch, config: mainConfig })
  );
  assert(main.stats.global_p > 1 / (mainConfig.permutations + 1));
  await check('M4 ties', ['75']);
  spatialPixels(main, 'ties', ['75']);
  const rook = await analyze(rookConfig, () =>
    send({ op: 'analyze', epoch: getState().epoch, config: rookConfig })
  );
  await check('M4 Rook', ['75']);
  spatialPixels(rook, 'rook', ['75']);
  const project = await save('spatial.gdan');
  send({ op: 'clear_analysis', epoch: getState().epoch });
  await until(() => !getState().hasAnalysis && evidence.at(-1).drawn === 3, 'clear analysis');
  await until(
    async () =>
      (await snapshot())?.keys.join() === '75' && (await js('!document.querySelector("td[data-metric]")')),
    'clear virtual columns'
  );
  const recovered = await analyze(rookConfig, () => openFile(project));
  assert.deepEqual(recovered, rook, 'restored Rook report');
  await check('M4 project recovery', ['75']);
  spatialPixels(recovered, 'project recovery', ['75']);
  // Reject cancellation at the Rust process boundary. A late completion may
  // not replace the committed results, their table columns or their selection.
  const previousReports = reports.length;
  send({ op: 'analyze', epoch: getState().epoch, config: { ...queenConfig, permutations: 99999 } });
  cancelAnalysis();
  await until(() => errors.length, 'cancel 99999 permutations');
  assert.deepEqual(errors.shift(), { op: 'analyze', error: 'Cancelled' });
  assert.equal(reports.length, previousReports);
  assert.equal(getState().analysisId, rook.id);
  await check('M4 cancelled', ['75']);
  spatialPixels(rook, 'cancelled', ['75']);

  // Visible cells carry rounded text and the exact value in their title.
  const expected = rook.keys.map((key, i) => [
    key,
    rook.stats.local[i],
    rook.stats.p[i],
    rook.stats.z[i],
    rook.stats.lag[i],
  ]);
  const cells = () =>
    js(`Array.from(document.querySelectorAll('tbody tr'),row=>[row.dataset.key,
    ...[0,1,4,5].map(i=>Number(row.querySelector('[data-metric="'+i+'"]').title))])`);
  assert.deepEqual(await cells(), expected, 'unsorted diagnostics');
  expected.sort((a, b) => a[2] - b[2]);
  await js(`document.querySelector('[data-column="p"]').click()`);
  await until(async () => (await snapshot())?.first === expected[0][0], 'table p sort');
  assert.deepEqual(await cells(), expected, 'diagnostics sorted by pseudo p');
  const chosen = [expected[0][0]];
  await check('M4 sorted diagnostic', chosen, () =>
    js(`document.querySelector('tbody tr [data-metric="1"]').click()`)
  );
  spatialPixels(rook, 'sorted diagnostic', chosen);
  assert.deepEqual(errors, []);
  fs.writeFileSync(
    output('native-spatial.json'),
    JSON.stringify(
      { queen, rook, main, filtered, links, recovered: true, cancelled: true, sorted: chosen, windows },
      null,
      2
    )
  );
  console.log(
    'PASS 6 native surfaces + Electron table, seven brush sources, LISA pixels, device and project recovery'
  );
};
