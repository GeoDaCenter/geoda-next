// Reconstruct bytes only for a known, reversible original decoding.
// CSV import and column repair use the same strict target decoders.
const {labels,decode,bom}=require('./encoding113.cjs');
const single=require('./singlebyte113.json');
const {multibyte,inverse}=require('./multibyte.cjs');
const sources=['utf-8','utf-16le','utf-16be',...Object.keys(single),...multibyte];
const encodings=Object.keys(labels);
function encoder(from){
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
  const map=new Map();
  for(let i=0;i<128;i++)map.set(String.fromCharCode(i),i);
  for(let i=0;i<128;i++){
    const c=single[from][i];
    if(c!=='\ufffd')map.set(c,map.has(c)?null:i+128);
  }
  return text=>{
    const bytes=new Uint8Array(text.length);
    for(let i=0;i<text.length;i++){
      const b=map.get(text[i]);
      if(b==null)throw Error('Not representable');
      bytes[i]=b;
    }
    return bytes;
  };
}
function reviewText({keys,values},from,encoding){
  if(!sources.includes(from)||!encodings.includes(encoding)||from===encoding)
    throw Error('Choose two different encodings.');
  if(!Array.isArray(keys)||values.length!==keys.length)throw Error('Incomplete text column.');
  const encode=encoder(from);
  let missing=0,invalid=0;
  const changes=[],problems=[];
  for(const [i,before] of values.entries()){
    if(before===null){missing++;continue}
    try{
      if(typeof before!=='string'||before.includes('\ufffd'))throw Error('Lost bytes');
      const bytes=encode(before);
      if(bom(bytes)||decode(bytes,from)!==before)throw Error('Cannot reconstruct bytes');
      const after=decode(bytes,encoding);
      if(after.includes('\ufffd'))throw Error('Invalid character');
      if(after!==before)changes.push([keys[i],before,after]);
    }catch{
      if(problems.length<5)problems.push([keys[i],before,null]);
      invalid++;
    }
  }
  return {changes,summary:{rows:keys.length,missing,changed:changes.length,invalid,examples:[...problems,...changes.slice(0,5)].slice(0,5)}};
}
function textEdit({changes,summary},field,confirm){
  if(!field||confirm!==field||summary.invalid||!changes.length)throw Error('Review the text and confirm the column.');
  return {action:'recode',field,confirm,changes};
}
module.exports={sources,encodings,reviewText,textEdit};
