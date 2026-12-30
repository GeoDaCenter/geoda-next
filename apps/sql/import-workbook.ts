// Offline XLSX and ODS readers. No external entities, formulas, links or scripts
// are evaluated. A worksheet must provide a header and rectangular records.
import {SaxesParser} from 'saxes';

type Attributes = Record<string,string>;
type Handlers = {
  begin?: (key:string,attributes:Attributes)=>void;
  end?: (key:string)=>void;
  text?: (value:string)=>void;
};
export type Hint = 'integer'|'real'|'string'|'date'|'datetime'|'bool';
export type Cell = {type?:Hint;value:string}|null;
type Sheet = {name:string;rows:number;columns:number};
type Table = {selected:boolean;row(values:Cell[],repeat?:number):void};
export type Output = (name:string|undefined)=>Table;
type Read = (name:string,optional?:boolean)=>Promise<string|null>;

const encoder=new TextEncoder();
function xml(source: string|null,{begin,end,text}: Handlers){
  if(source==null)return;
  const parser=new SaxesParser();
  const local=(name:string)=>name.split(':').at(-1)!;
  let depth=0;
  parser.on('doctype',()=>{throw Error('Workbook XML cannot contain a DTD.');});
  parser.on('opentag',({name,attributes})=>{
    if(++depth>128)throw Error('Workbook XML nesting exceeds 128.');
    begin?.(local(name),attributes);
  });
  if(text){parser.on('text',text);parser.on('cdata',text);}
  parser.on('closetag',({name})=>{end?.(local(name));depth--;});
  parser.write(source).close();
}

function workbook(sheet: string|null|undefined,limit: number){
  const sheets: Sheet[]=[],seen=new Set<string>(),csv: string[]=[];
  const hints: Hint[]=[];
  let size=0,headers: string[]=[],cells=0;
  function write(values: (string|null)[],repeat: number){
    const line=values.map(v=>v==null?'':'"'+v.replaceAll('"','""')+'"').join(',')+'\r\n';
    if((size+=encoder.encode(line).length*repeat)>limit)throw Error('Converted table exceeds 64 MiB.');
    csv.push(line.repeat(repeat));
  }
  function output(name: string|undefined): Table{
    if(!name?.trim()||name.length>256||/[\x00-\x1f]/.test(name)||seen.has(name)||seen.size>=256)
      throw Error('Invalid or duplicate worksheet name. Choose a workbook with 1–256 sheets.');
    seen.add(name);
    const selected=name===sheet;
    const info={name,rows:0,columns:0};
    sheets.push(info);
    let started=false;
    return {selected,row(values: Cell[],repeat=1){
      if(!values.some(v=>v&&v.value!==''))return;
      const n=values.length;
      if(n>512||repeat<1||!Number.isInteger(repeat)||(cells+=n*repeat)>8000000)
        throw Error('Worksheets may have up to 512 columns and eight million cells in total.');
      if(!started){
        started=true;info.columns=n;
        if(selected){
          headers=Array.from(values,v=>v?.value.trim()??'');
          if(headers.some(h=>!h||h.includes('\0'))||new Set(headers).size!==n)
            throw Error('Check for empty or duplicate worksheet column names.');
          write(headers,1);
        }
        if(!--repeat)return;
      }
      info.rows+=repeat;
      cells+=(info.columns-n)*repeat;
      if(cells>8000000)throw Error('Workbook exceeds eight million cells.');
      if(!selected)return;
      if(n>headers.length)throw Error('More cells than headers at data record '+info.rows+'.');
      const row=headers.map((name,i)=>{
        const cell=values[i];
        if(!cell||!cell.value)return null;
        const hint=cell.type||'string',prior=hints[i];
        if(!prior)hints[i]=hint;
        else if(prior!==hint)hints[i]=[prior,hint].every(t=>['integer','real'].includes(t))?'real':'string';
        return cell.value;
      });
      write(row,repeat);
    }};
  }
  return {output,finish(ext: string){
    if(!sheets.length)throw Error('No worksheets found.');
    if(sheet==null)return {sheets,driver:ext.toUpperCase()};
    const item=sheets.find(s=>s.name===sheet);
    if(!item?.rows)throw Error('Choose a nonempty sheet.');
    return {sheet,rows:item.rows,types:Object.fromEntries(headers.map((h,i)=>[h,hints[i]||'string'])),csv:csv.join('')};
  }};
}

function number(value: string|undefined): Cell{
  if(!value)return null;
  if(!Number.isFinite(+value))throw Error('Expected a numeric worksheet value.');
  const type=Number.isSafeInteger(+value)?'integer':'real';
  if(Number.isInteger(+value)&&type!=='integer')throw Error('Store very large worksheet integers as text.');
  return {type,value:String(+value)};
}
function date(value: string|undefined): NonNullable<Cell>{
  if(!value)throw Error('Missing worksheet date.');
  const day=/^\d{4}-\d\d-\d\d$/.test(value);
  return {type:day?'date':'datetime',value:value.replace('T',' ').replace(/\.0+$/,'')};
}
function excel(value: string,mode1904: boolean,time: boolean){
  const days=+value;
  if(!Number.isFinite(days)||days<0||(!mode1904&&Math.floor(days)===60)||days>2958465)
    throw Error('Invalid Excel date.');
  const origin=mode1904?Date.UTC(1904,0,1):Date.UTC(1899,11,days<60?31:30);
  const seconds=days*86400;
  if(Math.abs(seconds-Math.round(seconds))>.0001)throw Error('Use text for subsecond Excel dates.');
  const iso=new Date(origin+Math.round(seconds)*1000).toISOString();
  return date(iso.slice(0,time||days%1?19:10));
}
function styles(source: string|null){
  const formats=new Map<number,string>(),types: ('date'|'datetime'|null)[]=[];
  let inCells=false;
  xml(source,{begin(k,a){
    if(k==='numFmt'&&a.formatCode)formats.set(Number(a.numFmtId),a.formatCode);
    if(k==='cellXfs')inCells=true;
    if(k==='xf'&&inCells){
      const id=Number(a.numFmtId);
      const fmt=(formats.get(id)||'').replace(/"[^"]*"|\\.|(\[[^\]]+\])/g,'');
      types.push(id===22||/[dy]/i.test(fmt)&&/[hs]/i.test(fmt)?'datetime':
        id>=14&&id<=17||/[dy]/i.test(fmt)?'date':null);
    }
  },end(k){if(k==='cellXfs')inCells=false;}});
  return types;
}

async function xlsx(read: Read,output: Output){
  const paths=new Map<string,string>(),tables: {table:Table;path:string}[]=[];
  let mode1904=false;
  xml(await read('xl/_rels/workbook.xml.rels'),{begin(k,a){
    if(k!=='Relationship'||!a.Type?.endsWith('/worksheet'))return;
    if(!a.Id||!a.Target||a.TargetMode==='External'||paths.has(a.Id))throw Error('Invalid worksheet link.');
    const path=a.Target.startsWith('/')?a.Target.slice(1):'xl/'+a.Target;
    if(!/^xl\/worksheets\/[^\\/]+\.xml$/i.test(path))throw Error('Invalid worksheet path.');
    paths.set(a.Id,path);
  }});
  xml(await read('xl/workbook.xml'),{begin(k,a){
    if(k==='workbookPr')mode1904=/^(1|true)$/.test(a.date1904??'');
    if(k==='sheet'){
      const id=Object.keys(a).find(key=>key.endsWith(':id'));
      const path=id&&paths.get(a[id]??'');
      if(!path)throw Error('Invalid worksheet link.');
      tables.push({table:output(a.name),path});
    }
  }});
  const formats=styles(await read('xl/styles.xml',true));
  const shared: string[]=[];
  let text='',inside=false;
  xml(await read('xl/sharedStrings.xml',true),{
    begin(k){if(k==='si')text='';if(k==='t')inside=true;},
    text(v){if(inside)text+=v;},
    end(k){
      if(k==='t')inside=false;
      if(k==='si'){
        if(shared.length>=1000000)throw Error('Too many shared strings.');
        shared.push(text);
      }
    }});
  for(const {table,path} of tables){
    let row: Cell[]|null=null,at=0,kind='',value='',formula=false,capture=false;
    let format: typeof formats[number]|undefined;
    xml(await read(path),{
      begin(k,a){
        if(k==='row')row=[];
        if(!row)return;
        if(k==='c'){
          const col=/^([A-Z]+)\d+$/.exec(a.r??'')?.[1];
          at=col?[...col].reduce((n,c)=>n*26+c.charCodeAt(0)-64,0)-1:row.length;
          if(at<row.length||at>=512)throw Error('Invalid column index or more than 512 columns.');
          kind=a.t||'n';format=formats[Number(a.s)];value='';formula=false;
        }
        if(k==='v'||k==='t')capture=true;
        if(k==='f')formula=true;
      },
      text(v){if(capture)value+=v;},
      end(k){
        if(!row)return;
        if(k==='v'||k==='t')capture=false;
        if(k==='row'){table.row(row);row=null;return;}
        if(k!=='c')return;
        if(!value){
          if(table.selected&&formula)throw Error('Recalculate formulas or paste values before import.');
          return;
        }
        if(!table.selected){row[at]={value:'*'};return;}
        if(kind==='s'){
          if(!/^\d+$/.test(value)||+value>=shared.length)throw Error('Invalid shared string reference.');
          row[at]={value:shared[+value]!};
        }else if(['str','inlineStr'].includes(kind))row[at]={value};
        else if(kind==='d')row[at]=date(value);
        else if(kind==='b'&&/^[01]$/.test(value))row[at]={type:'bool',value:value==='1'?'true':'false'};
        else if(kind==='n')row[at]=format?excel(value,mode1904,format==='datetime'):number(value);
        else throw Error('Resolve worksheet errors and paste calculated values before import.');
      }});
  }
}

async function ods(read: Read,output: Output){
  let table: Table|null=null,row: Cell[]|null=null,repeat=1,at=0,cell: Attributes={},text='',inText=false;
  xml(await read('content.xml'),{
    begin(k,a){
      if(k==='table'){
        if(table)throw Error('Nested worksheets are unsupported.');
        table=output(a['table:name']);
      }
      if(!table)return;
      if(k==='table-row'){row=[];repeat=+(a['table:number-rows-repeated']||1);at=0;}
      if(!row)return;
      if(k==='table-cell'||k==='covered-table-cell'){cell=a;text='';}
      if(k==='p'){if(text)text+='\n';inText=true;}
      if(inText&&k==='s'){
        const count=+(a['text:c']||1);
        if(!Number.isInteger(count)||count<1||count>32767||text.length+count>65535)throw Error('Invalid ODS text width.');
        text+=' '.repeat(count);
      }
    },
    text(v){if(inText)text+=v;},
    end(k){
      if(k==='table'){table=null;return;}
      if(!table||!row)return;
      if(k==='table-row'){table.row(row,repeat);row=null;return;}
      if(k==='p')inText=false;
      if(k!=='table-cell'&&k!=='covered-table-cell')return;
      const count=+(cell['table:number-columns-repeated']||1);
      if(!Number.isSafeInteger(count)||count<1)throw Error('Invalid ODS column repeat.');
      const kind=cell['office:value-type']??'';
      let item: Cell=null;
      if(!kind&&cell['table:formula']&&table.selected)throw Error('Recalculate formulas or paste values before import.');
      if(['float','percentage','currency'].includes(kind))item=number(cell['office:value']);
      else if(kind==='boolean'){
        const value=cell['office:boolean-value'];
        if(value===undefined)throw Error('Missing worksheet boolean.');
        item={type:'bool',value};
      }
      else if(kind==='date')item=date(cell['office:date-value']);
      else if(kind==='string'||!kind)item={value:cell['office:string-value']??text};
      else if(table.selected)throw Error('Convert ODS '+kind+' cells to text before import.');
      if(item?.value){
        if(at+count>512)throw Error('More than 512 columns.');
        for(let j=0;j<count;j++)row[at+j]=item;
      }
      at+=count;
    }});
}

export {xlsx,ods,workbook,number,excel};
