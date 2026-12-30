import type {Query} from '../shared/project-storage.ts';
import type {ViewArchive} from '../shared/layer-views.ts';
import * as format from '../shared/project-db.ts';
import * as duckdb from '@duckdb/duckdb-wasm';

type ProjectConn = duckdb.AsyncDuckDBConnection;

function database(bytes: null, use: (run: Query) => unknown): Promise<Uint8Array<ArrayBuffer>>;
function database<T>(bytes: Uint8Array<ArrayBuffer>, use: (run: Query) => T): Promise<Awaited<T>>;
async function database(bytes: Uint8Array<ArrayBuffer> | null,use: (run: Query) => unknown){
  const base = new URL('./sql/', self.location.href);
  const worker = new Worker(new URL('duckdb-browser-eh.worker.js', base));
  const db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), worker);
  const file='workspace.duckdb';
  let conn: ProjectConn | undefined;
  try{
    await db.instantiate(new URL('duckdb-eh.wasm', base).href);
    await db.open({maximumThreads:1});
    // 12 KiB empty DuckDB v1.4.4 file, gzip compressed. DuckDB-Wasm
    // requires an existing, valid buffer for writable in-memory files.
    const seed='H4sIAAAAAAAAE+3XMQqCABQG4IJAD9HWLiVSTRIUODQHbhGJR/AY0tCFvIiH6AI1SARB4SJEfN/y83iPt//XWzOLL8dsd9juN6N+qkWURMnn/bIoTuf1PC7Lng8BAACAQa2qvJ2mQf2c729el5Muwi7GX37q/wAAAPBb9H8AAAD4fw+NUbrtADAAAA==';
    const blank=async()=>new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(seed),c=>c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    await db.registerFileBuffer(file,bytes||await blank());
    conn=await db.connect();
    const run=(sql: string)=>conn!.query(sql);
    await format.restrict(run,[file,file+'.wal']);
    await run("ATTACH 'workspace.duckdb' AS gda"+(bytes?" (TYPE DUCKDB, READ_ONLY)":" (TYPE DUCKDB)"));
    const result=await use(async (sql: string)=>{
      const t=await run(sql);
      return Array.from({length:t.numRows},(_,i)=>t.schema.fields.map((_: unknown,j: number)=>t.getChildAt(j)!.get(i)));
    });
    if(bytes)return result;
    await db.flushFiles();
    return await db.copyFileToBuffer(file);
  }finally{
    try{await conn?.close()}finally{await db.terminate()}
  }
}

export async function pack(text: string,views: ViewArchive){
  text=format.attachViews(text,views);
  const bytes=await database(null,run=>format.write(run,text));
  format.header(bytes);
  if(await database(bytes.slice(),format.read)!==text)throw Error('Database round trip changed project data.');
  return bytes;
}
export async function unpack(file: File){
  if(file.size>format.maxFile)throw Error('Choose a project up to 512 MiB.');
  const bytes=new Uint8Array(await file.arrayBuffer());
  format.header(bytes);
  const text=await database(bytes,format.read);
  const opened=format.detachViews(text);
  return {file:new File([opened.text],'workspace.gdan'),views:opened.views};
}
