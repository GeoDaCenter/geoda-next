import {encodedTable,type Encoded} from './time-export.ts';
type Report={n:number;coefficients:{term:string}[];fittedCells:number[]};
// Period-major export used by GeoDa's Averages Chart. STID identifies a
// stacked row. KEY retains the source feature ID for matching across years.
function quote(value:unknown){
  if(typeof value!=='string')return String(value);
  return '"'+(/^\s*[-=+@]/.test(value)?"'":'')+value.replaceAll('"','""')+'"';
}

export function exportAveragesPanel({data,fields,labels,first,last,selected,group,variable,report,results}:{
  data:{keys:string[];columns:Record<string,(number|null)[]>};fields:string[];labels:string[];first:number;last:number;
  selected:Iterable<number>;group:string;variable:string;results:boolean;report:Report|undefined|null
}){
  if(!report)throw Error('Run the test again.');
  const {fittedCells,n}=report;
  const mask=new Set(selected);
  const terms=report.coefficients.map(c=>c.term);
  const time=terms.includes('TIME'),space=terms.includes('SPACE');
  const periods=time?[first,last].sort((a,b)=>a-b):[first];
  const reserved=['STID','KEY','PERIOD','SPACE','TIME','INTERACT','OLS_PREDIC','OLS_RESIDU'];
  const title=reserved.includes(variable.toUpperCase())?'Y_'+variable:variable;
  const columns=['STID','KEY',...(fields.length>1?['PERIOD']:[]),title,
    ...(time?['TIME']:[]),...(space?['SPACE']:[]),...(time&&space?['INTERACT']:[]),
    ...(results?['OLS_PREDIC','OLS_RESIDU']:[])];
  const inputs=fields.map(f=>data.columns[f]!);
  function* rows(){
    let id=0;
    for(const k of periods){
      const after=+(k===last&&k!==first);
      for(let i=0;i<data.keys.length;i++){
        if(inputs.some(x=>!Number.isFinite(x[i])))continue;
        const selected=+mask.has(i),value=inputs[k]![i]!;
        if(!space&&group!=='all'&&selected!==+(group==='selected'))continue;
        const row:[number,string,...(string|number)[]]=[++id,String(data.keys[i])];
        if(fields.length>1)row.push(labels[k]!);
        row.push(value);
        if(time)row.push(after);
        if(space)row.push(selected);
        if(time&&space)row.push(after*selected);
        if(results){
          // Rust orders the fitted cells by period, then selection.
          const estimate=fittedCells[space?after*2+selected:after]!;
          if(!Number.isFinite(estimate))throw Error('Run the test again.');
          row.push(estimate,value-estimate);
        }
        yield row;
      }
    }
    if(id!==n)throw Error('The sample has changed. Run the test again.');
  }
  const preview=[];
  for(const row of rows()){
    preview.push(row);
    if(preview.length===5)break;
  }
  function file(format:string){
    const tsv=format==='tsv',delimiter=tsv?'\t':',';
    const encode=(row:unknown[])=>row.map(quote).join(delimiter)+'\r\n';
    const parts=[];
    let batch=encode(columns);
    for(const row of rows()){
      batch+=encode(row);
      if(batch.length>262144){parts.push(batch);batch='';}
    }
    parts.push(batch);
    return new Blob(parts,{type:(tsv?'text/tab-separated-values':'text/csv')+';charset=utf-8'});
  }
  function page(offset:number,limit:number){
    if(offset>=n)throw Error('Choose a row within the panel');
    const batch=[];
    for(const row of rows()){
      if(row[0]<=offset)continue;
      batch.push(row);
      if(batch.length===limit)break;
    }
    return {columns,offset,total:n,rows:batch};
  }
  async function encode(format:string,write:(params:Record<string,unknown>)=>Promise<Record<string,unknown>>,small=false):Promise<Encoded>{
    if(columns.length*(1+n)>8000000)throw Error('Choose fewer rows or columns.');
    if(small&&columns.length*n>500000)throw Error('Read smaller pages with offset and limit.');
    if(['csv','tsv'].includes(format))return {extension:format,bytes:new Uint8Array(await file(format).arrayBuffer())};
    return encodedTable(format,await write({format,columns,rows:Array.from(rows()),panel:true}),n);
  }
  return {columns,preview,n:n,file,page,encode};
}
