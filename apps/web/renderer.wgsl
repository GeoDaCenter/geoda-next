struct View {
  origin: vec2f, size: vec2f,
  canvas: vec2f, dpi: f32, kind: f32,
  hasSelection: f32, polygons: f32, maxCount: f32, opacity: f32,
  counts: array<vec4f, 4>,
  center: vec2f, zoom: f32, moran: f32,
  axes: vec2f, offset: f32, dark: f32,
}
@group(0) @binding(0) var<storage, read> rows: array<vec4f>;
@group(0) @binding(1) var<storage, read> colors: array<u32>;
@group(0) @binding(2) var<storage, read> order: array<u32>;
@group(0) @binding(3) var<uniform> v: View;
@group(0) @binding(4) var slots: texture_2d<u32>;
@group(0) @binding(5) var below: texture_2d<f32>;
@group(0) @binding(6) var above: texture_2d<f32>;

const orange = vec3f(255., 99., 19.) / 255.;
fn is_map() -> bool {return v.kind == 0. || v.kind == 4. || v.kind == 5.;}
fn selection_alpha(chosen:bool, neighbor:bool) -> f32 {
  if (v.hasSelection == 0. || neighbor) { return 1.; }
  if (v.kind != 0.) { return select(.28, 1., chosen); }
  return select(v.counts[0].y, v.counts[0].x, chosen);
}
fn class_edge(slot:u32)->vec4f {
  let n=arrayLength(&rows);
  if(v.kind==0. && arrayLength(&colors)>n){return unpack4x8unorm(colors[n+slot]);}
  return vec4f(0.);
}
fn tint(slot: u32, chosen: bool) -> vec3f {
  if (chosen && !is_map()) { return orange; }
  let color = unpack4x8unorm(colors[slot]).rgb;
  if (is_map()) { return color; }
  return mix(color, vec3f(1.), select(0., .68, v.hasSelection > 0.));
}
fn feature(p: vec2i) -> u32 {
  return textureLoad(slots, clamp(p, vec2i(0), vec2i(textureDimensions(slots)) - 1), 0).r;
}
@vertex fn whole(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32((i << 1u) & 2u)*2.-1., f32(i & 2u)*2.-1., 0., 1.);
}
@fragment fn backdrop(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let p = pos.xy - v.origin;
  let q = p / v.size;
  let night = v.dark > 0.;
  var c = select(vec3f(1.), vec3f(20.,29.,39.) / 255., night);
  if (is_map()) {
    let pixel = vec2i(p);
    let base = textureLoad(below, min(pixel, vec2i(textureDimensions(below)) - 1), 0).rgb;
    c = base;
    if (v.polygons > 0. && (v.opacity > 0. || v.polygons == 2.)) {
      let id = feature(pixel);
      if (id > 0u) {
        let flag = order[arrayLength(&rows) + id - 1u];
        c = unpack4x8unorm(colors[id - 1u]).rgb;
        var ink = select(vec4f(1.,1.,1.,.76), v.counts[3], v.kind == 0.);
        let edge=class_edge(id-1u);
        if(edge.a>0.){ink=edge;}
        if(v.kind == 0. && flag == 2u) {
          c = unpack4x8unorm(u32(v.counts[2].x)).rgb;
          ink = vec4f(unpack4x8unorm(u32(v.counts[2].y)).rgb, 1.);
        }
        let adjacent = vec4u(feature(pixel + vec2i(1,0)),feature(pixel - vec2i(1,0)),
            feature(pixel + vec2i(0,1)),feature(pixel - vec2i(0,1)));
        // A multilayer map can have transparent fills with visible outlines.
        let opacity = select(v.opacity, 1., v.polygons == 2.);
        if (v.polygons == 2.) { c = mix(base, c, v.opacity); }
        if (select(any(adjacent != vec4u(id)),any(adjacent == vec4u(0u)),ink.a < 0.)) {
          c = mix(c, ink.rgb, abs(ink.a));
        }
        c = mix(base, c, opacity * selection_alpha(flag == 1u, v.kind == 0. && flag == 2u));
      }
    }
  } else {
    let grid = abs(fract(q * 4. + .5) - .5) * v.size * .25;
    if (min(grid.x, grid.y) < .4 * v.dpi) { c = select(vec3f(.88,.91,.94), vec3f(.20,.28,.35), night); }
    if (v.kind == 3.) {
      // Both axes use the same symmetric range. Screen Y increases downwards.
      let axes = abs(q - vec2f(.5)) * v.size;
      if (min(axes.x, axes.y) < .65*v.dpi) { c = select(vec3f(.42,.49,.55), vec3f(.72,.81,.88), night); }
      let slope = v.moran * v.size.y / v.size.x;
      let dy = (q.y - .5 + (q.x - .5)*v.moran) * v.size.y;
      if (abs(dy) < .95*v.dpi*sqrt(1.+slope*slope)) { c = select(vec3f(.09,.34,.50), vec3f(.88,.56,.85), night); }
    }
    if (v.kind == 2. && fract(q.x * 8.) > .035) {
      let bin = min(u32(q.x * 8.), 7u);
      let y = (1. - q.y) * v.maxCount;
      let chosen = v.counts[2u + bin / 4u][bin % 4u];
      if (y < v.counts[bin / 4u][bin % 4u]) { c = vec3f(.16, .43, .65); }
      if (chosen > 0. && (y < chosen || v.size.y - p.y < 2.)) { c = orange; }
    }
  }
  return vec4f(c, 1.);
}

@fragment fn foreground(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let pixel = vec2i(pos.xy - v.origin);
  let layer = textureLoad(above, pixel, 0);
  // Keep an opaque result layer from obscuring the active selection.
  if (v.hasSelection > 0. && v.opacity > 0.) {
    if (v.polygons == 0.) { return layer * .08; }
    let id = feature(pixel);
    if (id > 0u && order[arrayLength(&rows) + id - 1u] != 0u) { return vec4f(0.); }
  }
  return layer;
}

struct Dot {
  @builtin(position) pos: vec4f,
  @location(0) uv: vec2f,
  @location(1) @interpolate(flat) color: vec4f,
  @location(2) @interpolate(flat) edge: vec4f
}
override quads: u32;
override pointLayer: u32 = 0u;
@vertex fn point(@builtin(instance_index) batch: u32, @builtin(vertex_index) vertex: u32) -> Dot {
  let k = batch * quads + (vertex >> 2u);
  let i = vertex & 3u;
  let n = arrayLength(&rows);
  var instance = k;
  if (pointLayer == 0u) { instance = order[k]; }
  if (pointLayer == 2u) { instance = order[u32(v.offset) + k]; }
  let slot = instance & 0x3fffffffu;
  let row = rows[slot];
  let xy = vec2f(row[u32(v.axes.x)], row[u32(v.axes.y)]);
  let chosen = (instance >> 31u) != 0u;
  let show = all(xy >= vec2f(0.));
  let uv = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) - 1.;
  let radius = (select(1.65, 4., n < 1000u) + select(0., 1.25, chosen && !is_map())) * v.dpi;
  let projected = select(xy, (xy - v.center) * v.zoom * v.counts[2].zw + vec2f(.5), is_map());
  let p = v.origin + projected * v.size + uv * radius;
  let pos = p / v.canvas * vec2f(2., -2.) + vec2f(-1., 1.);
  var color=tint(slot, chosen);
  if(v.kind == 0. && (instance & 0x40000000u) != 0u){
    color=unpack4x8unorm(u32(v.counts[2].x)).rgb;
  }
  let neighbor=v.kind == 0. && (instance & 0x40000000u) != 0u;
  let alpha=select(1.,selection_alpha(chosen,neighbor),is_map());
  var edge=class_edge(slot);
  if(v.kind==0. && edge.a==0. && v.counts[0].z>0.){
    edge=unpack4x8unorm((u32(v.counts[0].z)-1u)|0xff000000u);
  }
  return Dot(vec4f(select(vec2f(-3.), pos, show), 0., 1.), uv, vec4f(color, alpha),select(edge,vec4f(0.),neighbor));
}
@fragment fn dot(p: Dot) -> @location(0) vec4f {
  let r = length(p.uv);
  let alpha = 1. - smoothstep(1. - max(.01, fwidth(r)), 1., r);
  let color=mix(p.color.rgb,p.edge.rgb,p.edge.a*smoothstep(.55,.85,r));
  return vec4f(color * alpha, alpha) * (v.opacity * p.color.a);
}

fn association_pixels(p:vec2f) -> vec2f {return v.origin + ((p-v.center)*v.zoom*v.counts[2].zw+vec2f(.5))*v.size;}
fn association_surface() -> vec2f {return v.canvas;}
