import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
// Run the same Rust estimators and frozen-reference checks in Wasm.
const target = process.env.CARGO_TARGET_DIR || 'target';
const file = path.join(target, 'wasm32-unknown-unknown/release/examples/regression_wasm.wasm');
const moduleBytes = fs.readFileSync(file);
const instance = new WebAssembly.Instance(new WebAssembly.Module(moduleBytes));
const run=instance.exports.regression_baseline;
assert(typeof run==='function');
assert.equal(run(), 9, 'one or more OLS / ML Lag / ML Error checks failed');
console.log('PASS Wasm frozen regression suites including advanced options, simulation, parameter controls and ML Error maxima');
