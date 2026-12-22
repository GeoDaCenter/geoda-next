import {readTable} from './tabular65.cjs';
import initSqlite from 'sql.js';
import * as duckdb from '@duckdb/duckdb-wasm';
import { LIMIT, literal, value, settings, engine } from './common.cjs';

// The SQL service receives a transferred snapshot. DuckDB-Wasm in turn
// transfers the backing store to its own Worker. Avoid a redundant slice
// for standalone arrays. Never expose trailing bytes in a pooled view.
function transfer(bytes) {
  return bytes.buffer instanceof ArrayBuffer && bytes.byteLength === bytes.buffer.byteLength
    ? bytes
    : new Uint8Array(bytes);
}

// MapInfo sidecars require directory enumeration that the restricted
// DuckDB-Wasm VFS cannot provide. Keep the SQL engine's permissions intact.
async function readMapInfo(files,preserveCrs){
  const map=require('../shared/mapinfo208.cjs');
  const fallback=map.header(files);
  const inputs=map.group(files).map(({name,bytes})=>new File([bytes],'input.'+map.suffix(name)));
  const worker=new Worker(new URL('./sql/vector-worker.js',self.location.href));
  let timer;
  try{
    return await new Promise((resolve,reject)=>{
      timer=setTimeout(()=>reject(Error('MapInfo read timed out.')),90000);
      worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data);
      worker.onerror=e=>reject(Error(e.message||'MapInfo reader failed.'));
      worker.postMessage({files:inputs,fallback,preserveCrs});
    });
  }finally{
    clearTimeout(timer);
    worker.terminate();
  }
}

export async function createEngine() {
  const base = new URL('./sql/', self.location.href);
  const worker = new Worker(new URL('duckdb-browser-eh.worker.js', base));
  const db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), worker);
  let conn;
  async function close() {
    try {
      if (conn) await conn.close();
    } finally {
      await db.terminate();
    }
  }
  try {
    await db.instantiate(new URL('duckdb-eh.wasm', base).href);
    await db.open({ maximumThreads: 1, query: { castBigIntToDouble: false, castDecimalToDouble: true } });
    conn = await db.connect();
    const run = (sql) => conn.query(sql);
    const dir = '/geoda-import/';
    await run('SET custom_extension_repository=' + literal(base.href.slice(0, -1)));
    await run('LOAD spatial');
    for (const sql of settings(dir)) await run(sql);
    return engine({
      readTable,readMapInfo,
      run,
      close,
      sqlite:()=>initSqlite({locateFile:name=>new URL(name,base).href}),
      async stage(files, use) {
        const names = [];
        try {
          for (const f of files) {
            await db.registerFileBuffer(dir + f.name, transfer(f.bytes));
            names.push(dir + f.name);
          }
          return await use(dir);
        } finally {
          for (const name of names) await db.dropFile(name);
        }
      },
      async loadIPC(bytes, use) {
        const name = '__input_' + crypto.randomUUID().replaceAll('-', '');
        await conn.insertArrowFromIPCStream(transfer(bytes), { name, create: true });
        try {
          return await use(name);
        } finally {
          await run('DROP TABLE ' + name);
        }
      },
      async query(sql, limit = LIMIT) {
        const t = await run(sql);
        const cols = t.schema.fields;
        const vectors = cols.map((_, j) => t.getChildAt(j));
        return {
          columns: cols.map((f) => f.name),
          types: cols.map((f) => String(f.type)),
          rows: Array.from({ length: Math.min(t.numRows, limit) }, (_, i) =>
            vectors.map((v) => value(v.get(i)))
          ),
          truncated: t.numRows > limit,
        };
      },
    });
  } catch (e) {
    await close();
    throw e;
  }
}
