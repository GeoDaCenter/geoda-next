import {request53, type SourceRequest} from './request53.ts';

declare const self: DedicatedWorkerGlobalScope;
self.onmessage=async({data}: MessageEvent<SourceRequest>)=>{
  try{
    const result=await request53(data);
    self.postMessage({result},result.bytes?[result.bytes.buffer]:[]);
  }catch(error){
    self.postMessage({error:error instanceof Error && error.message || 'Cannot read data source.'});
  }
};
