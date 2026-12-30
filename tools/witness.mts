type Point=[number,number];
type Geometry={type:'Polygon';coordinates:Point[][]}|{type:'MultiPolygon';coordinates:Point[][][]};

const project = ([x, y]:Point) => [(x * Math.PI) / 180, -Math.asinh(Math.tan((y * Math.PI) / 180))] as Point;

// Use a wide interior scanline interval in each department. None of the
// witnesses depends on the app's tessellation, picking or row order.
function witnesses(features:{geometry:Geometry}[]) {
  const shapes = features.map((f) =>
    (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map((poly) =>
      poly.map((r) => r.map(project))
    )
  );
  const pts = shapes.flat(3);
  const bounds = (i:0|1) => [Math.min(...pts.map((p) => p[i])), Math.max(...pts.map((p) => p[i]))] as const;
  const [x0, x1] = bounds(0),
    [y0, y1] = bounds(1);
  return shapes.map((parts) => {
    let best = 0,
      point:Point|undefined;
    for (const rings of parts) {
      const ys = rings[0]!.map((p) => p[1]);
      const lo = Math.min(...ys),
        hi = Math.max(...ys);
      for (let i = 1; i < 40; i++) {
        const y = lo + ((hi - lo) * i) / 40,
          xs:number[] = [];
        for (const r of rings)
          for (let j = 1; j < r.length; j++) {
            const [[a, b], [c, d]] = [r[j - 1]!, r[j]!];
            if (b > y !== d > y) xs.push(a + ((c - a) * (y - b)) / (d - b));
          }
        xs.sort((a, b) => a - b);
        for (let j = 1; j < xs.length; j += 2) {
          const score = Math.min((xs[j]! - xs[j - 1]!) / 2, y - lo, hi - y);
          if (score > best) {
            best = score;
            point = [((xs[j]! + xs[j - 1]!) / 2 - x0) / (x1 - x0), (y - y0) / (y1 - y0)];
          }
        }
      }
    }
    if (!point) throw Error('No interior witness');
    return point;
  });
}

export { witnesses };
