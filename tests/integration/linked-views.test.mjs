import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { linkedViews, damageRect, surfaceSources, QUADS, writeQuadIndices, drawPointBatches } from '../../apps/web/linked-views.mjs';

const views = JSON.parse(readFileSync(new URL('views.json', import.meta.url)));
const windows = views.map(view => ({ view }));

test('Independent selected-bin counters follow adds, removes, unchanged and empty selection', () => {
  const rows = new Float32Array([
    0, 0, 0, 0,
    1, 1, 1, 1,
    .2, .6, .8, .4,
    .49999997, .5, .75, .25,
    1, 0, 0, 1,
  ]);
  const linked = linkedViews({ rows, rowCount: 5, polygons: [] }, windows);
  assert.equal(linked.histograms.length, 7);
  for (const chosen of [[], [0, 1, 3], [1, 2], [1, 2], [0, 1, 2, 3, 4], []]) {
    linked.update(chosen);
    for (const { view: [kind, a, b], histogram } of windows) {
      if (kind !== 2) continue;
      const total = Array(8).fill(0);
      const selected = Array(8).fill(0);
      for (let i = 0; i < 5; i++) {
        const bin = Math.min(7, Math.floor(Math.fround(rows[4*i+a] + rows[4*i+b]) * 4));
        total[bin]++;
        if (chosen.includes(i)) selected[bin]++;
      }
      assert.deepEqual([...histogram.total], total);
      assert.deepEqual([...histogram.selected], selected);
    }
  }
});

test('Cached point highlights and full redraws can alternate without stale bins', () => {
  const n = 1024;
  const rows = Float32Array.from({ length: 4*n }, (_, i) => (i % 137) / 136);
  const init = () => linkedViews({ rows, rowCount: n, polygons: [] }, views.map(view => ({ view })));
  const expected = init(), actual = init();
  for (let i = 0; i < 20; i++) {
    const selected = Uint32Array.from(Array.from({length: n}, (_, j) => j).filter(j => j % 10 < i % 11));
    expected.update(selected);
    if (i % 3) actual.highlights(selected); else actual.update(selected);
    const bins = linked => linked.histograms.map(h => [...h.selected]);
    assert.deepEqual(bins(actual), bins(expected));
  }
  for (const invalid of [[3, 2], [7, 7], [1024]]) assert.throws(() => actual.highlights(invalid));
});

test('Changed additions and removals project into independently clipped windows', () => {
  const rows = new Float32Array([0,1,0.5,0.6, 0.1,0.99,0.501,0.4, 0.9,0.4,0.1,0.3]);
  const linked = linkedViews({ rows, rowCount: 3, polygons: [] }, [{}, {}]);
  linked.update([0,2]);
  const delta = linked.highlights([1,2]);
  assert.deepEqual(damageRect(delta, [3,2], null, [30,20,500,320], 2), [222,172,118,18]);
  assert.deepEqual(damageRect(delta, [0,1], [0.5,0.5,1.5], [30,20,500,320], 2), null);
  assert.equal(damageRect(linked.highlights([1,2]), [3,2], null, [30,20,500,320], 2), null);
});

test('Stable point order and independent polygon lookup across uint16 batch boundaries', () => {
  for (const n of [1, 16383, 16384, 16385, 100000]) {
    const slots = Array.from({ length: n }, (_, i) => i);
    for (const polygons of [[], [{}]]) {
      const linked = linkedViews({ rowCount: n, polygons });
      for (const chosen of [[], slots.filter(i => i % 3 === 0), slots, []]) {
        linked.update(Uint32Array.from(chosen));
        const set = new Set(chosen);
        const expected = slots.filter(i => !set.has(i)).concat(chosen.map(i => i + 0x80000000));
        if (polygons.length) expected.push(...slots.map(i => +set.has(i)));
        assert.deepEqual([...linked.order], expected);
      }
      assert.throws(() => linked.update([n]));
      assert.throws(() => linked.update([0, 0]));
    }
  }
});

test('Only duplicate views with identical canvas and viewport geometry can copy', () => {
  const targets = views.map((view, i) => ({
    view,
    canvas: { width: i === 1 ? 1168 : 570, height: i === 1 ? 656 : 398 },
    rect: { x: 0, y: 0, width: 426, height: 254, kind: view[0] },
  }));
  assert.deepEqual(surfaceSources(targets), targets.map((_, i) => i));
  for (const t of targets) t.view = undefined;
  assert.equal(new Set(surfaceSources(targets)).size, 4);
  assert.equal(surfaceSources(targets)[7], 4);
  targets[7].canvas.width++;
  assert.equal(surfaceSources(targets)[7], 7);
  targets[7].canvas.width--;
  targets[7].rect.x++;
  assert.equal(surfaceSources(targets)[7], 7);
  targets[7].rect.x--;
  targets[7].view = views[7];
  assert.equal(surfaceSources(targets)[7], 7);
});

test('Indexed draw commands cover each full quad and tail once with the original winding', () => {
  const indices = new Uint16Array(6 * QUADS);
  writeQuadIndices(indices);
  assert.equal(indices.at(-1), 65535);
  for (let i = 0; i < QUADS; i++) {
    const v = i * 4;
    assert.deepEqual([...indices.subarray(i * 6, i * 6 + 6)], [v, v+1, v+2, v+2, v+1, v+3]);
  }
  for (const count of [0, 1, 16383, 16384, 16385, 32768, 100000]) {
    let next = 0;
    drawPointBatches({
      drawIndexed(n, instances, offset = 0, base = 0, batch = 0) {
        assert.equal(base, 0);
        assert.equal(offset, 0);
        assert.ok(n <= indices.length && n % 6 === 0);
        for (let k = batch; k < batch + instances; k++)
          for (let i = 0; i < n; i += 6) assert.equal(k * QUADS + (indices[i] >> 2), next++);
      },
    }, count);
    assert.equal(next, count);
  }
});
