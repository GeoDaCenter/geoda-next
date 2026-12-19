// Vol I, §§7.3.1–7.3.3. Original C++ and the figure in the book are independent checks.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';

const dir=process.argv[2], file='assets/demo/Oaxaca.geojson';
const geo=fs.readFileSync(file), rows=JSON.parse(geo).features;
const ref=JSON.parse(fs.readFileSync('tests/reference/scatter19-legacy.json'));
assert.equal(createHash('sha256').update(geo).digest('hex'),ref.sha256);
const selected=rows.flatMap(({properties:p},i)=>p.ppov_20>=35&&p.ppov_20<=77.3?[i]:[]);
const x=['ppov_20','pfood_20'];
const cases={raw:{model:'scatter',x,options:{selected}},z:{model:'scatter',x,options:{standard:true,selected}},
  reverse:{model:'scatter',x:[...x].reverse(),options:{standard:true}},empty:{model:'scatter',x},
  ...Object.fromEntries(Object.keys(ref.curves).map(span=>['lowess'+span,{model:'lowess',x,span:+span}]))};
const fileName=join(dir,'scatter19-recipe.json');
fs.writeFileSync(fileName,JSON.stringify(cases));
const native=JSON.parse(execFileSync('target/release/examples/study',[file,fileName],{maxBuffer:16<<20}));
const core=new WebAssembly.Instance(new WebAssembly.Module(
  fs.readFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm'))).exports;
let epoch='0';
function send(cmd,body=Buffer.alloc(0)){
  const header=Buffer.from(JSON.stringify({epoch,...cmd})),p=core.prepare_command(header.length+body.length);
  assert(p);
  new Uint8Array(core.memory.buffer).set(Buffer.concat([header,body]),p);
  const offset=core.dispatch(header.length);
  const v=JSON.parse(Buffer.from(core.memory.buffer,offset,core.reply_len()));
  if(v.epoch)epoch=v.epoch;
  return v;
}
const keys=rows.map(f=>String(f.id));
assert.deepEqual(send({op:'open',name:'Oaxaca',format:'geojson',sizes:[geo.length,0,0,0]},geo).scene.keys,keys);
function compare(actual,reference,label){
  if(reference&&typeof reference==='object')
    return Math.max(...Object.keys(reference).map(k=>compare(actual[k],reference[k],label+'.'+k)));
  if(typeof reference!=='number'){assert.equal(actual,reference,label);return 0;}
  const delta=Math.abs(actual-reference);
  assert(typeof actual==='number'&&delta<1e-9*Math.max(1,Math.abs(reference)),label+' '+actual+' vs '+reference);
  return delta;
}
const web={};
for(const [name,spec] of Object.entries(cases)){
  const response=send({op:'study',spec});
  assert(!response.error,response.error);
  web[name]=compare(response.result,native[name],name);
}
for(const options of [{selected:[570]},{selected:[4,4]},{selected:[-1]},{ignored:true}])
  assert(send({op:'study',spec:{model:'scatter',x,options}}).error);
const delta=compare(native.raw,{...ref.models,chow:ref.chow},'legacy');
const curves={};
for(const [span,line] of Object.entries(ref.curves)){
  assert.equal(line.length,570);
  curves[span]=compare(native['lowess'+span],line,span);
}
const {raw,z,reverse,empty}=native;
for(const [r,expected] of [[raw.full,[570,.091,7.907,2.557,3.093,.002,.243,.032,7.534,0]],
  [raw.selected,[206,.002,20.329,4.599,4.420,0,.044,.072,.611,.542]],
  [raw.other,[364,.090,3.539,4.269,.829,.408,.294,.049,5.992,0]]]){
  const tuple=m=>[m.value,m.se,m.t,m.p];
  assert.deepEqual([r.n,r.r2,...tuple(r.intercept),...tuple(r.slope)].map(v=>+v.toFixed(3)),expected);
}
assert.equal(+raw.chow.f.toFixed(4),3.2539);
assert.equal(+raw.chow.p.toFixed(4),.0393);
assert.equal(+z.full.slope.value.toFixed(3),.301);
compare(z.full.slope.value,reverse.full.slope.value,'symmetric');
compare(z.full.intercept.value,0,'z');
compare(z.chow,raw.chow,'chow');
assert.equal(empty.chow,null);
assert.equal(empty.selected,null);
const report={passed:true,sha256:ref.sha256,revision:ref.revision,nativeWasm:web,curves,legacyMax:delta,
  raw,correlation:z.full.slope.value,selected:selected.map(i=>keys[i]).sort()};
fs.writeFileSync(join(dir,'scatter19.json'),JSON.stringify(report,null,2)+'\n');
console.log('PASS Oaxaca 570 = 206 + 364, Chow test, 4 LOWESS curves',{delta,curves,web});