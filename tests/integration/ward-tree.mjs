import { wardTree } from '../../apps/shared/ward-tree.mjs';
import assert from 'node:assert/strict';
for (const n of [2, 77, 160, 161, 100000]) {
  // Worst-case depth n-1. A recursive draw or traversal would overflow.
  const merges = Array.from({ length: n - 1 }, (_, i) => [i ? i + n - 1 : 0, i + 1, i]);
  const labels = Array.from({ length: n }, (_, i) => (i < n - 1 ? 1 : 2));
  const tree = wardTree({ n, merges, labels });
  assert.equal(tree.edges.length, Math.min(159, n - 1));
  assert.deepEqual(
    tree.order,
    Array.from({ length: n }, (_, i) => i)
  );
  assert.equal(tree.edges.at(-1).left.end, n - 1);
  assert.equal(tree.edges.at(-1).parent.label, null);
  assert.equal(tree.edges.at(-1).left.label, 1);
  assert.equal(tree.edges.at(-1).right.label, 2);
  assert.equal(tree.bucket[n - 1], tree.leaves - 1);
  assert.equal(tree.bucket[n - tree.leaves], 0);
}
console.log('PASS bounded dendrogram, 100,000 deep chain and row memberships');
