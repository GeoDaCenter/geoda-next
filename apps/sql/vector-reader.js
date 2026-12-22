export async function vectorRead(payload){
  const worker=new Worker(new URL('./sql/vector-worker.js',self.location.href));
  let timer;
  try{
    return await new Promise((resolve,reject)=>{
      timer=setTimeout(()=>reject(Error('Vector read timed out.')),90000);
      worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data);
      worker.onerror=e=>reject(Error(e.message||'Vector reader failed.'));
      worker.postMessage(payload);
    });
  }finally{
    clearTimeout(timer);
    worker.terminate();
  }
}
