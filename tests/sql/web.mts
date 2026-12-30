// Run the same self-contained fixture against the browser worker and native SQL.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawn,type ChildProcess} from 'node:child_process';
import {createServer} from 'node:http';
import {buildSync} from 'esbuild';

export async function web<T,>(run:(...args:never[])=>Promise<T>,
  payload:Uint8Array=fs.readFileSync(path.join(process.argv[2]!, 'Guerry.arrow'))):Promise<T> {
  const assets = new Map<string,string|Uint8Array>([['/data',payload],['/', '<script src="/launch.js"></script>'],
    ['/launch.js',`const w=new Worker('/test.js');
      const send=body=>fetch('/done',{method:'POST',body:JSON.stringify(body)});
      w.onmessage=e=>send(e.data);w.onerror=e=>send({error:e.message});`]]);
  for (const name of [
    'duckdb-browser-eh.worker.js',
    'duckdb-eh.wasm',
    'sql-wasm-browser.wasm',
    'v1.4.3/wasm_eh/parquet.duckdb_extension.wasm',
    'v1.4.3/wasm_eh/spatial.duckdb_extension.wasm',
  ])
    assets.set('/sql/'+name,fs.readFileSync('dist/web/sql/'+name));
  assets.set('/test.js',buildSync({
    stdin:{resolveDir:process.cwd(),contents:`
      import {createEngine} from './apps/sql/web.ts';
      import {createTools} from './apps/shared/data-tools.ts';
      fetch('/data').then(r=>r.arrayBuffer()).then(data=>(${run})(createEngine,createTools,new Uint8Array(data)))
        .then(result=>postMessage(result),e=>postMessage({error:e.message+' '+e.stack}));`},
    bundle:true,write:false,
  }).outputFiles[0]!.contents);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'geoda-tools-'));
  return new Promise((resolve,reject) => {
    let child:ChildProcess|undefined;
    const server = createServer((req,res)=>{
      if(req.url==='/done'){
        let text='';
        req.on('data',chunk=>text+=chunk);
        req.on('end',()=>{
          res.end();
          try {
            const data=JSON.parse(text);
            finish(data.error?Error(data.error):null,data);
          } catch(e){finish(e);}
        });
      } else if(req.url&&assets.has(req.url)){
        const type=req.url.endsWith('.wasm')?'application/wasm':req.url.endsWith('.js')?
          'text/javascript':req.url==='/'?'text/html':'application/octet-stream';
        res.setHeader('Content-Type',type);
        res.end(assets.get(req.url));
      } else res.writeHead(404).end();
    });
    const timeout=setTimeout(()=>finish(Error('Chrome timed out')),60000);
    let done=false;
    function finish(err:unknown,value?:T){
      if(done)return;
      done=true;
      clearTimeout(timeout);
      child?.kill();
      server.close();
      if(err)reject(err); else resolve(value!);
    }
    server.on('error',finish);
    server.listen(0,'127.0.0.1',()=>{
      child=spawn(process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        ['--headless','--disable-background-networking','--no-first-run','--user-data-dir='+dir,
          'http://127.0.0.1:'+(server.address() as import('node:net').AddressInfo).port],{stdio:'ignore'});
      child.on('error',finish);
      child.on('exit',()=>{
        fs.rmSync(dir,{recursive:true,force:true,maxRetries:3});
        finish(Error('Chrome closed before reporting'));
      });
    });
  });
}
