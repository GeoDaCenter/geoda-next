// Run the same recipes in WebAssembly and native Rust using a project
// serialized by the Web engine (weights, optional time groups and row keys).
const assert=require('node:assert/strict'),fs=require('node:fs'),{join}=require('node:path');
const {execFileSync}=require('node:child_process'),{createHash}=require('node:crypto');

function localAnalysis(out,name,legacy,source='assets/demo/'+name+'.geojson'){
  assert(out,'Supply an output directory');fs.mkdirSync(out,{recursive:true});
  const bytes=fs.readFileSync(source);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),legacy.fixture);
  const rows=JSON.parse(bytes).features.map(f=>f.properties);

  const w=new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm'))).exports;
  let epoch='0',rev='0';
  function send(message,body=Buffer.alloc(0)){
    const header=Buffer.from(JSON.stringify({epoch,...message}));
    const pos=w.prepare_command(header.length+body.length);assert(pos);
    new Uint8Array(w.memory.buffer).set(Buffer.concat([header,body]),pos);
    const reply=w.dispatch(header.length);
    const r=JSON.parse(Buffer.from(w.memory.buffer,reply,w.reply_len()));
    if(message.op==='begin' && r===null)return null; // A brush begins without a scene update.
    if(r.error)throw Error(r.error);
    if(r.epoch)epoch=r.epoch;if(r.rev)rev=r.rev;
    return r;
  }
  const open=(bytes,format)=>send({op:'open',name,format,sizes:[bytes.length,0,0,0]},bytes);
  const opened=open(bytes,'geojson');

  const run=spec=>send({op:'study',spec}).result;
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
  function check(id,recipe){
    const file=join(out,id+'.gdan'),calc=join(out,id+'-recipe.json');
    fs.writeFileSync(file,send({op:'save'}).text);
    fs.writeFileSync(calc,JSON.stringify(recipe,null,2));
    const native=JSON.parse(execFileSync('target/release/examples/study',[file,calc],{maxBuffer:10*1024*1024}));
    const result={};
    for(const [name,spec] of Object.entries(recipe)){
      result[name]=run(spec);
      same(result[name],native[name]);
    }
    return result;
  }
  function write(id,report){
    Object.assign(report,{source,revision:legacy.revision,passed:true,comparisons,maxError});
    fs.writeFileSync(join(out,id+'.json'),JSON.stringify(report,null,2));
    console.log(JSON.stringify(report));
  }
  function arrow(){
    const pointer=w.arrow_ipc(-1);
    assert(pointer,'Missing Arrow IPC for the active layer');
    return new Uint8Array(w.memory.buffer,pointer,w.reply_len()).slice();
  }
  return {rows,opened,run,open,send,check,same,write,arrow,metrics:()=>({comparisons,maxError}),get rev(){return rev;}};
}
module.exports={localAnalysis};
