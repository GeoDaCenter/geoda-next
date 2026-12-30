import {errorMessage} from './errorMessage.ts';
import {isRecord,isList,isStringList,oneOf,safeInteger} from './guards.ts';

type Epoch = number|string;
type Bytes = Uint8Array<ArrayBuffer>;
type Packet = Record<string,unknown>;
type Input = {name:string;bytes:Bytes};
type Page = {bytes:Bytes;index:number;total:number;offset:number;rows:number};
type Snapshot = {keys:string[];cleanup?:()=>Promise<void>} & (
  | {pages:AsyncIterable<Page>;count:number;layers?:never}
  | {layers:(Bytes|{file:string})[];pages?:never;count?:never}
);
type Transport = {request:(message:Packet,transfers?:ArrayBuffer[])=>Promise<unknown>; stop?:()=>void};
type Start = ()=>Transport;
type Session = Partial<Transport> & {version:string|number;keys:string[];busy:boolean;abort?:(error:Error)=>void};
export type LayerHandle = {id:string;size:number;chunks:number};
export type SqlRequest = {
  epoch:Epoch;
  op:'query'|'close'|'cancel'|'tools'|'import';
  sql?:string;
  files?:Input[];
  request?:Packet;
};

// The application owns keys and epochs. SQL results never define the source
// row order. Each session registers an immutable snapshot exactly once.
function createSession<E extends Epoch>({ start, snapshot, current, subscribe = () => {} }: {
  start: Start; snapshot: (epoch:E)=>Promise<Snapshot>;
  current: ()=>{epoch:E;version:string|number}; subscribe?: (enabled:boolean)=>void;
}) {
  let session: Session|null=null;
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
  async function invoke({ epoch, op, sql, files, request: tool }: SqlRequest) {
    const active=current().epoch;
    if (!epoch || epoch !== active) throw Error('This dataset has been replaced.');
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
      session = {version:current().version,keys:[],busy:false};
      subscribe(true);
    }
    const s = session;
    const valid = () => {
      if (s !== session || s.version !== current().version) throw Error('Stale SQL snapshot');
    };
    s.busy = true;
    let timer: ReturnType<typeof setTimeout>|undefined;
    try {
      const canceled = new Promise<never>((_, reject) => {
        s.abort = reject;
        timer = setTimeout(() => close('SQL timed out.'), 120000);
      });
      const run = async () => {
        if (!s.request) {
          const {keys, layers, pages, count, cleanup} = await snapshot(active);
          try {
            valid();
            const {stop, request} = start();
            if(stop)s.stop = stop;
            s.keys = keys;
            if (pages) {
              for await (const page of pages) {
                valid();
                await request({op:'batch', ...page}, [page.bytes.buffer]);
                valid();
              }
              await request({op:'register', count});
            } else {
              await request({op:'register', layers}, layers.flatMap(b=>b instanceof Uint8Array?[b.buffer]:[]));
            }
            valid();
            s.request = request;
          } finally {
            await cleanup?.();
          }
        }
        let request=tool;
        if (op==='tools' && tool && oneOf(tool.op,['indicator','subset','exportSelected'])) {
          if (!isList(tool.slots) || !tool.slots.every(safeInteger) || tool.slots.length>s.keys.length ||
              tool.slots.some(i=>!Number.isSafeInteger(i) || i<0 || i>=s.keys.length))
            throw Error('Invalid selected row.');
          const {slots,...params}=tool;
          request={...params,selectedKeys:slots.map(i=>s.keys[i]!)};
        }
        const result = await s.request({op,sql,files,request}, files?.map(f => f.bytes.buffer) || []);
        valid();
        if(!isRecord(result))throw Error('Invalid SQL result.');
        if (op === 'tools') {
          if (tool?.op==='selection') {
            const index=new Map(s.keys.map((k,i)=>[k,i]));
            if (!isStringList(result.keys) || result.rows!==s.keys.length || index.size!==s.keys.length ||
                new Set(result.keys).size!==result.keys.length || result.keys.some(k=>!index.has(k)))
              throw Error('Selection source changed.');
            return {slots:result.keys.map(k=>index.get(k)!).sort((a,b)=>a-b),sourceKeys:s.keys};
          }
          return oneOf(tool?.op,['calculate','merge','join','layer','spatial','indicator','subset']) ? {...result,sourceKeys:s.keys} : result;
        }
        return op === 'query' ? {...result,keys:s.keys} : {...result,layer:'overlay'};
      };
      return await Promise.race([run(), canceled]);
    } catch (e) {
      if (session === s && (!s.request || isRecord(e) && e.fatal)) close();
      throw e;
    } finally {
      clearTimeout(timer);
      s.busy = false;
      delete s.abort;
    }
  }
  // Only the preview descriptor crosses the renderer boundary. Pull one
  // chunk per acknowledgement and recheck the snapshot on every await.
  async function readLayer(epoch: Epoch, {id, size, chunks}: LayerHandle, write: (bytes:Bytes)=>unknown) {
    refresh();
    const s = session;
    if (!s?.request || s.busy || epoch !== current().epoch || typeof id !== 'string' ||
        !Number.isSafeInteger(chunks) || chunks < 1 || chunks > 1024 ||
        !Number.isSafeInteger(size) || size < 1 || size > 256 * 1024 * 1024)
      throw Error('Invalid or expired layer preview.');
    s.busy = true;
    let received = 0, timer: ReturnType<typeof setTimeout>|undefined;
    try {
      const abort = new Promise<never>((_, reject) => {
        s.abort = reject;
        timer = setTimeout(() => close('Layer transfer timed out.'), 120000);
      });
      for (let index = 0; index < chunks; index++) {
        const bytes = await Promise.race([s.request({op:'fetchLayer', id, index}), abort]);
        if (session !== s || s.version !== current().version || !(bytes instanceof Uint8Array) ||
            !bytes.byteLength || (received += bytes.byteLength) > size)
          throw Error('Invalid or expired layer chunk.');
        await write(bytes.buffer instanceof ArrayBuffer?bytes as Bytes:new Uint8Array(bytes));
      }
      if (received !== size || session !== s || s.version !== current().version)
        throw Error('Incomplete layer transfer.');
    } finally {
      clearTimeout(timer);
      s.busy = false;
      delete s.abort;
    }
  }
  return {invoke, close, refresh, readLayer};
}

// Single-flight RPC. A canceled worker cannot satisfy a subsequent request.
function rpc(send: (message:Packet,transfers:ArrayBuffer[])=>void, stop: ()=>void,
  listen: (receive:(message:unknown)=>void,failed:(error:unknown)=>void)=>void) {
  let pending: {resolve:(value:unknown)=>void; reject:(error:Error)=>void}|null=null;
  let failure: Error|undefined;
  listen(message => {
    const {result,error}=isRecord(message)?message:{error:'Invalid SQL worker response.'};
    const reply = pending;
    pending = null;
    if (error) reply?.reject(Error(String(error)));
    else reply?.resolve(result);
  }, e => {
    failure = Object.assign(Error(e?errorMessage(e):'SQL worker exited'), {fatal:true});
    pending?.reject(failure);
    pending = null;
  });
  return {stop,request(message: Packet, transfers: ArrayBuffer[]=[]) {
    return new Promise((resolve,reject) => {
      if (failure) return reject(failure);
      if (pending) return reject(Error('A SQL request is already running.'));
      pending = {resolve,reject};
      try { send(message,transfers); }
      catch (error) { pending=null; reject(error); }
    });
  }};
}

function version(epoch: Epoch, layers: {name?:string;rows?:number;active?:boolean}[]) {
  return JSON.stringify([epoch, layers.map(({name,rows,active}) => [name,rows,active])]);
}
// File > Open and Add Layer use an independent, short-lived GDAL context.
// It cannot overwrite or depend on the Table editor's temporary relations.
async function readSpatial(start: Start, files: Input[], options: Packet) {
  if (!files.length || files.reduce((n,f) => n + f.bytes.byteLength, 0) > 64*1024*1024)
    throw Error('Select a spatial file up to 64 MiB.');
  const worker = start();
  let timer: ReturnType<typeof setTimeout>|undefined;
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(Error('Spatial import timed out.')), 120000);
    });
    const result=await Promise.race([worker.request({op:'read',files,options}, files.map(f=>f.bytes.buffer)), timeout]);
    if(!isRecord(result))throw Error('Invalid spatial response.');
    return result;
  } finally {
    clearTimeout(timer);
    worker.stop?.();
  }
}
// The empty workspace has no layer snapshots and no SQL console.
async function gridFile(start: Start,{op,request}: Packet){
  if(op!=='tools'||!isRecord(request)||!oneOf(request.op,['inspectCRS','generatedExport','listLayers','gridExtent']))
    throw Error('Choose a grid output format.');
  const worker=start();
  try{
    await worker.request({op:'register',layers:[]});
    const result=await worker.request({op,request});
    if(!isRecord(result))throw Error('Invalid grid response.');
    return result;
  }finally{worker.stop?.()}
}
export { createSession, rpc, version, readSpatial, gridFile };
