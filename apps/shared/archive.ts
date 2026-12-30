type Entry = {offset: number;size: number;compressed: number;method: number;checksum: number};
type Bytes = Uint8Array<ArrayBuffer>;
type ShapeFiles = {shp: Bytes;dbf: Bytes;shx?: Bytes;prj?: Bytes;cpg?: Bytes;fields?: Record<string,string>};
function isFieldMap(fields: Record<string,unknown>): fields is Record<string,string>{
  return Object.values(fields).every(value=>typeof value==='string');
}
// Bounded, in-memory ZIP reader used by worksheets and Shapefile bundles.
// Entry names are lookup keys only. Never extract a pathname to disk.
import {crc} from './zip.ts';
import {isRecord} from './guards.ts';
const decoder=new TextDecoder('utf-8',{fatal:true});
function directory(bytes: Uint8Array<ArrayBuffer>,label: string){
  if(!(bytes instanceof Uint8Array)||bytes.length>64*1024*1024||bytes.length<30)
    throw Error('Choose a valid '+label+' up to 64 MiB.');
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const u16=(i: number)=>view.getUint16(i,true),u32=(i: number)=>view.getUint32(i,true);
  function invalid(): never{throw Error('Use a valid, unencrypted '+label+'.');}
  if(u32(0)!==0x04034b50)invalid();
  let end=bytes.length-22;
  while(end>=0&&end>=bytes.length-65557&&u32(end)!==0x06054b50)end--;
  if(end<0||end<bytes.length-65557||end+22+u16(end+20)!==bytes.length||
     u32(end+4)!==0||u16(end+8)!==u16(end+10)||u16(end+10)>8192)invalid();
  const root=u32(end+16),entries=new Map<string,Entry>(),intervals: [number,number][]=[];
  let at=root,total=0;
  for(let n=0;n<u16(end+10);n++){
    if(at+46>end||u32(at)!==0x02014b50||(u16(at+8)&1)||![0,8].includes(u16(at+10)))invalid();
    const start=u32(at+42),length=u16(at+28),compressed=u32(at+20),size=u32(at+24),method=u16(at+10);
    if((total+=size)>96*1024*1024)throw Error('Expanded '+label+' exceeds 96 MiB.');
    if(start+30>root||u32(start)!==0x04034b50||u16(start+6)!==u16(at+8)||
       u16(start+8)!==method||u16(start+26)!==length||u16(at+34)!==0)invalid();
    const offset=start+30+length+u16(start+28);
    if(offset+compressed>root)invalid();
    intervals.push([start,offset+compressed]);
    const entry=decoder.decode(bytes.subarray(at+46,at+46+length));
    if(!entry||entries.has(entry)||/^\/|[\\:\x00-\x1F]|(?:^|\/)\.{1,2}(?:\/|$)/.test(entry)||
       entry!==decoder.decode(bytes.subarray(start+30,start+30+length)))invalid();
    entries.set(entry,{offset,size,compressed,method,checksum:u32(at+16)});
    at+=46+length+u16(at+30)+u16(at+32);
  }
  intervals.sort((a,b)=>a[0]-b[0]);
  if(intervals.some(([a],i)=>i&&a<intervals[i-1]![1])||at!==end||at-root!==u32(end+12))invalid();

  // Bounds apply to actual decompressed bytes as well as the directory claims.
  function read(name: string): Promise<Uint8Array<ArrayBuffer>>;
  function read(name: string,optional: boolean): Promise<Uint8Array<ArrayBuffer>|null>;
  async function read(name: string,optional=false){
    const item=entries.get(name);
    if(!item&&optional)return null;
    if(!item)invalid();
    entries.delete(name);
    const {offset,compressed,size,method,checksum}=item;
    let out=bytes.subarray(offset,offset+compressed);
    if(method===8){
      const reader=new Blob([out]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
      out=new Uint8Array(size);
      let at=0;
      for(;;){
        const {done,value}=await reader.read();
        if(done)break;
        if(at+value.length>size){await reader.cancel();invalid();}
        out.set(value,at);at+=value.length;
      }
      if(at!==size)invalid();
    }
    if(out.length!==size||crc(out)!==checksum)invalid();
    return out;
  }
  return {names:[...entries.keys()],read};
}

async function readShapeZip(bytes: Uint8Array<ArrayBuffer>){
  const {names,read}=directory(bytes,'Shapefile ZIP');
  const relevant=names.filter(name=>!/(?:^|\/)(?:__MACOSX\/|\._)/i.test(name)&&/\.(shp|shx|dbf|prj|cpg)$/i.test(name));
  const layers=relevant.filter(name=>/\.shp$/i.test(name));
  if(layers.length!==1)throw Error('Choose a ZIP with exactly one .shp layer.');
  const stem=layers[0]!.slice(0,-4).toLowerCase();
  const parts=new Map<string,string>();
  for(const name of relevant){
    const ext=name.slice(-3).toLowerCase();
    if(name.slice(0,-4).toLowerCase()!==stem||parts.has(ext))
      throw Error('Choose one Shapefile with matching sidecar files in the same folder.');
    parts.set(ext,name);
  }
  if(!parts.has('dbf'))throw Error('Include the matching .dbf attributes in the ZIP.');
  const files: Record<string,Uint8Array<ArrayBuffer>>={};
  for(const [ext,name] of parts)files[ext]=await read(name);
  const data: ShapeFiles={shp:files.shp!,dbf:files.dbf!};
  if(files.shx)data.shx=files.shx;
  if(files.prj)data.prj=files.prj;
  if(files.cpg)data.cpg=files.cpg;
  if(data.shp.length+data.dbf.length>64*1024*1024||(data.prj?.length??0)>65536||(data.cpg?.length??0)>128)
    throw Error('Shapefile exceeds 64 MiB combined or metadata exceeds limits.');
  // The shared sequential reader does not seek through the SHX. Reject a
  // mismatched index instead of silently crossing two versions of a layer.
  if(data.shx){
    const {shx,shp}=data;
    const view=(b: Uint8Array)=>new DataView(b.buffer,b.byteOffset,b.byteLength);
    const s=view(shp),x=view(shx);
    const bad=()=>{throw Error('Shapefile index does not match its geometry.')};
    if(shx.length<100||shp.length<100||shx.length%8!==4||x.getUint32(24)*2!==shx.length||
      x.getUint32(0)!==9994||x.getUint32(28,true)!==1000||x.getUint32(32,true)!==s.getUint32(32,true))bad();
    let at=100;
    for(let i=100;i<shx.length;i+=8){
      const size=x.getUint32(i+4);
      if(x.getUint32(i)*2!==at||at+8>shp.length||size!==s.getUint32(at+4))bad();
      at+=8+2*size;
    }
    if(at!==shp.length)bad();
    delete data.shx;
  }
  // Only GeoDa Next exports use this layout. A plain Shapefile keeps
  // its DBF names and normal key inference.
  const manifestName=stem.slice(0,stem.lastIndexOf('/')+1)+'fields.json';
  if(stem.split('/').at(-1)==='features'&&names.includes(manifestName)){
    const manifest=await read(manifestName);
    if(manifest.length>1024*1024)throw Error('Field list exceeds 1 MiB.');
    const fields: unknown=JSON.parse(decoder.decode(manifest));
    if(!isRecord(fields))throw Error('Invalid Shapefile field list.');
    const keys=Object.keys(fields);
    if(!keys.length||keys.length>4096||!isFieldMap(fields))throw Error('Invalid Shapefile field list.');
    if(/^_*geoda_id$/i.test(fields[keys[0]!]!))data.fields=fields;
  }
  return data;
}
export {directory,readShapeZip};
