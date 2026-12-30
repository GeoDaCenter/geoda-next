// GeoDa Vol I §§16.3–16.6. C++ fixture uses the six original CPU ranges.
import {screen,outputs,facets} from "../../apps/shared/local-inference.ts";
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const out=process.argv[2]||'runs/lisa26';
mkdirSync(out,{recursive:true});
if(process.env.GEODA_LISA26_BUILT!=='1')for(const args of [['--example','study'],['--target','wasm32-unknown-unknown']])
  execFileSync('bash',['tools/cargo.sh','build','--locked','--release','-p','geoda-plot-core',...args],{stdio:['ignore','ignore','inherit']});
const source='assets/demo/Oaxaca.geojson',geo=readFileSync(source),rows=JSON.parse(geo).features;
const legacy=JSON.parse(readFileSync('tests/reference/lisa26-legacy.json'));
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
const open=(body,format)=>send({op:'open',name:'Oaxaca',format,sizes:[body.length,0,0,0]},body);
const keys=open(geo,'geojson').scene.keys;
const spec=(action,params)=>({model:'weights22',options:{name:'',action,params}});
const run=permutations=>spec('lisa',{kind:'lisa26',fields:['p_PHA10'],permutations,seed:123456789});
const recipe={base:run(999),fine:run(99999),bins:{model:'category_preview',options:{field:'p_PIND10',method:'geojenks',k:2}}};
const report={passed:true,source,fixture:legacy.fixture,revision:legacy.revision,rows:keys.length,hostChecks:0,legacyChecks:0,maxDelta:0,book:{}};
function compare(a,b,key){
  if(typeof b==='number'){
    const diff=Math.abs(a-b);
    assert(Number.isFinite(a)&&diff<2e-12,'Numerical discrepancy '+a+' vs '+b);
    report.maxDelta=Math.max(report.maxDelta,diff);report[key]++;
  }else if(b!==null&&typeof b==='object'){
    assert.deepEqual(Object.keys(a),Object.keys(b));
    for(const k of Object.keys(b))compare(a[k],b[k],key);
  }else assert.equal(a,b);
}
assert.equal(keys.length,570);
const results={};
for(const [name,s]of Object.entries(recipe)){
  const r=results[name]=study(s);
  if(name==='bins')continue;
  const ref=legacy.cases[r.permutations];
  assert.deepEqual(keys,ref.keys);
  assert.equal(r.seed,legacy.seed);
  for(const k of ['z','lag','local','p','quadrant','ranges','permutations'])compare(r[k],ref[k],'legacyChecks');
  const {counts,cuts}=screen(r,.05);
  assert.deepEqual(counts,name==='base'?[454,40,48,12,16]:[453,42,48,12,15]);
  assert.deepEqual(cuts,name==='base'?[454,72,35,9]:[453,70,34,11,1,1]);
  report.book[name]={counts,cuts,seed:r.seed,ranges:r.ranges,permutations:r.permutations};
}
const {base,fine,bins}=results;
const {bonferroni,fdr}=fine.inference;
assert.equal(bonferroni,.05/570);
assert.equal(fdr,17*.05/570);
const adjusted=screen(fine,fdr);
assert.equal(screen(fine,.01).cores.length,47);
assert.equal(screen(fine,bonferroni).cores.length,2);
assert.deepEqual(adjusted.counts,[553,6,7,0,4]);
recipe.filter=spec('lisaFilter',{p:fine.p,alpha:.05});
assert.deepEqual(results.filter=study(recipe.filter),fine.inference);
recipe.union=spec('lisaSelect',{cores:adjusted.cores});
const {neighbors,both}=results.union=study(recipe.union);
assert.deepEqual(both,[...neighbors,...adjusted.cores].sort((a,b)=>a-b));
assert.equal(new Set(both).size,both.length);
const {groups}=facets(bins),view=screen(fine,.05);
const conditional=groups.map(g=>({label:g.label,n:g.slots.length,counts:view.counts.map((_,c)=>g.slots.filter(i=>view.cluster[i]===c).length)}));
assert.equal(groups.length,2);
assert.equal(conditional[0].n+conditional[1].n,570);
assert(conditional[0].counts[1]>conditional[1].counts[1]);
assert(conditional[0].counts[2]<conditional[1].counts[2]);
const quadrants=[1,2,3,4].map(q=>fine.quadrant.filter(x=>x===q).length);
assert.deepEqual(quadrants,[233,138,91,108]);
Object.assign(report.book,{quadrants,bonferroni,fdr,adjusted:adjusted.counts,cores:adjusted.cores.map(i=>keys[i]),neighbors:neighbors.length,both:both.length,conditional});
const file=join(out,'lisa26-recipe.json');
writeFileSync(file,JSON.stringify(recipe,null,2));
const native=JSON.parse(execFileSync('target/release/examples/study',[source,file],{maxBuffer:8<<20}));
for(const [name,r]of Object.entries(results))compare(r,native[name],'hostChecks');
for(const bad of [spec('lisaSelect',{cores:[0,0]}),spec('lisaSelect',{cores:[570]}),spec('lisaFilter',{p:[.05],alpha:.05}),run(100000)])assert.throws(()=>study(bad));
for(const slots of [adjusted.cores,neighbors,both,groups[0].slots]){
  send({op:'brush',brush:{owner:26,base:rev,slots,phase:'select',mode:'replace'}});
  assert.deepEqual(Array.from(new Uint32Array(core.memory.buffer,core.selected_slots_ptr(),core.selected_slots_len())),slots);
}
const fields=outputs(fine,adjusted).map(({field,values})=>({field,values}));
assert.deepEqual(fields.map(f=>f.field),['LISA_I','LISA_CL','LISA_P']);
send({op:'applydata',edit:{keys,fields}});
const saved=send({op:'save'}).text;
assert.deepEqual(open(Buffer.from(saved),'project').scene.keys,keys);
const table=study({model:'data'}).columns;
for(const {field,values}of fields)assert.deepEqual(table[field],values);
writeFileSync(join(out,'lisa26.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report));
