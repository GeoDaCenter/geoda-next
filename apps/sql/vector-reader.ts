interface VectorResult {
  geojson?: string;
  crs?: string;
  columns?: [string, string][];
  rows?: unknown[][];
  layers?: {name: string; rows: number; geometry?: string; crs?: string; tableOnly?: boolean}[];
  parts?: Record<string, Uint8Array>;
}
export async function vectorRead(payload: {files: File[]; gdb?: boolean; preserveCrs?: boolean; layer?: string | null; fallback?: string; target?: string}){
  const worker=new Worker(new URL('./sql/vector-worker.js',self.location.href));
  let timer;
  try{
    return await new Promise<VectorResult>((resolve,reject)=>{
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
