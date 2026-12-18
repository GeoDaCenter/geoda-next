struct View {
 size:vec2f, origin:vec2f, scale:vec2f, dpi:f32, kind:f32,
 rect:vec4f, hasSelection:f32, dragging:f32, maxCount:f32, padding:f32,
 counts:array<vec4f,4>
}
@group(0) @binding(0) var<storage,read> rows:array<vec4f>;
@group(0) @binding(1) var<storage,read> mask:array<u32>;
@group(0) @binding(2) var<uniform> v:View;
@group(0) @binding(3) var bg:texture_2d<f32>;
@vertex fn whole(@builtin(vertex_index) i:u32)->@builtin(position) vec4f {
 return vec4f(f32((i<<1u)&2u)*2.-1., f32(i&2u)*2.-1.,0.,1.);
}
@fragment fn backdrop(@builtin(position) pos:vec4f)->@location(0) vec4f {
 var c=textureLoad(bg,vec2i(pos.xy),0).rgb;
 let p=pos.xy/v.dpi;
 if(v.kind==2.){
 let q=(p-v.origin)/v.scale;
 if(all(q>=vec2f(0.))&&all(q<vec2f(1.))&&fract(q.x*8.)>0.035){
 let i=u32(q.x*8.);
 let y=(1.-q.y)*v.maxCount;
 if(y<v.counts[i/4u][i%4u]){c=vec3f(.16,.43,.65);}
 if(y<v.counts[2u+i/4u][i%4u]){c=vec3f(1.,.39,.075);}
 }}
 return vec4f(c,1.);
}
@fragment fn brush(@builtin(position) pos:vec4f)->@location(0) vec4f{
 let p=pos.xy/v.dpi;
 let d=min(p-v.rect.xy,v.rect.zw-p);
 let a=select(0.,select(.12,.94,min(d.x,d.y)<1.4),all(d>=vec2f(0.)));
 return vec4f(vec3f(.03,.38,.78)*a,a);
}
struct Dot { @builtin(position) pos:vec4f,@location(0) uv:vec2f,@location(1) tint:vec4f }
@vertex fn point(@builtin(instance_index) k:u32,@builtin(vertex_index) j:u32)->Dot{
 let id=k%arrayLength(&rows);
 let selected=mask[id]!=0u;
 let row=rows[id];
 let uv=vec2f(f32((j<<1u)&2u),f32(j&2u))-1.;
 let p=v.origin+select(row.zw,row.xy,v.kind==0.)*v.scale;
 let pos=(p+uv*(1.65+select(0.,1.25,selected)))/v.size*vec2f(2.,-2.)+vec2f(-1.,1.);
 let show=selected==(k>=arrayLength(&rows));
 let t=floor(clamp(row.z,0.,.9999)*5.)/4.;
 let color=select(mix(vec3f(.52,.85,.79),vec3f(.07,.2,.46),t),vec3f(1.,.39,.075),selected);
 return Dot(vec4f(select(vec2f(-3.),pos,show),0.,1.),uv,vec4f(color,select(.94,.18,v.hasSelection>0.&&!selected)));
}
@fragment fn dot(input:Dot)->@location(0) vec4f{
 let d=length(input.uv);
 let a=input.tint.a*(1.-smoothstep(1.-max(.01,fwidth(d)),1.,d));
 return vec4f(input.tint.rgb*a,a);
}
