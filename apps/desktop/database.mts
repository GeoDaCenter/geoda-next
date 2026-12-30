import {fork,type ChildProcess} from 'node:child_process';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createSession,rpc,version,readSpatial,gridFile,type LayerHandle} from '../shared/sql-client.ts';
import {errorMessage} from '../shared/errorMessage.ts';
import {isRecord,isStringList,isList,safeInteger} from '../shared/guards.ts';
import {companions} from './recent-sources.mts';

type Bytes = Uint8Array<ArrayBuffer>;
type Epoch = string|number;
type State = {rows:number;epoch:Epoch;project?:{layers:Parameters<typeof version>[1]}};
type Outbound = {op:'snapshot';directory:string;epoch:Epoch;request:number}|{op:'sqlsubscribe';enabled:boolean};
const activeWorkers = new Map<ChildProcess,Promise<void>>();
const directories = new Set<string>();
async function remove(directory:string) {
  await fs.rm(directory, {recursive:true,force:true});
  directories.delete(directory);
}
// Electron exits immediately with app.exit. Finish worker and staging file
// cleanup first, including an in-flight export when the toolbar is closed.
async function shutdown() {
  const workers = Array.from(activeWorkers);
  for (const [worker] of workers) worker.kill();
  await Promise.all(workers.map(([,done])=>done));
  await Promise.allSettled(Array.from(directories,remove));
}
function start() {
  // Keep the native DB off Electron's event loop. Terminating the process
  // cancels even a long-running native query or a stalled extension call.
  const tmp = fsSync.mkdtempSync(path.join(os.tmpdir(), 'geoda-sql-'));
  const worker = fork(new URL('./sql-worker.mts', import.meta.url), [], {
    env: {...process.env, TMPDIR:tmp, ELECTRON_RUN_AS_NODE:'1'},
    serialization:'advanced',
  });
  directories.add(tmp);
  activeWorkers.set(worker, new Promise(resolve => worker.once('close', async () => {
    try { await remove(tmp); } catch (e) { console.warn(errorMessage(e)); }
    activeWorkers.delete(worker);
    resolve();
  })));
  return rpc(message => worker.send(message), () => worker.kill(), (receive, failed) => {
    worker.on('message', receive);
    worker.on('exit', () => failed(Error('The database process stopped.')));
    worker.on('error', failed);
  });
}

export function database(send:(message:Outbound)=>void, state:()=>State) {
  let serial = 0;
  const pending = new Map<number,(reply:Record<string,unknown>)=>void>();
  async function snapshot(epoch:Epoch) {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'geoda-ipc-'));
    const request = ++serial;
    let timeout:NodeJS.Timeout|undefined, handedOff = false;
    directories.add(directory);
    const cleanup = () => remove(directory);
    try {
      const result = await new Promise<Record<string,unknown>>((resolve, reject) => {
        pending.set(request, resolve);
        timeout = setTimeout(() => reject(Error('Arrow export timed out')), 60000);
        send({op:'snapshot', directory, epoch, request});
      });
      if (result.error) throw Error(String(result.error));
      const {batches,layers:count}=result;
      if (!isStringList(result.keys)||!safeInteger(count)||count<1||!isList(batches)||
          batches.length!==count||!batches.every(n=>safeInteger(n)&&n>=0)) throw Error('Invalid Arrow export');
      if (result.epoch !== epoch || result.keys.length !== state().rows) throw Error('Stale Arrow export');
      // Only send private file descriptors to the SQL child. No whole-layer
      // Buffer is read, cloned or re-serialized by Electron.
      const layers = Array.from({length:count}, (_, i) => ({
        file:path.join(directory, i+'.arrow'), batches:batches[i],
      }));
      handedOff = true;
      return {keys:result.keys, layers, cleanup};
    } finally {
      clearTimeout(timeout);
      pending.delete(request);
      if (!handedOff) await cleanup();
    }
  }
  const db = createSession({
    snapshot, start,
    current: () => {
      const {epoch,project} = state();
      return {epoch,version: version(epoch,project?.layers??[])};
    },
    subscribe: enabled => send({op:'sqlsubscribe', enabled}),
  });
  async function convert(file:string,layer?:string) {
    if(/\.(mif|mid|tab)$/i.test(file)){
      const parts=await companions(file);
      const files=[];
      let size=0;
      for(const part of parts){
        const handle=await fs.open(part,fsSync.constants.O_RDONLY|fsSync.constants.O_NOFOLLOW);
        try{
          const info=await handle.stat();
          if(!info.isFile()||(size+=info.size)>64*1024*1024)throw Error('Choose spatial files up to 64 MiB in total.');
          files.push({name:path.basename(part),bytes:await handle.readFile()});
        }finally{await handle.close()}
      }
      const {geojson}=await readSpatial(start,files,{preserveCrs:true});
      return stageOpen(file,geojson);
    }
    const info = await fs.stat(file);
    if (!info.isFile() || info.size > 64*1024*1024) throw Error('Choose a spatial file up to 64 MiB.');
    const files=[{name:path.basename(file),bytes:await fs.readFile(file)}];
    if(/\.zip$/i.test(file)){
      const {shp,dbf,prj,cpg,fields}=await readSpatial(start,files,{shapeZip:true});
      return {...await stageOpen(file,shp,'.shp',{dbf,prj,cpg}),fields};
    }
    const choose=/\.(kml|gpkg)$/i.test(file);
    // Keep the original bytes for the picker. The worker transfers its input.
    const bytes=choose?Uint8Array.from(files[0]!.bytes):null;
    const {geojson,layers,csv,options}=await readSpatial(start,files,{choose,layer:/\.gpkg$/i.test(file)?layer:undefined});
    if(csv)return {...await stageOpen(file,csv,'.csv'),options};
    if(choose&&layers)return {layers,bytes};
    return stageOpen(file,geojson);
  }
  async function packageFile(bytes:Bytes,layer:string|null,kind='gpkg') {
    const files=[{name:'database.'+kind,bytes}];
    if(layer===null)return readSpatial(start,files,{list:true});
    const {geojson,csv,options}=await readSpatial(start,files,{layer,preserveCrs:true});
    const name=layer.replace(/[^\p{L}\p{N} _-]/gu,'_').slice(0,40).trim()||'features';
    if(csv)return {...await stageOpen(name+'.'+(kind==='gdb.zip'?'gdb':kind),csv,'.csv'),options};
    return stageOpen(name+'.'+(kind==='gdb.zip'?'gdb':kind),geojson);
  }
  function tableFile(file:string,bytes:Bytes,sheet?:string){
    return readSpatial(start,[{name:path.basename(file),bytes}],{tabular:true,sheet});
  }
  async function stageOpen(file:string,geojson:unknown,extension='.geojson',sidecars:Record<string,unknown>={}) {
    if(typeof geojson!=='string'&&!(geojson instanceof Uint8Array))throw Error('Invalid spatial data.');
    if (Buffer.byteLength(geojson) > 64*1024*1024) throw Error('Converted file exceeds 64 MiB.');
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'geoda-gdal-'));
    const name = path.parse(file).name + extension;
    const target = path.join(directory, name);
    directories.add(directory);
    const cleanup = () => remove(directory);
    try {
      await fs.writeFile(target, geojson, {flag:'wx'});
      for(const suffix of ['dbf','prj','cpg']){
        const data=sidecars[suffix];
        if(!data)continue;
        if(typeof data!=='string'&&!(data instanceof Uint8Array))throw Error('Invalid sidecar data.');
        await fs.writeFile(target.slice(0,-4)+'.'+suffix,data,{flag:'wx'});
      }
      return {target,cleanup};
    } catch (e) {
      await cleanup();
      throw e;
    }
  }
  async function stageLayer(epoch:Epoch, descriptor:LayerHandle) {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'geoda-layer-'));
    directories.add(directory);
    const target = path.join(directory, 'layer.geojson');
    try {
      const handle = await fs.open(target, 'wx', 0o600);
      try {
        await db.readLayer(epoch, descriptor, bytes => handle.writeFile(bytes));
      } finally {
        await handle.close();
      }
      return {target, cleanup:()=>remove(directory)};
    } catch (e) {
      await remove(directory);
      throw e;
    }
  }
  function stageProject(){
    const directory=fsSync.mkdtempSync(path.join(os.tmpdir(),'geoda-project-'));
    directories.add(directory);
    return {target:path.join(directory,'snapshot.gdan'),cleanup:()=>remove(directory)};
  }
  async function project(source:string,target:string,save=false,views?:unknown,expected?:string|null){
    const worker=start();
    try{return await worker.request({op:'project',source,target,save,views,expected})}
    finally{worker.stop()}
  }
  return {...db, gridFile:(message:Record<string,unknown>)=>gridFile(start,message), stageProject, project, stageLayer, convert, packageFile, tableFile,
    stageTable:(file:string,csv:Bytes|string)=>stageOpen(file,csv,'.csv'), webFile:(bytes:Bytes)=>stageOpen('Web Features.geojson',bytes), shutdown, complete(result:unknown) {
      if(isRecord(result)&&safeInteger(result.request))pending.get(result.request)?.(result);
    }};
};
