import {app,BrowserWindow,session} from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import esbuild from 'esbuild';
import samples from '../apps/shared/classic-samples.json' with {type:'json'};
import BookSamplesData from '../apps/shared/book-samples.json' with {type:'json'};
import ExtraSamplesData from '../apps/shared/extra-samples.json' with {type:'json'};
// Run with the existing Electron after the WebAssembly build. All resources
// come from the checkout through an in-memory session, with no HTTP server.
const root=path.resolve(import.meta.dirname,'..');
const catalog={...BookSamplesData,...ExtraSamplesData};
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'sample-previews-'));
app.setPath('userData',tmp);
app.setPath('sessionData',tmp);
app.commandLine.appendSwitch('force-device-scale-factor','2');
if(process.platform==='darwin')app.setActivationPolicy('accessory');
const hash=(bytes:string|Uint8Array)=>createHash('sha256').update(bytes).digest('hex');
async function run(){
  await app.whenReady();
  const origin='https://preview.invalid';
  const local=session.fromPartition('sample-previews');
  const routes=new Map<string,[string,string|Uint8Array]>([['/index.html',['text/html',`<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'wasm-unsafe-eval'"><canvas></canvas><script src="preview.js"></script>`]],
    ['/geoda.wasm',['application/wasm',fs.readFileSync(path.join(root,'target/wasm32-unknown-unknown/release/geoda_plot_core.wasm'))]]]);
  for(const [file,entry] of [['preview','tools/sample-previews.ts'],['worker','apps/web/worker.ts']] as const){
    const result=esbuild.buildSync({absWorkingDir:root,entryPoints:[entry],bundle:true,write:false,loader:{'.wgsl':'text'}});
    routes.set('/'+file+'.js',['text/javascript',result.outputFiles[0]!.contents]);
  }
  const expected:Record<string,object>={};
  for(const id of Object.keys(samples)){
    const name=id+'.geojson',bytes=fs.readFileSync(path.join(root,'assets/demo',name));
    routes.set('/'+name,['application/geo+json',bytes]);
    const {rows,geometry}=catalog[id as keyof typeof catalog];
    expected[id]={rows,geometry};
  }
  local.protocol.handle('https',req=>{
    const url=new URL(req.url),route=url.origin===origin&&routes.get(url.pathname);
    if(!route)return new Response(null,{status:404});
    return new Response(typeof route[1]==='string'?route[1]:Uint8Array.from(route[1]),{headers:{'Content-Type':route[0]}});
  });
  const win=new BrowserWindow({show:false,webPreferences:{session:local,sandbox:true,backgroundThrottling:false}});
  win.webContents.on('console-message',event=>{if(event.level==='error')console.error(event.message)});
  await win.loadURL(origin+'/index.html');
  const captures=await win.webContents.executeJavaScript('captureSamples('+JSON.stringify(expected)+')');
  const manifest:Record<string,{sha256:string;file:string;source:string}>={},images=new Map<string,Buffer>();
  for(const [id,layer] of Object.entries(samples)){
    const {png,...meta}=captures[id],bytes=Buffer.from(png,'base64');
    const file=layer.replaceAll(' ','')+'.png';
    images.set(file,bytes);
    manifest[id]={file,...meta,source:hash(routes.get('/'+id+'.geojson')![1]),sha256:hash(bytes)};
    console.log(id,meta.geometry,meta.rows,meta.field,meta.method,bytes.length);
  }
  if(new Set(Object.values(manifest).map(v=>v.sha256)).size!==Object.keys(samples).length)
    throw Error('Repeated sample preview');
  const write=process.argv.includes('--write');
  const dir=write?path.join(root,'assets/samples'):tmp;
  for(const [file,bytes] of images)fs.writeFileSync(path.join(dir,file),bytes);
  fs.writeFileSync(path.join(dir,'previews.json'),JSON.stringify(manifest,null,2)+'\n');
  if(write){
    const sums=path.join(root,'assets/checksums.txt');
    const contents=fs.readFileSync(sums,'utf8').replace(/^\w+ {2}assets\/samples\/(.+\.png)$/gm,
      (line,file)=>images.has(file)?hash(images.get(file)!)+'  assets/samples/'+file:line);
    fs.writeFileSync(sums,contents);
  }
  console.log('Captured',images.size,'maps in',dir);
}
run().then(()=>app.exit(0),err=>{console.error(err);app.exit(1)});
