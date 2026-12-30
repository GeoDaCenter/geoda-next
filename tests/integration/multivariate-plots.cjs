// Vol. I §8. Native Rust and WebAssembly, independent population and regression
// calculations, and the actual display lists shared by both renderers.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {execFileSync}=require('node:child_process');
const {join}=require('node:path');
const {createHash}=require('node:crypto');
const {buildSync}=require('esbuild');
const out=process.argv[2];
assert(out,'Specify an output directory.');
fs.mkdirSync(out,{recursive:true});
const source='assets/demo/Oaxaca.geojson';
const bytes=fs.readFileSync(source);
const features=JSON.parse(bytes).features;
const rows=features.map(f=>f.properties);
const keys=features.map(f=>String(f.id));
assert.equal(rows.length,570);
const all=rows.map((_,i)=>i),ascending=(a,b)=>a-b;
const values=name=>rows.map(r=>r[name]);
const ctx={beginPath(){},lineTo(){},stroke(){},fillText(){},strokeRect(){},fillRect(){},arc(){},fill(){}};
const code=buildSync({stdin:{resolveDir:process.cwd(),contents:
  "const {makeScene,hits}=require('./apps/shared/Explore.tsx');"+
  "const {conditionalPaths}=require('./apps/shared/ConditionalMap.tsx');"+
  "const {cubeSelection,cubeBounds}=require('./apps/shared/multivariate-scenes.ts');"+
  "const {describe,pack}=require('./apps/shared/plot-geometry.ts');"+
  "module.exports={makeScene,hits,cubeBounds,cubeSelection,conditionalPaths,describe,pack};"},
  bundle:true,write:false,loader:{'.wgsl':'text','.png':'dataurl'},platform:'node',format:'cjs'});
const ag={};new Function('module','require',code.outputFiles[0].text)(ag,require);
const {makeScene,hits,cubeBounds,cubeSelection,conditionalPaths,describe,pack}=ag.exports;
const wasm=fs.readFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm');
const w=new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports;
function send(cmd,body=Buffer.alloc(0)){
  const header=Buffer.from(JSON.stringify(cmd));
  const offset=w.prepare_command(header.length+body.length);
  assert(offset);
  new Uint8Array(w.memory.buffer).set(Buffer.concat([header,body]),offset);
  const reply=w.dispatch(header.length);
  const value=JSON.parse(Buffer.from(w.memory.buffer,reply,w.reply_len()));
  if(value.error)throw Error(value.error);
  return value;
}
const {epoch,scene}=send({op:'open',name:'Oaxaca',format:'geojson',sizes:[bytes.length,0,0,0]},bytes);
assert.deepEqual(scene.keys,keys);
const study=spec=>send({op:'study',epoch,spec}).result;
const group=(field,method='geoquantile',k=3)=>({field,method,k});
const query=(method,x,options={})=>({model:'multivariate',method,x,options});
const scatter=['peduc_20','pfood_20'];
const axes=['peduc_20','pserv_20','pepov_20'];
const recipe={
 bubble:query('bubble',axes,{color:group('pepov_20','stddev',6)}),
 region:query('bubble',['peduc_20','ppov_20'],{color:group('Region','unique',5)}),
 cube:query('3d',axes,{distances:true}),
 scatter:query('conditional',scatter,{facet:'scatter',horizontal:group('pch12'),vertical:group('ALTID')}),
 unique:query('conditional',scatter,{facet:'scatter',horizontal:group('pch12','unique',5),vertical:group('ALTID')}),
 health:query('conditional',['pheal_20'],{facet:'box',horizontal:group('Region','unique',5)}),
 hist:query('conditional',['pheal_20'],{facet:'histogram',horizontal:group('Region','unique',5)}),
 map:query('conditional',['ppov_20'],{facet:'map',horizontal:group('peduc_20','geoquantile',2),vertical:group('pheal_20','geoquantile',2),color:group('ppov_20','box15',6)}),
 pcp:query('pcp',[...axes,'pss_20'],{color:group('peduc_20','geoquantile',6)}),
};

const recipePath=join(out,'multivariate20-recipe.json');
fs.writeFileSync(recipePath,JSON.stringify(recipe,null,2));
const native=JSON.parse(execFileSync('target/release/examples/study',[source,recipePath],{maxBuffer:8*1024*1024}));
let checks=0;
function near(a,b,epsilon=1e-11){
  assert(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=epsilon*Math.max(1,Math.abs(b)),a+' vs '+b);
  checks++;
}
function compare(a,b){
  if(typeof a==='number')near(a,b);
  else if(typeof a==='object'&&a!==null){
    assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort());
    for(const k of Object.keys(a))compare(a[k],b[k]);
  }else assert.deepEqual(a,b);
}
for(const [key,spec] of Object.entries(recipe)){
  const web=study(spec);
  compare(web,native[key]);
  if(web.panels)assert.deepEqual(web.panels.flatMap(p=>p.slots).sort(ascending),all);
}
const columns=Object.fromEntries([...axes,'ppov_20','pss_20','pfood_20','pheal_20','Region','ALTID','pch12'].map(n=>[n,values(n)]));
const mean=v=>v.reduce((s,n)=>s+n,0)/v.length;
const avg=mean(columns.pepov_20),sd=Math.sqrt(mean(columns.pepov_20.map(v=>(v-avg)**2)));
axes.slice(0,2).forEach((name,i)=>{
  const v=values(name),mean=v.reduce((a,b)=>a+b,0)/v.length;
  near(native.bubble.scales[i][0],mean);
  near(native.bubble.scales[i][1],Math.sqrt(v.reduce((a,b)=>a+(b-mean)**2,0)/(v.length-1)));
});
near(native.bubble.mean,avg);near(native.bubble.sd,sd);
const original=require('../reference/bubble20-legacy.json');
assert.equal(original.fixture,createHash('sha256').update(bytes).digest('hex'));
assert.equal(original.radii.length,570);
let cppMaxAbsError=0;
for(const i of all){
  near(native.bubble.radii[i],original.radii[i],1e-10);
  cppMaxAbsError=Math.max(cppMaxAbsError,Math.abs(original.radii[i]-native.bubble.radii[i]));
}
const counts=result=>result.color.theme.legend.map(l=>l.count);
const regions=[45,50,41,155,20,68,70,121];
assert.deepEqual(counts(native.bubble),[0,90,225,152,82,21]);
assert.deepEqual(counts(native.region),regions);
for(const i of all){
  const z=(rows[i].pepov_20-avg)/sd;
  near(native.bubble.radii[i],Math.sqrt(Math.max(9,509+300*z)));
  near(native.region.radii[i],10);
  assert.equal(native.region.color.classes[i]+1,rows[i].Region);
}
// Independent brute force search in the unscaled attribute space.
for(const {dimensions:k,distance,grid,slots} of native.cube.pairs){
  let best=Infinity;
  for(const i of all)for(let j=i+1;j<rows.length;j++){
    let d=0;
    for(let axis=0;axis<k;axis++)d+=(rows[i][axes[axis]]-rows[j][axes[axis]])**2;
    best=Math.min(best,d);
  }
  near(distance,Math.sqrt(best));
  near(distance,Math.hypot(...axes.slice(0,k).map(n=>rows[slots[0]][n]-rows[slots[1]][n])));
  assert.equal(grid,10**k);
}
const sizes=m=>m.panels.map(p=>p.slots.length);
assert.deepEqual(sizes(native.scatter),[0,190,0,0,191,0,0,189,0]);
assert.deepEqual(sizes(native.unique),[109,81,46,145,64,125]);
assert.deepEqual(sizes(native.health),regions);
assert.deepEqual(sizes(native.hist),regions);
assert.deepEqual(sizes(native.map),[151,136,130,153]);
const median=list=>{const s=list.slice().sort(ascending);return (s[Math.floor((s.length-1)/2)]+s[Math.floor(s.length/2)])/2};
const medians=regions.map((_,j)=>median(rows.filter(r=>r.Region===j+1).map(r=>r.pheal_20)));
assert.deepEqual(medians,[15.8,22.4,24.9,19.7,27.65,18.35,18.5,35.8]);
assert.deepEqual(native.health.panels.map(p=>p.box.median),medians);
for(const [j,{slots,fit}] of native.unique.panels.entries()){
  const x=slots.map(i=>rows[i].peduc_20),y=slots.map(i=>rows[i].pfood_20);
  const a=mean(x),b=mean(y);
  const beta=mean(x.map((v,i)=>(v-a)*(y[i]-b)))/mean(x.map(v=>(v-a)**2));
  near(fit.slope.value,beta);
  near(fit.intercept.value,b-beta*a);
  assert.equal(fit.slope.p<.01,j%2===1);
  slots.forEach(i=>assert.equal(rows[i].pch12,j%2));
}
assert.deepEqual(native.scatter.panels.filter(p=>p.fit).map(p=>p.fit.slope.value.toFixed(3)),['0.389','0.341','0.348']);
for(const {slots,fit} of native.scatter.panels)assert(slots.length?fit.slope.p<.01:!fit);
assert.equal(native.hist.edges.length,8);
for(const {slots,bins} of native.hist.panels){
  assert.equal(bins.length,7);
  assert.deepEqual(bins.flat().sort(ascending),slots);
}
assert.equal(native.hist.peak,Math.max(...native.hist.panels.flatMap(p=>p.bins.map(b=>b.length))));
const geo=features.map(f=>f.geometry.type==='Polygon'?{type:'MultiPolygon',coordinates:[f.geometry.coordinates]}:f.geometry);
const {paths}=conditionalPaths(geo,native.map);
assert.equal(paths.filter(p=>p.startsWith('M')&&!p.includes('NaN')).length,570);
const dx=median(columns.peduc_20),dy=median(columns.pheal_20);
native.map.panels.forEach(({slots},j)=>slots.forEach(i=>{
  const r=rows[i];
  assert(j%2?r.peduc_20>=dx:r.peduc_20<=dx);
  assert(j<2?r.pheal_20>=dy:r.pheal_20<=dy);
}));
// Exercise the exact renderer list and row-key hit tests, without opening a GUI.
function draw(key,extra={}){
  const result=native[key],{method:kind,x:names,options}=recipe[key];
  const scene=makeScene(ctx,900,520,{kind,columns,names,hinge:1.5,angles:[35,23],scale:.5,
    facet:options.facet,result,opacity:.4,...extra});
  assert.equal(scene.visible.size,570);
  const buf=new ArrayBuffer(describe(scene).bytes);
  pack(scene,buf);
  return {scene,buf};
}
for(const key of ['scatter','unique','health','hist','region','cube','pcp'])draw(key);
const {scene:bubble,buf}=draw('bubble',{opacity:0});
const z=draw('bubble',{standard:true,outlines:false});
assert.equal(new Uint32Array(z.buf)[7],9);
assert.deepEqual(z.scene.points.radius,bubble.points.radius);
const words=new Uint32Array(buf);
assert.equal(bubble.points.count,570);
for(let i=0;i<570;i++){
  assert.equal(words[8*i+7],4);
  assert.equal(words[8*i+5]>>>24,0);
  near(bubble.points.radius[i],native.bubble.radii[bubble.points.slots[i]]*.5,2e-6);
}
const {scene:pc}=draw('pcp',{names:axes});
const {scene:rotated}=draw('cube',{angles:[-12,77],zoom:1.4,projectTo:[0,2]});
assert.equal(new Set(rotated.points.slots).size,570);
const low=all.slice().sort((a,b)=>rows[a].peduc_20-rows[b].peduc_20).slice(0,3);
const high=columns.pepov_20.indexOf(Math.max(...columns.pepov_20));
assert.deepEqual(low.map(i=>rows[i].mun),[350,35,157]);
assert.equal(rows[high].mun,450);
const [x0,y0]=pc.lines[low[0]].coords[0];
const [x1]=pc.lines[low[2]].coords[0];
const [x2,y2]=pc.lines[high].coords[2];
const lowHit=hits(pc,[x0-2,y0-3],[x1+.2,y0+.1]);
const highHit=hits(pc,[x2-.1,y2],[x2+1,y2+3]);
assert.deepEqual(lowHit.sort(ascending),low.slice().sort(ascending));
assert.deepEqual(highHit,[high]);
assert.deepEqual(hits(pc,[x2,y2],[x2+4,y2],'circle').includes(high),true);
assert.deepEqual(hits(pc,[x2-.2,y2],[x2+4,y2],'line'),[high]);
const ranges=cubeBounds(columns,axes);
const box={center:[-.4,-.4,-.4],size:[.2,.2,.2]};
const ids=cubeSelection(columns,axes,ranges,box);
assert(ids.length>=3&&low.every(i=>ids.includes(i)));
const links=[];
for(const slots of [lowHit,highHit,ids,native.unique.panels[0].slots,native.map.panels[3].slots]){
  const response=send({op:'recover',epoch,slots});
  assert.equal(response.selectedCount,slots.length);
  const selected=Array.from(new Uint32Array(w.memory.buffer,w.selected_slots_ptr(),w.selected_slots_len()));
  assert.deepEqual(selected,slots.slice().sort(ascending));
  links.push(selected.length);
}
assert.throws(()=>study(query('3d',axes,{neighbors:true})),/weights/);
assert.throws(()=>study(query('bubble',['peduc_20'])),/Select X/);
assert.throws(()=>study(query('conditional',scatter,{facet:'scatter'})),/one condition/);
assert.throws(()=>study(query('3d',['bad-name'])),/numeric/);
// §8.2 uses ten uniform random triples. No fixed seed or observations
// are published, so test our reproducible draw independently of Oaxaca.
let seed=8123;
const uniform=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32);
const sample=Array.from({length:10},(_,i)=>({type:'Feature',id:String(i+1),
  geometry:{type:'Point',coordinates:[i,i]},properties:{x:uniform(),y:uniform(),z:uniform()}}));
const synthetic=Buffer.from(JSON.stringify({type:'FeatureCollection',features:sample}));
const simFile=join(out,'uniform20.geojson'),simRequest=join(out,'uniform20-recipe.json');
fs.writeFileSync(simFile,synthetic);
const sampleSpec=query('3d',['x','y','z'],{distances:true});
fs.writeFileSync(simRequest,JSON.stringify({cube:sampleSpec}));
const independent=JSON.parse(execFileSync('target/release/examples/study',[simFile,simRequest])).cube;
const opened=send({op:'open',format:'geojson',name:'Uniform',sizes:[synthetic.length,0,0,0]},synthetic);
const sim=send({op:'study',epoch:opened.epoch,spec:sampleSpec}).result;
compare(sim,independent);
assert.deepEqual(sim.pairs.map(p=>p.slots),[[2,4],[0,1],[2,4]]);
[0.00012432923540472984,0.04042206130600913,0.10903899964625718].forEach((value,i)=>near(sim.pairs[i].distance,value));
const report={passed:true,dataset:'Oaxaca',cppMaxAbsError,cppRadii:original.radii.length,uniform:sim.pairs,rows:rows.length,sha256:createHash('sha256').update(bytes).digest('hex'),
  recipes:Object.keys(recipe),checks,nearest:native.cube.pairs,regions,medians,bubbles:counts(native.bubble),
  tiedQuantiles:sizes(native.scatter),panels:sizes(native.unique),slopes:native.unique.panels.map(p=>p.fit.slope),
  maps:sizes(native.map),low:low.map(i=>keys[i]),high:keys[high],links};
fs.writeFileSync(join(out,'multivariate20.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify(report));
