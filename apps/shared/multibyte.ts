// Build the inverse of this host's actual decoder on first use. Only
// accept characters with a unique source sequence. In particular, Shift
// JIS extensions can have aliases and some Big5 pairs expand to two
// Unicode characters. Never guess when reinterpreting a user's text.
export const multibyte=['gbk','big5','shift_jis','euc-jp','euc-kr'];
const cached=new Map<string,(text: string)=>Uint8Array<ArrayBuffer>>();
export function inverse(encoding: string){
  const prior=cached.get(encoding);
  if(prior)return prior;
  const decoder=new TextDecoder(encoding);
  const codes=new Map<string,Uint8Array<ArrayBuffer>|null>(),ambiguous=new Set<string>();
  // NUL separates candidates and never occurs within one. A single
  // decoder call per lead byte avoids creating thousands of decoders.
  function row(prefix: number[],min: number,max: number){
    const stride=prefix.length+2;
    const data=new Uint8Array(stride*(max-min+1));
    for(let b=min;b<=max;b++){
      const start=(b-min)*stride;
      data.set(prefix,start);
      data[start+prefix.length]=b;
    }
    const parts=decoder.decode(data).split('\0');
    if(parts.length!==max-min+2)throw Error('Unexpected code page.');
    for(let i=0;i<=max-min;i++){
      const ch=parts[i];
      if(!ch||ch.includes('\ufffd'))continue;
      if(ch.length>1&&ch.codePointAt(0)!<65536){
        // Independent one-byte characters also decode as pairs. Only
        // flag multi-character mappings whose first byte is a lead.
        if(prefix.length===1&&!single.has(prefix[0]!))ambiguous.add(ch);
        continue;
      }
      if(!prefix.length)single.add(min+i);
      codes.set(ch,codes.has(ch)?null:data.slice(i*stride,(i+1)*stride-1));
    }
  }
  const single=new Set<number>();
  row([],1,255);
  for(let hi=0x81;hi<=0xfe;hi++)if(!single.has(hi))row([hi],0x40,0xfe);
  if(encoding==='euc-jp')for(let hi=0xa1;hi<=0xfe;hi++)row([0x8f,hi],0xa1,0xfe);
  const encode=(text: string)=>{
    for(const pair of ambiguous)if(text.includes(pair))throw Error('Ambiguous character sequence.');
    const out=new Uint8Array(3*text.length);
    let pos=0;
    for(const ch of text){
      const bytes=codes.get(ch);
      if(!bytes)throw Error('Cannot reconstruct bytes.');
      out.set(bytes,pos);
      pos+=bytes.length;
    }
    return out.subarray(0,pos);
  };
  cached.set(encoding,encode);
  return encode;
}
