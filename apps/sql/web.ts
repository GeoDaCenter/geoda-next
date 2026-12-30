import map from '../shared/mapinfo.ts';
import type {LegacyRecord} from '../shared/types.ts';
import {vectorRead} from './vector-reader.ts';
import {readTable} from './import-tabular.ts';
import initSqlite from 'sql.js';
import * as duckdb from '@duckdb/duckdb-wasm';
import { type Snapshot, LIMIT, literal, value, settings, engine } from './common.ts';

type WebConn = duckdb.AsyncDuckDBConnection;

// The SQL service receives a transferred snapshot. DuckDB-Wasm in turn
// transfers the backing store to its own Worker. Avoid a redundant slice
// for standalone arrays. Never expose trailing bytes in a pooled view.
function transfer(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  return bytes.buffer instanceof ArrayBuffer && bytes.byteLength === bytes.buffer.byteLength
    ? bytes as Uint8Array<ArrayBuffer>
    : new Uint8Array(bytes);
}

// MapInfo sidecars require directory enumeration that the restricted
// DuckDB-Wasm VFS cannot provide. Keep the SQL engine's permissions intact.
async function readMapInfo(files: {name: string; bytes: Uint8Array<ArrayBuffer>}[],preserveCrs: boolean){
  const fallback=map.header(files);
  const inputs=map.group(files).map(({name,bytes}: { name: string; bytes: BlobPart })=>new File([bytes],'input.'+map.suffix(name)));
  return vectorRead({files:inputs,fallback,preserveCrs});
}

export async function createEngine() {
  const base = new URL('./sql/', self.location.href);
  const worker = new Worker(new URL('duckdb-browser-eh.worker.js', base));
  const db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), worker);
  let conn: WebConn;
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
    const run = (sql: string) => conn.query(sql);
    const dir = '/geoda-import/';
    await run('SET custom_extension_repository=' + literal(base.href.slice(0, -1)));
    await run('LOAD spatial');
    await run('LOAD parquet');
    for (const sql of settings(dir)) await run(sql);
    return engine({
      readTable,readMapInfo,
      run,
      close,
      sqlite:()=>initSqlite({locateFile:name=>new URL(name,base).href}),
      async encodeVector(bytes: BlobPart,target: string){
        const reply=await vectorRead({files:[new File([bytes],'source.gpkg')],target});
        if(!reply.parts)throw Error('Missing converted output.');
        return reply.parts;
      },
      async output(write: (file: string) => unknown){
        const file=dir+'output-'+crypto.randomUUID()+'.parquet';
        await db.registerEmptyFileBuffer(file);
        try{
          await write(file);
          await db.flushFiles();
          const bytes=await db.copyFileToBuffer(file);
          if(!bytes.length)throw Error('Empty Parquet output.');
          return bytes;
        }finally{await db.dropFile(file)}
      },
      async stage<T>(files: {name: string; bytes: Uint8Array}[], use: (name: string) => Promise<T>) {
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
      async loadIPC<T>(bytes: Snapshot, use: (name: string) => Promise<T>) {
        if(!(bytes instanceof Uint8Array))throw Error('Expected Arrow bytes.');
        const name = '__input_' + crypto.randomUUID().replaceAll('-', '');
        await conn.insertArrowFromIPCStream(transfer(bytes), { name, create: true });
        try {
          return await use(name);
        } finally {
          await run('DROP TABLE ' + name);
        }
      },
      async query(sql: string, limit = LIMIT) {
        const t = await run(sql);
        const cols = t.schema.fields;
        const vectors = cols.map((_: unknown, j: number) => t.getChildAt(j));
        return {
          columns: cols.map((f) => f.name),
          types: cols.map((f) => String(f.type)),
          rows: Array.from({ length: Math.min(t.numRows, limit) }, (_, i) =>
            vectors.map((v) => value(v!.get(i)))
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
