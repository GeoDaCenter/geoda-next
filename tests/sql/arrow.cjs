// Compare the release Rust library and the exact Wasm module shipped to browsers.
// IPC metadata map order is not significant. Compare the decoded columns too.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { tableFromIPC } = require('apache-arrow');
const hash = v => createHash('sha256').update(v).digest('hex');
const moduleBytes = fs.readFileSync('dist/web/geoda.wasm');
const out = process.argv[2];
const result = {};
for (const [sample, rows] of Object.entries({ Guerry: 85, Points: 100000 })) {
  const file = 'assets/demo/' + sample + '.geojson';
  const stream = path.join(out, sample + '.arrow');
  const geo = fs.readFileSync(file);
  const native = JSON.parse(execFileSync('target/release/examples/arrow_axes', [file, stream]));
  const w = new WebAssembly.Instance(new WebAssembly.Module(moduleBytes)).exports;
  const header = Buffer.from(JSON.stringify({
    op: 'open', name: sample, format: 'geojson', sizes: [geo.length, 0, 0, 0],
  }));
  const p = w.prepare_command(header.length + geo.length);
  assert(p > 0);
  const memory = new Uint8Array(w.memory.buffer);
  memory.set(header, p);
  memory.set(geo, p + header.length);
  const read = ptr => Buffer.from(w.memory.buffer, ptr, w.reply_len());
  const reply = JSON.parse(read(w.dispatch(header.length)));
  assert(!reply.error, reply.error);
  const wasm = JSON.parse(read(w.arrow_profile()));
  assert.equal(wasm.rows, rows);
  for (const key of Object.keys(wasm)) assert.equal(native[key], wasm[key], key);
  const start = performance.now();
  const b = read(w.arrow_ipc(-1));
  wasm.ipcEncodeUs = Math.round((performance.now() - start) * 1000);
  const a = fs.readFileSync(stream);
  const [left, right] = [a,b].map(bytes => tableFromIPC(bytes));
  for (const table of [left, right]) {
    assert.equal(table.numRows, rows);
    assert.equal(table.numCols, native.columns);
    assert.equal(new Set(table.getChild('__geoda_id')).size, rows);
    const geo = table.schema.fields.find(f => f.name === 'geometry').metadata;
    assert.equal(geo.get('ARROW:extension:name'), 'geoarrow.wkb');
    assert.equal(JSON.parse(geo.get('ARROW:extension:metadata')).crs, 'OGC:CRS84');
  }
  assert.deepEqual(left.schema, right.schema);
  for (let i = 0; i < left.numCols; ++i) {
    assert.deepEqual(left.getChildAt(i).toArray(), right.getChildAt(i).toArray());
  }
  result[sample] = {
    native, wasm, rows, source: hash(geo), nativeIPC: hash(a), wasmIPC: hash(b),
    byteIdentical: a.equals(b), columnsIdentical: true,
  };
  console.log('PASS Arrow', sample, native.sharedBuffers, 'buffers,', native.sharedAxisBytes, 'axis bytes');
}
fs.writeFileSync(path.join(out, 'arrow13.json'), JSON.stringify(result, null, 2) + '\n');
