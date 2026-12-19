import service from '../shared/sql-service.cjs';
import {createEngine} from '../sql/web.js';
const receive = service(createEngine, result => self.postMessage(result));
import {pack,unpack} from './project.js';
self.onmessage=async ({data})=>{
  if(data.op!=='project')return receive(data);
  try{
    const result=data.file?await unpack(data.file):await pack(data.text,data.views);
    self.postMessage({result},result instanceof Uint8Array?[result.buffer]:[]);
  }catch(e){self.postMessage({error:e.message||'Project database error.'})}
};
