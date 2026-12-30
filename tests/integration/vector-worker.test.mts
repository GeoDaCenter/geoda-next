import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {runInNewContext} from 'node:vm';
import {bundleVectorWorkers} from '../../apps/sql/bundle-vector-workers.mts';

test('classic vector worker loads GDAL and its lazy export script without a module loader',async t=>{
  const out=mkdtempSync(path.join(tmpdir(),'vector-workers-'));
  t.after(()=>rmSync(out,{force:true,recursive:true}));
  bundleVectorWorkers(out);
  const loaded: string[]=[], replies: unknown[]=[];
  const self={
    location:{href:'https://example.invalid/sql/vector-worker.js'},
    initGdalJs:async()=>({open:async()=>({datasets:[]})}),
    postMessage:(message: unknown)=>replies.push(message),
    onmessage:undefined as undefined|((event: {data: object})=>Promise<void>)
  };
  const load=(file: string)=>runInNewContext(readFileSync(path.join(out,file),'utf8'),{self,URL,importScripts});
  function importScripts(url: string){
    loaded.push(url);
    if(url==='./vector-export.js')load('vector-export.js');
    else assert.equal(url,'./gdal3.js');
  }
  load('vector-worker.js');
  assert.ok(self.onmessage);
  await self.onmessage({data:{files:[]}});
  await self.onmessage({data:{files:[],target:'invalid'}});
  assert.deepEqual(loaded,['./gdal3.js','./vector-export.js']);
  assert.deepEqual(structuredClone(replies),[
    {error:'Choose one vector dataset.'},{error:'Choose a supported GIS export format.'}
  ]);
});
