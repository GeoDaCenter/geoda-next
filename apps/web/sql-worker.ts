import {errorMessage} from '../shared/errorMessage.ts';
import type {LegacyRecord} from '../shared/types.ts';
import service from '../shared/sql-service.cjs';
import {createEngine} from '../sql/web.ts';
declare const self: DedicatedWorkerGlobalScope;
const receive = service(createEngine, (result: LegacyRecord) => self.postMessage(result));
import {pack,unpack} from './project.ts';
self.onmessage=async ({data})=>{
  if(data.op!=='project')return receive(data);
  try{
    const result=data.file?await unpack(data.file):await pack(data.text,data.views);
    self.postMessage({result},result instanceof Uint8Array?[result.buffer]:[]);
  }catch(e){self.postMessage({error:errorMessage(e)||'Project database error.'})}
};
