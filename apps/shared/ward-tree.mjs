// Collapse the earliest merges into at most 160 displayed leaves. The row
// ranges still address the full tree, including degenerate chains of joins.
export function wardTree({ n, merges, labels, linear=false }) {
  const leaves = Math.min(n, 160);
  const cutoff = 2 * n - leaves;
  const root = 2 * n - 2;
  const nodes = new Map();
  const order = [];
  const bucket = new Uint8Array(n);
  const pending = [root];
  while (pending.length) {
    const id = pending.pop();
    if (id >= cutoff) {
      const [a, b] = merges[id - n];
      pending.push(b, a);
      continue;
    }
    // This subtree is drawn as one leaf, regardless of its height.
    const column = nodes.size;
    const start = order.length;
    const stack = [id];
    while (stack.length) {
      const child = stack.pop();
      if (child < n) {
        order.push(child);
        bucket[child] = column;
      } else {
        const [a, b] = merges[child - n];
        stack.push(b, a);
      }
    }
    nodes.set(id, {
      x: 8 + (484 * column) / (leaves - 1),
      y: 172,
      label: labels[order[start]],
      start,
      end: order.length,
      first: column,
      after: column + 1,
    });
  }
  const maximum = merges.at(-1)[2] || 1;
  const edges = [];
  for (let id = cutoff; id <= root; id++) {
    const [a, b, cost] = merges[id - n];
    const left = nodes.get(a),
      right = nodes.get(b);
    const parent = {
      x: (left.x + right.x) / 2,
      y: 172 - 160 * (linear?cost / maximum:Math.sqrt(cost / maximum)),
      start: left.start,
      end: right.end,
      first: left.first,
      after: right.after,
      label: left.label === right.label ? left.label : null,
    };
    nodes.set(id, parent);
    edges.push({ left, right, parent });
  }
  return { order, edges, bucket, leaves };
}
