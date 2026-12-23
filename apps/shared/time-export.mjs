const max=96*1024*1024;
export const changed='The table or weights changed. Start the export again.';
export const outputTypes={csv:'Comma Separated Value (*.csv)',parquet:'Parquet (*.parquet)',arrow:'Arrow (*.arrow)',
  gdb:'ESRI File Geodatabase (*.gdb · ZIP)',sqlite:'SQLite (*.sqlite)',dbf:'dBASE table (*.dbf)',ods:'OpenDocument Spreadsheet (*.ods)'};

// Structural gaps are different from missing values in an existing source field.
export function timeGaps(time){
  return time.groups.flatMap(({name,fields})=>{
    const periods=time.labels.filter((_,i)=>fields[i]==='');
    return periods.length?[{group:name,periods}]:[];
  });
}

export function fileContent(bytes){
  if(bytes.length>3*1024*1024)throw Error('Read smaller pages with offset and limit.');
  let base64='';
  for(let i=0;i<bytes.length;i+=12288)base64+=btoa(String.fromCharCode(...bytes.subarray(i,i+12288)));
  return base64;
}

export async function prepareTime(query,encodeTable,format,time,revision,weightName,byteLimit=max){
  const csv=[],gal=[],rows=[];
  let start=0,total,bytes=0,columns;
  const limit=Math.min(2048,Math.floor(131072/(time.labels.length+time.groups.length+4)));
  do {
    const batch=await query({model:'time_page',start,limit});
    if(!(batch.end>start)||batch.revision!==revision||(batch.weights??null)!==(weightName??null)||
      JSON.stringify(batch.time)!==JSON.stringify(time)||start&&(total!==batch.total||!!gal.length!==!!batch.gal||
      JSON.stringify(columns)!==JSON.stringify(batch.columns)))throw Error(changed);
    columns=batch.columns;
    if(format==='csv')csv.push(batch.csv);
    else if(format!=='gal'){
      if(columns.length*(1+batch.total)>8000000)throw Error('Choose fewer rows or columns.');
      rows.push(...batch.rows);
    }
    if(batch.gal)gal.push(batch.gal);
    bytes+=batch.csv.length+(batch.gal?.length||0);
    if(bytes>byteLimit)throw Error(byteLimit===max?'Space-time export exceeds 96 MiB.':'Read smaller pages with offset and limit.');
    start=batch.end;total=batch.total;
  }while(start<total);
  const encode=chunks=>new TextEncoder().encode(chunks.join(''));
  const matrix=gal.length?encode(gal):null;
  if(format==='gal'&&!matrix)throw Error('No active weights');
  const file=format==='csv'?{bytes:encode(csv),extension:format}:format==='gal'?{bytes:matrix,extension:format}:
    await encodeTable({format,columns,rows});
  return {...file,gal:matrix,total};
}
