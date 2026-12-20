// Exercise the compiled Wasm code, not a JavaScript port of the reducer.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const file = path.join(process.env.CARGO_TARGET_DIR || 'target', 'wasm32-unknown-unknown/release/examples/guerry.wasm');
const moduleBytes = fs.readFileSync(file);
const instance = new WebAssembly.Instance(new WebAssembly.Module(moduleBytes));
assert.equal(instance.exports.guerry(), (1 << 19) | (1 << 3) | (1 << 18));
console.log('PASS Wasm Guerry import, sorted page, selected OLS, histogram, invert and undo');
