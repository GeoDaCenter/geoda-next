export type TreeNode = {
  x: number; y: number; label: number|null;
  start: number; end: number; first: number; after: number;
};

// Collapse the earliest merges into at most 160 displayed leaves. The row
// ranges still address the full tree, including degenerate chains of joins.
export function wardTree({ n, merges, labels, linear=false }: {
  n: number; merges: number[][]; labels: number[]; linear?: boolean;
}) {
  if(n<2||merges.length!==n-1||labels.length!==n)throw Error('Invalid dendrogram dimensions.');
  function merge(id: number): [number,number,number] {
    const row=merges[id-n];
    if(!row||row.length<3)throw Error('Missing merge.');
    const [a,b,cost]=row;
    if(a===undefined||b===undefined||cost===undefined||a<0||b<0||a>=id||b>=id)
      throw Error('Invalid merge.');
    return [a,b,cost];
  }
  const leaves = Math.min(n, 160);
  const cutoff = 2 * n - leaves;
  const root = 2 * n - 2;
  const nodes = new Map<number,TreeNode>();
  const order: number[] = [];
  const bucket = new Uint8Array(n);
  const pending = [root];
  while (pending.length) {
    const id = pending.pop()!;
    if (id >= cutoff) {
      const [a, b] = merge(id);
      pending.push(b, a);
      continue;
    }
    // This subtree is drawn as one leaf, regardless of its height.
    const column = nodes.size;
    const start = order.length;
    const stack = [id];
    while (stack.length) {
      const child = stack.pop()!;
      if (child < n) {
        order.push(child);
        bucket[child] = column;
      } else {
        const [a, b] = merge(child);
        stack.push(b, a);
      }
    }
    nodes.set(id, {
      x: 8 + (484 * column) / (leaves - 1),
      y: 172,
      label: labels[order[start]!]!,
      start,
      end: order.length,
      first: column,
      after: column + 1,
    });
  }
  const maximum = merge(root)[2] || 1;
  const edges = [];
  for (let id = cutoff; id <= root; id++) {
    const [a, b, cost] = merge(id);
    const left = nodes.get(a),
      right = nodes.get(b);
    if(!left||!right)throw Error('Missing dendrogram branch.');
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
