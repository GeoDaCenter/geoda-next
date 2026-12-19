// Positions are local to the plot. Derive every preview from the start
// position, so skipped pointer events never change the size of the brush.
export function bounds(a, b) {
  return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
}
export const inside = (box, [x, y]) => !!box && x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3];

export function arm(e, p, prior) {
  const moving = inside(prior, p);
  const mode = moving
    ? 'replace'
    : e.altKey
    ? 'subtract'
    : e.metaKey || e.ctrlKey
    ? 'toggle'
    : e.shiftKey
    ? 'add'
    : 'replace';
  return { id: e.pointerId, anchor: p, prior, moving, mode, moved: false };
}

export function advance(g, p) {
  const [x, y] = g.anchor,
    dx = p[0] - x,
    dy = p[1] - y;
  if (g.moving) {
    const [a, b, c, d] = g.prior;
    g.moved ||= Math.abs(dx) + Math.abs(dy) > 2;
    return [a + dx, b + dy, c + dx, d + dy];
  }
  g.moved ||= Math.abs(dx) + Math.abs(dy) > 2;
  return bounds(g.anchor, p);
}
