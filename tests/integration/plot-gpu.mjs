// Independent checks of the byte layout consumed by plot-gpu.wgsl. The
// browser/desktop integration tests also read back real shader output.
import assert from 'node:assert/strict';
import { describe, pack, selection, stride } from '../../apps/shared/plot-geometry.mjs';

const scene = {
  rows: 3,
  points: { count: 3, x: [1, 4, 10], y: [2, 5, 20], radius: [3, 6, 8], slots: [2, 0, 2] },
  boxes: [{ center: 18, width: 4, top: 5, bottom: 8, upper: 3, lower: 10, median: 6 }],
  bars: [
    { x: 2, y: 4, w: 6, h: 8, slots: [0, 2] },
    { x: 10, y: 4, w: 6, h: 8, slots: [1] },
  ],
  lines: [
    {
      coords: [
        [0, 0],
        [3, 4],
        [6, 8],
      ],
      i: 0,
    },
  ],
  lineAlpha: 0.5,
  curve: [
    [6, 0],
    [8, 3],
  ],
  palette: ['#007d75', '#ac3781'],
  colors: [1, 0, 1],
};
assert.equal(stride, 32);
assert.deepEqual(describe(scene), {
  primitives: { dots: 3, segments: 2, bars: 2, boxes: 1, curve: 1 },
  count: 17,
  bytes: 544,
});
const buffer = new ArrayBuffer(544);
pack(scene, buffer);
const words = new Uint32Array(buffer),
  floats = new Float32Array(buffer);
const args = (id) => Array.from(floats.slice(id * 8, id * 8 + 5));
const meta = (id) => Array.from(words.slice(id * 8 + 5, id * 8 + 8));
assert.deepEqual(args(3), [16, 5, 4, 3, 0]); // box body
assert.deepEqual(args(8), [16, 6, 20, 6, 2.5]); // median
assert.deepEqual(args(9), [2, 4, 6, 8, 2]);
assert.deepEqual(meta(9), [0xffb0742c, 4, 0]); // aggregate mask starts after last source row
assert.deepEqual(meta(10), [0xffb0742c, 5, 0]);
assert.deepEqual(meta(11), [0x80b0742c, 1, 1]);
assert.deepEqual(meta(12), meta(11)); // PCP segments share source
assert.deepEqual(meta(13), [0xff757d00, 0, 1]); // LOWESS never highlighted
assert.deepEqual(meta(14), [0xb88137ac, 3, 2]);
assert.deepEqual(meta(16), meta(14)); // repeated slot across matrix cells
const mask = new Uint32Array(6);
selection(scene, [0, 2], mask);
assert.deepEqual([...mask], [0, 1, 0, 1, 2, 0]);
selection(scene, new Uint32Array([1]), mask);
assert.deepEqual([...mask], [0, 0, 1, 0, 0, 1]);
selection(scene, [], mask);
assert.deepEqual([...mask], [0, 0, 0, 0, 0, 0]);
for (const slot of [-1, 3, 0.1, NaN]) assert.throws(() => selection(scene, [slot], mask), /Stale/);
assert.throws(() => selection(scene, [], new Uint32Array(4)), /size/);
assert.throws(() => pack(scene, new ArrayBuffer(512)), /size/);

const rows = 100000,
  count = rows * 12;
const a = new Float32Array(count);
const matrix = {
  rows,
  points: { count, x: a, y: a, slots: Uint32Array.from({ length: count }, (_, i) => i % rows) },
  boxes: [],
  bars: [],
  lines: [],
  curve: [],
  palette: ['#2c74b0'],
  colors: new Uint8Array(count),
};
assert.equal(describe(matrix).bytes, 38400000);
const marks = new ArrayBuffer(describe(matrix).bytes);
pack(matrix, marks);
const last = Array.from(new Uint32Array(marks, marks.byteLength - 12, 3));
assert.deepEqual(last, [0xffb0742c, 100000, 3]);
const empty = { ...matrix, points: { count: 0 } };
assert.equal(describe(empty).count, 0);
pack(empty, new ArrayBuffer(stride)); // empty input still has a valid storage binding
console.log('PASS plot geometry, mask replacement, aggregate bins and 1.2 million instances');
