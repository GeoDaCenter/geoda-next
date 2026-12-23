const { fork } = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {createSession, rpc, version, readSpatial} = require('../shared/sql-client.cjs');

const activeWorkers = new Map();
const directories = new Set();
async function remove(directory) {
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
  const fsSync = require('node:fs');
  const tmp = fsSync.mkdtempSync(path.join(os.tmpdir(), 'geoda-sql-'));
  const worker = fork(path.join(__dirname, 'sql-worker.cjs'), [], {
    env: {...process.env, TMPDIR:tmp, ELECTRON_RUN_AS_NODE:'1'},
    serialization:'advanced',
  });
  directories.add(tmp);
  activeWorkers.set(worker, new Promise(resolve => worker.once('close', async () => {
    try { await remove(tmp); } catch (e) { console.warn(e.message); }
    activeWorkers.delete(worker);
    resolve();
  })));
  return rpc(message => worker.send(message), () => worker.kill(), (receive, failed) => {
    worker.on('message', receive);
    worker.on('exit', () => failed(Error('The database process stopped.')));
    worker.on('error', failed);
  });
}

module.exports = function database(send, state) {
  let serial = 0;
  const pending = new Map();
  async function snapshot(epoch) {
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'geoda-ipc-'));
    const request = ++serial;
    let timeout, handedOff = false;
    directories.add(directory);
    const cleanup = () => remove(directory);
    try {
      const result = await new Promise((resolve, reject) => {
        pending.set(request, resolve);
        timeout = setTimeout(() => reject(Error('Arrow export timed out')), 60000);
        send({op:'snapshot', directory, epoch, request});
      });
      if (result.error) throw Error(result.error);
      if (result.epoch !== epoch || result.keys.length !== state().rows) throw Error('Stale Arrow export');
      // Only send private file descriptors to the SQL child. No whole-layer
      // Buffer is read, cloned or re-serialized by Electron.
      const layers = Array.from({length:result.layers}, (_, i) => ({
        file:path.join(directory, i+'.arrow'), batches:result.batches[i],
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
      return {epoch,version: version(epoch,project.layers)};
    },
    subscribe: enabled => send({op:'sqlsubscribe', enabled}),
  });
  async function convert(file,layer) {
    if(/\.(mif|mid|tab)$/i.test(file)){
      const parts=await require('./recent101.cjs').companions(file);
      const files=[];
      let size=0;
      for(const part of parts){
        const handle=await fs.open(part,require('node:fs').constants.O_RDONLY|require('node:fs').constants.O_NOFOLLOW);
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
    const bytes=choose?Uint8Array.from(files[0].bytes):null;
    const {geojson,layers,csv,options}=await readSpatial(start,files,{choose,layer:/\.gpkg$/i.test(file)?layer:undefined});
    if(csv)return {...await stageOpen(file,csv,'.csv'),options};
    if(choose&&layers)return {layers,bytes};
    return stageOpen(file,geojson);
  }
  async function packageFile(bytes,layer,kind='gpkg') {
    const files=[{name:'database.'+kind,bytes}];
    if(layer===null)return readSpatial(start,files,{list:true});
    const {geojson,csv,options}=await readSpatial(start,files,{layer,preserveCrs:true});
    const name=layer.replace(/[^\p{L}\p{N} _-]/gu,'_').slice(0,40).trim()||'features';
    if(csv)return {...await stageOpen(name+'.'+(kind==='gdb.zip'?'gdb':kind),csv,'.csv'),options};
    return stageOpen(name+'.'+(kind==='gdb.zip'?'gdb':kind),geojson);
  }
  function tableFile(file,bytes,sheet){
    return readSpatial(start,[{name:path.basename(file),bytes}],{tabular:true,sheet});
  }
  async function stageOpen(file,geojson,extension='.geojson',sidecars={}) {
    if (Buffer.byteLength(geojson) > 64*1024*1024) throw Error('Converted file exceeds 64 MiB.');
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'geoda-gdal-'));
    const name = path.parse(file).name + extension;
    const target = path.join(directory, name);
    directories.add(directory);
    const cleanup = () => remove(directory);
    try {
      await fs.writeFile(target, geojson, {flag:'wx'});
      for(const suffix of ['dbf','prj','cpg']){
        if(sidecars[suffix])await fs.writeFile(target.slice(0,-4)+'.'+suffix,sidecars[suffix],{flag:'wx'});
      }
      return {target,cleanup};
    } catch (e) {
      await cleanup();
      throw e;
    }
  }
  async function stageLayer(epoch, descriptor) {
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
    const directory=require('node:fs').mkdtempSync(path.join(os.tmpdir(),'geoda-project-'));
    directories.add(directory);
    return {target:path.join(directory,'snapshot.gdan'),cleanup:()=>remove(directory)};
  }
  async function project(source,target,save=false,views,expected){
    const worker=start();
    try{return await worker.request({op:'project',source,target,save,views,expected})}
    finally{worker.stop()}
  }
  return {...db, gridFile:message=>require('../shared/sql-client.cjs').gridFile(start,message), stageProject, project, stageLayer, convert, packageFile, tableFile,
    stageTable:(file,csv)=>stageOpen(file,csv,'.csv'), webFile:bytes=>stageOpen('Web Features.geojson',bytes), shutdown, complete: result => pending.get(result.request)?.(result)};
};
