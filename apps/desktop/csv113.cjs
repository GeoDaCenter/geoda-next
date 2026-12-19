// Byte conversion is bounded and runs off Electron's event loop. The file
// is always the main-process pick, never a path supplied by the renderer.
const fs=require('node:fs/promises');
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');
const {limit,convert}=require('../shared/encoding113.cjs');
const stamp=info=>[info.dev,info.ino,info.size,info.mtimeNs,info.ctimeNs].join(':');
async function read({file,encoding,expected}){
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
function transcode(file,encoding,expected){
  return new Promise((resolve,reject)=>{
    const worker=new Worker(__filename,{workerData:{file,encoding,expected}});
    worker.once('message',r=>r.error?reject(Error(r.error)):resolve(r.bytes));
    worker.once('error',reject);
    worker.once('exit',code=>{if(code!==0)reject(Error('CSV decoder exited early.'));});
  });
}
if(!isMainThread)read(workerData).then(bytes=>parentPort.postMessage({bytes},[bytes.buffer]),
  e=>parentPort.postMessage({error:e.message}));
module.exports={stamp,transcode};
