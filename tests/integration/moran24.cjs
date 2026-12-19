// GeoDa I 14.2–14.4. No GUI. Run after building both Wasm and examples/study.
const assert=require('node:assert/strict'),fs=require('node:fs'),{join}=require('node:path');
const {execFileSync}=require('node:child_process'),{createHash}=require('node:crypto');
const legacy=require('../reference/moran24-legacy.json');
const out=process.argv[2];
assert(out,'Supply an output directory');fs.mkdirSync(out,{recursive:true});
const source='assets/demo/Oaxaca.geojson',bytes=fs.readFileSync(source);
assert.equal(createHash('sha256').update(bytes).digest('hex'),legacy.fixture);
const rows=JSON.parse(bytes).features.map(f=>f.properties);
assert.equal(rows.length,570);
const ids=rows.map((_,i)=>i);
const w=new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm'))).exports;
let epoch='0',rev='0';
function send(message,body=Buffer.alloc(0)){
  const header=Buffer.from(JSON.stringify({epoch,...message}));
  const pos=w.prepare_command(header.length+body.length);assert(pos);
  new Uint8Array(w.memory.buffer).set(Buffer.concat([header,body]),pos);
  const reply=w.dispatch(header.length);
  const r=JSON.parse(Buffer.from(w.memory.buffer,reply,w.reply_len()));
  if(r.error)throw Error(r.error);
  if(r.epoch)epoch=r.epoch;if(r.rev)rev=r.rev;
  return r;
}
const open=(bytes,format)=>send({op:'open',name:'Oaxaca',format,sizes:[bytes.length,0,0,0]},bytes);
open(bytes,'geojson');
send({op:'time',edit:{action:'define',labels:['2000','2010','2020'],groups:[{name:'p_PHA',fields:['p_PHA00','p_PHA10','p_PHA20']}]}});
send({op:'weights22',edit:{action:'create',kind:'queen',name:'oaxaca_q',id:'mun'}});
const query=options=>({model:'weights22',options:{name:'oaxaca_q',...options}});
const run=spec=>send({op:'study',spec}).result;
const moran=(kind,...fields)=>query({action:'moran',params:{kind,fields,seed:legacy.seed,permutations:legacy.permutations,standard:true}});
const recipe={
  health10:moran('moran','p_PHA10'),
  health20:moran('moran','p_PHA20'),
  differential:moran('moranDiff','p_PHA20','p_PHA10'),
  crude:moran('moran','p_DIS20'),
  eb:moran('moranEB','DIS20','PTOT20'),
  bivariate:moran('moranBi','p_PHA20','p_PHA10'),
  serial:query({action:'serial',params:{fields:['p_PHA20','p_PHA10']}}),
};
const file=join(out,'moran24.gdan'),calc=join(out,'moran24-recipe.json');
fs.writeFileSync(file,send({op:'save'}).text);
fs.writeFileSync(calc,JSON.stringify(recipe,null,2));
const native=JSON.parse(execFileSync('target/release/examples/study',[file,calc],{maxBuffer:10*1024*1024}));
let comparisons=0,maxError=0;
function same(a,b,eps=2e-12){
  if(typeof b==='number'){
    assert(Number.isFinite(a)&&Math.abs(a-b)<=eps*Math.max(1,Math.abs(b)),a+' != '+b);
    comparisons++;maxError=Math.max(maxError,Math.abs(a-b));
  }else if(b&&typeof b==='object'){
    if(Array.isArray(b))assert.equal(a.length,b.length);
    else assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort());
    for(const k of Object.keys(b))same(a[k],b[k],eps);
  }else assert.equal(a,b);
}
const result={};
for(const [name,spec] of Object.entries(recipe)){
  result[name]=run(spec);
  same(result[name],native[name]);
}
const report={source,revision:legacy.revision,n:rows.length,seed:legacy.seed,permutations:legacy.permutations,book:{}};
const targets={health10:[.221,8.371,.001],health20:[.286,11.058,.001],differential:[.279,10.611,.001],
  crude:[.2649,10.354,.001],eb:[.2680,10.452,.001],bivariate:[-.008,null,.363]};
for(const [name,[i,z,p]] of Object.entries(targets)){
  const {full,random,save}=result[name];
  assert.equal(full.n,570);
  assert.equal(+full.i.toFixed(['eb','crude'].includes(name)?4:3),i);
  // Figure 14.3 truncates 8.3719295 to 8.371.
  if(z!=null)assert(Math.abs(random.z-z)<.001);
  assert.equal(random.p,p);
  assert.equal(random.permutations,999);
  const cpp=legacy.cases[name];
  same(full.i,cpp.i);
  same(random.p,cpp.p);
  same(random.mean,cpp.mean);
  same(random.sd,cpp.sd);
  same(random.z,(cpp.i-cpp.mean)/cpp.sd);
  if(cpp.z){
    same(full.z,cpp.z);
    same(full.lag,cpp.lag);
    same(random.values,cpp.random);
  }
  if(cpp.rate){
    assert.equal(save[0],'MORAN_EB');
    same(save[1],cpp.rate);
  }
  if(name==='differential'){
    assert.equal(save[0],'DIFF_VAL');
    same(save[1],rows.map(r=>r.p_PHA20-r.p_PHA10));
  }
  report.book[name]={i:full.i,z:random.z,p:random.p};
}
const s=result.serial;
const series={serial:[.157,.025,0],neighbors:[.073,.004,.132],space_time:[-.028,0,.718]};
for(const [key,values] of Object.entries(series)){
  const {slope,r2,n}=s[key];assert.equal(n,570);
  assert.deepEqual([slope.value,r2,slope.p].map(v=>+v.toFixed(3)),values);
  report.book[key]={slope:slope.value,r2,p:slope.p};
}
assert.equal(+s.joint.adjusted.toFixed(2),.03);
assert.equal(+s.joint.p[2].toFixed(2),.04);
assert(s.joint.beta[1]>0&&s.joint.beta[2]<0);
assert(s.joint.p[1]<.001);
report.book.joint=s.joint;
same(s.raw[0],result.health20.full.z);
same(s.raw[1],result.health10.full.z);
same(s.raw[2],result.health20.full.lag);
same(s.raw[3],result.health10.full.lag);
const slots=ids.filter(i=>result.bivariate.full.z[i]>0&&result.bivariate.full.lag[i]>0);
const brush=send({op:'brush',brush:{owner:24,phase:'select',mode:'replace',slots,base:rev}});
assert.equal(brush.selectedCount,slots.length);
const project=send({op:'save'}).text;
assert.equal(open(Buffer.from(project),'project').selectedCount,slots.length);
for(const key of ['differential','bivariate','eb']){
  const {params}=recipe[key].options;
  const view=run(query({action:'moran',params:{...params,permutations:0,selected:slots}}));
  same(view.full,result[key].full);
  assert(view.selected.n>0&&view.other.n>0);
}
for(const bad of [moran('moranDiff','p_PHA20','p_PHA20'),moran('moranEB','DIS20','missing'),moran('moranBi','p_PHA10'),
  query({action:'serial',params:{fields:['p_PHA20','p_PHA20']}})])assert.throws(()=>run(bad));
const field=result.eb.save;
const saved=send({op:'applydata',edit:{keys:JSON.parse(project).layers[0].dataset.keys,
  fields:[{field:field[0],values:field[1]},{field:'Z_HEALTH',values:s.raw[0]},{field:'W_HEALTH',values:s.raw[3]}]}});
assert.equal(saved.selectedCount,slots.length);
assert.equal(saved.scene.project.activeWeights,'oaxaca_q');
const columns=run({model:'data'}).columns;
same(columns.MORAN_EB,legacy.cases.eb.rate);
same(columns.W_HEALTH,result.bivariate.full.lag);
Object.assign(report,{passed:true,selected:slots.length,comparisons,maxError});
fs.writeFileSync(join(out,'moran24.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify(report));
