// The plot shader preserves parallel-coordinate line colors, uses the
// configured yellow highlight on spheres and paints other selections orange.
function selectionPixels(kind, frame) {
  if (kind === 'pcp') return frame.opaque;
  if (kind === '3d') return frame.yellow;
  return frame.orange;
}

module.exports = {selectionPixels};
