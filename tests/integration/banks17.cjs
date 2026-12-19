// Run from the repository root after building the release study example and
// Wasm core. Exercises both engines with no graphical process or test window.
const {readFileSync, writeFileSync, mkdtempSync, unlinkSync, rmdirSync} = require('node:fs');
const assert=require('node:assert/strict');
const {join}=require('node:path');
const {tmpdir}=require('node:os');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const path='assets/demo/ItalyBanks.geojson';
const geo=readFileSync(path);
const hash=x=>createHash('sha256').update(x).digest('hex');
assert.equal(hash(geo),'77c871de2c8d790cc02b96f516694b1fa76a8bc8f188fc70f637d8b460f8a168');
const x='CAPRAT13 Z_13 LIQASS_13 NPL_13 LLP_13 INTR_13 DEPO_13 EQLN_13 SERV_13 EXPE_13'.split(' ');
function exercise(specs) {
const dir=mkdtempSync(join(tmpdir(),'pca17-'));
const recipe=join(dir,'banks.json');
writeFileSync(recipe,JSON.stringify(specs));
let native;
try {
  native=JSON.parse(execFileSync('target/release/examples/study',[path,recipe],{maxBuffer:8*1024*1024}));
} finally {
  unlinkSync(recipe);
  rmdirSync(dir);
}
const bytes=readFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm');
const w=new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports;
function send(cmd,body=Buffer.alloc(0)){
  const header=Buffer.from(JSON.stringify(cmd));
  const ptr=w.prepare_command(header.length+body.length);
  assert(ptr);
  const dest=new Uint8Array(w.memory.buffer);
  dest.set(header,ptr);
  dest.set(body,ptr+header.length);
  const reply=w.dispatch(header.length);
  const value=JSON.parse(Buffer.from(w.memory.buffer,reply,w.reply_len()));
  assert(!value.error,value.error);
  return value;
}
const initial=send({op:'open',name:'ItalyBanks',format:'geojson',sizes:[geo.length,0,0,0]},geo);
const {epoch,rev}=initial;
assert.equal(initial.scene.keys.length,261);
return {initial,epoch,rev,send,native,w};
}
module.exports={exercise,geo,hash,x};
