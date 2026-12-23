// Shared ESRI Shapefile and dBASE III encoding. A single uncompressed ZIP
// carries the required sidecars and the DBF name mapping on both hosts.
// https://www.esri.com/library/whitepapers/pdfs/shapefile.pdf
const encoder = new TextEncoder();
const MAX = 96 * 1024 * 1024;

function buffer(n) {
  if (n>MAX) throw Error('Export exceeds 96 MiB. Select fewer observations.');
  const bytes=new Uint8Array(n);
  return {bytes,d:new DataView(bytes.buffer)};
}

function box(d,offset,bounds) {
  bounds.forEach((v,i)=>d.setFloat64(offset+i*8,v,true));
}

function shapeRecord(g) {
  if (!g) return {bytes:new Uint8Array(4)};
  if (g.type==='Point') {
    const [x,y]=g.coordinates;
    const {bytes,d}=buffer(20);
    d.setInt32(0,1,true);
    d.setFloat64(4,x,true);
    d.setFloat64(12,y,true);
    return {bytes,type:1,bounds:[x,y,x,y]};
  }
  if (!['Polygon','MultiPolygon'].includes(g.type)) throw Error('Expected points or polygons.');
  const polygons=g.type==='Polygon'?[g.coordinates]:g.coordinates;
  const parts=[];
  let n=0;
  const bounds=[Infinity,Infinity,-Infinity,-Infinity];
  for (const polygon of polygons) polygon.forEach((ring,index)=>{
    if (ring.length<4 || ring[0][0]!==ring.at(-1)[0] || ring[0][1]!==ring.at(-1)[1])
      throw Error('Polygon rings must be closed.');
    let area=0;
    for(let i=0;i<ring.length;i++) {
      const [x,y]=ring[i];
      bounds[0]=Math.min(bounds[0],x); bounds[1]=Math.min(bounds[1],y);
      bounds[2]=Math.max(bounds[2],x); bounds[3]=Math.max(bounds[3],y);
      if (i) area+=(ring[i-1][0]-ring[0][0])*(y-ring[0][1])-(x-ring[0][0])*(ring[i-1][1]-ring[0][1]);
    }
    if (!area) throw Error('Polygon ring has no area.');
    // ESRI exterior rings are clockwise, holes counter-clockwise.
    if ((area>0)===(index===0)) ring.reverse();
    parts.push(ring);
    n+=ring.length;
  });
  const {bytes,d}=buffer(44+parts.length*4+n*16);
  d.setInt32(0,5,true);
  box(d,4,bounds);
  d.setInt32(36,parts.length,true);
  d.setInt32(40,n,true);
  let at=44+parts.length*4, point=0;
  parts.forEach((ring,i)=>{
    d.setInt32(44+4*i,point,true);
    for(const [x,y] of ring) {
      d.setFloat64(at,x,true); d.setFloat64(at+8,y,true);
      at+=16; point++;
    }
  });
  return {bytes,type:5,bounds};
}

function shapes(geometry) {
  const records=geometry.map(shapeRecord);
  const type=records.find(r=>r.type)?.type;
  if (!type || records.some(r=>r.type && r.type!==type)) throw Error('Choose a single geometry type.');
  const bounds=[Infinity,Infinity,-Infinity,-Infinity];
  let size=100;
  for(const r of records) {
    size+=8+r.bytes.length;
    if(r.bounds) for(let i=0;i<4;i++) bounds[i]=(i<2?Math.min:Math.max)(bounds[i],r.bounds[i]);
  }
  const shp=buffer(size), shx=buffer(100+8*records.length);
  for(const {bytes,d} of [shp,shx]){
    d.setInt32(0,9994);
    d.setInt32(24,bytes.length/2);
    d.setInt32(28,1000,true);
    d.setInt32(32,type,true);
    box(d,36,bounds);
  }
  let pos=100;
  records.forEach(({bytes},i)=>{
    shx.d.setInt32(100+8*i,pos/2);
    shx.d.setInt32(104+8*i,bytes.length/2);
    shp.d.setInt32(pos,i+1);
    shp.d.setInt32(pos+4,bytes.length/2);
    shp.bytes.set(bytes,pos+8);
    pos+=bytes.length+8;
  });
  return {shp:shp.bytes,shx:shx.bytes};
}

const {dbfNames,outputNames}=require('./dbf105.cjs');
function dbase(columns, rows,fields,aliases) {
  const source=columns.map(c=>c.name);
  const names=aliases?outputNames(source.slice(1),aliases):dbfNames(source);
  const schema=columns.map(({name,numeric,type},i)=>{
    const key=names[i];
    // All-null Arrow arrays can reach the SQL snapshot without a physical type.
    // Only use the header hint when no value would be reinterpreted.
    if(fields&&Object.hasOwn(fields,name)&&typeof fields[name]?.numeric==='boolean'&&
       rows.every(row=>row[i]==null))numeric=fields[name].numeric;
    const kind=numeric?'N':type==='BOOLEAN'?'L':'C';
    let width=1,precision=0;
    for(const row of rows) {
      const v=row[i];
      if(v==null) continue;
      if(kind==='C') width=Math.max(width,encoder.encode(String(v)).length);
      if(numeric && !Number.isInteger(v)) precision=15;
    }
    if(numeric) {
      width=precision?24:18;
      for(const row of rows){
        const v=row[i];
        if (v==null) continue;
        const before=v.toFixed(0).length;
        if (precision) precision=Math.min(precision,Math.max(1,width-before-1));
      }
    }
    if(fields&&Object.hasOwn(fields,name)){
      const spec=fields[name];
      if(!Number.isInteger(spec?.width)||!Number.isInteger(spec.decimals)||spec.width<1||
         spec.width>(numeric?spec.decimals?35:20:254)||spec.decimals<0||spec.decimals>15||
         (spec.decimals&&(!numeric||spec.width<spec.decimals+2))||
         (numeric&&!spec.decimals&&precision)||kind==='L')throw Error('Check DBF field width and decimal places.');
      width=spec.width;precision=spec.decimals;
    }
    if (width>254) throw Error('DBF text exceeds 254 bytes in '+name+'. Choose GeoPackage.');
    return {name,key,width,precision,kind};
  });
  const header=33+schema.length*32;
  const stride=1+schema.reduce((n,f)=>n+f.width,0);
  if (stride>65535) throw Error('Record too wide for a DBF.');
  const {bytes,d}=buffer(header+rows.length*stride+1);
  const now=new Date();
  bytes.set([3,now.getUTCFullYear()-1900,now.getUTCMonth()+1,now.getUTCDate()]);
  d.setUint32(4,rows.length,true);
  d.setUint16(8,header,true);
  d.setUint16(10,stride,true);
  schema.forEach(({key,kind,width,precision},i)=>{
    const offset=32+32*i;
    bytes.set(encoder.encode(key),offset);
    bytes[offset+11]=kind.charCodeAt(0);
    bytes[offset+16]=width;
    bytes[offset+17]=precision;
  });
  bytes[header-1]=13;
  bytes.fill(32,header);
  let at=header;
  for(const row of rows) {
    at++;
    schema.forEach(({kind,width,precision,name},i)=>{
      const v=row[i];
      if(v!=null) {
        const s=kind==='N'?v.toFixed(precision).padStart(width):kind==='L'?(v?'T':'F'):String(v);
        const part=encoder.encode(s);
        if(part.length>width || (kind==='N' && v!==0 && +s===0))
          throw Error('Value out of DBF range in '+name+'. Choose GeoPackage.');
        bytes.set(part,at);
      }
      at+=width;
    });
  }
  bytes[at]=26;
  return {dbf:bytes,mapping:Object.fromEntries(schema.map(f=>[f.key,f.name]))};
}

const crcTable=Uint32Array.from({length:256},(_,i)=>{
  for(let k=0;k<8;k++) i=i&1?(i>>>1)^0xedb88320:i>>>1;
  return i;
});
function crc(bytes) {
  let value=0xffffffff;
  for(const byte of bytes) value=(value>>>8)^crcTable[(value^byte)&255];
  return (value^0xffffffff)>>>0;
}

function zip(files) {
  const entries=Object.entries(files);
  const size=entries.reduce((sum,[name,content])=>sum+76+2*name.length+content.length,22);
  const {bytes,d}=buffer(size);
  let at=0;
  const put16=n=>{d.setUint16(at,n,true);at+=2;};
  const put32=n=>{d.setUint32(at,n,true);at+=4;};
  const put=b=>{bytes.set(b,at);at+=b.length;};
  const metas=entries.map(([name,content])=>({name:encoder.encode(name),content,checksum:crc(content)}));
  function common({name,content,checksum}){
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

function shapefile(rows, columns, geometry, wkt,fields,aliases) {
  const {shp,shx}=shapes(geometry);
  const {dbf,mapping}=dbase(columns,rows,fields,aliases);
  return zip({'features.shp':shp,'features.shx':shx,'features.dbf':dbf,
    'features.prj':encoder.encode(wkt),'features.cpg':encoder.encode('UTF-8'),
    'fields.json':encoder.encode(JSON.stringify(mapping,null,2))});
}

module.exports={zip,shapefile,dbase,MAX,crc,shapes};
