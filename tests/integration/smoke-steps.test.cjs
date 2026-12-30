const assert = require('node:assert/strict');
const steps = require('../../apps/desktop/smoke-steps.mts').smokeSteps;
const frame = (rev, selected, calls) => ({selectionRev:String(rev), selected, calls, rows:100000});
const run = steps();
const actions = [[0,0,0],[0,0,0],[1,123,1],[1,123,1],[2,99877,1],[3,0,1],[4,345,2],[5,789,3]];
assert.deepEqual(actions.map(args=>run(frame(...args),args[1])),
  ['TEST_BIN',undefined,'INVERT',undefined,'CLEAR','TEST_MAP','TEST_SCATTER','SCATTER']);
const empty = steps();
empty(frame(0,0,0),0);
assert.throws(()=>empty(frame(0,0,1),0),/Empty histogram brush/);
assert.throws(()=>steps()(frame(0,0,0),1),/strictly equal/);
console.log('PASS layout acknowledgements, empty brush and stale count');
