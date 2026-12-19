// Shared import worker. Packages are never extracted to the filesystem.
const {crc}=require('../shared/export-shape17.cjs');
const limit=64*1024*1024;
const decoder=new TextDecoder('utf-8',{fatal:true});
const extensions=/\.(xlsx|ods|dbf|xls)$/i;
const legacy='Legacy Excel .xls files cannot be read by this build. Save as .xlsx, .ods or CSV first.';

function archive(bytes,ext){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true);
  const invalid=()=>{throw Error('Use a valid, unencrypted '+ext.toUpperCase()+' workbook.');};
  if(u32(0)!==0x04034b50)invalid();
  let end=bytes.length-22;
  while(end>=0&&end>=bytes.length-65557&&u32(end)!==0x06054b50)end--;
  if(end<0||end<bytes.length-65557||end+22+u16(end+20)!==bytes.length||
     u32(end+4)!==0||u16(end+8)!==u16(end+10)||u16(end+10)>8192)invalid();
  const root=u32(end+16),entries=new Map(),intervals=[];
  let at=root,total=0;
  for(let n=0;n<u16(end+10);n++){
    if(at+46>end||u32(at)!==0x02014b50||(u16(at+8)&1)||![0,8].includes(u16(at+10)))invalid();
    const start=u32(at+42),length=u16(at+28),compressed=u32(at+20),size=u32(at+24),method=u16(at+10);
    if((total+=size)>96*1024*1024)throw Error('Expanded workbook exceeds 96 MiB.');
    if(start+30>root||u32(start)!==0x04034b50||u16(start+6)!==u16(at+8)||
       u16(start+8)!==method||u16(start+26)!==length||u16(at+34)!==0)invalid();
    const offset=start+30+length+u16(start+28);
    if(offset+compressed>root)invalid();
    intervals.push([start,offset+compressed]);
    const entry=decoder.decode(bytes.subarray(at+46,at+46+length));
    if(!entry||entries.has(entry)||/^[\/]|[\\:\x00-\x1F]|(?:^|\/)\.{1,2}(?:\/|$)/.test(entry)||
       entry!==decoder.decode(bytes.subarray(start+30,start+30+length)))invalid();
    if(/(?:vbaProject\.bin|^xl\/externalLinks\/|^Basic\/|^Scripts\/)/i.test(entry))
      throw Error('Choose a workbook without macros or external workbook links.');
    entries.set(entry,{offset,size,compressed,method,checksum:u32(at+16)});
    at+=46+length+u16(at+30)+u16(at+32);
  }
  intervals.sort((a,b)=>a[0]-b[0]);
  if(intervals.some(([a],i)=>i&&a<intervals[i-1][1])||at!==end||at-root!==u32(end+12)||
     !entries.has(ext==='ods'?'content.xml':'xl/workbook.xml'))invalid();

  // Bounds apply to actual decompressed bytes as well as the directory claims.
  return async(name,optional=false)=>{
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
    return decoder.decode(out);
  };
}

function dbase(bytes,output){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const count=view.getUint32(4,true),start=view.getUint16(8,true),stride=view.getUint16(10,true);
  const fields=(start-33)/32;
  if(start<65||!Number.isInteger(fields)||!count||!stride||start+count*stride>bytes.length||
     bytes[start-1]!==13||fields>512||count*fields>8000000)throw Error('Expected a standalone dBASE table.');
  const text=[3,87].includes(bytes[29])?new TextDecoder('windows-1252'):decoder;
  const table=output('input');
  const headers=[],columns=[];
  let pos=1;
  for(let i=32;i<start-1;i+=32){
    const name=text.decode(bytes.subarray(i,i+11)).split('\0')[0].trim();
    const kind=String.fromCharCode(bytes[i+11]),width=bytes[i+16];
    const type={C:'string',L:'bool',D:'date',N:bytes[i+17]?'real':'integer',F:'real'}[kind];
    if(!type||!width)throw Error('Unsupported dBASE field '+name+'.');
    headers.push({value:name});
    columns.push({kind,type,pos,width});
    pos+=width;
  }
  if(pos!==stride)throw Error('Invalid dBASE record width.');
  table.row(headers);
  for(let i=start;i<start+count*stride;i+=stride){
    if(bytes[i]===42)continue;
    if(bytes[i]!==32)throw Error('Invalid dBASE record.');
    table.row(columns.map(({kind,type,pos,width})=>{
      let value=text.decode(bytes.subarray(i+pos,i+pos+width)).trimEnd();
      if(kind!=='C')value=value.trim();
      if(!value||kind==='D'&&value==='00000000'||kind==='L'&&value==='?'||type!=='string'&&/^\*+$/.test(value))
        return null;
      if(kind==='D')value=value.replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3');
      if(kind==='L'){
        if(!/^[tyfn]$/i.test(value))throw Error('Invalid dBASE Boolean.');
        value=/^[ty]$/i.test(value)?'true':'false';
      }
      return {value,type};
    }));
  }
}

async function readTable(files,sheet){
  if(files?.length!==1)throw Error('Choose a single table or workbook.');
  const {name,bytes}=files[0],ext=extensions.exec(name)?.[1].toLowerCase();
  if(ext==='xls')throw Error(legacy);
  if(!ext||!(bytes instanceof Uint8Array)||bytes.length>limit||bytes.length<32)
    throw Error('Choose an XLSX, ODS or DBF file up to 64 MiB.');
  const {xlsx,ods,workbook}=require('./workbook65.cjs');
  const {output,finish}=workbook(sheet,limit);
  if(ext==='dbf')dbase(bytes,output);
  else await (ext==='xlsx'?xlsx:ods)(archive(bytes,ext),output);
  return finish(ext);
}
module.exports={extensions,legacy,readTable};
