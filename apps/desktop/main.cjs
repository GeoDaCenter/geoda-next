const { app, BrowserWindow, ipcMain, screen, dialog } = require('electron');
const { spawn } = require('node:child_process');
const { createInterface } = require('node:readline');
const path = require('node:path'),
  fs = require('node:fs'),
  assert = require('node:assert/strict');
const { createTable } = require('./table.cjs');
const sustained = process.argv.includes('--sustained');
if (sustained) console.log('ROOTPID', process.pid);
const link = process.argv.includes('--link-test');
const bench = process.argv.includes('--benchmark'),
  smoke = process.argv.includes('--smoke');
// Keep the benchmark's 24-window geometry independent of the interactive controls.
const panelHeight = bench || smoke ? 0 : 92;
function drawingArea() {
  const { x, y, width, height } = screen.getPrimaryDisplay().workArea;
  return { x, y: y + panelHeight, width, height: height - panelHeight };
}
const out =
  ((bench || smoke || link || sustained) && process.env.GEODA_TRIAL) ||
  (bench || smoke || link || sustained
    ? fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'geoda-next-'))
    : app.getPath('userData'));
app.setPath('userData', path.join(out, 'profile'));
let win,
  child,
  closing = false,
  tested = false,
  opened = 0;
const states = [],
  commits = [];
function fail(e) {
  console.error('FAIL', e);
  if (child?.stdin.writable) child.stdin.end('EXIT\n');
  app.exit(1);
}
process.on('unhandledRejection', fail);
process.on('uncaughtException', fail);
app.on('child-process-gone', (_, info) => fail(info.reason));
let table,
  latest,
  loading = false;
const send = (cmd) => {
  if (!closing && child?.stdin.writable) child.stdin.write(JSON.stringify(cmd) + '\n');
};
function publish(channel, value) {
  if (table && !table.isDestroyed()) table.webContents.send(channel, value);
}
function showTable() {
  if (table && !table.isDestroyed()) {
    if (table.isMinimized()) table.restore();
    table.show();
    return;
  }
  const { x, y, width, height } = drawingArea();
  const w = Math.floor(width / 2),
    h = Math.floor((height - 90) / 2);
  table = createTable({ send, sustained, bounds: { x: x + w, y: y + 90 + h, width: w - 6, height: h - 8 } });
  if (sustained) table.setContentSize(584, 328);
  if (sustained) table.webContents.ipc.on('dom', (event, seq, flags) => {
    assert(event.senderFrame === table.webContents.mainFrame);
    assert(/^\d+$/.test(seq) && /^[01]{100}$/.test(flags), 'invalid table acknowledgement');
    assert.deepEqual(table.getContentSize(), [584, 328]);
    assert([win, table].every(w => w.isVisible() && !w.isMinimized() && !w.webContents.isCrashed()));
    child.stdin.write('DOM ' + seq + ' ' + flags + '\n');
  });
  table.webContents.on('did-finish-load', () => {
    if (latest) publish('stats', latest);
  });
  table.on('closed', () => {
    table = undefined;
  });
  table.webContents.on('render-process-gone', (_, info) => fail(info.reason));
}
function openFile(path) {
  loading = true;
  send({ op: 'open', path });
}
ipcMain.on('theme', (event, epoch, settings) => {
  if (
    bench ||
    closing ||
    event.sender !== win.webContents ||
    event.senderFrame !== win.webContents.mainFrame ||
    !latest?.theme ||
    latest.epoch !== epoch ||
    !settings
  )
    return;
  const { x, y, field, method, k } = settings;
  if (
    ![x, y, field].every((name) => latest.theme.columns.includes(name)) ||
    !['quantile', 'equal', 'jenks'].includes(method) ||
    !Number.isInteger(k) ||
    k < 2 ||
    k > 9
  )
    return;
  send({ op: 'theme', epoch, x, y, field, method, k });
});
ipcMain.on('action', async (event, action, epoch, base) => {
  if (event.sender !== win.webContents || bench || closing || !latest) return;
  if (action === 'TABLE') return showTable();
  if (action === 'OPEN' && !loading) {
    const result = await dialog.showOpenDialog(win, {
      title: 'Open geographic data',
      filters: [{ name: 'GeoJSON or Shapefile · WGS84', extensions: ['geojson', 'json', 'shp'] }],
      properties: ['openFile'],
    });
    if (!result.canceled) openFile(result.filePaths[0]);
    return;
  }
  if (['CLEAR', 'INVERT', 'UNDO'].includes(action) && epoch === latest.epoch && base === latest.rev)
    send({ op: 'action', action, epoch, base });
  if (['MAP', 'SCATTER', 'HISTOGRAM'].includes(action)) child.stdin.write(action + '\n');
});
let visible = false;
const evidence = [],
  errors = [];
const click = (id) =>
  win.webContents.executeJavaScript('document.getElementById(' + JSON.stringify(id) + ').click()');
ipcMain.on('commit', (event, rev, n) => {
  if (event.sender !== win.webContents) return;
  if (bench || smoke) commits.push([rev, n]);
  if (!smoke) return;
  console.log('React', rev, n);
  if (rev === 1) setTimeout(() => child.stdin.write('TEST_BIN\n'), 1000);
  if (rev === 2) {
    assert(n > 0 && n < 100000);
    click('INVERT');
  }
  if (rev === 3) {
    assert.equal(n, 100000 - states[1].selected);
    click('CLEAR');
  }
  if (rev === 4) {
    assert.equal(n, 0);
    child.stdin.write('TEST_MAP\n');
  }
  if (rev === 5) {
    assert(n > 0 && n < 100000 && states.at(-1).calls > 0);
    child.stdin.write('TEST_SCATTER\n');
  }
  if (rev === 6) {
    assert(n > 0 && n < 100000 && states.at(-1).calls > states[4].calls);
    assert.notEqual(n, states[4].selected);
    click('SCATTER');
  }
});
ipcMain.once('ready', (event) => {
  assert(event.sender === win.webContents);
  const { x, y, width, height } = drawingArea();
  child = spawn(
    path.resolve(__dirname, '../../target/release/geoda-winit'),
    [path.resolve(__dirname, '../../assets/demo')],
    {
      stdio: ['pipe', 'pipe', 'inherit'],
      env: {
        ...process.env,
        GEODA_TRIAL: out,
        GEODA_SUSTAINED: sustained ? '1' : '0',
        GEODA_AREA: JSON.stringify([x, y, width, height]),
        GEODA_RUST_BENCH: bench ? '1' : '0',
        GEODA_SMOKE: smoke || link ? '1' : '0',
        GEODA_LINK_TEST: link ? '1' : '0',
        GEODA_TEST_OCCLUDED: link && process.argv.includes('--occluded') ? '1' : '0',
      },
    }
  );
  child.on('error', fail);
  child.stdin.on('error', (err) => {
    if (err.code !== 'EPIPE') fail(err);
  });
  createInterface({ input: child.stdout }).on('line', (line) => {
    if (sustained && line.startsWith('PHASE ')) return console.log(line);
    if (line.startsWith('GEODA_OPEN ') && smoke) {
      if (++opened === 1) {
        assert.equal(line, 'GEODA_OPEN SCATTER 4');
        click('MAP');
      } else {
        assert.equal(line, 'GEODA_OPEN MAP 5');
        tested = true;
        setTimeout(() => child.stdin.end('EXIT\n'), 700);
      }
      return;
    }
    if (link && line === 'GEODA_VISIBLE') {
      visible = true;
      return;
    }
    const [tag] = line.split(' ', 1);
    if (!['GEODA_STATS', 'GEODA_PAGE', 'GEODA_ERROR', 'GEODA_LINK'].includes(tag)) return;
    const message = JSON.parse(line.slice(tag.length + 1));
    if (tag === 'GEODA_PAGE') return publish('page', message);
    if (tag === 'GEODA_LINK') return evidence.push(message);
    if (tag === 'GEODA_ERROR') {
      if (message.op === 'open') loading = false;
      if (sustained) return fail(message);
      if (link) errors.push(message);
      else if (message.op === 'open') dialog.showErrorBox('Could not open geographic data', message.error);
      else console.warn('Selection or page rejected', message.error);
      return;
    }
    const first = !latest;
    if (message.epoch !== latest?.epoch) loading = false;
    latest = message;
    publish('stats', message);
    if (first && !bench && !smoke) showTable();
    const { seq: rev, rows, selected, slope, calls } = message;
    if (bench || smoke) assert.equal(rows, 100000);
    if (bench && rev === 1) {
      assert(win.isVisible() && !win.isMinimized());
      console.log(
        'ROLES',
        JSON.stringify([...app.getAppMetrics().map(({ pid, type }) => [pid, type]), [child.pid, 'Rust']])
      );
    }
    const { pageFlags, ...summary } = message;
    const state = { ...summary, selectionRev: message.rev, rev, bench, showTheme: panelHeight > 0 };
    if (bench || smoke) states.push(state);
    if (!win.isDestroyed()) win.webContents.send('stats', state);
    if (first && link)
      require('../../tools/link.cjs')({
        getTable: () => table,
        getToolbar: () => win,
        getState: () => latest,
        click,
        send,
        openFile,
        evidence,
        errors,
        allVisible: () => {
          if (!visible) child.stdin.write('TEST_VISIBLE\n');
          return visible;
        },
        brush: (kind) => child.stdin.write('TEST_' + kind + '\n'),
        demo: (name) => path.resolve(__dirname, '../../assets/demo', name),
      })
        .then(() => {
          tested = true;
          child.stdin.end('EXIT\n');
        })
        .catch(fail);
  });
  child.on('close', (code) => {
    assert.equal(code, 0);
    if (bench) {
      const count = process.env.GEODA_LONG_BRUSH === '1' ? 360 : 60;
      assert.equal(states.length, count + 7);
      assert.equal(states.at(-1).calls, count + 6);
      assert.deepEqual(commits.at(-1), [count + 7, states.at(-1).selected]);
      assert(win.isVisible() && !win.webContents.isCrashed());
      fs.writeFileSync(path.join(out, 'toolbar.json'), JSON.stringify({ states, commits }));
      assert.deepEqual(
        commits,
        states.map((s) => [s.rev, s.selected])
      );
      console.log('WINIT_OK', count, commits.length);
    }
    if (link) assert(tested);
    if (smoke) {
      assert(tested);
      console.log('PASS winit histogram, invert, clear, linked map and scatter drags, new windows');
    }
    app.exit(0);
  });
});
app.whenReady().then(async () => {
  const { x, y, width } = screen.getPrimaryDisplay().workArea;
  win = new BrowserWindow({
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 14, y: 30 },
    x: x + Math.floor((width - 1050) / 2),
    y: y + 4,
    width: 1050,
    height: 76 + panelHeight,
    resizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      sandbox: true,
      contextIsolation: true,
      backgroundThrottling: false,
    },
  });
  win.webContents.on('render-process-gone', (_, info) => fail(info.reason));
  win.on('close', (event) => {
    if (!child || child.exitCode !== null) return;
    event.preventDefault();
    if (!closing) {
      closing = true;
      child.stdin.end('EXIT\n');
    }
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event) => event.preventDefault());
  await win.loadFile(path.join(__dirname, 'index.html'));
  if (bench || smoke || link || sustained) setTimeout(() => fail('toolbar timeout'), sustained ? 120000 : bench ? 90000 : 30000);
});
