import test from 'node:test';
import assert from 'node:assert/strict';
import { arm, advance, inside } from '../../apps/shared/rectangle.mjs';

test('Reverse drawing, threshold and stable movement from an off-center anchor', () => {
  const g = arm({ pointerId: 7, shiftKey: true }, [250, 200]);
  assert.equal(g.mode, 'add');
  advance(g, [249, 199]);
  assert.equal(g.moved, false);
  const box = advance(g, [0, 10]);
  assert.deepEqual(box, [0, 10, 250, 200]);
  assert.equal(g.moved, true);
  assert(inside(box, [250, 200]));
  const h = arm({ pointerId: 9, shiftKey: true }, [20, 30], box);
  assert.equal(h.mode, 'replace');
  for (let i = 0; i < 200; i++) advance(h, [i / 10, 30 - i / 100]);
  assert.deepEqual(advance(h, [10, 60]), [-10, 40, 240, 230]);
  assert.deepEqual(advance(h, [20, 30]), box);
  assert.deepEqual(box, [0, 10, 250, 200]);
});

test('Outside drag replaces the box, preserves selection modifier and can return to anchor', () => {
  for (const [keys, mode] of [
    [{}, 'replace'],
    [{ altKey: true }, 'subtract'],
    [{ ctrlKey: true }, 'toggle'],
    [{ metaKey: true }, 'toggle'],
  ]) {
    const g = arm(keys, [40, 90], [3, 7, 40, 80]);
    assert(!g.moving);
    assert.equal(g.mode, mode);
    assert.deepEqual(advance(g, [10, 30]), [10, 30, 40, 90]);
    assert.deepEqual(advance(g, [40, 90]), [40, 90, 40, 90]);
    assert(g.moved);
  }
});
