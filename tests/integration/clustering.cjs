const assert=require('node:assert/strict');
const fs=require('node:fs');
const {join}=require('node:path');
const {execFileSync}=require('node:child_process');
function exerciseData(specs,name,src,geo){
const tmp=fs.mkdtempSync(join(require('node:os').tmpdir(),'study18-'));
const recipe=join(tmp,'recipe.json');
fs.writeFileSync(recipe,JSON.stringify(specs));
let native;
try{
  native=JSON.parse(execFileSync('target/release/examples/study',[src,recipe],{maxBuffer:10*1024*1024}));
}finally{
  fs.unlinkSync(recipe);fs.rmdirSync(tmp);
}
const wasm=fs.readFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm');
const w=new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports;
function send(cmd,body=Buffer.alloc(0)){
  const header=Buffer.from(JSON.stringify(cmd));
  const ptr=w.prepare_command(header.length+body.length);
  assert(ptr);
  new Uint8Array(w.memory.buffer).set(Buffer.concat([header,body]),ptr);
  const offset=w.dispatch(header.length);
  const response=JSON.parse(Buffer.from(w.memory.buffer,offset,w.reply_len()));
  if(response.error) throw Error(response.error);
  return response;
}
const init=send({op:'open',name,format:'geojson',sizes:[geo.length,0,0,0]},geo);
const {epoch,rev}=init;
const data=send({op:'study',epoch,spec:{model:'data',geometry:false}}).result;
return {init,epoch,rev,data,send,native,w};
}
// Bundle the same TSX controls used in the app for static React assertions.
function loadAnalysisComponents(names) {
  const contents = names.map(name => `export * from './apps/shared/${name}.tsx';`).join('\n');
  const {outputFiles} = require('esbuild').buildSync({
    stdin: {contents, resolveDir: process.cwd()},
    platform: 'node',
    bundle: true,
    format: 'cjs',
    write: false,
    loader: {'.png': 'dataurl'},
    external: ['react', 'react-dom'],
  });
  const context = {module: {}, require};
  require('node:vm').runInNewContext(outputFiles[0].text, context);
  // Rendering reads the seed preference. Supply an empty store after module
  // initialization so the server bundle does not register browser listeners.
  context.window = {localStorage: {getItem: () => null}};
  return context.module.exports;
}
module.exports={exerciseData,loadAnalysisComponents};
