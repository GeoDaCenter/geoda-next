import {DuckDBInstance} from '@duckdb/node-api';
import {createRequire} from 'node:module';
import {Worker} from 'node:worker_threads';
import {readTable} from './import-tabular.ts';
import type {SqlJsStatic} from 'sql.js';
const require=createRequire(import.meta.url);
import {mkdtemp,writeFile,rm,rename,stat,readFile} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {LIMIT,literal,value,settings,engine,type Input,type Parts} from './common.ts';

async function createEngine() {
  const db = await DuckDBInstance.create(':memory:', { threads: '1' });
  const conn = await db.connect();
  const root = await mkdtemp(path.join(os.tmpdir(), 'geoda-query-'));
  const run = (sql: string) => conn.run(sql);
  async function close() {
    conn.closeSync();
    db.closeSync();
    await rm(root, { recursive: true, force: true });
  }
  async function stage<T>(files: Input[], use: (dir:string)=>Promise<T>) {
    const dir = await mkdtemp(path.join(root, 'stage-'));
    try {
      for (const f of files) await writeFile(path.join(dir, f.name), f.bytes, { flag: 'wx' });
      return await use(dir + '/');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }
  try {
    for (const ext of ['spatial', 'nanoarrow']) {
      const file = path.resolve(import.meta.dirname, '../../dist/sql-native/' + ext + '.duckdb_extension');
      await run('LOAD ' + literal(file));
    }
    for (const sql of settings(root + '/')) await run(sql);
    return engine({
      readTable,
      run,
      stage,
      encodeVector(bytes,format){
        return stage([{name:'source.gpkg',bytes}],async dir=>{
          const worker=new Worker(new URL('./vector-export-node.mts',import.meta.url),{workerData:{input:dir+'source.gpkg',format}});
          try{
            return await new Promise<Parts>((resolve,reject)=>{
              worker.once('message',data=>data.error?reject(Error(data.error)):resolve(data.parts));
              worker.once('error',reject);
              worker.once('exit',()=>reject(Error('Vector writer exited without a result.')));
            });
          }finally{await worker.terminate()}
        });
      },
      output(write){
        return stage([],async dir=>{
          const file=dir+'output.parquet';
          await write(file);
          if((await stat(file)).size>96*1024*1024)throw Error('Export exceeds 96 MiB.');
          return new Uint8Array(await readFile(file));
        });
      },
      close,
      sqlite:():Promise<SqlJsStatic>=>require('../../dist/sql-native/sql-wasm.js')(),
      loadIPC(bytes, use) {
        const useArrow = (dir:string) => use('read_arrow(' + literal(dir + 'project.arrow') + ')');
        if (bytes instanceof Uint8Array) return stage([{ name: 'project.arrow', bytes }], useArrow);
        // Only the main process can initiate registration. Move the completed
        // Rust stream inside DuckDB's restricted staging root for this scan.
        if (!/^\d+\.arrow$/.test(path.basename(bytes.file)) ||
            !/^geoda-ipc-[A-Za-z0-9]+$/.test(path.basename(path.dirname(bytes.file))))
          throw Error('Unexpected Arrow snapshot');
        return stage([], async dir => {
          await rename(bytes.file, dir + 'project.arrow');
          return useArrow(dir);
        });
      },
      async query(sql, limit = LIMIT) {
        const r =
          limit === Infinity ? await conn.runAndReadAll(sql) : await conn.runAndReadUntil(sql, limit + 1);
        const rows = r.getRowsJS();
        return {
          columns: r.columnNames(),
          types: r.columnTypes().map(String),
          rows: rows.slice(0, limit).map((row) => row.map(value)),
          truncated: rows.length > limit,
        };
      },
    });
  } catch (e) {
    await close();
    throw e;
  }
}
export { createEngine };
