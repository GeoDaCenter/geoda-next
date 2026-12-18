// Serve only this build from a temporary loopback origin. A fresh Chrome
// process runs the in-app test entry and returns its own observations.
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os');
const http = require('node:http'),
  { spawn } = require('node:child_process');
const esbuild = require('esbuild');
const build = 'dist/web/';
const capacity = process.argv.includes('--capacity');
const bundle = esbuild.buildSync({
  entryPoints: [capacity ? 'tests/integration/capacity.js' : 'tests/integration/browser.js'],
  loader: { '.wgsl': 'text' },
  bundle: true,
  format: 'esm',
  write: false,
}).outputFiles[0].contents;
const files = new Map();
for (const name of [
  'index.html',
  'style.css',
  'geoda.wasm',
  'Guerry.geojson',
  ...fs.readdirSync(build + 'guerry').map((n) => 'guerry/' + n),
])
  files.set('/' + name, fs.readFileSync(build + name));
files.set('/app.js', bundle);
if (capacity) files.set('/Points.geojson', fs.readFileSync('assets/demo/Points.geojson'));
const types = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.wasm': 'application/wasm',
};
const output = process.argv[2];
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'geoda-web-test-'));
const route = '/' + require('node:crypto').randomUUID();
let child,
  done = false;
function complete(error) {
  if (done) return;
  done = true;
  if (error) {
    console.error(error);
    process.exitCode = 1;
  }
  clearTimeout(timeout);
  server.close();
  if (child?.exitCode === null) child.kill('SIGTERM');
}
const server = http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === route) {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > 2e6) req.destroy();
      else chunks.push(c);
    });
    req.on('end', () => {
      res.end('ok');
      try {
        const result = JSON.parse(Buffer.concat(chunks));
        if (result.error) throw Error(result.error);
        fs.writeFileSync(output, JSON.stringify(result, null, 2));
        console.log(
          'PASS browser',
          capacity
            ? result
            : [Object.keys(result.records).length, result.adapter, result.architecture, result.browser]
        );
        complete();
      } catch (e) {
        complete(e);
      }
    });
    return;
  }
  const file = req.url === route ? '/index.html' : req.url;
  if (!files.has(file)) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
  res.end(files.get(file));
});
const timeout = setTimeout(() => complete('Chrome WebGPU test timed out'), 90000);
server.listen(0, '127.0.0.1', () => {
  const url = 'http://127.0.0.1:' + server.address().port + route;
  child = spawn(
    process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    [
      '--user-data-dir=' + profile,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      '--window-size=1470,960',
      '--app=' + url,
    ],
    { stdio: ['ignore', 'ignore', 'inherit'] }
  );
  child.on('error', complete);
  child.on('exit', () => {
    if (!done) complete('Chrome exited before reporting');
  });
});
