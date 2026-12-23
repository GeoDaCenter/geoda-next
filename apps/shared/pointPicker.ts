type Point = readonly [number, number];

// The projected points stay fixed while panning or zooming. Search only
// the small range around the cursor, then restore source order for display.
export function pointPicker(locations: readonly Point[]) {
  const sorted = locations.map(([x,y],slot) => ({x,y,slot})).sort((a,b) => a.x-b.x);
  return ([x,y]: Point, scale: number, hover = false): number[] => {
    const radius = (hover ? Math.sqrt(16.5) : 1) / scale;
    let lo = 0, hi = sorted.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (sorted[mid]!.x < x - radius) lo = mid + 1;
      else hi = mid;
    }
    const hits: number[] = [];
    for (let i = lo; i < sorted.length; i++) {
      const p = sorted[i]!;
      if (p.x > x + radius) break;
      const dx = p.x - x, dy = p.y - y;
      if (hover ? dx*dx + dy*dy <= radius*radius : Math.abs(dy) <= radius) hits.push(p.slot);
    }
    return hits.sort((a,b) => a-b);
  };
}
