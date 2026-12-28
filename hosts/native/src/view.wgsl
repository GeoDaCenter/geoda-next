struct View {
 size:vec2f, origin:vec2f, scale:vec2f, dpi:f32, kind:f32,
 rect:vec4f, hasSelection:f32, polygons:f32, maxCount:f32, opacity:f32,
 counts:array<vec4f,4>
}
@group(0) @binding(0) var<storage,read> rows:array<vec4f>;
@group(0) @binding(1) var<storage,read> mask:array<u32>;
@group(0) @binding(2) var<uniform> v:View;
@group(0) @binding(3) var bg:texture_2d<f32>;
@group(0) @binding(4) var slots:texture_2d<u32>;
@group(0) @binding(5) var upper:texture_2d<f32>;
@group(0) @binding(6) var<storage,read> palette:array<vec2u>;
fn isMap()->bool { return v.kind==0. || v.kind>=4.; }
fn selection_alpha(selected:bool,neighbor:bool)->f32 {
 if(v.hasSelection==0. || neighbor){return 1.;}
 if(v.kind!=0.){return select(.28,1.,selected);}
 return select(v.counts[2].w,v.counts[2].z,selected);
}
fn in_map_controls(pos:vec2f)->bool {
 let p=pos/v.dpi-v.counts[1].xy;
 let footer=pos.y/v.dpi >= v.size.y-v.counts[0].w;
 return v.kind==0. && (footer || (all(p>=vec2f(0.)) && all(p<v.counts[1].zw)));
}
@fragment fn over(@builtin(position) pos:vec4f)->@location(0) vec4f {
 let pixel=vec2i(pos.xy);
 let layer=textureLoad(upper,pixel,0);
 if(in_map_controls(pos.xy)){return layer;}
 // A selection on a visible lower layer must survive an opaque query overlay.
 if(v.hasSelection>0. && v.opacity>0.){
   if(v.polygons==0.){return layer*.08;}
   let id=feature(pixel);
   if(id>0u && (mask[id-1u]>>24u)!=0u){return vec4f(0.);}
 }
 return layer;
}
fn feature(p:vec2i)->u32 {
 let rgb=textureLoad(slots,clamp(p,vec2i(0),vec2i(textureDimensions(slots))-1),0).rgb;
 return rgb.r + rgb.g*256u + rgb.b*65536u;
}
fn class_edge(slot:u32)->vec4f {
 if(v.kind==0. && v.counts[0].x>0.){
   return unpack4x8unorm(mask[arrayLength(&mask)-arrayLength(&rows)+slot]);
 }
 return vec4f(0.);
}
fn tint(id:u32,selected:bool)->vec3f {
 if(selected && !isMap()){return vec3f(1.,.39,.075);}
 if(v.kind>=3.){
   let pair=palette[id];
   return unpack4x8unorm(select(pair.x,pair.y,v.kind==5.)).rgb;
 }
 return unpack4x8unorm(mask[id]).rgb;
}
@vertex fn whole(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
 return vec4f(f32((i<<1u)&2u)*2.-1., f32(i&2u)*2.-1.,0.,1.);
}
@fragment fn backdrop(@builtin(position) pos:vec4f)->@location(0) vec4f {
 var c=textureLoad(bg,vec2i(pos.xy),0).rgb;
 let p=pos.xy/v.dpi;
 if(isMap() && v.polygons>0. && (v.opacity>0. || v.polygons==2.)){
   let pixel=vec2i(pos.xy);
   let id=feature(pixel);
   if(id>0u){
     let flag=mask[id-1u]>>24u;
     let selected=flag==1u;
     let neighbor=v.kind==0. && flag==2u;
     var color=tint(id-1u,false);
     if(neighbor){color=unpack4x8unorm(u32(v.counts[2].x)).rgb;}
     let opacity=select(v.opacity,1.,v.polygons==2.);
     var fill=select(color,mix(c,color,v.opacity),v.polygons==2.);
     var outline=select(vec4f(.97,.98,1.,.8),v.counts[3],v.kind==0.);
     let edge=class_edge(id-1u);
     if(edge.a>0.){outline=edge;}
     if(neighbor){outline=vec4f(unpack4x8unorm(u32(v.counts[2].y)).rgb,1.);}
     let adjacent=vec4u(feature(pixel+vec2i(1,0)),feature(pixel+vec2i(0,1)),
         feature(pixel-vec2i(1,0)),feature(pixel-vec2i(0,1)));
     if(select(any(adjacent!=vec4u(id)),any(adjacent==vec4u(0u)),outline.a<0.)){
       fill=mix(fill,outline.rgb,abs(outline.a));
     }
     // Preserve the complete thematic symbol, including missing data and outlines.
     c=mix(c,fill,opacity*selection_alpha(selected,neighbor));
   }
 }
 if(v.kind==2.){
 let q=(p-v.origin)/v.scale;
 if(all(q>=vec2f(0.))&&all(q<vec2f(1.))&&fract(q.x*8.)>0.035){
 let i=u32(q.x*8.);
 let y=(1.-q.y)*v.maxCount;
 if(y<v.counts[i/4u][i%4u]){c=vec3f(.16,.43,.65);}
 // Keep a two-device-pixel baseline marker for subpixel selections.
 let selected=v.counts[2u+i/4u][i%4u];
 if(selected>0. && (y<selected || (1.-q.y)*v.scale.y*v.dpi<2.)){
   c=vec3f(1.,.39,.075);
 }
 }}
 return vec4f(c,1.);
}
@fragment fn brush(@builtin(position) pos:vec4f)->@location(0) vec4f{
 let p=pos.xy/v.dpi;
 if(in_map_controls(pos.xy)){return vec4f(0.);}
 let shape=select(v.counts[0].z,0.,v.kind==2.);
 let ink=select(vec3f(.03,.38,.78),vec3f(.08),isMap());
 let wash=select(.06,0.,isMap());
 if(shape==1.){
   let edge=distance(v.rect.xy,v.rect.zw)-distance(p,v.rect.xy);
   let a=select(0.,select(wash,.94,edge<1.4),edge>=-.5);
   return vec4f(ink*a,a);
 }
 if(shape==2.){
   let segment=v.rect.zw-v.rect.xy;
   let delta=p-v.rect.xy;
   let len2=max(.000001,segment.x*segment.x+segment.y*segment.y);
   let t=clamp((delta.x*segment.x+delta.y*segment.y)/len2,0.,1.);
   let a=.94*(1.-smoothstep(.6,1.6,length(delta-t*segment)));
   return vec4f(ink*a,a);
 }
 let d=min(p-v.rect.xy,v.rect.zw-p);
 // Leave the interior transparent so a brush cannot alter a map class.
 let a=select(0.,select(wash,.94,min(d.x,d.y)<select(1.4,.6,isMap())),all(d>=vec2f(-.5)));
 return vec4f(ink*a,a);
}
struct Dot { @builtin(position) pos:vec4f,@location(0) uv:vec2f,@location(1) tint:vec4f,@location(2) @interpolate(flat) edge:vec4f }
@vertex fn point(@builtin(instance_index) k:u32,@builtin(vertex_index) j:u32)->Dot {
 return vertex(k,j);
}
// All four corners have the same tint. Interpolate only the UVs.
struct SolidDot { @builtin(position) pos:vec4f,@location(0) uv:vec2f,@location(1) @interpolate(flat) tint:vec4f,@location(2) @interpolate(flat) edge:vec4f }
@vertex fn batched(@builtin(instance_index) batch:u32,@builtin(vertex_index) j:u32)->SolidDot {
 return batched_at(batch*16384u+(j>>2u),j&3u);
}
fn batched_at(k:u32,j:u32)->SolidDot {
 let d=vertex(k,j);
 return SolidDot(d.pos,d.uv,d.tint,d.edge);
}
@fragment fn solid_dot(input:SolidDot)->@location(0) vec4f {
 return shade(Dot(input.pos,input.uv,input.tint,input.edge));
}
// Only the selected suffix of a dense map or scatter plot. Keep exactly
// the same projection, point radius, alpha and source order as vertex().
@vertex fn highlight(@builtin(instance_index) batch:u32,@builtin(vertex_index) j:u32)->SolidDot {
 return batched_at(u32(v.maxCount)+batch*16384u+(j>>2u),j&3u);
}
// Write stencil only. The highlight quad is larger than the unselected
// mark, and the extra half pixel protects its antialiased boundary.
@vertex fn changed(@builtin(vertex_index) j:u32)->@builtin(position) vec4f {
 let id=mask[2u*arrayLength(&rows)+(j>>2u)];
 let row=rows[id];
 var xy=row.xy;
 if(v.kind==1.){xy=vec2f(row[u32(v.counts[0].x)],row[u32(v.counts[0].y)]);}
 let uv=vec2f(f32((j<<1u)&2u),f32(j&2u))-1.;
 let p=v.origin+xy*v.scale;
 let pos=(p+uv*(3.+.5/v.dpi))/v.size*vec2f(2.,-2.)+vec2f(-1.,1.);
 return vec4f(pos,0.,1.);
}
@fragment fn mark()->@location(0) vec4f {return vec4f(0.);}
fn vertex(k:u32,j:u32)->Dot{
 let id=select(k,mask[arrayLength(&rows)+k],v.hasSelection>0.);
 let flag=mask[id]>>24u;
 let selected=flag==1u;
 let neighbor=v.kind==0. && flag==2u;
 let row=rows[id];
 let uv=vec2f(f32((j<<1u)&2u),f32(j&2u))-1.;
 var xy=select(row.zw,row.xy,isMap());
 if (v.kind==1.) {xy=vec2f(row[u32(v.counts[0].x)],row[u32(v.counts[0].y)]);}
 let p=v.origin+xy*v.scale;
 let pos=(p+uv*(select(1.65,4.,arrayLength(&rows)<1000u)+select(0.,1.25,selected && !isMap())))/v.size*vec2f(2.,-2.)+vec2f(-1.,1.);
 let show=all(xy>=vec2f(0.));
 var color=tint(id,selected);
 if(neighbor){color=unpack4x8unorm(u32(v.counts[2].x)).rgb;}
 var alpha=select(.94,.18,v.hasSelection>0. && !selected);
 if(isMap()){alpha=.94*selection_alpha(selected,neighbor);}
  var edge=class_edge(id);
  if(v.kind==0. && edge.a==0. && v.counts[0].y>0.){
    edge=unpack4x8unorm((u32(v.counts[0].y)-1u)|0xff000000u);
  }
 return Dot(vec4f(select(vec2f(-3.),pos,show),0.,1.),uv,vec4f(color,v.opacity*alpha),select(edge,vec4f(0.),neighbor));
}
@fragment fn dot(input:Dot)->@location(0) vec4f{ return shade(input); }
fn shade(input:Dot)->vec4f{
 let d=length(input.uv);
 let a=input.tint.a*(1.-smoothstep(1.-max(.01,fwidth(d)),1.,d));
 let color=mix(input.tint.rgb,input.edge.rgb,input.edge.a*smoothstep(.55,.85,d));
 return vec4f(color*a,a);
}

fn association_pixels(p:vec2f) -> vec2f {return (v.origin + p*v.scale)*v.dpi;}
fn association_surface() -> vec2f {return v.size*v.dpi;}
