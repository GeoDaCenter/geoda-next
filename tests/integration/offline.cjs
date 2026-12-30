// The controller lives outside /app/. Only the built application can use the
// service worker. Simulate an interrupted upgrade, a clean retry and outage.
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const token = '/' + randomUUID();
const build = path.resolve('dist/web');
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.wasm': 'application/wasm',
  '.css': 'text/css',
};
const teaching=process.argv.includes('--teaching');
const sample=teaching?fs.readFileSync(path.join(process.argv[2],'Chicago.gda')):null;
async function exercise(token, sql, teaching) {
  const results = [];
  const send = (body) => fetch(token, { method: 'POST', body: JSON.stringify(body) });
  const check = (ok, text) => {
    if (!ok) throw Error(text);
  };
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const waitFor = async (condition, what) => {
    for (let i = 0; i < 300; i++) {
      if (await condition()) return;
      await wait(40);
    }
    throw Error(what);
  };
  try {
    // Load the local fixture into the controller before cutting off the app.
    const sample=teaching?await (await fetch(token+'/Chicago.gda')).blob():null;
    const versions = async () => (await caches.keys()).filter((k) => k.startsWith('geoda-next:'));
    const service = navigator.serviceWorker;
    const tab = document.createElement('iframe');
    tab.src = '/app/';
    tab.width = 1250;
    tab.height = 850;
    document.body.append(tab);
    const find = selector => tab.contentDocument?.querySelector(selector);
    await waitFor(() => find('.empty-project [data-offline=idle]:enabled'), 'missing offline download');
    check(!await service.getRegistration('/app/'), 'registered before opt-in');
    check(!(await versions()).length, 'installed without opt-in');
    await send({phase:'sample'});
    find('[data-tool=OPEN]').click();
    await waitFor(() => find('[data-sample=Guerry]'), 'missing sample');
    find('[data-sample=Guerry]').click();
    await waitFor(() => find('[data-tool=TABLE]:enabled'), 'online sample failed');
    find('[data-menu=File]').click();
    await waitFor(() => find('[data-offline=idle]:enabled'), 'missing File menu download');
    await send({phase:'interrupted'});
    find('[data-offline]').click();
    await waitFor(() => find('[data-offline=failed]:enabled'), 'failed download did not allow retry');
    check(!(await versions()).length, 'partial cache left by failed download');
    await send({phase:'install'});
    find('[data-offline]').click();
    await waitFor(() => find('[data-offline=downloading]:disabled small'), 'no download progress');
    await waitFor(() => find('[data-offline=ready]'), 'first install failed');
    check(tab.contentWindow.navigator.serviceWorker.controller, 'download did not control current tab');
    const reg = await service.getRegistration('/app/');
    tab.remove();
    await wait(250);
    const initial = await versions();
    check(initial.length === 1, 'expected one active build');
    const upgrade = async (phase) => {
      await send({ phase });
      const result = new Promise((resolve) =>
        reg.addEventListener(
          'updatefound',
          () => {
            const w = reg.installing;
            w.addEventListener('statechange', () => {
              if (['redundant', 'activated'].includes(w.state)) resolve(w.state);
            });
          },
          { once: true }
        )
      );
      await reg.update();
      return result;
    };
    check((await upgrade('broken')) === 'redundant', 'corrupt update installed');
    check((await versions()).join() === initial.join(), 'last known build lost');
    let boots=0;
    async function boot() {
      await send({ phase: 'outage' });
      const iframe = document.createElement('iframe');
      iframe.width = 1250;
      iframe.height = 850;
      iframe.src = '/app/';
      document.body.append(iframe);
      const q = s => iframe.contentDocument?.querySelector(s);
      const press = async selector => {
        await waitFor(() => q(selector), 'offline control missing '+selector);
        q(selector).click();
      };
      await waitFor(() => q('.empty-project [data-offline=ready]'), 'offline status not restored');
      await press('[data-tool=OPEN]:enabled');
      await press('#connect-source[open] [data-sample=Guerry]');
      await press('[data-tool=TABLE]:enabled');
      const rows = () => iframe.contentDocument?.querySelectorAll('tbody tr[data-key]');
      await waitFor(() => rows()?.length === 85, 'offline Guerry table unavailable');
      check(iframe.contentWindow.navigator.serviceWorker.controller, 'uncontrolled app');
      check(!iframe.contentDocument.querySelector('.alert'), 'offline app reported an error');
      const key = rows()[0].dataset.key;
      rows()[0].click();
      await waitFor(
        () => [...rows()].some((r) => r.dataset.key === key && r.ariaSelected === 'true'),
        'offline row selection failed'
      );
      if (sql) {
        const win = iframe.contentWindow;
        q('#sql-toggle').click();
        await waitFor(() => q('#sql-editor'), 'SQL editor missing');
        const editor = q('#sql-editor');
        Object.getOwnPropertyDescriptor(win.HTMLTextAreaElement.prototype, 'value').set.call(editor, sql);
        editor.dispatchEvent(new win.Event('input', { bubbles: true }));
        await wait(50);
        q('#sql-run').click();
        await waitFor(() => q('#sql-status')?.dataset.total === '85' || q('#sql-status[role=alert]'),
          'offline spatial query timed out');
        check(q('#sql-status').dataset.linked === 'true', q('#sql-status').textContent);
        const body = q('tbody[data-sql]');
        results.push(Array.from(body.rows, r => Array.from(r.cells, c => c.textContent)));
        const paris = 'tbody[data-sql] tr[data-key="75"]';
        q(paris).click();
        await waitFor(() => q(paris).ariaSelected === 'true', 'offline query did not link');
      }
      if(sample){
        await press('[data-tool=CLOSE]:enabled');
        await press('.close-workspace[open] [value=close]');
        await waitFor(()=>q('[data-tool=OPEN]:enabled'),'could not close offline Guerry');
        const win=iframe.contentWindow,input=q('.bar input[type=file]');
        input.addEventListener('click',event=>event.preventDefault(),{once:true});
        await press('[data-menu=File]');
        await press('[data-command=file-project]:enabled');
        const files=new win.DataTransfer();
        files.items.add(new win.File([sample],'Chicago.gda'));
        input.files=files.files;
        input.dispatchEvent(new win.Event('change',{bubbles:true}));
        const expected='207 / '+(1412).toLocaleString()+' selected';
        await waitFor(()=>win.document.querySelector('.metrics strong')?.textContent.trim()===expected,
          'offline Chicago project selection');
      }
      iframe.src = '/app/classroom.html#2.12';
      await waitFor(
        () => iframe.contentDocument?.querySelector('#list [aria-current]')?.hash === '#2.12',
        'offline chapter unavailable'
      );
      check(iframe.contentDocument.querySelectorAll('#list a').length === 12, 'incomplete second volume');
      const guide=iframe.contentDocument;
      const complete=guide.querySelector('#complete'),progress=guide.querySelector('#progress progress');
      check(progress.max===33&&progress.value===boots,'self-assessment lost across restart');
      check(complete.ariaPressed===String(boots===1),'incorrect chapter completion');
      complete.click();
      check(progress.value===1-boots&&guide.querySelector('#list [aria-current]').dataset.done===String(boots===0),'mark or undo');
      boots++;
      iframe.remove();
      await wait(250);
      return key;
    }
    const first = await boot();
    check((await upgrade('retry')) === 'activated', 'retry failed');
    const current = await versions();
    check(current.length === 1 && current[0] !== initial[0], 'stale build cache');
    check((await boot()) === first, 'different offline selection');
    await send({
      passed: true,
      ...(sql ? { sql, results } : {}),
      first,
      offlineChapter: '2.12',
      ...(sample?{chicago:{selected:207,total:1412},progressRestored:true}:{}),
      initial: initial[0].split(':').at(-1),
      current: current[0].split(':').at(-1),
    });
  } catch (error) {
    await send({ error: String(error.stack || error) });
  }
}
let child,
  phase = 'initial',
  hits = 0;
const phases = [];
const requests = {initial:[], sample:[]};
let delayedAssetFinished = false;
let rollbackWaited = false;
const server = http.createServer((req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.url === token && req.method === 'POST') {
    let text = '';
    req.on('data', (chunk) => (text += chunk));
    req.on('end', () => {
      const data = JSON.parse(text);
      res.end('ok');
      if (data.phase) {
        if (phase === 'broken' && data.phase === 'outage') rollbackWaited = delayedAssetFinished;
        phase = data.phase;
        phases.push(phase);
        return;
      }
      try {
        assert.equal(data.passed, true, data.error);
        assert.deepEqual(phases, ['sample', 'interrupted', 'install', 'broken', 'outage', 'retry', 'outage']);
        assert.deepEqual(requests.initial.sort(), ['app.js','geoda.wasm','index.html','style.css','worker.js']);
        assert.deepEqual(requests.sample, ['Guerry.geojson']);
        const startupBytes = requests.initial.reduce((sum, file) => sum + fs.statSync(path.join(build,file)).size, 0);
        console.log({requests, startupBytes});
        assert.equal(rollbackWaited, true, 'rollback left requests in flight');
        assert.equal(hits, 0, 'network requests escaped offline build');
        fs.writeFileSync(
          path.join(process.argv[2], process.env.GEODA_M14 ? 'web-transfer14.json' : 'offline.json'),
          JSON.stringify({ ...data, phases, requests, startupBytes, hits }, null, 2) + '\n'
        );
        console.log('PASS offline worker, bad upgrade, retry and second boot');
        finish();
      } catch (e) {
        finish(e);
      }
    });
    return;
  }
  if(teaching&&phase==='initial'&&req.url===token+'/Chicago.gda'){
    res.end(sample);
    return;
  }
  if (req.url === token) {
    res.setHeader('Content-Type', 'text/html');
    res.end('<!doctype html><body><script>(' + exercise + ')(' + JSON.stringify(token) + ',' +
      JSON.stringify(process.env.GEODA_M14 || null).replaceAll('<', '\\u003c') + ',' + teaching + ')</script>');
    return;
  }
  if (phase === 'outage' && req.url.startsWith('/app/')) {
    // Browsers may check for a newer Service Worker on navigation. Deny
    // that update too, while requiring all page assets to hit the cache.
    if (req.url !== '/app/offline.js') {
      console.error('Uncached request during outage', req.url, req.headers['sec-fetch-dest']);
      hits++;
    }
    res.writeHead(503);
    res.end();
    return;
  }
  if (!/^\/app\/[\w.\-/]*$/.test(req.url) || req.url.includes('..')) {
    res.writeHead(404);
    res.end();
    return;
  }
  const key = req.url.slice(5) || 'index.html';
  requests[phase]?.push(key);
  const file = path.join(build, key);
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404);
    res.end();
    return;
  }
  let body = fs.readFileSync(file);
  if (['broken','retry'].includes(phase) && key === 'offline.js')
    body = body.toString().replace(/const BUILD_ID="[a-f0-9]+"/, 'const BUILD_ID="test-' + phase + '"');
  if (phase === 'broken' && key === 'geoda.wasm') body = Buffer.from('damaged download');
  if (phase === 'interrupted' && key === 'maplibre-gl-csp.js') {
    res.writeHead(503);
    res.end();
    return;
  }
  res.setHeader('Content-Type', mime[path.extname(file)] || 'application/octet-stream');
  // Force another request to remain in flight when the bad Wasm arrives.
  if (phase === 'broken' && key === 'worker.js') {
    setTimeout(() => {
      delayedAssetFinished = true;
      res.end(body);
    }, 300);
    return;
  }
  res.end(body);
});
let done = false;
function finish(error) {
  if (done) return;
  done = true;
  if (error) {
    console.error(error);
    process.exitCode = 1;
  }
  clearTimeout(timeout);
  server.close();
  child?.kill();
}
// Chrome can delay a same-URL update for a minute after an interrupted install.
const timeout = setTimeout(() => finish(Error('offline test timed out during ' + phase)), 120000);
server.listen(0, '127.0.0.1', () => {
  child = spawn(
    process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    [
      '--user-data-dir=' + fs.mkdtempSync(path.join(os.tmpdir(), 'geoda-offline-')),
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      ...(process.env.GEODA_HEADLESS==='1'?['--headless=new','--enable-unsafe-webgpu']:[]),
      (process.env.GEODA_HEADLESS==='1'?'':'--app=')+'http://127.0.0.1:' + server.address().port + token,
    ],
    { stdio: 'ignore' }
  );
  child.on('error', finish);
  child.on('exit', () => finish(Error('browser closed')));
});
