// The Worker emits sorted, unique source slots. All point views share one
// stable partition. The high bit tags selected instances, which draw last.
// Polygons also need a direct slot lookup, stored after the instance order.
export function linkedViews(scene, windows = []) {
  const { rows, rowCount: n } = scene;
  if (n >= 0x40000000) throw Error('Too many source slots for linked views.');
  const order = new Uint32Array(scene.polygons.length ? n * 2 : n);
  const histograms = [];
  for (const target of windows) {
    const view = target.view;
    if (!view || view[0] !== 2) continue;
    const [, a, b] = view;
    const bins = new Uint8Array(n);
    const total = new Uint32Array(8);
    for (let i = 0; i < n; i++) {
      const value = Math.fround(rows[4 * i + a] + rows[4 * i + b]) / 2;
      if (!(value >= 0 && value <= 1)) throw Error('Expected normalized histogram coordinates.');
      bins[i] = Math.min(7, Math.floor(value * 8));
      total[bins[i]]++;
    }
    target.histogram = { bins, total, selected: new Uint32Array(8) };
    histograms.push(target.histogram);
  }
  const flags = scene.polygons.length ? order.subarray(n) : new Uint8Array(n);
  const previous = histograms.length || windows.length ? new Uint8Array(n) : null;
  function update(selected, neighbors) {
    flags.fill(0);
    for (let i = 0; i < selected.length; i++) flags[selected[i]] = 1;
    const split = n - selected.length;
    let count = 0;
    for (let i = 0; i < n; i++) {
      // Branchless choice of the next free slot in either partition.
      const chosen = flags[i];
      const left = i - count;
      const right = split + count;
      order[left + chosen * (right - left)] = i | (chosen << 31);
      count += chosen;
      if (previous && previous[i] !== chosen) {
        const delta = chosen - previous[i];
        previous[i] = chosen;
        for (let j = 0; j < histograms.length; j++) {
          const hist = histograms[j];
          hist.selected[hist.bins[i]] += delta;
        }
      }
    }
    if (count !== selected.length) throw Error('Expected unique in-range selection slots.');
    // Only mark neighbors after selection and histogram updates. The map
    // reads a second flag from polygon slots and bit 30 on point instances.
    if (neighbors?.length) {
      for (const slot of neighbors) {
        if (flags[slot] !== 0) throw Error('Neighbors must be distinct unselected source slots.');
        flags[slot] = 2;
      }
      for (let j = 0; j < split; j++) {
        if (flags[order[j]] === 2) order[j] |= 0x40000000;
      }
    }
  }
  // Opaque detached views keep the unselected layer on-device. The Worker
  // already sends the selected suffix in stable source order. Avoid building
  // a 100k-entry partition when the only CPU consumers are histogram deltas.
  function highlights(selected) {
    flags.fill(0);
    let last = -1;
    for (let j = 0; j < selected.length; j++) {
      const slot = selected[j];
      if (!(slot > last && slot < n)) throw Error('Expected sorted selection slots.');
      flags[slot] = 1;
      order[j] = slot | 0x80000000;
      last = slot;
    }
    if (!previous) return;
    const min = [Infinity, Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = 0; i < n; i++) {
      if (flags[i] === previous[i]) continue;
      for (let k = 0; k < 4; k++) {
        const value = rows[4*i+k];
        min[k] = Math.min(min[k], value);
        max[k] = Math.max(max[k], value);
      }
      const delta = flags[i] - previous[i];
      previous[i] = flags[i];
      for (let j = 0; j < histograms.length; j++) {
        const hist = histograms[j];
        hist.selected[hist.bins[i]] += delta;
      }
    }
    return { min, max };
  }
  return { order, update, highlights, histograms };
}

// Every changed glyph lies within the projected bounds plus its radius.
// Outside that region the source order, opacity and color are unchanged.
export function damageRect({ min, max }, axes, camera, rect, dpr) {
  const pad = 3 * dpr + 2;
  const out = [];
  for (let j = 0; j < 2; j++) {
    const a = axes[j], start = rect[j], span = rect[j+2];
    const project = t => start + span * (camera ? ((t - camera[j]) * camera[2] + 0.5) : t);
    const lo = Math.max(start, 2 * Math.floor((project(min[a])-pad) / 2));
    const hi = Math.min(start+span, 2 * Math.ceil((project(max[a])+pad) / 2));
    if (hi <= lo) return null;
    out[j] = lo;
    out[j+2] = hi-lo;
  }
  return out;
}

// Surface identity is re-evaluated every frame, so a resize or a camera,
// axis or histogram change cannot accidentally reuse another view's pixels.
// Scene, selection, layers, DPR, format and device are shared within draw().
export function surfaceSources(windows) {
  const seen = new Map();
  return windows.map(({ canvas, rect, view }, i) => {
    const { x, y, width, height, kind } = rect;
    const key = [canvas.width, canvas.height, kind, x, y, width, height, ...(view ?? [])].join(',');
    if (!seen.has(key)) seen.set(key, i);
    return seen.get(key);
  });
}

// A uint16 index buffer can address 16,384 independent four-vertex marks.
// Keep the original strip's winding and diagonal, including its final quad.
export const QUADS = 65536 / 4;
export function writeQuadIndices(indices) {
  for (let i = 0; i < QUADS; i++) {
    const first = i * 4;
    const offset = i * 6;
    indices[offset] = first;
    indices[offset + 1] = indices[offset + 4] = first + 1;
    indices[offset + 2] = indices[offset + 3] = first + 2;
    indices[offset + 5] = first + 3;
  }
}

export function drawPointBatches(pass, count) {
  const batches = Math.floor(count / QUADS);
  const tail = count % QUADS;
  if (batches) pass.drawIndexed(QUADS * 6, batches);
  if (tail) pass.drawIndexed(tail * 6, 1, 0, 0, batches);
}
