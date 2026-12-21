// Same 100k polygon file through the released CLI and Wasm command boundary.
// Times include input, all fits, three weight builds, serialization and parsing.
// This headless numerical gate is separate from the timed 24-window run.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const assert = require('node:assert/strict');
const scale = process.argv.find(s=>s.startsWith('--rows='));
const rows = scale ? Number(scale.slice(7)) : 100000;
assert([10000,100000,200000].includes(rows));
const cols = rows===10000 ? 100 : 400;
const exact = rows===10000;
const links = rows * 4 - 2 * (cols + rows / cols);
let state = 31;
const uniform = () => {
  state = (Math.imul(1664525, state) + 1013904223) >>> 0;
  return state / 2 ** 32 - 0.5;
};
const array = (f) => Float64Array.from({ length: rows }, (_, i) => f(i));
const x = array(uniform),
  z = array(uniform),
  noise = array(uniform);
function lag(a, i) {
  let sum = 0,
    d = 0;
  if (i % cols) {
    sum += a[i - 1];
    d++;
  }
  if (i % cols < cols - 1) {
    sum += a[i + 1];
    d++;
  }
  if (i >= cols) {
    sum += a[i - cols];
    d++;
  }
  if (i < rows - cols) {
    sum += a[i + cols];
    d++;
  }
  return sum / d;
}
// Generate a spatial error process with known lambda and independent X.
let e = noise;
for (let t = 0; t < 48; ++t) e = array((i) => noise[i] + 0.55 * lag(e, i));
const y = array((i) => 1 + 2 * x[i] - 3 * z[i] + e[i]);
function feature(_, i) {
  const a = (i % cols) - cols / 2,
    b = Math.floor(i / cols) - rows / cols / 2;
  const pt = (u, v) => [u / 16, v / 16];
  return {
    type: 'Feature',
    id: i + 1,
    properties: { x: x[i], z: z[i], y: y[i] },
    geometry: {
      type: 'Polygon',
      coordinates: [[pt(a, b), pt(a + 1, b), pt(a + 1, b + 1), pt(a, b + 1), pt(a, b)]],
    },
  };
}
const bytes = Buffer.from(
  JSON.stringify({ type: 'FeatureCollection', features: Array.from({ length: rows }, feature) })
);
const models = ['ols', 'lag', 'error'];
const recipe = Object.fromEntries(
  models.map((model) => [model, { model, x: ['x', 'z'], y: 'y', weights: 'rook', ...(exact && model!=='ols' && {options:{method:'LU',spat_impacts:'none'}}) }])
);
fs.mkdirSync('runs', { recursive: true });
const dir = fs.mkdtempSync('runs/ml-scale-');
const file = path.join(dir, 'rook.geojson'),
  study = path.join(dir, 'study.json');
fs.writeFileSync(file, bytes);
fs.writeFileSync(study, JSON.stringify(recipe));
// Optionally compare an earlier release on the exact same generated input.
const referenceCli = process.env.GEODA_REFERENCE_STUDY;
const old = referenceCli && execFileSync(referenceCli, [file, study], { maxBuffer: 64 * 1024 * 1024 });
const started = performance.now();
const cli = process.platform === 'win32' ? 'study.exe' : 'study';
const raw = execFileSync(path.join('target/release/examples',cli), [file, study], { maxBuffer: 64 * 1024 * 1024 });
const native = JSON.parse(raw);
const nativeMs = performance.now() - started;
if (old) assert.ok(raw.equals(old), 'Regression outputs differ from the reference build');
const wasm = new WebAssembly.Instance(
  new WebAssembly.Module(fs.readFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm'))
).exports;
function dispatch(cmd, payload = Buffer.alloc(0)) {
  const header = Buffer.from(JSON.stringify(cmd));
  const base = wasm.prepare_command(header.length + payload.length);
  assert.ok(base);
  const view = new Uint8Array(wasm.memory.buffer);
  view.set(header, base);
  view.set(payload, base + header.length);
  const reply = wasm.dispatch(header.length);
  const parsed = JSON.parse(Buffer.from(wasm.memory.buffer, reply, wasm.reply_len()));
  assert.ok(!parsed.error, parsed.error);
  return parsed;
}
const start = performance.now();
const { epoch } = dispatch(
  { op: 'open', name: 'rook', format: 'geojson', sizes: [bytes.length, 0, 0, 0] },
  bytes
);
const browser = Object.fromEntries(
  models.map((model) => [model, dispatch({ op: 'study', epoch, spec: recipe[model] }).result])
);
const wasmMs = performance.now() - start;
let maxAbsDiff = 0,
  checked = 0;
function compare(a, b) {
  if (typeof a === 'number') {
    assert.ok(Number.isFinite(a) && Number.isFinite(b));
    const d = Math.abs(a - b);
    maxAbsDiff = Math.max(maxAbsDiff, d);
    assert.ok(d <= 1e-9 * Math.max(1, Math.abs(a)), a + ' vs ' + b);
    ++checked;
  } else if (a && typeof a === 'object') {
    if (Array.isArray(a)) assert.equal(b.length, a.length);
    else assert.deepEqual(Object.keys(a), Object.keys(b));
    for (const key of Object.keys(a)) compare(a[key], b[key]);
  } else assert.equal(b, a);
}
// Independent reference for all 100k observations. On a rectangular Rook
// graph D-rA is the Kronecker sum of two tridiagonal path operators.
// Compute each 1-D spectrum by Sturm bisection. The pairwise sums give
// log|D-rA|; subtract log|D| to undo the row-standardization factor.
function spectrum(n, r) {
  return Array.from({ length: n }, (_, k) => {
    let lo = 0,
      hi = 4;
    for (let step = 0; step < 54; step++) {
      const mid = (lo + hi) / 2;
      let count = 0,
        p = 1 - mid;
      if (p <= 0) count++;
      for (let i = 1; i < n; i++) {
        p = (i === n - 1 ? 1 : 2) - mid - (r * r) / (p || -1e-100);
        if (p <= 0) count++;
      }
      if (count <= k) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  });
}
function exactDet(r) {
  const height = rows / cols;
  const a = spectrum(cols, r),
    b = spectrum(height, r);
  const boundary = 2 * (cols + height) - 8;
  let result = -4 * Math.log(2) - boundary * Math.log(3) - (rows - boundary - 4) * Math.log(4);
  for (const u of a) for (const v of b) result += Math.log(u + v);
  return result;
}
const summary = {};
for (const model of models) {
  const out = native[model];
  compare(out, browser[model]);
  assert.equal(out.n, rows);
  assert.equal(out.links, links);
  assert.equal(out.solver.approximate, !exact && model !== 'ols');
  assert.ok(out.se.every((v) => v > 0 && Number.isFinite(v)));
  if (model === 'error') {
    for (const [i, b] of [1, 2, -3, 0.55].entries()) assert.ok(Math.abs(out.beta[i] - b) < 0.02);
  }
  if (model !== 'ols') {
    assert.ok(out.solver.relative_residual < 1e-10);
    if(exact){
      assert.equal(out.solver.method,'Sparse LU');
      assert(out.solver.factor_entries < rows*100);
    }else{
      assert.equal(out.solver.exact_moments, 6);
      assert.ok(out.solver.score_truncation_bound < 1e-4);
      assert.ok(out.solver.logdet_se < 1);
    }
    assert.ok(out.loglik > native.ols.loglik);
  }
  const { solver, beta, se, r2, loglik, fitted, residuals, pred_error } = out;
  assert.equal(fitted.length, rows);
  assert.equal(pred_error.length, rows);
  assert.equal(residuals.length, rows);
  const r = beta[3] || 0;
  let maxResidual = 0;
  for (let i = 0; i < rows; ++i) {
    const xb = beta[0] + x[i] * beta[1] + z[i] * beta[2];
    const mu = xb + (model === 'lag' ? r * lag(fitted, i) : 0);
    const innovation = y[i] - mu - r * lag(pred_error, i);
    maxResidual = Math.max(
      maxResidual,
      Math.abs(fitted[i] - mu),
      Math.abs(y[i] - mu - pred_error[i]),
      Math.abs(innovation - residuals[i])
    );
  }
  assert.ok(maxResidual < 1e-8, 'prediction error ' + maxResidual);
  const logdet = r ? exactDet(r) : 0;
  const logdetError = Math.abs(loglik + (rows / 2) * (Math.log((2 * Math.PI * out.sse) / rows) + 1) - logdet);
  assert.ok(logdetError <= 1e-6 + 6 * (solver.logdet_se || 0), model + ' log determinant ' + logdetError);
  let scoreError;
  if (r) {
    const delta = 1e-5;
    const detScore = (exactDet(r + delta) - exactDet(r - delta)) / (2 * delta);
    let sum = 0;
    for (let i = 0; i < rows; ++i) sum += lag(model === 'lag' ? y : pred_error, i) * residuals[i];
    scoreError = Math.abs(detScore + (rows * sum) / out.sse);
    assert.ok(scoreError < 0.001 + 6 * (exact ? 0 : solver.score_se), model + ' score ' + scoreError);
  }
  summary[model] = { solver, beta, se, r2, loglik, maxResidual, logdetError, scoreError };
}
assert.ok(checked > rows*9);
const result = {
  passed: true,
  referenceByteMatch: old ? true : null,
  outputSHA256: require('node:crypto').createHash('sha256').update(raw).digest('hex'),
  rows,
  links,
  fixtureSHA256: require('node:crypto').createHash('sha256').update(bytes).digest('hex'),
  timing:
    'Single run per platform. Includes GeoJSON import, three Rook builds, three regressions and result parsing. Native CLI vs production Wasm in Node, excluding Wasm instantiation. Memory is final Wasm linear capacity only.',
  reference:
    `${cols} x ${rows/cols} independent Rook log determinant by 1-D tridiagonal spectra. Score uses a centered numerical derivative at the reported optimum.`,
  nativeMs,
  wasmMs,
  wasmMemoryBytes: wasm.memory.buffer.byteLength,
  maxAbsDiff,
  checked,
  models: summary,
};
if (process.argv.includes('--chrome')) {
  const output = path.join(dir, 'worker.json');
  execFileSync(process.execPath, ['tests/integration/chrome.cjs', output, '--ml-scale'], {
    stdio: 'inherit',
  });
  const web = JSON.parse(fs.readFileSync(output));
  assert.equal(web.rows, rows);
  assert(web.worker.dedicated && web.worker.wasm && web.worker.restarts === 0);
  for (const key of models) {
    assert.equal(
      web.hashes[key],
      require('node:crypto').createHash('sha256').update(JSON.stringify(native[key])).digest('hex')
    );
    assert(web.timeMs[key] > 0);
  }
  result.chrome = web;
}
console.log(JSON.stringify(result, null, 2));
if (process.env.GEODA_RESULTS) {
  fs.writeFileSync(
    path.join(process.env.GEODA_RESULTS, scale ? 'ml-scale-'+rows+'.json' : 'ml-scale.json'),
    JSON.stringify(result, null, 2) + '\n'
  );
}
