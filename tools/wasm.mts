import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
// Exercise the compiled Wasm code, not a JavaScript port of the reducer.
const file = path.join(process.env.CARGO_TARGET_DIR || 'target', 'wasm32-unknown-unknown/release/examples/guerry.wasm');
const moduleBytes = fs.readFileSync(file);
const instance = new WebAssembly.Instance(new WebAssembly.Module(moduleBytes));
const run=instance.exports.guerry;
assert(typeof run==='function');
assert.equal(run(), (1 << 19) | (1 << 3) | (1 << 18));
console.log('PASS Wasm Guerry import, sorted page, selected OLS, histogram, invert and undo');
