// Compare every attribute, null, identifier, row position and geometry through both
// execution paths. Sizes come from vol. 1 §1.3 and vol. 2 §1.2, not from the UI.
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const assert = require('node:assert/strict');
const {tableFromIPC} = require('apache-arrow');
const index = require('../../apps/shared/book-samples.json');
const menu = require('../../apps/shared/samples.json');
const wasm = new WebAssembly.Module(fs.readFileSync('dist/web/geoda.wasm'));
const out = process.argv[2];
const expected = {Carjackings:1412,Ceara:184,Oaxaca:570,ItalyBanks:261,ChicagoCCA:77,ChicagoSDOH:791,Spirals:300};
const second = ['Ceara','ItalyBanks','ChicagoCCA','ChicagoSDOH','Spirals'];
assert.deepEqual(Object.keys(index),Object.keys(expected));
assert.deepEqual(Object.keys(index).filter(n=>index[n].volumes.includes(2)),second);
function open(name,geo) {
  const w = new WebAssembly.Instance(wasm).exports;
  const header = Buffer.from(JSON.stringify({op:'open',name,format:'geojson',sizes:[geo.length,0,0,0]}));
  const p = w.prepare_command(header.length+geo.length);
  assert(p>0);
  const mem = new Uint8Array(w.memory.buffer);
  mem.set(header,p);
  mem.set(geo,p+header.length);
  const read = ptr => Buffer.from(w.memory.buffer,ptr,w.reply_len());
  const reply=JSON.parse(read(w.dispatch(header.length)));
  return {reply,ipc:()=>read(w.arrow_ipc(-1))};
}

const data={};
for (const [name,n] of Object.entries(expected)) {
  const file='assets/demo/'+name+'.geojson';
  const dest=path.join(out,name+'.arrow');
  const geo=fs.readFileSync(file);
  const {features}=JSON.parse(geo);
  const hash=createHash('sha256').update(geo).digest('hex');
  assert(menu[name]);
  assert.deepEqual(fs.readFileSync('dist/web/'+name+'.geojson'),geo);
  assert.equal(features.length,n);
  const source=JSON.parse(execFileSync('target/release/examples/arrow_axes',[file,dest]));
  const {reply,ipc}=open(name,geo);
  assert(!reply.error,name+' '+reply.error);
  const keys=features.map(f=>String(f.id));
  assert.equal(new Set(keys).size,n);
  assert.deepEqual(reply.scene.keys,keys);
  const a=tableFromIPC(fs.readFileSync(dest)), b=tableFromIPC(ipc());
  assert.equal(source.rows,n);
  assert.equal(a.numRows,n);
  assert.equal(a.numCols,index[name].fields.length+2);
  assert.deepEqual(a.schema,b.schema);
  for (let i=0;i<a.numCols;i++) {
    const field=a.schema.fields[i].name;
    const x=a.getChildAt(i), y=b.getChildAt(i);
    assert.deepEqual(x.toArray(),y.toArray(),name+' '+field);
    if (field==='geometry') continue;
    for(let r=0;r<n;r++) {
      const value=field==='__geoda_id'?keys[r]:features[r].properties[field]??null;
      assert.deepEqual(x.get(r),value,field+' '+r);
      assert.deepEqual(y.get(r),value,field+' '+r);
    }
  }
  data[name]={rows:n,fields:a.numCols-2,sha256:hash,volumes:index[name].volumes};
  console.log('PASS both Arrow paths',name,n,a.numCols-2);
}
const wide=Buffer.from(JSON.stringify({type:'FeatureCollection',features:[{
  type:'Feature',geometry:{type:'Point',coordinates:[0,0]},
  properties:Object.fromEntries(Array.from({length:513},(_,i)=>['v'+i,i]))
}]}));
assert.match(open('overflow',wide).reply.error,/512 columns/);
fs.writeFileSync(path.join(out,'samples17.json'),JSON.stringify({passed:true,data,overflowRejected:true},null,2)+'\n');
