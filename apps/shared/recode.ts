// Reconstruct bytes only for a known, reversible original decoding.
// CSV import and column repair use the same strict target decoders.
import {labels,decode,bom,single} from './text-encoding.ts';
import {multibyte,inverse} from './multibyte.ts';

export type TextColumn={keys: string[]; values: (string|null)[]};
type Change=[key: string,before: string,after: string];
export const sources=['utf-8','utf-16le','utf-16be',...Object.keys(single),...multibyte];
export const encodings=Object.keys(labels);
function encoder(from: string): (text: string)=>Uint8Array<ArrayBuffer>{
  if(multibyte.includes(from))return inverse(from);
  if(from==='utf-8'){
    const utf=new TextEncoder();
    return text=>utf.encode(text);
  }
  if(from.startsWith('utf-16')){
    return text=>{
      const view=new DataView(new ArrayBuffer(text.length*2));
      for(let i=0;i<text.length;i++)view.setUint16(i*2,text.charCodeAt(i),from==='utf-16le');
      return new Uint8Array(view.buffer);
    };
  }
  const table=single[from];
  if(!table||table.length!==128)throw Error('Unsupported code page.');
  const map=new Map<string,number|null>();
  for(let i=0;i<128;i++)map.set(String.fromCharCode(i),i);
  for(let i=0;i<128;i++){
    const c=table[i]!;
    if(c!=='\ufffd')map.set(c,map.has(c)?null:i+128);
  }
  return text=>{
    const bytes=new Uint8Array(text.length);
    for(let i=0;i<text.length;i++){
      const b=map.get(text[i]!);
      if(b==null)throw Error('Not representable');
      bytes[i]=b;
    }
    return bytes;
  };
}
export function reviewText({keys,values}: TextColumn,from: string,encoding: string){
  if(!sources.includes(from)||!encodings.includes(encoding)||from===encoding)
    throw Error('Choose two different encodings.');
  if(!Array.isArray(keys)||values.length!==keys.length)throw Error('Incomplete text column.');
  const encode=encoder(from);
  let missing=0,invalid=0;
  const changes: Change[]=[],problems: [string,string,null][]=[];
  for(const [i,before] of values.entries()){
    if(before===null){missing++;continue}
    try{
      if(typeof before!=='string'||before.includes('\ufffd'))throw Error('Lost bytes');
      const bytes=encode(before);
      if(bom(bytes)||decode(bytes,from)!==before)throw Error('Cannot reconstruct bytes');
      const after=decode(bytes,encoding);
      if(after.includes('\ufffd'))throw Error('Invalid character');
      if(after!==before)changes.push([keys[i]!,before,after]);
    }catch{
      if(problems.length<5)problems.push([keys[i]!,before,null]);
      invalid++;
    }
  }
  return {changes,summary:{rows:keys.length,missing,changed:changes.length,invalid,examples:[...problems,...changes.slice(0,5)].slice(0,5)}};
}
export function textEdit({changes,summary}: ReturnType<typeof reviewText>,field: string,confirm: string){
  if(!field||confirm!==field||summary.invalid||!changes.length)throw Error('Review the text and confirm the column.');
  return {action:'recode',field,confirm,changes};
}
