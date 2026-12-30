export type ExportTime={groups:{name:string;fields:(string|null)[]}[];labels:string[]};
import type {RunModel} from './types.ts';
import {safeInteger,isStringList,isList,isRecord} from './guards.ts';
type Bytes=Uint8Array<ArrayBuffer>;
type FileResult={gal:Bytes|null;total:number}&Encoded;
export type Encoded=(
  {bytes:Bytes;extension:string;batch?:never}|{batch:Record<string,unknown>&{rows:unknown[][]};bytes?:never;extension?:never}
);
const max=96*1024*1024;
export const changed='The table or weights changed. Start the export again.';
export const outputTypes={csv:'Comma Separated Value (*.csv)',parquet:'Parquet (*.parquet)',arrow:'Arrow (*.arrow)',
  gdb:'ESRI File Geodatabase (*.gdb · ZIP)',sqlite:'SQLite (*.sqlite)',dbf:'dBASE table (*.dbf)',ods:'OpenDocument Spreadsheet (*.ods)'};

// Structural gaps are different from missing values in an existing source field.
export function timeGaps(time:ExportTime){
  return time.groups.flatMap(({name,fields})=>{
    const periods=time.labels.filter((_,i)=>!fields[i]);
    return periods.length?[{group:name,periods}]:[];
  });
}

export function fileContent(bytes:Bytes){
  if(bytes.length>3*1024*1024)throw Error('Read smaller pages with offset and limit.');
  let base64='';
  for(let i=0;i<bytes.length;i+=12288)base64+=btoa(String.fromCharCode(...bytes.subarray(i,i+12288)));
  return base64;
}

export async function prepareTime(query:RunModel,encodeTable:(options:Record<string,unknown>)=>Promise<Record<string,unknown>>,
    format:string,time:ExportTime,revision:string,weightName?:string|null,byteLimit=max):Promise<FileResult>{
  const csv:string[]=[],gal:string[]=[],rows:unknown[][]=[];
  let start=0,total:number|undefined,bytes=0,columns:string[]|undefined;
  const limit=Math.min(2048,Math.floor(131072/(time.labels.length+time.groups.length+4)));
  do {
    const batch=await query({model:'time_page',start,limit});
    if(!safeInteger(batch.end)||!safeInteger(batch.total)||batch.end>batch.total||
      typeof batch.csv!=='string'||batch.gal!=null&&typeof batch.gal!=='string'||
      !(batch.end>start)||batch.revision!==revision||(batch.weights??null)!==(weightName??null)||
      JSON.stringify(batch.time)!==JSON.stringify(time)||start&&(total!==batch.total||!!gal.length!==!!batch.gal||
      JSON.stringify(columns)!==JSON.stringify(batch.columns)))throw Error(changed);
    columns=isStringList(batch.columns)?batch.columns:undefined;
    if(format==='csv')csv.push(batch.csv);
    else if(format!=='gal'){
      if(!columns||!isList(batch.rows)||!batch.rows.every(isList)||batch.rows.length!==batch.end-start)throw Error(changed);
      if(columns.length*(1+batch.total)>8000000)throw Error('Choose fewer rows or columns.');
      rows.push(...batch.rows);
    }
    if(batch.gal)gal.push(batch.gal);
    bytes+=batch.csv.length+(batch.gal?.length||0);
    if(bytes>byteLimit)throw Error(byteLimit===max?'Space-time export exceeds 96 MiB.':'Read smaller pages with offset and limit.');
    start=batch.end;total=batch.total;
  }while(start<total);
  const encode=(chunks:string[])=>new TextEncoder().encode(chunks.join(''));
  const matrix=gal.length?encode(gal):null;
  if(format==='gal'&&!matrix)throw Error('No active weights');
  const common={gal:matrix,total};
  if(format==='csv')return {...common,bytes:encode(csv),extension:format};
  if(format==='gal'&&matrix)return {...common,bytes:matrix,extension:format};
  return {...common,...encodedTable(format,await encodeTable({format,columns,rows}),rows.length)};
}
export function encodedTable(format:string,{batch,bytes:output,extension}:Record<string,unknown>,expected:number):Encoded{
  if(format==='postgis'){
    if(!isRecord(batch)||!isList(batch.rows)||!batch.rows.every(isList)||batch.rows.length!==expected)
      throw Error('Incomplete database export.');
    return {batch:{...batch,rows:batch.rows}};
  }
  if(!(output instanceof Uint8Array)||typeof extension!=='string')throw Error('Invalid space-time file.');
  const bytes=output.buffer instanceof ArrayBuffer?new Uint8Array(output.buffer,output.byteOffset,output.byteLength):Uint8Array.from(output);
  return {bytes,extension};
}
