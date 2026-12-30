
// Vol. 1 §3.8. Each instance spans a line segment with rounded caps.
// Coincident endpoints render an associated point with the same shader.
struct AssociationGlyph {
  @builtin(position) pos: vec4f,
  @location(0) local: vec2f,
  @location(1) @interpolate(flat) extent: vec2f,
  @location(2) @interpolate(flat) rgb: vec3f,
}

@vertex fn association_vertex(
    @builtin(vertex_index) i: u32,
    @location(0) endpoints: vec4f,
    @location(1) style: vec4f) -> AssociationGlyph {
  let a = association_pixels(endpoints.xy);
  let b = association_pixels(endpoints.zw);
  let len = length(b-a);
  let along = select(vec2f(1.,0.),(b-a)/max(.0001,len),len>.0001);
  let normal = vec2f(-along.y,along.x);
  let radius = style.w*v.dpi;
  let half = radius+1.;
  let x = select(-half,len+half,(i&1u)==1u);
  let y = select(-half,half,i>=2u);
  let p = a + x*along + y*normal;
  let clip = p/association_surface()*vec2f(2.,-2.)+vec2f(-1.,1.);
  return AssociationGlyph(vec4f(clip,0.,1.),vec2f(x,y),vec2f(len,radius),style.xyz);
}

@fragment fn association_fragment(glyph: AssociationGlyph) -> @location(0) vec4f {
  let edge = vec2f(clamp(glyph.local.x,0.,glyph.extent.x),0.);
  let alpha = clamp(glyph.extent.y+.5-length(glyph.local-edge),0.,1.);
  return vec4f(glyph.rgb*alpha,alpha);
}
