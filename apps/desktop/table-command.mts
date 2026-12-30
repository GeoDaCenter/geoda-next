import type {GridMessage} from '../shared/gridMessages.ts';

const uint = (n: unknown): n is number => typeof n==='number' && Number.isSafeInteger(n) && n>=0;
const revision = (s: unknown): s is string =>
  typeof s==='string' && /^(0|[1-9]\d{0,19})$/.test(s) && BigInt(s)<=0xffffffffffffffffn;
const record = (v: unknown): v is Record<string,unknown> => !!v && typeof v==='object' && !Array.isArray(v);
const indexes = (v: unknown): v is number[] => Array.isArray(v) && v.every(uint);
const widths = (v: unknown): v is Record<number,number> =>
  record(v) && Object.entries(v).every(([key,width]) => revision(key) && uint(width));
const modes = new Set(['replace','add','subtract','toggle']);

// Reconstruct every message before handing it to the native command stream.
// Extra renderer fields, local paths and arbitrary operations never cross it.
export function tableCommand(message: unknown): GridMessage<string> | undefined {
  if (!record(message)) return;
  const {op,epoch}=message;
  if (!revision(epoch)) return;
  if (op==='tableview') {
    const {view}=message;
    if (!record(view)) return;
    const {start,sort,desc,order,hidden}=view;
    if (!uint(start) || !(sort===null || uint(sort)) || typeof desc!=='boolean' ||
        !indexes(order) || !indexes(hidden) || !widths(view.widths) || JSON.stringify(view).length>262144) return;
    return {op,epoch,view:{start,sort,desc,order,hidden,widths:view.widths}};
  }
  if (op==='page') {
    const {request,start,limit,sort,desc,front}=message;
    if (!uint(request) || !uint(start) || !uint(limit) || !limit || limit>100) return;
    if ((sort!==null && !uint(sort)) || typeof desc!=='boolean') return;
    if (front!==undefined && (!revision(front) || sort!==null || desc)) return;
    return {op,epoch,request,start,limit,sort,desc,...(front===undefined?{}:{front})};
  }
  if (op==='rows' || op==='flags') {
    const {base,mode,keys}=message;
    if (!Array.isArray(keys) || keys.length>100) return;
    for (const key of keys)
      if (typeof key!=='string' || !key.length || Buffer.byteLength(key)>128) return;
    if (op==='flags') {
      const {request,start}=message;
      if (!uint(request) || !uint(start)) return;
      return {op,epoch,request,start,keys};
    }
    if (!revision(base) || typeof mode!=='string' || !modes.has(mode)) return;
    return {op,epoch,base,mode,keys};
  }
}
