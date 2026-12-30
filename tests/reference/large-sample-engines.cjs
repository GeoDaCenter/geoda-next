// Engine-only capacity test. This does not time the GUI or a browser worker.
// Rebuild the native study driver and workspace Wasm from the same checkout.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const hash = (v) => createHash('sha256').update(v).digest('hex');
const build = (...args) =>
  execFileSync('bash', ['tools/cargo.sh', 'build', '-p', 'geoda-plot-core', '--release', '--locked', ...args], {
    stdio: 'inherit',
  });
function compare(geoPath,geo,dir,spec){
  build('--example', 'study');
  build('--target', 'wasm32-unknown-unknown');
  const recipe=path.join(dir,'study.json');
  fs.writeFileSync(recipe, JSON.stringify({region:spec}));
  const start=performance.now();

  const native = JSON.parse(execFileSync('target/release/examples/study', [geoPath, recipe], {
    maxBuffer: 16 * 1024 * 1024,
  })).region;
  const split=performance.now();
  const bytes = fs.readFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm');
  const w = new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports;
  function dispatch(cmd, body = Buffer.alloc(0)) {
    const h = Buffer.from(JSON.stringify(cmd));
    const p = w.prepare_command(h.length + body.length);
    assert(p > 0);
    const memory = new Uint8Array(w.memory.buffer);
    memory.set(h, p);
    memory.set(body, p + h.length);
    const ptr = w.dispatch(h.length);
    const reply = JSON.parse(Buffer.from(w.memory.buffer, ptr, w.reply_len()).toString());
    assert(!reply.error, reply.error);
    return reply;
  }
  const { epoch } = dispatch({ op: 'open', name: 'grid', format: 'geojson', sizes: [geo.length, 0, 0, 0] }, geo);
  const wasm = dispatch({ op: 'study', epoch, spec }).result;
  const timings={nativeMs:split-start,wasmMs:performance.now()-split};
  assert.equal(hash(JSON.stringify(native)),hash(JSON.stringify(wasm)),'different complete engine results');
  return {native,wasm,timings};

}
module.exports={compare,hash};
