const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

module.exports = async function roundtrip({
  getState,
  previewCsv,
  send,
  openFile,
  saveFile,
  saved,
  errors,
  evidence,
  js,
  snapshot,
  until,
  check,
  brush,
  scatter,
  hist,
  toolbar,
  demo,
  records,
}) {
  const file = (name) => path.join(process.env.GEODA_RESULTS, name);
  const write = async (name) => {
    const n = saved.length;
    saveFile(file(name));
    await until(() => errors.length || saved.length > n, name);
    assert.deepEqual(errors, []);
    assert.equal(saved.at(-1).ok, true);
    return fs.readFileSync(file(name), 'utf8');
  };
  const wait = async (action, label) => {
    const seq = getState().seq;
    await action();
    await until(() => getState().seq > seq || errors.length, label);
    assert.deepEqual(errors, []);
    await until(async () => {
      const s = await snapshot();
      return s && s.epoch === getState().epoch && s.rev === getState().rev;
    }, label + ' table');
  };
  const edit = (action, index, value) =>
    wait(() => send({ op: 'layer', epoch: getState().epoch, edit: { action, index, value } }), action);
  const matches = async (keys) => {
    assert.deepEqual((await snapshot()).keys, keys);
    assert.deepEqual([...evidence.at(-1).keys].sort(), keys);
  };
  if (process.env.GEODA_M3 === 'return') {
    await wait(() => openFile(file('web.gdan')), 'web to desktop');
    const result = await write('returned.gdan');
    assert.equal(result === fs.readFileSync(file('web.gdan'), 'utf8'), true, 'web to desktop bytes');
    await matches(['29', '30', '42', '56', '79', '81', '82']);
    assert.deepEqual(getState().theme.breaks, [13945, 19602, 26747]);
    const { statistics, bins } = evidence.at(-1);
    await edit('activate', 0);
    await matches(['01']);
    await edit('up', 0);
    await edit('background', 1, true);
    await edit('camera', 1, [0.5, 0.5, 1]);
    await edit('activate', 0);
    await matches(['29', '30', '42', '56', '79', '81', '82']);
    await write('Guerry.gdan');
    fs.copyFileSync(path.join(process.env.GEODA_CAPTURE, 'Map-7.png'), file('Guerry-map.png'));
    await edit('remove', 1);
    await matches(['29', '30', '42', '56', '79', '81', '82']);
    fs.writeFileSync(file('returned.json'), JSON.stringify({ statistics, bins }));
    console.log('PASS Web edits restored on desktop, including both keyed selections');
    return;
  }
  await wait(() => openFile(demo('Guerry.geojson')), 'initial polygons');
  await wait(() => brush('SCATTER'), 'polygon selection');
  await matches(scatter);
  await previewCsv(file('Guerry-points.csv'), true);
  await until(() => toolbar('!!document.querySelector("#csv-id")'), 'CSV preview');
  for (const [key, value] of [
    ['id', 'CODE_DE'],
    ['x', 'East'],
    ['y', 'North'],
    ['epsg', 3857],
  ]) {
    await toolbar(
      `(()=>{const el=document.querySelector('#csv-${key}');el.value='${value}';el.dispatchEvent(new Event('change',{bubbles:true}))})()`
    );
  }
  await wait(() => toolbar('document.querySelector("#csv-import").click()'), 'add CSV');
  await matches([]);
  assert.equal(getState().project.layers[1].epsg, 3857);
  await wait(() => js('document.querySelector(\'tr[data-key="75"]\').click()'), 'CSV Paris');
  await matches(['75']);
  await edit('opacity', 1, 0.625);
  const png = () => fs.readFileSync(path.join(process.env.GEODA_CAPTURE, 'Map-1.png'));
  const visible = png();
  await wait(() => toolbar('document.querySelector("#layer-visible").click()'), 'hide points');
  assert(!visible.equals(png()), 'hidden layer pixels');
  await edit('visible', 1, true);
  assert(visible.equals(png()), 'show layer pixels');
  await edit('activate', 0);
  await matches(scatter);
  await edit('up', 0);
  await edit('camera', 1, [0.44, 0.46, 1.5]);
  await write('desktop.gdan');
  await edit('camera', 1, [0.5, 0.5, 1]);
  await check('restored scatter', scatter);
  await check('map Paris', ['75'], () => brush('MAP'));
  await check('scatter', scatter, () => brush('SCATTER'));
  await check('histogram', hist, () => brush('BIN'));
  await check('table', ['01'], () => js('document.querySelector(\'tr[data-key="01"]\').click()'));
  const out = {};
  for (const name of ['restored scatter', 'map Paris', 'scatter', 'histogram', 'table'])
    out[name] = records[name];
  fs.writeFileSync(file('multilayer.json'), JSON.stringify(out));
  console.log('PASS desktop M3 multi-layer table, pixels and project');
};
