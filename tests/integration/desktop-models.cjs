const { Menu } = require('electron');
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const drive = require('./drive-models.cjs');
const { witnesses } = require('../../tools/witness.cjs');
module.exports = async ({
  getState,
  getToolbar,
  studies,
  studyResults,
  send,
  spatialVisible,
  errors,
  evidence,
  js,
  snapshot,
  until,
  click,
  surface,
}) => {
  const out = process.env.GEODA_RESULTS;
  const file = path.resolve('assets/demo/Chicago.geojson');
  const features = JSON.parse(fs.readFileSync(file)).features;
  const places = witnesses(features);
  const report = { links: {}, windows: [] };
  const key = (i) => features[i].id;
  const capture = async (win, file) => {
    await win.webContents.executeJavaScript(
      'new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))'
    );
    const image = await win.webContents.capturePage();
    assert(!image.isEmpty());
    fs.writeFileSync(path.join(out, file + '.png'), image.resize({ width: win.getContentSize()[0] }).toPNG());
  };
  const inspect = (w, ...args) =>
    w.webContents.executeJavaScript('(' + drive.toString() + ')(...' + JSON.stringify(args) + ')');
  await until(() => snapshot(), 'initial table');
  Menu.getApplicationMenu().getMenuItemById('sample-chicago').click();
  await until(() => getState().rows === 77 || errors.length, 'Chicago opening');
  assert.deepEqual(errors, []);
  await until(async () => (await snapshot())?.count === 77, 'Chicago table');
  await capture(getToolbar(), 'toolbar');
  send({
    op: 'analyze',
    epoch: getState().epoch,
    config: { method: 'queen', field: 'medinc', seed: 12345, alpha: 0.05, permutations: 999 },
  });
  await until(() => evidence.at(-1).drawn === 6, 'linked LISA');
  await until(spatialVisible, 'six linked windows');
  report.existingViews = 7;
  async function verify(slots, kind, win) {
    const keys = slots.map(key).sort();
    const before = () => getState();
    await until(async () => {
      const page = await snapshot();
      return (
        page &&
        page.rev === before().rev &&
        page.keys.join() === keys.join() &&
        (await inspect(win, kind, 'verify', slots.length))
      );
    }, kind + ' table and window ' + keys);
    assert.deepEqual(errors, []);
    const frame = evidence.at(-1);
    assert.deepEqual([...frame.keys].sort(), keys);
    assert.equal(frame.drawn, 6);
    for (const view of ['Map', 'Cluster', 'Significance']) {
      const map = surface(view, slots.length, frame.layouts);
      for (let i = 0; i < 77; i++)
        assert.equal(map(places[i]), slots.includes(i), kind + ' ' + view + ' key ' + key(i));
    }
    return keys;
  }
  for (const kind of [
    'regression',
    'kmeans',
    'ward',
    'box',
    'pcp',
    'matrix',
    'conditional',
    '3d',
    'lowess',
  ]) {
    console.log('Testing', kind);
    if (['regression', 'box', 'pcp', '3d'].includes(kind)) await click(kind);
    else Menu.getApplicationMenu().getMenuItemById(kind).click();
    const view = await until(
      () => [...studies.views.values()].find((v) => v.kind === kind),
      'window ' + kind
    );
    const win = view.win;
    await until(
      () =>
        win.isVisible() && !win.webContents.isLoading() && win.webContents.getURL().includes('study.html'),
      'load ' + kind
    );
    report.windows.push(win.id);
    const models =
      kind === 'regression' ? ['ols', 'lag', 'error'] : ['ward', 'kmeans'].includes(kind) ? [kind] : [];
    for (const model of models) {
      const start = studyResults.length;
      await inspect(win, kind, 'run', model);
      assert.equal(studyResults.length, start + 1);
      report[model] = studyResults.at(-1).result;
      await capture(win, model);
      if (kind === 'regression' && model !== 'error') {
        await inspect(win, kind, 'select');
        report.links[model] = await verify([0], kind, win);
        await click('CLEAR');
        await verify([], kind, win);
      }
    }
    const answer = await inspect(win, kind, 'select');
    const slots =
      kind === 'regression'
        ? [0]
        : models.length
        ? report[kind].labels.flatMap((v, i) => (v === 1 ? [i] : []))
        : [answer.slot];
    if (answer?.values) report[kind] = answer.values;
    report.links[kind] = await verify(slots, kind, win);
    if (!models.length) await capture(win, kind);
    const back = slots.includes(76) ? 75 : 76;
    await js('document.querySelector(\'tbody tr[data-key="' + key(back) + '"]\').click()');
    await verify([back], kind, win);
    await click('CLEAR');
    await verify([], kind, win);
    win.close();
    await until(() => !studies.views.has(view.id), 'close ' + kind);
  }
  assert.equal(new Set(report.windows).size, 9);
  assert.deepEqual(errors, []);
  report.returnLinks = true;
  fs.writeFileSync(path.join(out, 'native-models.json'), JSON.stringify(report));
  console.log('PASS Desktop M5 model reports, nine windows, GPU and table brushes');
};
