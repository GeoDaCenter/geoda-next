export type Scene={
  rows:number;
  points:{count:number;x:ArrayLike<number>;y:ArrayLike<number>;radius:ArrayLike<number>;slots:ArrayLike<number>};
  bars:{slots:number[];x:number;y:number;w:number;h:number;color?:string;preserveColor?:boolean}[];
  lines:{coords:number[][];i:number;color?:string}[];
  boxes:{center:number;width:number;top:number;bottom:number;lower:number;upper:number;median:number}[];
  curve:number[][];palette:string[];colors:ArrayLike<number>;
  sphere?:boolean;adjacent?:Iterable<number>;pcp?:boolean;bubble?:boolean;classicBox?:boolean;
  outlines?:boolean|undefined;highlight?:string;lineAlpha?:number;opacity?:number|undefined;hollow?:boolean;
};
// Packed layout mirrors Mark in plot-gpu.wgsl. Float coordinates are in CSS
// pixels, the same space used for axis labels and picking. Pointer motion
// changes the row mask, never these instance records.
export const stride = 32;
const rectangle = 0,
  segment = 1,
  disc = 2,
  square = 3,
  coloredBin = 5,
  ring = 6,
  sphere = 7;

function rgba(hex:string, alpha = 1) {
  const rgb = parseInt(hex.slice(1), 16);
  return (rgb >> 16) | (rgb & 0xff00) | ((rgb & 255) << 16) | (Math.round(alpha * 255) << 24);
}
const blue = rgba('#2c74b0'),
  ink = rgba('#183e61'),
  fill = rgba('#d5eaf8'),
  teal = rgba('#007d75');

// Half lengths relative to the box body. Classic draws the median across
// the full plot width, caps across 2/3, and the body across 2/2.2.
export function boxSegments(width:number,classic=false){
  return classic?{cap:width*2.2/6,half:width*.55}:{cap:width/4,half:width/2};
}

export function describe(scene:Scene) {
  const { points, bars, lines, boxes, curve } = scene;
  const primitives = {
    dots: points.count,
    segments: lines.reduce((n, l) => n + l.coords.length - 1, 0),
    bars: bars.length,
    boxes: boxes.length,
    curve: Math.max(0, curve.length - 1),
  };
  const count =
    primitives.dots + primitives.segments + primitives.bars + primitives.boxes * 9 + primitives.curve;
  return { primitives, count, bytes: Math.max(1, count) * stride };
}

// Zero denotes static, non-selectable geometry. Rows occupy [1, n], followed
// by a counter for each bar. A matrix reuses each slot across all its cells.
export function selection(scene:Scene, selected:readonly number[]|Uint32Array, mask:Uint32Array) {
  if (mask.length !== 1 + scene.rows + scene.bars.length) throw Error('Incorrect plot mask size');
  mask.fill(0);
  // 3D neighbors are drawn in the base pass at 40% opacity. A selected
  // slot takes precedence and is the only kind of point drawn twice.
  if(scene.sphere&&scene.adjacent)for(const i of scene.adjacent)mask[i+1]=2;
  for (const i of selected) {
    if (!Number.isInteger(i) || i < 0 || i >= scene.rows) throw Error('Stale plot row');
    mask[i + 1] = 1;
  }
  if (selected.length) {
    for (let j = 0; j < scene.bars.length; j++) {
      let count = 0;
      for (const i of scene.bars[j]!.slots) count += mask[i + 1]!;
      mask[1 + scene.rows + j] = count;
    }
  }
}

// Write directly into the mapped upload buffer, including all scatter
// matrix cells. No intermediate JS object or draw call per observation.
export function pack(scene:Scene, buffer:ArrayBuffer) {
  const { points, bars, lines, boxes, curve } = scene;
  const floats = new Float32Array(buffer),
    words = new Uint32Array(buffer);
  let offset = 0;
  function emit(x:number, y:number, u:number, v:number, size:number, color:number, key:number, kind:number) {
    floats[offset] = x;
    floats[offset + 1] = y;
    floats[offset + 2] = u;
    floats[offset + 3] = v;
    floats[offset + 4] = size;
    words[offset + 5] = color;
    words[offset + 6] = key;
    words[offset + 7] = kind;
    offset += 8;
  }
  for (const b of boxes) {
    const { center: x, width: w, top: y, bottom: z, lower, upper, median } = b;
    const l = x - w / 2,
      r = x + w / 2;
    const {cap,half}=boxSegments(w,scene.classicBox);
    emit(x, upper, x, lower, 1, ink, 0, segment);
    for (const t of [upper, lower]) emit(x - cap, t, x + cap, t, 1.4, ink, 0, segment);
    const body=scene.classicBox?rgba('#801040'):fill;
    const edge=scene.classicBox?body:blue;
    emit(l, y, w, z - y, 0, body, 0, rectangle);
    for (const t of [y, z]) emit(l, t, r, t, 1.4, edge, 0, segment);
    for (const s of [l, r]) emit(s, y, s, z, 1.4, edge, 0, segment);
    emit(x-half, median, x+half, median, 2.5, scene.classicBox?rgba('#ff9f21'):ink, 0, segment);
  }
  for (const [j, b] of bars.entries())
    emit(b.x, b.y, b.w, b.h, b.slots.length, b.color ? rgba(b.color) : blue, scene.rows + 1 + j, b.preserveColor ? coloredBin : rectangle);
  function polyline(coords:number[][], width:number, color:number, key:number) {
    for (let j = 1; j < coords.length; j++) {
      const a = coords[j - 1]!,
        b = coords[j]!;
      emit(a[0]!, a[1]!, b[0]!, b[1]!, width, color, key, scene.pcp&&key?8:segment);
    }
  }
  const wire = rgba('#2c74b0', scene.lineAlpha);
  for (const l of lines) polyline(l.coords, 1.15, l.color ? rgba(l.color, scene.lineAlpha) : wire, l.i + 1);
  polyline(curve, 2.7, teal, 0);
  const dense = !scene.bubble && points.count > 50000;
  const highlight=scene.sphere?parseInt((scene.highlight??'#ffec21').slice(1),16):0;
  const colors = scene.palette.map((c) => rgba(c, dense ? 1 : (scene.opacity ?? 0.72)));
  for (let j = 0; j < points.count; j++)
    emit(
      points.x[j]!,
      points.y[j]!,
      highlight,
      0,
      dense ? 1 : points.radius[j]!,
      colors[scene.colors[j]!]!,
      points.slots[j]! + 1,
      scene.sphere ? sphere : scene.bubble ? (scene.outlines===false?9:4) : dense ? square : scene.hollow ? ring : disc
    );
  if (Math.max(stride, offset * 4) !== buffer.byteLength) throw Error('Incorrect plot geometry size');
}
