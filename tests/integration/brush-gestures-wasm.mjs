// Run after building the Rust wasm32-unknown-unknown release core. Does not
// start Electron, a WebGPU context or a browser. Test real Wasm dispatch.
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const cases=JSON.parse(readFileSync(new URL('brush-gestures-cases.json',import.meta.url)));
const bytes=readFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm');
const wasm=new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports;
const geo=readFileSync('assets/demo/Carjackings.geojson');
let epoch='0',request=0;
function send(cmd,body=Buffer.alloc(0)) {
  const header=Buffer.from(JSON.stringify({epoch,...cmd}));
  const ptr=wasm.prepare_command(header.length+body.length);
  assert.ok(ptr);
  const memory=new Uint8Array(wasm.memory.buffer);
  memory.set(header,ptr);
  memory.set(body,ptr+header.length);
  const offset=wasm.dispatch(header.length);
  const reply=JSON.parse(Buffer.from(wasm.memory.buffer,offset,wasm.reply_len()));
  assert(!reply?.error,reply?.error);
  if(reply?.epoch) epoch=reply.epoch;
  return reply;
}
const {scene}=send({op:'open',name:'Carjackings',format:'geojson',sizes:[geo.length,0,0,0]},geo);
const ids=scene.keys;
assert.equal(ids.length,1412);
send({op:'theme',x:'Longitude',y:'Latitude',field:'Longitude',method:'quantile',k:5});
let checks=0;
function linked(reply,keys) {
  const slots=new Uint32Array(wasm.memory.buffer,wasm.selected_slots_ptr(),wasm.selected_slots_len());
  assert.deepEqual(Array.from(slots,i=>ids[i]),keys);
  assert.equal(reply.selectedCount,keys.length);
  assert.equal(reply.bins.reduce((a,b)=>a+b,0),keys.length);
  const selected=[];
  for(let start=0;start<ids.length;start+=100) {
    const page=ids.slice(start,start+100);
    const {flags}=send({op:'flags',keys:page,start,request:++request});
    selected.push(...page.filter((key,i)=>flags[i]));
  }
  assert.deepEqual(selected,keys);
  checks++;
}
for (const {view,shape,a,b,first,moved} of cases) {
  const spec={view,shape,a,b,size:[512,384],click:false};
  if(shape==='rectangle') delete spec.shape; // compatibility with old calls
  const shift=([x,y])=>[x+37,y-11];
  const next={...spec,a:shift(a),b:shift(b)};
  send({op:'begin',mode:'replace'});
  linked(send({op:'preview',...spec}),first);
  linked(send({op:'finish',...spec}),first);
  for (const cancel of [true,false]) {
    send({op:'begin',mode:'replace'});
    linked(send({op:'preview',...next}),moved);
    if(cancel) linked(send({op:'cancel'}),first);
    else {
      linked(send({op:'finish',...next}),moved);
      linked(send({op:'undo'}),first);
    }
  }
}
assert.equal(checks,42);
const report={passed:true,rows:ids.length,gestures:cases.length,checks,flagsPages:request,
  cases:cases.map(({view,shape,first,moved})=>[view,shape,first.length,moved.length])};
if(process.argv[2])writeFileSync(process.argv[2]+'/brush17.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report));
