// Run the same Rust estimators and frozen-reference checks in Wasm.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const target = process.env.CARGO_TARGET_DIR || 'target';
const file = path.join(target, 'wasm32-unknown-unknown/release/examples/regression_wasm.wasm');
const moduleBytes = fs.readFileSync(file);
const instance = new WebAssembly.Instance(new WebAssembly.Module(moduleBytes));
assert.equal(instance.exports.regression_baseline(), 9, 'one or more OLS / ML Lag / ML Error checks failed');
console.log('PASS Wasm frozen regression suites including advanced options, simulation, parameter controls and ML Error maxima');
