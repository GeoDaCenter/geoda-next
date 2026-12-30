// GeoDa Vol I §§18.3–18.5. C++ fixture uses the six original CPU ranges.
import {screen,outputs} from "../../apps/shared/local-inference.ts";
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const out=process.argv[2]||'runs/lisa28';
mkdirSync(out,{recursive:true});
if(process.env.GEODA_LISA28_BUILT!=='1')for(const args of [['--example','study'],['--target','wasm32-unknown-unknown']])
  execFileSync('bash',['tools/cargo.sh','build','--locked','--release','-p','geoda-plot-core',...args],{stdio:['ignore','ignore','inherit']});
const source='assets/demo/ChicagoSDOH.geojson',geo=readFileSync(source),rows=JSON.parse(geo).features;
const legacy=JSON.parse(readFileSync('tests/reference/lisa28-legacy.json'));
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
const open=(body,format)=>send({op:'open',name:'ChicagoSDOH',format,sizes:[body.length,0,0,0]},body);
const keys=open(geo,'geojson').scene.keys;
const knn={k:6,metric:'euclidean',epsg:3435};
const [x,y,u]=legacy.fields;
const run=(kind,fields,permutations=999)=>({model:'weights22',options:{name:'',action:'lisa',params:{kind,fields,permutations,knn}}});
const neighbor=(opts={})=>({model:'weights22',options:{action:'neighborMatch',params:{fields:[x,y,u],distance:'euclidean',transform:'standardize',geographic:knn,...opts}}});
const recipe={forward:run('localBi',[x,y]),reverse:run('localBi',[y,x]),multi:run('gearyMulti',[x,y,u]),match:neighbor()};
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
assert.equal(keys.length,791);assert.deepEqual(keys,legacy.keys);
const results={};
for(const [name,s]of Object.entries(recipe)){
  const r=results[name]=study(s);
  const ref=legacy.cases[name];
  if(ref){
    const {counts,cuts}=screen(r,.05);
    report.book[name]={counts,cuts};
    for(const k of ['local','lag','p','quadrant'])compare(r[k],ref[k],'legacyChecks');
  }else{
    for(const k of ['spatial','attribute','matches','p'])compare(r[k],legacy[k],'legacyChecks');
    report.book.match=[0,1,2].map(n=>r.card.filter(x=>x===n).length);
    assert.deepEqual(report.book.match,[680,101,10]);
    report.book.cpval=r.p[r.card.indexOf(2)];
    assert.equal(+report.book.cpval.toFixed(4),.0007);
  }
}
const file=join(out,'lisa28-recipe.json');
writeFileSync(file,JSON.stringify(recipe,null,2));
const native=JSON.parse(execFileSync('target/release/examples/study',[source,file],{maxBuffer:8<<20}));
for(const [name,r]of Object.entries(results))compare(r,native[name],'hostChecks');
for(const opts of [{fields:[x,x]},{fields:[]},{distance:'unknown'}, {geographic:{k:0,metric:'mi'}}])
  assert.throws(()=>study(neighbor(opts)));
for(const transform of ['raw','demean','mad','range','rangesd']){
  const result=study(neighbor({distance:'manhattan',transform,geographic:{k:4,metric:'km'}}));
  assert(result.matches.every(r=>r.length<=4));
}
for(const [kind,fields] of [['localBi',[x]],['gearyMulti',[x,x]],['gearyMulti',[x]]])assert.throws(()=>study(run(kind,fields)));
const cols=legacy.fields.map(k=>rows.map(r=>r.properties[k]));
const q=(v,p)=>v.slice().sort((a,b)=>a-b)[Math.round((v.length-1)*p)];
const outliers=cols.map(v=>v.filter(x=>x>q(v,.75)+1.5*(q(v,.75)-q(v,.25))).length);
assert.deepEqual(outliers,[0,27,3]);
const center=a=>a.map(t=>t-a.reduce((s,v)=>s+v,0)/a.length);
const dot=(a,b)=>a.reduce((s,t,i)=>s+t*b[i],0);
const corr=(x,y)=>dot(x,y)/Math.sqrt(dot(x,x)*dot(y,y));
report.book.upper=outliers;
report.book.corr=cols.slice(0,2).map(c=>+corr(center(c),center(cols[2])).toFixed(3));
assert.deepEqual(report.book.corr,[.486,.632]);
const match=results.match;
const twice=match.card.flatMap((n,i)=>n===2?[i]:[]);
report.book.doubleKeys=twice.map(i=>keys[i]);
const fine={forward:run('localBi',[x,y],99999),reverse:run('localBi',[y,x],99999),multi:run('gearyMulti',[x,y,u],99999),
  chld:run('lisa26',[x],99999),crowd:run('lisa26',[y],99999),g1:run('gearyLocal',[x],99999),g2:run('gearyLocal',[y],99999),g3:run('gearyLocal',[u],99999)};
const path=join(out,'fine-recipe.json');writeFileSync(path,JSON.stringify(fine,null,2));
const r=JSON.parse(execFileSync('target/release/examples/study',[source,path],{maxBuffer:8<<20}));

const clusters={};report.book.precise={};
for(const [key,s]of Object.entries(fine)){
  const result=study(s);
  compare(result,r[key],'hostChecks');
  const {counts,cluster}=screen(result,.01);
  report.book.precise[key]=counts;
  clusters[key]=cluster;
}
const full=JSON.parse(readFileSync('tests/reference/lisa54-legacy.json'));
assert.equal(full.fixture,legacy.fixture);
assert.deepEqual(keys,full.keys);
assert.equal(full.permutations,99999);
report.preciseChecks=0;
for(const name of ['forward','reverse','multi']){
  for(const key of ['local','quadrant','p','lag'])
    compare(r[name][key],full.cases[name][key],'preciseChecks');
}
const exact=report.book.precise;
assert.deepEqual(exact.chld.slice(1,3),[101,118]);
assert.deepEqual(exact.crowd.slice(1,3),[67,102]);
assert.equal(exact.forward[3],15);assert.equal(exact.reverse[3],38);
assert.equal(exact.g3[4],3);
assert.deepEqual(exact.multi,[447,342,2]);
assert.deepEqual(screen(r.multi,.0001).counts,[707,84,0]);
const overlap=names=>[1,2].map(code=>keys.flatMap((_,i)=>names.every(k=>clusters[k][i]===code)?[i]:[]));
const uni=overlap(['chld','crowd']),bi=overlap(['forward','reverse']),g=overlap(['g1','g2','g3']);
assert.deepEqual(uni,bi);assert.deepEqual(uni.map(v=>v.length),[15,74]);
assert.deepEqual(g.map(v=>v.length),[10,39]);
const adjust=screen(r.multi,.01/791);
assert.equal(adjust.cores.length,23);
report.components={};
for(const mutual of [true,false]){
  const q={model:'weights22',options:{name:'',action:'lisaGroups',params:{knn,mutual,cluster:adjust.cluster}}};
  const {groups}=study(q);
  assert.deepEqual(groups.flat().sort((a,b)=>a-b),adjust.cores);
  assert.equal(groups[0].length,mutual?3:4);
  report.components[mutual?'mutual':'either']=groups;
}
const coincident=adjust.cores.filter(i=>g.flat().includes(i));
assert.equal(coincident.length,12);
assert.equal(twice.filter(i=>adjust.cluster[i]>0).length,6);
report.book.overlap={uni:uni.map(v=>v.length),geary:g.map(v=>v.length),cutoff:.01/791,bonferroni:adjust.cores.length,coincident:coincident.length,matched:6};
for(const slots of [twice,coincident,adjust.cores]){
  send({op:'brush',brush:{owner:28,base:rev,slots,phase:'select',mode:'replace'}});
  assert.deepEqual(Array.from(new Uint32Array(core.memory.buffer,core.selected_slots_ptr(),core.selected_slots_len())),slots);
}
const edit={action:'create',name:'Matched',kind:'gal',id:'__geoda_id',params:{text:match.gal}};
send({op:'weights22',edit});
const verify=()=>assert.deepEqual(study({model:'weights22',options:{action:'inspect',name:'Matched'}}).matrix.neighbors,match.matches);
verify();
const fields=outputs(r.multi,adjust).map(({field,values})=>({field,values})).concat(
  [{field:'card',values:match.card},{field:'cpval',values:match.p}]);
send({op:'applydata',edit:{keys,fields}});
const saved=send({op:'save'}).text;
assert.deepEqual(open(Buffer.from(saved),'project').scene.keys,keys);verify();
const table=study({model:'data'}).columns;
for(const {field,values}of fields)assert.deepEqual(table[field],values);
writeFileSync(join(out,'lisa28.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report));
