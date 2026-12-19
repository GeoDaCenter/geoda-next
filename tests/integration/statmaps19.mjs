// The maps in Volume I, §§5.3–5.5 use the same 184 GeoDa municipalities.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {movieFrame,nextFrame,moveItem,circleLayout,matchLegend} from '../../apps/shared/statmaps19.mjs';

const dir=process.argv[2];
const file='assets/demo/Ceara.geojson';
const geo=fs.readFileSync(file),features=JSON.parse(geo).features,keys=features.map(f=>String(f.id));
const ref=JSON.parse(fs.readFileSync('tests/reference/cartogram19-legacy.json'));
assert.equal(createHash('sha256').update(geo).digest('hex'),ref.sha256);
const spec=(method,x=[],options={})=>({model:'statmap',method,x,options});
const cases={
  metadata:spec('metadata'),
  match:spec('colocation',['zika_d','mic_d']),
  multi:spec('colocation',['acu_zik_1q','acu_zik_2q','acu_zik_3q']),
  movie:spec('movie',['sanitation','infra']),
  desc:spec('movie',['sanitation','infra'],{descending:true}),
  ...Object.fromEntries([1,100,200].map(iterations=>[iterations,spec('cartogram',['housing','housing'],{iterations})]))
};
const recipe=join(dir,'maps19-recipe.json');
fs.writeFileSync(recipe,JSON.stringify(cases));
const native=JSON.parse(execFileSync('target/release/examples/study',[file,recipe],{maxBuffer:16<<20}));
const core=new WebAssembly.Instance(new WebAssembly.Module(
  fs.readFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm'))).exports;
let epoch='0',rev='0';
function send(cmd,body=Buffer.alloc(0),negative=false){
  const header=Buffer.from(JSON.stringify({epoch,...cmd}));
  const ptr=core.prepare_command(header.length+body.length);
  assert(ptr);
  new Uint8Array(core.memory.buffer).set(Buffer.concat([header,body]),ptr);
  const offset=core.dispatch(header.length);
  const v=JSON.parse(Buffer.from(core.memory.buffer,offset,core.reply_len()));
  if(negative){assert(v.error);return;}
  assert(!v.error,v.error);
  if(v.epoch)epoch=v.epoch;
  if(v.rev)rev=v.rev;
  return v;
}
send({op:'open',name:'Ceara',format:'geojson',sizes:[geo.length,0,0,0]},geo);
const report={passed:true,sha256:ref.sha256,revision:ref.revision,rows:keys.length,cartogram:{},nativeWasm:true};
const maxDelta=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
for(const [key,s] of Object.entries(cases)){
  const {result}=send({op:'study',spec:s});
  const local=native[key];
  if(s.method!=='cartogram'){
    assert.deepEqual(result,local,key);
    continue;
  }
  const expected=ref.iterations[key];
  const radiusError=maxDelta(result.radius,expected.map(v=>v[2]));
  const positionError=maxDelta(result.locations.flat(),expected.flatMap(v=>v.slice(0,2)));
  const hostDelta=maxDelta(result.locations.flat(),local.locations.flat());
  assert(positionError<1e-4&&radiusError<1e-6&&hostDelta<1e-4);
  assert(maxDelta(local.radius,result.radius)<1e-6);
  assert.deepEqual(result.color,local.color);
  assert.deepEqual(result.color.legend.map(v=>v.count),[6,40,46,48,43,1]);
  assert.deepEqual(result.neighbors,ref.neighbors);
  assert.deepEqual(local.neighbors,ref.neighbors);
  const {locations,radius}=circleLayout(result);
  locations.forEach(([x,y],i)=>{
    assert(radius[i]>0);
    assert(x>=radius[i]&&y>=radius[i]&&620-x>=radius[i]&&500-y>=radius[i]);
  });
  let overlaps=0;
  locations.forEach(([x,y],i)=>locations.slice(0,i).forEach(([a,b],j)=>{
    overlaps+=Math.max(0,radius[i]+radius[j]-Math.hypot(x-a,y-b));
  }));
  report.cartogram[key]={hostDelta,radiusError,positionError,overlaps,
    edges:ref.neighbors.flat().length/2};
}
assert(report.cartogram['200'].overlaps<report.cartogram['1'].overlaps);
assert.deepEqual(native.metadata.keys,keys);
const props=features.map(f=>f.properties);
const pair=native.match;
assert.deepEqual(pair.labels,['0','1','Mismatch']);
assert.deepEqual(pair.counts,[115,17,52]);
assert.deepEqual(matchLegend(pair).map(v=>v.count),pair.counts);
assert.deepEqual(moveItem([0,1,2],0,1),[1,0,2]);
assert.deepEqual(pair.codes,props.map(v=>v.zika_d===v.mic_d?v.mic_d:-1));
assert.deepEqual(native.multi.codes,props.map(v=>v.acu_zik_1q===v.acu_zik_2q&&v.acu_zik_2q===v.acu_zik_3q?v.acu_zik_1q:-1));
// The first alphabetic numeric variable has 65 missing values. Verify its
// actual histogram totals before choosing the complete chapter axes.
const missing=props.flatMap((p,i)=>p.acu_mic_4q==null?[i]:[]);
assert.equal(missing.length,65);
const sparse=send({op:'theme',x:'acu_mic_4q',y:'infra',field:'sanitation',method:'geoquantile',k:5});
const empty=send({op:'brush',brush:{owner:19,base:sparse.rev,phase:'select',mode:'replace',slots:missing}});
assert.equal(empty.selectedCount,65);
assert.equal(empty.bins.reduce((a,b)=>a+b),0);
send({op:'theme',x:'sanitation',y:'infra',field:'sanitation',method:'geoquantile',k:5});
function select(slots){
  const response=send({op:'brush',brush:{owner:19,base:rev,phase:'select',mode:'replace',slots}});
  const ids=Array.from(new Uint32Array(core.memory.buffer,core.selected_slots_ptr(),core.selected_slots_len()),i=>keys[i]);
  assert.deepEqual([...ids].sort(),slots.map(i=>keys[i]).sort());
  assert.equal(response.bins.reduce((a,b)=>a+b),ids.length);
  return ids;
}
const order=props.map((_,i)=>i).sort((a,b)=>props[a].sanitation-props[b].sanitation);
assert.deepEqual(native.movie.order,order);
assert.deepEqual(native.desc.order,props.map((_,i)=>i).sort((a,b)=>props[b].sanitation-props[a].sanitation));
assert.equal(nextFrame(184,184,false,false),null);
assert.equal(nextFrame(184,184,false,true),1);
assert.equal(nextFrame(1,184,true,true),184);
assert.equal(nextFrame(0,184,true,false),184);
assert.equal(nextFrame(21,184,true,false),20);
for(const n of [1,20,21,22,184,0])assert.equal(select(movieFrame(order,n,true)).length,n);
const solo=select(movieFrame(order,21,false));
assert.deepEqual(solo,['2301208']);
assert.equal(props[order[20]].sanitation.toFixed(3),'0.536');
const ids=select(movieFrame(order,21,true));
assert.deepEqual(ids,features.filter(f=>f.properties.sanitation<=.536001).map(f=>String(f.id)));
report.movie={cutoff:props[order[20]].sanitation,ids,solo};
report.match={counts:pair.counts,ids:select(pair.codes.flatMap((c,i)=>c===1?[i]:[]))};
const bad=[spec('colocation',['mic_d','mic_d']),spec('colocation',['housing','mic_d']),spec('movie',['bad','infra']),
  spec('cartogram',['pop','pop'],{iterations:6000}),spec('movie',['infra'])];
for(const s of bad)send({op:'study',spec:s},undefined,true);
report.negative=bad.length;
const saved=send({op:'applydata',edit:{keys,fields:[{field:'COLOC',values:pair.codes}]}});
assert.equal(saved.selectedCount,17);
assert.deepEqual(send({op:'study',spec:{model:'data'}}).result.columns.COLOC,pair.codes);
fs.writeFileSync(join(dir,'statmaps19.json'),JSON.stringify(report,null,2)+'\n');
console.log('PASS 184 areas, 17 shared cases, 21 sanitation frames, original cartogram 1/100/200',report.cartogram);
