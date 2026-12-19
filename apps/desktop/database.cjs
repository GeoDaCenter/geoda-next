const { fork } = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const {createSession, rpc, version, readSpatial} = require('../shared/sql-client.cjs');

function start() {
  // Keep the native DB off Electron's event loop. Terminating the process
  // cancels even a long-running native query or a stalled extension call.
  const fsSync = require('node:fs');
  const tmp = fsSync.mkdtempSync(path.join(os.tmpdir(), 'geoda-sql-'));
  const worker = fork(path.join(__dirname, 'sql-worker.cjs'), [], {
    env: {...process.env, TMPDIR:tmp, ELECTRON_RUN_AS_NODE:'1'},
    serialization:'advanced',
  });
  worker.once('exit', () => fs.rm(tmp,{recursive:true,force:true}).catch(e => console.warn(e.message)));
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
    let timeout;
    try {
      const result = await new Promise((resolve, reject) => {
        pending.set(request, resolve);
        timeout = setTimeout(() => reject(Error('Arrow export timed out')), 60000);
        send({op:'snapshot', directory, epoch, request});
      });
      if (result.error) throw Error(result.error);
      if (result.epoch !== epoch || result.keys.length !== state().rows) throw Error('Stale Arrow export');
      const layers = [];
      for (let i=0; i<result.layers; i++)
        layers.push(await fs.readFile(path.join(directory, i+'.arrow')));
      return {keys: result.keys, layers};
    } finally {
      clearTimeout(timeout);
      pending.delete(request);
      await fs.rm(directory, {recursive:true,force:true});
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
  async function convert(file) {
    const info = await fs.stat(file);
    if (!info.isFile() || info.size > 64*1024*1024) throw Error('Choose a spatial file up to 64 MiB.');
    const {geojson} = await readSpatial(start, [{name:path.basename(file),bytes:await fs.readFile(file)}]);
    if (Buffer.byteLength(geojson) > 64*1024*1024) throw Error('Converted file exceeds 64 MiB.');
    const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'geoda-gdal-'));
    const name = path.parse(file).name + '.geojson';
    const target = path.join(directory, name);
    const cleanup = () => fs.rm(directory, {recursive:true,force:true});
    try {
      await fs.writeFile(target, geojson, {flag:'wx'});
      return {target,cleanup};
    } catch (e) {
      await cleanup();
      throw e;
    }
  }
  return {...db, convert, complete: result => pending.get(result.request)?.(result)};
};
