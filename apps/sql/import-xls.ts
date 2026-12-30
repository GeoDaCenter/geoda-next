// Read BIFF workbooks only. Do not fall back to text, embedded HTML or
// other formats based on file contents. Never execute macros or formulas.
import * as xlsx from '@e965/xlsx';
import {number,excel,type Cell,type Output} from './import-workbook.ts';

// SheetJS exposes the BIFF parser in both builds, but omits it from its declarations.
type Compound = {FullPaths:string[]};
type RawCell = {t:string;v:unknown;z?:string};
type Sheet = {'!type'?:string;'!data'?:RawCell[][]};
type BiffReader = {
  CFB: {
    read(bytes:Uint8Array,options:{type:'array'}):Compound;
    find(file:Compound,name:string):{content:Uint8Array|number[]}|null;
  };
  SSF:{is_date(format:string):boolean};
  parse_xlscfb(file:Compound,options:xlsx.ParsingOptions):{
    Workbook?:{WBProps?:{date1904?:boolean}};
    SheetNames:string[];
    Sheets:Record<string,Sheet>;
  };
};
const {CFB,parse_xlscfb,SSF}=xlsx as typeof xlsx & BiffReader;
function xls(bytes: Uint8Array,output: Output){
  const cfb: Compound=CFB.read(bytes,{type:'array'});
  if(cfb.FullPaths.some(p=>/(?:^|\/)(?:_VBA_PROJECT_CUR|VBA|Macros|EncryptionInfo|EncryptedPackage)(?:\/|$)/i.test(p)))
    throw Error('Choose an unencrypted workbook without macros.');
  const data=CFB.find(cfb,'/Workbook')||CFB.find(cfb,'/Book');
  if(!data?.content?.length)throw Error('Missing Excel workbook stream.');
  // SheetJS returns a plain byte array in a browser and a Buffer in Node.
  const raw=data.content instanceof Uint8Array?data.content:Uint8Array.from(data.content);
  const stream=new DataView(raw.buffer,raw.byteOffset,raw.byteLength);
  if(stream.byteLength<8||stream.getUint16(0,true)!==0x0809||![0x0500,0x0600].includes(stream.getUint16(4,true)))
    throw Error('Choose an Excel 5 or Excel 97–2003 workbook.');
  for(let pos=0;pos+4<=stream.byteLength;){
    const kind=stream.getUint16(pos,true),size=stream.getUint16(pos+2,true);
    if(pos+4+size>stream.byteLength)throw Error('Truncated Excel record.');
    if(kind===0x002f||kind===0x00d3||kind===0x0085&&size>=6&&stream.getUint8(pos+9)===1)
      throw Error('Choose an unencrypted workbook without macros.');
    pos+=4+size;
  }
  const book=parse_xlscfb(cfb,{dense:true,cellText:false,cellNF:true,cellFormula:false,cellHTML:false});
  const epoch=!!book.Workbook?.WBProps?.date1904;
  function value(cell: RawCell): Cell{
    if(!cell||cell.t==='z')return null;
    if(cell.t==='s'&&typeof cell.v==='string')return {type:'string',value:cell.v};
    if(cell.t==='b')return {type:'bool',value:String(cell.v)};
    if(cell.t==='n'){
      if(cell.z&&SSF.is_date(cell.z))return excel(String(cell.v),epoch,/[hs]/i.test(cell.z));
      return number(String(cell.v));
    }
    throw Error('Resolve Excel errors and paste calculated values before import.');
  }
  for(const name of book.SheetNames){
    const table=output(name);
    const sheet=book.Sheets[name];
    if(!sheet||sheet['!type']==='macro')throw Error('Choose a workbook without macro sheets.');
    for(const row of sheet['!data']||[]){
      if(!row)continue;
      table.row(row.map(value));
    }
  }
}
export {xls};
