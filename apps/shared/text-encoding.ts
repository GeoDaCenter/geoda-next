// GeoDa I §2.4.1.3. Decode raw CSV bytes once before the Rust UTF-8 parser
// sees column names or keys. No Unicode normalization or replacement.
import tables from './single-byte-tables.json' with {type:'json'};
export const single: Readonly<Record<string,string>>=tables;
export const labels: Readonly<Record<string,string>>={
  'utf-8':'UTF-8', 'utf-16le':'UTF-16 LE', 'utf-16be':'UTF-16 BE',
  'windows-1252':'Western · Windows-1252', 'windows-1250':'Central Europe · Windows-1250',
  'windows-1251':'Cyrillic · Windows-1251', 'windows-1253':'Greek · Windows-1253',
  'windows-1254':'Turkish · Windows-1254', 'windows-1255':'Hebrew · Windows-1255',
  'windows-1256':'Arabic · Windows-1256', 'windows-1257':'Baltic · Windows-1257',
  'windows-1258':'Vietnamese · Windows-1258',
  'cp852':'Central Europe · CP852', 'cp866':'Cyrillic · CP866', 'koi8-r':'KOI8-R',
  'gbk':'Simplified Chinese · GB2312 / GBK', 'gb18030':'Simplified Chinese · GB18030',
  'big5':'Traditional Chinese · Big5', 'shift_jis':'Japanese · Shift JIS',
  'euc-jp':'Japanese · EUC-JP', 'euc-kr':'Korean · EUC-KR',
  ...Object.fromEntries(Object.keys(single).filter(k=>k.startsWith('iso-')).map(k=>[k,k.toUpperCase()])),
};
export const limit=64*1024*1024;
export function bom(bytes: Uint8Array){
  if(bytes[0]===0xef&&bytes[1]===0xbb&&bytes[2]===0xbf)return 'utf-8';
  if(bytes[0]===0xff&&bytes[1]===0xfe)return 'utf-16le';
  if(bytes[0]===0xfe&&bytes[1]===0xff)return 'utf-16be';
  return '';
}
function byteText(bytes: Uint8Array,map: string){
  const out=[],buffer=new Uint16Array(8192);
  for(let start=0;start<bytes.length;start+=buffer.length){
    const n=Math.min(bytes.length-start,buffer.length);
    for(let j=0;j<n;j++){
      const b=bytes[start+j]!;
      const code=b<128?b:map.charCodeAt(b-128);
      if(code===0xfffd)throw Error('Unassigned code point.');
      buffer[j]=code;
    }
    out.push(String.fromCharCode(...buffer.subarray(0,n)));
  }
  return out.join('');
}
export function decode(bytes: Uint8Array,encoding: string,truncated=false){
  if(!(bytes instanceof Uint8Array)||bytes.length>limit)throw Error('Choose CSV or TSV up to 64 MiB.');
  if(typeof encoding!=='string'||!Object.hasOwn(labels,encoding))throw Error('Unsupported CSV encoding.');
  const mark=bom(bytes);
  if(mark&&mark!==encoding)throw Error('The byte order mark specifies '+labels[mark]+'.');
  let text;
  try{
    text=single[encoding]?byteText(bytes,single[encoding]):
      new TextDecoder(encoding,{fatal:true}).decode(bytes,{stream:truncated});
  }catch{
    throw Error('Invalid '+labels[encoding]+' text. Choose the source encoding and check the preview.');
  }
  if(text.includes('\0'))throw Error('Null characters found. Check the source encoding.');
  return text;
}
export function convert(bytes: Uint8Array,encoding: string){
  const text=decode(bytes,encoding);
  const result=new TextEncoder().encode(text);
  if(result.byteLength>limit)throw Error('Converted CSV exceeds 64 MiB.');
  return result;
}
