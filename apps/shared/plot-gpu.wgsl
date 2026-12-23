struct Mark {
  xyuv: vec4f,
  size: f32,
  color: u32,
  key: u32,
  kind: u32,
}
struct View {
  extent: vec2f,
  pixel: f32,
  count: u32,
  selection: u32,
  fade: f32,
  scatter: u32,
}
@group(0) @binding(0) var<storage, read> marks: array<Mark>;
@group(0) @binding(1) var<storage, read> flags: array<u32>;
@group(0) @binding(2) var<uniform> view: View;

struct Quad {
  @builtin(position) pos: vec4f,
  @location(0) local: vec2f,
  @location(1) @interpolate(flat) radius: vec2f,
  @location(2) @interpolate(flat) color: vec4f,
  @location(3) @interpolate(flat) kind: u32,
}

@vertex fn vertex(@builtin(vertex_index) corner:u32, @builtin(instance_index) index:u32) -> Quad {
  // The second range overlays only selected records. A selected point
  // behind another point in a dense cloud is always visible.
  let overlay = index >= view.count;
  let mark = marks[select(index, index-view.count, overlay)];
  let hits = flags[mark.key];
  if (overlay && (hits == 0u || (mark.kind == 7u && hits == 2u))) {
    return Quad(vec4f(-3.,-3.,0.,1.),vec2f(0.),vec2f(1.),vec4f(0.),0u);
  }
  let signXY = vec2f(f32((corner << 1u) & 2u), f32(corner & 2u))-1.;
  let xy = mark.xyuv.xy;
  var center = xy;
  var unit = vec2f(1.,0.);
  let preserve = view.scatter != 0u && (mark.kind == 6u || mark.kind == 3u);
  var halfSize = vec2f(mark.size + select(0., 1., overlay && !preserve));
  switch mark.kind {
    case 0u, 5u: { // Box body or histogram bin with bottom-aligned selected count
      var dims = mark.xyuv.zw;
      if (overlay) { dims.y *= f32(hits) / max(1., mark.size); }
      center += vec2f(dims.x*.5, mark.xyuv.w - dims.y*.5);
      halfSize = dims*.5;
    }
    case 1u, 8u: { // PCP, whiskers, or LOWESS
      let delta = mark.xyuv.zw - xy;
      let n = length(delta);
      unit = delta / max(.0001,n);
      center += delta*.5;
      halfSize = vec2f(n*.5,select(mark.size*.5,1.,overlay));
    }
    case 4u, 9u: { halfSize = vec2f(mark.size); }
    case 3u: { halfSize = vec2f(select(1.,1.5,overlay && !preserve)); }
    default: {}
  }
  let local = signXY * (halfSize + view.pixel);
  let p = center + unit*local.x + vec2f(-unit.y,unit.x)*local.y;
  var color = unpack4x8unorm(mark.color);
  if (mark.kind == 4u || mark.kind == 9u) {
    // Bubbles retain their category, area and fill opacity when brushed.
    if (!overlay && view.selection != 0u) { color.a *= view.fade; }
  } else if (mark.kind == 8u) {
    if (overlay) { color.a = 1.; }
    else if (view.selection != 0u) { color.a *= view.fade; }
  } else if (mark.kind == 5u) {
    // GeoDa's multicolor histogram shows the selected fraction in the
    // original bin color, dimming the remainder of each bar.
    if (!overlay && view.selection != 0u) { color.a *= view.fade; }
  } else if (mark.kind == 7u) {
    if (overlay || hits == 2u) {
      let rgb = u32(mark.xyuv.z);
      color = vec4f(f32(rgb >> 16u),f32((rgb >> 8u) & 255u),f32(rgb & 255u),select(255.,102.,hits == 2u)) / 255.;
    }
  } else if (preserve) {
    if (overlay) { color.a = 1.; }
    else if (view.selection != 0u) { color.a *= view.fade; }
  } else if (overlay) { color = vec4f(1.,104./255.,9./255.,1.); }
  else if (view.selection != 0u && mark.key != 0u) { color.a *= view.fade; }
  let pos = p/view.extent * vec2f(2.,-2.) + vec2f(-1.,1.);
  let kind = select(mark.kind,10u,mark.kind==4u && !overlay && view.selection!=0u);
  return Quad(vec4f(pos,0.,1.),local,halfSize,color,select(kind,2u,overlay && mark.kind==6u && !preserve));
}
@fragment fn fragment(q:Quad) -> @location(0) vec4f {
  let edge = abs(q.local)-q.radius;
  let outer = select(max(edge.x,edge.y),length(q.local)-q.radius.x,q.kind==2u || q.kind==10u || q.kind==9u || q.kind==4u || q.kind==6u || q.kind==7u);
  let d = select(outer,abs(outer+0.55)-0.55,q.kind==6u);
  // Keep a visible 1px outline even for fully transparent bubble fills.
  let outline = (q.kind==4u || q.kind==10u) && d > -1.;
  let opacity = select(q.color.a,select(view.fade,1.,q.kind==4u),outline);
  let alpha = opacity * (1.-smoothstep(-view.pixel*.6,view.pixel*.6,d));
  var rgb = select(q.color.rgb,q.color.rgb*.7,outline);
  if (q.kind == 7u) {
    let xy = q.local / max(q.radius,vec2f(.001));
    let normal = vec3f(xy,sqrt(max(0.,1.-dot(xy,xy))));
    let light = max(0.,dot(normal,normalize(vec3f(-.35,-.6,.75))));
    rgb = rgb * (.24 + .76*light) + vec3f(.14*pow(light,24.));
  }
  return vec4f(rgb*alpha,alpha);
}
