const gmmModels = require('../../apps/shared/gmm.json');
const { createHash } = require('node:crypto');
const { Menu } = require('electron');
const fs = require('node:fs'),
  path = require('node:path'),
  assert = require('node:assert/strict');
const drive = require('./drive-models.cjs');
const { witnesses } = require('../../tools/witness.mts');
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
  const teaching = { menu: {}, lessons: {} };
  const report = { plots: {}, links: {}, windows: [], teaching };
  function walk(menu, path = []) {
    for (const entry of menu.items) {
      const label = [...path, entry.label];
      if (!entry.enabled || !entry.visible) continue;
      if (entry.submenu) walk(entry.submenu, label);
      else if (entry.id) teaching.menu[entry.id] = label;
    }
  }
  walk(Menu.getApplicationMenu());
  assert.deepEqual(teaching.menu.classroom, ['Help', 'Classroom Exercises']);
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
  // The original M5 fixture checks the PNGs shown in Classic mode.
  const {applyIcons,inspectIcons}=require('./toolbar-style.cjs');
  async function style(name){
    Menu.getApplicationMenu().getMenuItemById('preferences').click();
    const v=await until(()=>[...studies.views.values()].find(v=>v.kind==='preferences'),'Preferences');
    await until(()=>v.win.isVisible()&&!v.win.webContents.isLoading()&&v.win.webContents.getURL().includes('study.html'),'Preferences ready');
    await v.win.webContents.executeJavaScript('('+applyIcons.toString()+')('+JSON.stringify(name)+')');
    v.win.close();
    await until(()=>v.win.isDestroyed(),'Preferences closed');
    await getToolbar().webContents.executeJavaScript('('+inspectIcons.toString()+')('+JSON.stringify(name)+')');
  }
  await style('classic');
  const tools = await getToolbar().webContents.executeJavaScript(`
    Array.from(document.querySelectorAll('nav > button:enabled'),b=>[
      b.id,b.title,b.querySelector('img')?.src,b.getBoundingClientRect().width,b.getAttribute('aria-haspopup')
    ])
  `);
  await style('modern');
  teaching.tools = tools
    .filter(([, , img, width]) => img && width > 0)
    .map(([id, title, img]) => [
      id,
      title,
      createHash('sha256')
        .update(Buffer.from(img.split(',')[1], 'base64'))
        .digest('hex'),
    ]);
  teaching.popups = tools.filter((row) => row[4] === 'menu').map((row) => row[0]);
  if(getState().project.background){
    send({op:'layer',epoch:getState().epoch,edit:{action:'background',index:0,value:false}});
    await until(()=>!getState().project.background,'plain map background');
  }
  send({
    op: 'analyze',
    epoch: getState().epoch,
    config: { method: 'queen', field: 'medinc', seed: 12345, alpha: 0.05, permutations: 999 },
  });
  await until(() => evidence.at(-1).drawn === 6, 'linked LISA');
  await until(spatialVisible, 'six linked windows');
  report.existingViews = 7;
  const maps=['Map','Cluster','Significance'];
  const baseline=new Map(maps.map(view=>[view,surface(view,0,evidence.at(-1).layouts)]));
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
    for (const view of maps) {
      const map = surface(view, slots.length, frame.layouts);
      for (const [i,point] of places.entries()) {
        const color=baseline.get(view).rgb(point);
        const alpha=!slots.length||slots.includes(i)?1:view==='Map'?80/255:0.28;
        const rgb=map.rgb(point);
        assert(color.some(c=>c!==255) && rgb.every((c,j)=>Math.abs(c-(color[j]*alpha+255*(1-alpha)))<=2),
          kind+' '+view+' key '+key(i)+' '+rgb+' base '+color+' alpha '+alpha);
      }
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
    else
      Menu.getApplicationMenu()
        .getMenuItemById(kind === 'conditional' ? 'conditional-scatter' : kind)
        .click();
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
      kind === 'regression' ? ['ols', 'lag', 'slx', 'tsls', 'gm_lag', ...Object.keys(gmmModels), 'tsls_white', 'gm_lag_white', 'tsls_hac', 'gm_lag_hac', 'error'] : ['ward', 'kmeans'].includes(kind) ? [kind] : [];
    for (const model of models) {
      const start = studyResults.length;
      // Keep the original classroom witness independent of the new estimators.
      const extra = kind === 'regression' && !['ols', 'lag', 'error'].includes(model);
      const lessons = extra ? (report.phase2 ??= {}) : teaching.lessons;
      lessons[model] = await inspect(win, kind, 'run', model);
      assert.equal(studyResults.length, start + 1);
      report[model] = studyResults.at(-1).result;
      await capture(win, model);
      if (kind === 'regression' && !extra && model !== 'error') {
        await inspect(win, kind, 'select');
        report.links[model] = await verify([0], kind, win);
        await click('CLEAR');
        await verify([], kind, win);
      }
    }
    const labels = kind==='kmeans'||kind==='ward' ? report[kind].labels : null;
    const answer = await inspect(win, kind, 'select', 'ols', kind==='3d'?{slot:31,properties:features[31].properties}:
      labels?{label:labels[0]}:null);
    const slots =
      kind === 'regression'
        ? [0]
        : labels
        ? labels.flatMap((v, i) => (v === labels[0] ? [i] : []))
        : [answer.slot];
    if (!models.length) report.plots[kind] = { initial: answer.gpu };
    if (answer?.teaching) teaching.lessons[kind] = answer.teaching;
    if (answer?.values) report[kind] = answer.values;
    report.links[kind] = await verify(slots, kind, win);
    if (!models.length) report.plots[kind].selected = await inspect(win, kind, 'pixels');
    if (!models.length) await capture(win, kind);
    const back = slots.includes(76) ? 75 : 76;
    await js('document.querySelector(\'tbody tr[data-key="' + key(back) + '"]\').click()');
    await verify([back], kind, win);
    if (!models.length) report.plots[kind].reverse = await inspect(win, kind, 'pixels');
    await click('CLEAR');
    await verify([], kind, win);
    if (!models.length) report.plots[kind].clear = await inspect(win, kind, 'pixels');
    report.translations??={};
    report.translations[kind]=await inspect(win,kind,'translate');
    win.close();
    await until(() => !studies.views.has(view.id), 'close ' + kind);
  }
  assert.equal(new Set(report.windows).size, 9);
  assert.deepEqual(errors, []);
  const {samples, verify:verifyFit} = require('./advanced-regression.cjs');
  report.advanced = {};
  for (const [sample,methods] of Object.entries(samples)) {
    const file = path.resolve(sample==='guerry'?'assets/demo/Guerry.geojson':'tests/reference/phase5-' + sample + '.geojson');
    const n = JSON.parse(fs.readFileSync(file)).features.length;
    send({op:'open',path:file,add:false});
    await until(() => getState().rows === n, sample);
    await until(async () => (await snapshot())?.count === Math.min(n, 100), sample + ' table');
    await click('regression');
    const view = await until(() => [...studies.views.values()].find(v => v.kind==='regression'), sample);
    const win = view.win;
    await until(() => win.isVisible() && !win.webContents.isLoading() && win.webContents.getURL().includes('study.html'), sample+' window');
    for (const method of methods) {
      const key = sample + '/' + method;
      const start = studyResults.length;
      await inspect(win,'regression','advanced',method,sample);
      assert.equal(studyResults.length,start+1);
      report.advanced[key] = verifyFit(key,studyResults.at(-1).result);
      await capture(win, 'advanced-' + sample + '-' + method);
    }
    win.close();
    await until(() => !studies.views.has(view.id), 'close ' + sample);
  }
  assert.deepEqual(errors, []);
  report.returnLinks = true;
  fs.writeFileSync(path.join(out, 'native-models.json'), JSON.stringify(report));
  console.log('PASS Desktop M5 model reports, nine windows, GPU and table brushes');
};
