// Byte conversion is bounded and runs off Electron's event loop. The file
// is always the main-process pick, never a path supplied by the renderer.
import fs from 'node:fs/promises';
import type {BigIntStats} from 'node:fs';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {limit,convert} from '../shared/text-encoding.ts';
import {errorMessage} from '../shared/errorMessage.ts';

type DecodeRequest = {file: string; encoding: string; expected: string};
type DecodeResult = {error: string} | {bytes: Uint8Array<ArrayBuffer>};
export const stamp=(info: BigIntStats)=>[info.dev,info.ino,info.size,info.mtimeNs,info.ctimeNs].join(':');
async function read({file,encoding,expected}: DecodeRequest){
  const input=await fs.open(file,'r');
  try{
    const stat=await input.stat({bigint:true});
    if(!stat.isFile()||stat.size>limit||stamp(stat)!==expected)throw Error('File changed. Open the CSV again.');
    const buffer=Buffer.alloc(Number(stat.size));
    let offset=0;
    while(offset<buffer.length){
      const {bytesRead}=await input.read(buffer,offset,buffer.length-offset,offset);
      if(!bytesRead)throw Error('File truncated. Open the CSV again.');
      offset+=bytesRead;
    }
    if(stamp(await input.stat({bigint:true}))!==expected)throw Error('File changed. Open the CSV again.');
    return convert(buffer,encoding);
  }finally{await input.close();}
}
export function transcode(file: string,encoding: string,expected: string){
  return new Promise<Uint8Array<ArrayBuffer>>((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:{file,encoding,expected} satisfies DecodeRequest});
    worker.once('message',(r: DecodeResult)=>'error' in r?reject(Error(r.error)):resolve(r.bytes));
    worker.once('error',reject);
    worker.once('exit',()=>reject(Error('CSV decoder exited early.')));
  });
}
if(!isMainThread&&parentPort){
  const port=parentPort;
  read(workerData).then(bytes=>port.postMessage({bytes} satisfies DecodeResult,[bytes.buffer]),
    e=>port.postMessage({error:errorMessage(e)} satisfies DecodeResult));
}
