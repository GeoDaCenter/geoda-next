import {requestSource, type SourceRequest} from './source-request.ts';

declare const self: DedicatedWorkerGlobalScope;
self.onmessage=async({data}: MessageEvent<SourceRequest>)=>{
  try{
    const result=await requestSource(data);
    self.postMessage({result},result.bytes?[result.bytes.buffer]:[]);
  }catch(error){
    self.postMessage({error:error instanceof Error && error.message || 'Cannot read data source.'});
  }
};
