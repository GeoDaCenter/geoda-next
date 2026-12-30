// A File Geodatabase is a directory. Only the top-level data files
// participate. Locks, hidden files and unrelated documents stay local.
import {zip} from './zip.ts';
import {directory} from './archive82.ts';
const part=/^(?:gdb|timestamps|a[0-9a-f]{8}\.(?:gdbtable|gdbtablx|gdbindexes|spx|freelist|[a-z0-9_]+\.atx))$/;
const bad='Choose a single .gdb folder containing a File Geodatabase.';
async function folder(files: Iterable<File>){
  const keep=new Map<string,File>();
  let root='',size=22;
  for(const file of files){
    const [base,name,extra]=file.webkitRelativePath.split('/');
    if(!base||!/^.+\.gdb$/i.test(base)||root&&root!==base)throw Error(bad);
    root=base;
    if(extra!==undefined||name!==file.name||!part.test(name.toLowerCase()))continue;
    const key='input.gdb/'+name.toLowerCase();
    size+=76+2*key.length+file.size;
    if(keep.has(key)||keep.size>=8192||size>64*1024*1024)throw Error('Choose one File Geodatabase up to 64 MiB.');
    keep.set(key,file);
  }
  if(!keep.has('input.gdb/a00000001.gdbtable'))throw Error(bad);
  const data: Record<string,Uint8Array>={};
  for(const [key,file] of keep)data[key]=new Uint8Array(await file.arrayBuffer());
  return {name:root,bytes:zip(data)};
}
function validate(bytes: Uint8Array<ArrayBuffer>){
  const {names}=directory(bytes,'File Geodatabase');
  if(!names.includes('input.gdb/a00000001.gdbtable')||
     names.some(n=>!n.startsWith('input.gdb/')||!part.test(n.slice(10))))throw Error(bad);
}
export {folder,validate};
