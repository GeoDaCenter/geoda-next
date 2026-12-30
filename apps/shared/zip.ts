const encoder = new TextEncoder();
const MAX = 96 * 1024 * 1024;

function buffer(n: number) {
  if (n>MAX) throw Error('Export exceeds 96 MiB. Select fewer observations.');
  const bytes=new Uint8Array(n);
  return {bytes,d:new DataView(bytes.buffer)};
}

const crcTable=Uint32Array.from({length:256},(_,i)=>{
  for(let k=0;k<8;k++) i=i&1?(i>>>1)^0xedb88320:i>>>1;
  return i;
});
function crc(bytes: Uint8Array) {
  let value=0xffffffff;
  for(const byte of bytes) value=(value>>>8)^crcTable[(value^byte)&255]!;
  return (value^0xffffffff)>>>0;
}

function zip(files: Record<string,Uint8Array>) {
  const entries=Object.entries(files);
  const size=entries.reduce((sum,[name,content])=>sum+76+2*name.length+content.length,22);
  const {bytes,d}=buffer(size);
  let at=0;
  const put16=(n: number)=>{d.setUint16(at,n,true);at+=2;};
  const put32=(n: number)=>{d.setUint32(at,n,true);at+=4;};
  const put=(b: Uint8Array)=>{bytes.set(b,at);at+=b.length;};
  const metas=entries.map(([name,content])=>({offset:0,name:encoder.encode(name),content,checksum:crc(content)}));
  function common({name,content,checksum}: typeof metas[number]){
    put16(20);put16(0);put16(0);put16(0);put16(33);
    put32(checksum);put32(content.length);put32(content.length);put16(name.length);put16(0);
  }
  for(const item of metas){
    item.offset=at;
    put32(0x04034b50);common(item);put(item.name);put(item.content);
  }
  const offset=at;
  for(const item of metas) {
    put32(0x02014b50);put16(20);common(item);put16(0);put16(0);put16(0);
    put32(0);put32(item.offset);put(item.name);
  }
  const central=at-offset;
  put32(0x06054b50);put16(0);put16(0);put16(metas.length);put16(metas.length);
  put32(central);put32(offset);put16(0);
  return bytes;
}

export {MAX,buffer,zip,crc};
