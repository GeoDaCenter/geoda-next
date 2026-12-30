// Vol. I §6. Compare all 184 municipalities with the textbook, pinned
// GeoDa C++ routines, native Rust and the WebAssembly command interface.
// Run with node tests/integration/rate-maps.cjs <output directory>.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const {rateFields,rateTools,calculatorSpec,saveRates}=require('../../apps/shared/rateCalculations.ts');
const {popupTemplate}=require('../../apps/shared/brush-menu.ts');
const ref=require('../reference/rates19-legacy.json');
const out=process.argv[2];
if(!out) throw Error('Specify an output directory.');
fs.mkdirSync(out,{recursive:true});
const file='assets/demo/Ceara.geojson';
const input=fs.readFileSync(file);
assert.equal(createHash('sha256').update(input).digest('hex'),ref.fixture);
const rows=JSON.parse(input).features.map(f=>f.properties);
assert.equal(rows.length,184);
const wasm=fs.readFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm');
const w=new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports;
function send(cmd,body=Buffer.alloc(0)){
  const header=Buffer.from(JSON.stringify(cmd));
  const offset=w.prepare_command(header.length+body.length);
  assert(offset);
  new Uint8Array(w.memory.buffer).set(Buffer.concat([header,body]),offset);
  const reply=w.dispatch(header.length);
  const value=JSON.parse(Buffer.from(w.memory.buffer,reply,w.reply_len()));
  if (value.error) throw Error(value.error);
  return value;
}
let {epoch,scene:{keys}}=send({op:'open',name:'Ceara',format:'geojson',sizes:[input.length,0,0,0]},input);
assert.deepEqual(keys,rows.map(r=>String(r.code7)));
const study=spec=>send({op:'study',epoch,spec}).result;
const selected=()=>Array.from(new Uint32Array(w.memory.buffer,w.selected_slots_ptr(),w.selected_slots_len()));
const clicked=[];
for(const item of popupTemplate({map:true},id=>clicked.push(id)).find(item=>item.label==='Rates').submenu)
  item.click();
assert.deepEqual(clicked,['rate','risk','eb','spatialrate','spatialeb']);
assert.deepEqual(Object.keys(rateFields),clicked);
for (const [id,label] of Object.entries(ref.menu)) assert.equal(rateTools[id],label);
const recipe={};
for(const field of ['pop','popdens','gdp','gdpcap'])
  recipe[field]={model:'category_preview',options:{field,method:'box15',k:6}};
const fields=[['gdp','pop'],['acu_zik_3q','pop_zikv']];
const maps=[];
for(const [i,[x,y]] of fields.entries()){
  for(const op of clicked){
    const spec=calculatorSpec({op,x,y});
    const tag=op+i;
    recipe[tag]={...spec,options:{scale:1,classes:6,classification:i?'geoquantile':'box15'}};
    recipe[tag+'Table']=spec;
    maps.push({i,op,tag});
  }
}
recipe.scaled={...recipe.eb1,options:{...recipe.eb1.options,scale:100000}};
for(const classification of ['geoequal','geojenks','box30','stddev','percentile'])
  recipe[classification]={...recipe.rate0,options:{...recipe.rate0.options,classification}};
const recipePath=path.join(out,'rates19-recipe.json');
fs.writeFileSync(recipePath,JSON.stringify(recipe,null,2));
const native=JSON.parse(execFileSync('target/release/examples/study',[file,recipePath],{maxBuffer:16*1024*1024}));
let comparisons=0;
function close(a,b,tolerance=2e-12){
  assert(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=tolerance*Math.max(1,Math.abs(b)),a+' vs '+b);
  comparisons++;
}
function compare(a,b){
  if(typeof a==='number') close(a,b);
  else if(typeof a==='object'&&a!==null){
    assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort());
    for(const k of Object.keys(a))compare(a[k],b[k]);
  } else assert.deepEqual(a,b);
}
function checkLegend(m){
  assert.equal(m.map.classes.length,184);
  assert.equal(m.groups.length,m.map.legend.length);
  const all=[];
  m.groups.forEach(({slots,label},k)=>{
    const entry=m.map.legend[k];
    assert.equal(entry.count,slots.length);
    assert.equal(entry.label,label);
    assert.match(entry.color,/^#[0-9a-f]{6}$/i);
    for(const slot of slots) assert.equal(m.map.classes[slot],k);
    all.push(...slots);
  });
  assert.deepEqual(all.sort((a,b)=>a-b),rows.map((_,i)=>i));
}
for(const [key,spec] of Object.entries(recipe)){
  const web=study(spec);
  compare(web,native[key]);
  if(web.map)checkLegend(web);
}
let cppChecks=0,cppMaxAbsError=0;
for(const {i,op,tag} of maps){
  const mapped=native[tag],table=native[tag+'Table'];
  assert.deepEqual(table.keys,keys);
  assert.deepEqual(table.values,mapped.values);
  if(op!=='rate'){
    const old=ref.cases[op][i];
    assert.deepEqual(old.x,fields[i]);
    assert.equal(old.values.length,184);
    mapped.values.forEach((v,j)=>{
      close(v,old.values[j]);
      cppMaxAbsError=Math.max(cppMaxAbsError,Math.abs(v-old.values[j]));
      cppChecks++;
    });
  }
}
assert.equal(cppChecks,1472);
const counts=m=>m.groups.map(g=>g.slots.length);
const sum=k=>rows.reduce((s,r)=>s+r[k],0);
// §6.2.1 and §6.2.2. The supplied gdpcap is rounded to 3 decimals.
const outliers=['pop','popdens','gdp','gdpcap'].map(k=>native[k].theme.legend[5].count);
assert.deepEqual(outliers,[10,13,25,18]);
assert.deepEqual(native.rate0.map.classes,native.gdpcap.classes);
let maxRoundingError=0;
rows.forEach((r,i)=>{
  close(native.rate0.values[i],r.gdp/r.pop);
  assert.equal(+native.rate0.values[i].toFixed(3),r.gdpcap);
  maxRoundingError=Math.max(maxRoundingError,Math.abs(r.gdpcap-native.rate0.values[i]));
});
// §6.3.2.1. Fixed excess risk bins and the nine above-average areas.
assert.equal(sum('gdp'),77865442);
assert.equal(sum('pop'),8452380);
const state=sum('gdp')/sum('pop');
assert.equal(+state.toFixed(2),9.21);
assert.deepEqual(counts(native.risk0),[0,104,71,5,3,1]);
assert.deepEqual(native.risk0.metrics['断点'],[0.25,0.5,1,2,4]);
const highest=native.risk0.groups[5].slots[0];
assert.equal(rows[highest].mun_name,'Quixeré');
assert.equal(+native.risk0.values[highest].toFixed(2),4.34);
rows.forEach((r,i)=>close(native.risk0.values[i],r.gdp/(r.pop*state)));
// §6.4. Textbook specifies the overall rate and small-area changes.
// 184 divided by six implies counts of 30 or 31, despite the prose's 31 or 32.
assert.equal(sum('acu_zik_3q'),2262);
assert.equal(sum('pop_zikv'),8904459);
const reference=2262/8904459;
assert.equal(+(reference*1e5).toFixed(1),25.4);
const variance=rows.reduce((s,r)=>s+r.pop_zikv*(r.acu_zik_3q/r.pop_zikv-reference)**2,0)/8904459-reference*184/8904459;
close(native.eb1.rate.variance,variance,1e-18);
close(native.eb1.rate.reference,reference,1e-16);
assert.deepEqual(counts(native.rate1),[0,0,0,152,1,31]);
assert.deepEqual(counts(native.eb1),[31,30,31,31,30,31]);
const ordered=rows.map((r,i)=>{
  const obs=r.acu_zik_3q/r.pop_zikv;
  const w=variance/(variance+reference/r.pop_zikv);
  const smooth=reference+w*(obs-reference);
  close(native.rate1.values[i],obs,1e-15);
  close(native.eb1.rate.weights[i],w);
  close(native.eb1.values[i],smooth,1e-15);
  close(native.scaled.values[i],smooth*1e5);
  return {name:r.mun_name,pop:r.pop_zikv,raw:obs*1e5,eb:native.scaled.values[i]};
}).sort((a,b)=>a.pop-b.pop);
assert.equal(ordered[0].name,'Guaramiranga');
assert.equal(ordered[0].raw,0);
assert.equal(+ordered[0].eb.toFixed(1),5.5);
const alt=ordered.find(r=>r.name==='Altaneira');
assert.equal(+alt.raw.toFixed(1),27.2);
assert.equal(+alt.eb.toFixed(1),27.0);
const delta=list=>list.reduce((s,r)=>s+Math.abs(r.raw-r.eb),0)/list.length;
const small=delta(ordered.slice(0,10)),large=delta(ordered.slice(-10));
assert(small>10*large);
const initiallyZero=rows.filter((r,i)=>!r.acu_zik_3q&&native.eb1.map.classes[i]>=3).length;
assert.equal(initiallyZero,60);
// Choose a rate group, carry selection through a field edit and re-read every saved value.
const slots=native.risk0.groups.slice(3).flatMap(g=>g.slots).sort((a,b)=>a-b);
assert.equal(slots.length,9);
send({op:'recover',epoch,slots});
assert.deepEqual(selected(),slots);
const saved=clicked.map(op=>{
  const i=op==='rate'||op==='risk'?0:1;
  const spec=saveRates(rateFields[op],keys,native[op+i].values);
  return spec.fields[0];
});
epoch=send({op:'applydata',epoch,edit:{keys,fields:saved}}).epoch;
assert.deepEqual(selected(),slots);
const data=study({model:'data'});
for(const {field,values} of saved) compare(data.columns[field],values);
assert.throws(()=>send({op:'applydata',epoch,edit:{keys,fields:saved}}));
assert.deepEqual(selected(),slots);
assert.throws(()=>saveRates('',keys,native.eb1.values));
assert.throws(()=>saveRates('bad',keys,[1]));
assert.throws(()=>calculatorSpec({op:'change',x:'gdp',y:'pop'}));
assert.throws(()=>calculatorSpec({op:'rate',x:'gdp',y:'pop',scale:0}));
const partial=study(calculatorSpec({op:'eb',x:'pop',y:'acu_zik_3q'})).values;
assert.deepEqual(partial.map(v=>v==null),rows.map(r=>!r.acu_zik_3q));
assert.throws(()=>study({...recipe.rate1,options:{classification:'invalid'}}));
const summary={passed:true,sample:'Ceara',rows:rows.length,recipes:Object.keys(recipe).length,comparisons,
  cppChecks,cppMaxAbsError,revision:ref.revision,fixture:ref.fixture,
  outliers,maxRoundingError,state,excessRisk:counts(native.risk0),highest:rows[highest].mun_name,ratio:native.risk0.values[highest],
  crude:counts(native.rate1),eb:counts(native.eb1),reference,variance,initiallyZero,small,large,
  saved:saved.map(f=>f.field),selected:selected().length};
fs.writeFileSync(path.join(out,'rates19.json'),JSON.stringify(summary,null,2));
console.log(JSON.stringify(summary));
