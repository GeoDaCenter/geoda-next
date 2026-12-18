const { app, BrowserWindow, ipcMain, screen } = require('electron');
const { spawn } = require('node:child_process');
const { createInterface } = require('node:readline');
const path = require('node:path'),
  fs = require('node:fs'),
  assert = require('node:assert/strict');
const bench = process.argv.includes('--benchmark'),
  smoke = process.argv.includes('--smoke');
const out =
  ((bench || smoke) && process.env.GEODA_TRIAL) ||
  (bench || smoke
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
ipcMain.on('action', (event, action) => {
  if (
    event.sender === win.webContents &&
    !bench &&
    ['CLEAR', 'INVERT', 'SCATTER', 'MAP', 'HISTOGRAM'].includes(action)
  )
    child.stdin.write(action + '\n');
});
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
  const { x, y, width, height } = screen.getPrimaryDisplay().workArea;
  child = spawn(
    path.resolve(__dirname, '../../target/release/geoda-winit'),
    [path.resolve(__dirname, '../../assets/demo')],
    {
      stdio: ['pipe', 'pipe', 'inherit'],
      env: {
        ...process.env,
        GEODA_TRIAL: out,
        GEODA_AREA: JSON.stringify([x, y, width, height]),
        GEODA_RUST_BENCH: bench ? '1' : '0',
        GEODA_SMOKE: smoke ? '1' : '0',
      },
    }
  );
  child.on('error', fail);
  child.stdin.on('error', (err) => {
    if (err.code !== 'EPIPE') fail(err);
  });
  createInterface({ input: child.stdout }).on('line', (line) => {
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
    if (!line.startsWith('GEODA_STATS ')) return;
    const [rev, rows, selected, slope, calls] = line.slice(12).split(' ').map(Number);
    assert.equal(rows, 100000);
    if (bench && rev === 1) {
      assert(win.isVisible() && !win.isMinimized());
      console.log(
        'ROLES',
        JSON.stringify([...app.getAppMetrics().map(({ pid, type }) => [pid, type]), [child.pid, 'Rust']])
      );
    }
    const state = { rev, selected, slope, calls, bench, rows };
    if (bench || smoke) states.push(state);
    if (!win.isDestroyed()) win.webContents.send('stats', state);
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
    x: x + Math.floor((width - 940) / 2),
    y: y + 4,
    width: 940,
    height: 76,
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
  if (bench || smoke) setTimeout(() => fail('toolbar timeout'), bench ? 90000 : 30000);
});
