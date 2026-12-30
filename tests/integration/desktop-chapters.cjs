const { Menu } = require('electron');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { inspect, exercise } = require('./chapters.cjs');

module.exports = async function ({ studies, errors, getState, js, snapshot, evidence, until }) {
  const out = process.env.GEODA_RESULTS;
  const sensitivity = process.env.GEODA_M10 === '1';
  const plan = process.env.GEODA_ADVANCED ? require('./advanced.mts').default(process.env.GEODA_ADVANCED) : null;
  let win;
  const windows = new Set();
  const menu = Menu.getApplicationMenu();
  const report = await exercise(
    {
      async load(name, rows) {
        if (name !== 'Guerry') menu.getMenuItemById('sample-' + name.toLowerCase()).click();
        await until(
          async () => getState().rows === rows && (await snapshot())?.epoch === getState().epoch,
          name
        );
        assert.deepEqual(errors, []);
      },
      async open(label, kind) {
        const rates = label === 'Map';
        let parent = menu.items.find((item) => item.label === label);
        if (rates)
          parent = parent.submenu.items.find(
            (i) => i.label === 'Rates-Calculated Map' && i.enabled && i.visible
          );
        const command = parent?.submenu.items.find(
          (item) => item.id === (rates ? 'map-' + kind : kind) && item.enabled && item.visible
        );
        assert(command, label + ' / ' + kind);
        command.click();
        const item = await until(() => [...studies.views.values()].find((v) => v.kind === kind), kind);
        win = item.win;
        await until(
          () =>
            win.isVisible() &&
            !win.webContents.isLoading() &&
            win.webContents.getURL().includes('study.html'),
          kind
        );
        windows.add(win.id);
        return async (...args) => {
          const result = await win.webContents.executeJavaScript(
            '(' + inspect.toString() + ')(...' + JSON.stringify([kind, ...args]) + ')'
          );
          if (args[0] === 'run') {
            assert.equal(result.title, command.label);
            if (plan || ['rate', 'pca', 'change', 'dbscan'].includes(kind)) {
              const image = await win.webContents.capturePage();
              assert(!image.isEmpty());
              fs.writeFileSync(
                path.join(out, (plan?.stage === 'transfer' ? 'spirals' : ['advanced','rates',undefined].includes(plan?.stage) ? kind : plan.stage+'-'+kind) + '.png'),
                image.resize({ width: win.getContentSize()[0] }).toPNG()
              );
            }
          }
          return result;
        };
      },
      async check(count) {
        const page = await until(async () => {
          const s = getState(),
            page = await snapshot();
          return s.selected === count && page?.rev === s.rev && page.epoch === s.epoch && page;
        }, 'study to table');
        const { drawn, bins, keys, windows: ids } = evidence.at(-1);
        assert.equal(keys.length, count);
        assert.equal(drawn, 3);
        assert.equal(new Set(ids).size, 3);
        const visible = await js('Array.from(document.querySelectorAll("tbody tr"),el=>el.dataset.key)');
        assert.deepEqual(page.keys, keys.filter((k) => visible.includes(k)).sort());
        return { keys, bins, visible: page.keys };
      },
      async reverse(keys) {
        const first = (await snapshot()).first;
        return js(`(()=>{const tr=document.querySelector('tbody').rows[${
          keys.length === 1 && keys[0] === first ? 1 : 0
        }];
        tr.click();return tr.dataset.key})()`);
      },
      async close() {
        const id = win.webContents.id;
        win.close();
        await until(() => !studies.views.has(id), 'window closed');
      },
    },
    sensitivity,
    plan
  );
  assert.equal(windows.size, plan ? Object.keys(plan.methods).length : sensitivity ? 2 : 21);
  assert.deepEqual(errors, []);
  fs.writeFileSync(
    path.join(
      out,
      plan
        ? 'native-' + plan.stage + '.json'
        : sensitivity
        ? 'native-sensitivity.json'
        : 'native-chapters.json'
    ),
    JSON.stringify({ ...report, windows: windows.size }, null, 2)
  );
  console.log('PASS desktop analysis windows, groups and table selections', windows.size);
};
