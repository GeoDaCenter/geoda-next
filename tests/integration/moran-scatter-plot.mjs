// GeoDa Vol I §13.5–13.6. Original RandomizationPanel outputs, including
// individual trials. Regime windows inferred from the example counts and
// rounded slopes, because the book does not list the brushed IDs.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const out=process.argv[2]||'runs/moran23';
mkdirSync(out,{recursive:true});
if(process.env.GEODA_MORAN23_BUILT!=='1')for(const args of [['--example','study'],['--target','wasm32-unknown-unknown']])
  execFileSync('bash',['tools/cargo.sh','build','--locked','--release','-p','geoda-plot-core',...args],{stdio:['ignore','ignore','inherit']});
const source='assets/demo/ChicagoCCA.geojson',geo=readFileSync(source),rows=JSON.parse(geo).features;
const legacy=JSON.parse(readFileSync('tests/reference/moran23-legacy.json'));
assert.equal(createHash('sha256').update(geo).digest('hex'),legacy.fixture);
const core=new WebAssembly.Instance(new WebAssembly.Module(readFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm'))).exports;
let epoch='0',rev='0';
function send(cmd,body=Buffer.alloc(0)){
  const header=Buffer.from(JSON.stringify({epoch,...cmd})),ptr=core.prepare_command(header.length+body.length);assert(ptr);
  new Uint8Array(core.memory.buffer).set(Buffer.concat([header,body]),ptr);
  const reply=core.dispatch(header.length);
  const r=JSON.parse(Buffer.from(core.memory.buffer,reply,core.reply_len()));
  if(r.error)throw Error(r.error);
  if(r.epoch)epoch=r.epoch;if(r.rev)rev=r.rev;
  return r;
}
const study=spec=>send({op:'study',spec}).result;
const open=(body,format)=>send({op:'open',name:'ChicagoCCA',format,sizes:[body.length,0,0,0]},body);
const keys=open(geo,'geojson').scene.keys;
const add=(field,values)=>send({op:'applydata',edit:{keys,fields:[{field,values}]}});
add('pop_change',rows.map(({properties:a})=>(a.TOT_POP/a['2010_POP']-1)*100));
const create=(name,kind,params)=>send({op:'weights22',edit:{action:'create',id:'area_num_1',name,kind,params}});
create('Chicago_2020_q','queen',{});
const spec=(name,overrides)=>({model:'weights22',options:{name,action:'moran',params:{kind:'moran',fields:['INCPERCAP'],
  permutations:999,seed:123456789,...overrides}}});
const q='Chicago_2020_q';
create('Chicago_k8','distance',{method:'knn',k:8,metric:'km',center:'centroid'});
// For the §13.5 comparison, start with both weights and population
// growth in place, before any brush or Save Results has happened.
writeFileSync(join(out,'Chicago72.gdan'),send({op:'save'}).text);
const rect=rows.flatMap(({properties:p},i)=>p.INCPERCAP>=31500&&p.INCPERCAP<=61000?[i]:[]);
function centroid(geometry){
  let x=0,y=0,a=0;
  const polys=geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates;
  for(const poly of polys)for(const ring of poly)for(let j=1;j<ring.length;j++){
    const [xa,ya]=ring[j-1],[xb,yb]=ring[j],area=xa*yb-xb*ya;
    x+=area*(xa+xb);y+=area*(ya+yb);a+=area;
  }
  return [x/(3*a),y/(3*a)];
}
const map=rows.flatMap((r,i)=>{
  const [lon,lat]=centroid(r.geometry);
  return lon>=-87.73&&lat>=41.7063&&lat<=41.80?[i]:[];
});
assert.equal(rect.length,18);
assert.equal(map.length,22);
const recipe={
  queen:spec(q),rook:spec('@rook',{seed:12345,permutations:199}),knn:spec('Chicago_k8'),
  growth:spec(q,{fields:['pop_change']}),curve:spec(q,{permutations:0,lowess:true,span:.2}),
  scatter:spec(q,{permutations:0,selected:rect}),
  geography:spec(q,{permutations:0,selected:map}),
  frozen:spec(q,{permutations:0,selected:map,dynamic:false}),
  one:spec(q,{permutations:0,selected:[0]}),
};
const trial=study(recipe.queen);
assert.deepEqual(study(recipe.queen),trial);
for(const overrides of [{selected:[0,0]},{selected:[77]},{permutations:100000},{seed:-1},{fields:['bogus']},
                         {lowess:true,span:0},{fields:[]}]){
  assert.throws(()=>study(spec(q,overrides)));
}
for(const slots of [rect,map]){
  send({op:'brush',brush:{owner:23,base:rev,slots,phase:'select',mode:'replace'}});
  assert.deepEqual(Array.from(new Uint32Array(core.memory.buffer,core.selected_slots_ptr(),core.selected_slots_len())),slots);
  const fields=[{field:'MORAN_STD',values:trial.full.z},{field:'MORAN_LAG',values:trial.full.lag}];
  if(slots===map)send({op:'applydata',edit:{keys,fields}});
}
const saved=send({op:'save'}).text;
const file=join(out,'ChicagoCCA.gdan'),params=join(out,'moran23-recipe.json');
writeFileSync(file,saved);writeFileSync(params,JSON.stringify(recipe,null,2));
assert.deepEqual(open(Buffer.from(saved),'project').scene.keys,keys);
assert.equal(send({op:'save'}).text,saved);
const table=study({model:'data'}).columns;
assert.deepEqual(table.MORAN_STD,trial.full.z);
assert.deepEqual(table.MORAN_LAG,trial.full.lag);
const native=JSON.parse(execFileSync('target/release/examples/study',[file,params],{maxBuffer:8<<20}));
const report={passed:true,source,fixture:legacy.fixture,revision:legacy.revision,rows:keys.length,hostChecks:0,legacyChecks:0,maxDelta:0,book:{}};
function compare(a,b,key){
  if(typeof b==='number'){
    const diff=Math.abs(a-b);assert(Number.isFinite(a)&&diff<2e-12,'Numerical discrepancy '+a+' vs '+b);
    report.maxDelta=Math.max(report.maxDelta,diff);report[key]++;
  }else if(b!==null&&typeof b==='object'){
    assert.deepEqual(Object.keys(a),Object.keys(b));
    for(const k of Object.keys(b))compare(a[k],b[k],key);
  }else assert.equal(a,b);
}
const results={};
for(const [name,s] of Object.entries(recipe)){
  const result=results[name]=study(s);
  compare(result,native[name],'hostChecks');
  if(result.random){
    const {mean,p,sd,z,seed,permutations}=result.random;
    report.book[name]={i:result.full.i,z,p,seed,permutations,mean,sd};
  }
  if(legacy.cases[name]){
    const ref=legacy.cases[name];
    assert.deepEqual(keys,ref.keys);
    for(const k of ['i','z','lag'])compare(result.full[k],ref[k],'legacyChecks');
    for(const k of ['values','mean','sd','p'])compare(result.random[k],ref[k],'legacyChecks');
    assert.equal(result.random.le,ref.count);
  }
}
assert.equal(keys.length,77);
assert.equal(results.one.selected,null);
assert.deepEqual(results.one.boundary.isolated[0],[0]);
assert.deepEqual(results.geography.boundary,results.frozen.boundary);
assert.deepEqual(results.geography.boundary.links,[29,29]);
assert.deepEqual(results.geography.boundary.endpoints.map(v=>v.length),[14,15]);
assert.deepEqual(results.geography.boundary.isolated,[[],[]]);
assert.equal(results.curve.full.curve.filter(Number.isFinite).length,77);
assert.equal(+results.queen.random.expected.toFixed(4),-.0132);
for(const [name,targetI,targetZ] of [['queen',.6011,8.82],['knn',.472,9.46],['growth',.410,6.30]]){
  const {i,z,p}=report.book[name];
  assert.equal(+i.toFixed(name==='queen'?4:3),targetI);
  assert.equal(+z.toFixed(2),targetZ);
  assert.equal(p,.001);
}
report.quadrants=[1,2,3,4].map(q=>trial.full.quadrant.filter(x=>x===q).length);
assert.deepEqual(report.quadrants,[19,43,11,4]);
for(const [name,selected,other,slots] of [['scatter',.035,.750,rect],['geography',.006,.583,map],['frozen',.218,.590,map]]){
  const r=results[name];
  assert.equal(+r.selected.i.toFixed(3),selected);
  assert.equal(+r.other.i.toFixed(3),other);
  assert.deepEqual(r.full.z,trial.full.z);
  assert(r.selected.slots.every(i=>slots.includes(i)));
  assert(r.other.slots.every(i=>!slots.includes(i)));
  report.book[name]={selected:r.selected.i,other:r.other.i,keys:slots.map(i=>keys[i])};
}
const filename=join(out,'moran23.json');
writeFileSync(filename,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report));
