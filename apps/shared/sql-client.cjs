// The application owns keys and epochs. SQL results never define the source
// row order. Each session registers an immutable snapshot exactly once.
function createSession({ start, snapshot, current, subscribe = () => {} }) {
  let session;
  function close(reason = 'SQL session closed') {
    const old = session;
    if (!old) return;
    session = null;
    subscribe(false);
    old.stop?.();
    old.abort?.(Error(reason));
  }
  function refresh() {
    if (session && session.version !== current().version) close('The dataset changed.');
  }
  async function invoke({ epoch, op, sql, files, request: tool }) {
    if (!epoch || epoch !== current().epoch) throw Error('This dataset has been replaced.');
    refresh();
    if (op === 'close' || op === 'cancel') return close(op === 'cancel' ? 'Query canceled' : undefined);
    if (!['query', 'import', 'tools'].includes(op)) throw Error('Unknown SQL operation.');
    if (op === 'query' && (!sql?.trim() || sql.length > 1000000)) throw Error('Enter a query up to 1 MB.');
    if (op === 'import' && (!Array.isArray(files) || !files.length || files.length > 12 ||
         files.some(f => !(f.bytes instanceof Uint8Array) || !/^[^/\\\x00]{1,255}$/.test(f.name) || f.name === '..') ||
         files.reduce((n,f) => n + f.bytes.length, 0) > 64*1024*1024))
      throw Error('Choose spatial files up to 64 MiB in total.');
    if (session?.busy) throw Error('A query is already running.');
    if (!session) {
      session = {version:current().version};
      subscribe(true);
    }
    const s = session;
    const valid = () => {
      if (s !== session || s.version !== current().version) throw Error('Stale SQL snapshot');
    };
    s.busy = true;
    let timer;
    try {
      const canceled = new Promise((_, reject) => {
        s.abort = reject;
        timer = setTimeout(() => close('SQL timed out.'), 120000);
      });
      const run = async () => {
        if (!s.request) {
          const {keys, layers, pages, count, cleanup} = await snapshot(epoch);
          try {
            valid();
            const {stop, request} = start();
            s.stop = stop;
            s.keys = keys;
            if (pages) {
              for await (const page of pages) {
                valid();
                await request({op:'batch', ...page}, [page.bytes.buffer]);
                valid();
              }
              await request({op:'register', count});
            } else {
              await request({op:'register', layers}, layers.filter(b => b.buffer).map(b => b.buffer));
            }
            valid();
            s.request = request;
          } finally {
            await cleanup?.();
          }
        }
        const result = await s.request({op,sql,files,request:tool}, files?.map(f => f.bytes.buffer) || []);
        valid();
        if (op === 'tools') {
          return ['calculate','join','layer'].includes(tool?.op) ? {...result,sourceKeys:s.keys} : result;
        }
        return op === 'query' ? {...result,keys:s.keys} : {...result,layer:'overlay'};
      };
      return await Promise.race([run(), canceled]);
    } catch (e) {
      if (session === s && (!s.request || e.fatal)) close();
      throw e;
    } finally {
      clearTimeout(timer);
      s.busy = false;
      s.abort = null;
    }
  }
  return {invoke, close, refresh};
}

// Single-flight RPC. A canceled worker cannot satisfy a subsequent request.
function rpc(send, stop, listen) {
  let pending, failure;
  listen(({result,error}) => {
    const reply = pending;
    pending = null;
    if (error) reply?.reject(Error(error));
    else reply?.resolve(result);
  }, e => {
    failure = Object.assign(Error(e?.message || 'SQL worker exited'), {fatal:true});
    pending?.reject(failure);
    pending = null;
  });
  return {stop,request(message, transfers) {
    return new Promise((resolve,reject) => {
      if (failure) return reject(failure);
      pending = {resolve,reject};
      send(message,transfers);
    });
  }};
}

function version(epoch, layers) {
  return JSON.stringify([epoch, layers.map(({name,rows,active}) => [name,rows,active])]);
}
// File > Open and Add Layer use an independent, short-lived GDAL context.
// It cannot overwrite or depend on the Table editor's temporary relations.
async function readSpatial(start, files) {
  if (!files.length || files.reduce((n,f) => n + f.bytes.byteLength, 0) > 64*1024*1024)
    throw Error('Select a spatial file up to 64 MiB.');
  const worker = start();
  let timer;
  try {
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(Error('Spatial import timed out.')), 120000);
    });
    return await Promise.race([worker.request({op:'read',files}, files.map(f=>f.bytes.buffer)), timeout]);
  } finally {
    clearTimeout(timer);
    worker.stop();
  }
}
module.exports = { createSession, rpc, version, readSpatial };
