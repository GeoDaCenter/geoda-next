// Shared import worker. Packages are never extracted to the filesystem.
const {directory}=require('../shared/archive82.cjs');
const limit=64*1024*1024;
const decoder=new TextDecoder('utf-8',{fatal:true});
const {tabular:extensions,legacy}=require('../shared/formats82.cjs');

function archive(bytes,ext){
  const {names,read}=directory(bytes,ext.toUpperCase()+' workbook');
  if(!names.includes(ext==='ods'?'content.xml':'xl/workbook.xml'))
    throw Error('Use a valid '+ext.toUpperCase()+' workbook.');
  if(names.some(name=>/(?:vbaProject\.bin|^xl\/externalLinks\/|^Basic\/|^Scripts\/)/i.test(name)))
    throw Error('Choose a workbook without macros or external workbook links.');
  return async(name,optional=false)=>{
    const content=await read(name,optional);
    return content===null?null:decoder.decode(content);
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
    columns.push({kind,type,pos,width,decimals:bytes[i+17]});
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
  return Object.fromEntries(columns.map(({type,width,decimals},i)=>
    [headers[i].value,[type,width,decimals]]));
}

async function readTable(files,sheet){
  if(files?.length!==1)throw Error('Choose a single table or workbook.');
  const {name,bytes}=files[0],ext=extensions.exec(name)?.[1].toLowerCase();
  if(ext==='xls'&&(!(bytes instanceof Uint8Array)||bytes.length<512||![208,207,17,224,161,177,26,225].every((x,i)=>bytes[i]===x)))throw Error(legacy);
  if(!ext||!(bytes instanceof Uint8Array)||bytes.length>limit||bytes.length<32)
    throw Error('Choose an XLS, XLSX, ODS or DBF file up to 64 MiB.');
  const {xlsx,ods,workbook}=require('./workbook65.cjs');
  const {output,finish}=workbook(sheet,limit);
  let dbf;
  if(ext==='dbf')dbf=dbase(bytes,output);
  else if(ext==='xls')require('./xls206.cjs').xls(bytes,output);
  else await (ext==='xlsx'?xlsx:ods)(archive(bytes,ext),output);
  const result=finish(ext);
  if(dbf&&result.sheet){
    result.dbf=dbf;
    // An all-null column still has a declared DBF type.
    result.types=Object.fromEntries(Object.entries(dbf).map(([name,[type]])=>[name,type]));
  }
  return result;
}
module.exports={extensions,legacy,readTable};
