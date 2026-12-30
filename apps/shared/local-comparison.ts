import {finite,oneOf} from './guards.ts';
type Values=(number|null)[];
export type ClassView={cutoff:number;cluster:number[];significance:number[];legends:Record<string,{label:string;color:string;i:number}[]>};
export type ComparisonSide={keys:string[];columns:Record<string,number[]>;view:ClassView;
  result:{fields:string[];p:Values;z:Values;lag:Values;local:Values;extra?:{values:Values;label:string}[]}};
// Display the applied cutoff returned by Rust. GeoDa stops at the first
// failed rank, which can differ from a BH step-up procedure.
export function rankTests({p,inference}:{p:Values;inference:{tested:number;joinPopulation?:number;alpha:number;fdr:number;bonferroni:number}}){
  const {tested,joinPopulation=tested,alpha,fdr,bonferroni}=inference;
  // Only actual tests are selectable. Classic FDR ranks the zero joins first.
  const offset=joinPopulation-tested;
  const rows:{slot:number;p:number;rank:number;limit:number}[]=[];
  p.forEach((v,i)=>{if(finite(v))rows.push({slot:i,p:v,rank:0,limit:0})});
  if(rows.length!==tested||!tested)throw Error('Inconsistent local test count.');
  rows.sort((a,b)=>a.p-b.p||a.slot-b.slot);
  const keep:Record<string,number[]> & {alpha:number[];bonferroni:number[];fdr:number[]}={alpha:[],bonferroni:[],fdr:[]},bounds={alpha,bonferroni,fdr};
  const ranks:Values=p.map(()=>null),limits:Values=p.map(()=>null);
  for(const [index,row] of rows.entries()){
    const rank=offset+index+1;
    row.rank=ranks[row.slot]=rank;
    row.limit=limits[row.slot]=rank*alpha/joinPopulation;
    for(const [key,bound] of Object.entries(bounds))if(row.p<=bound)keep[key]!.push(row.slot);
  }
  return {rows,keep,ranks,limits};
}

// A common observation universe is required. Exclude isolates and undefined
// data instead of silently counting them as nonsignificant.
export function classTable(a:ClassView,b:ClassView,type='cluster') {
  if(!oneOf(type,['cluster','significance']))throw Error('Invalid comparison map.');
  const left=a.legends[type]!.filter(x=>x.i>=0);
  const right=b.legends[type]!.filter(x=>x.i>=0);
  if(a[type].length!==b[type].length)throw Error('Cluster maps use different samples.');
  const cells=left.map(()=>right.map(():number[]=>[]));
  let omitted=0;
  a[type].forEach((x,i)=>{
    const y=b[type][i]!;
    if(x<0||y<0)omitted++;
    else cells[x]![y]!.push(i);
  });
  return {cells,omitted,left,right};
}

export function comparisonValues(side:ComparisonSide,type:string,i:number){
  if(!oneOf(type,['cluster','significance']))throw Error('Invalid comparison map.');
  const {view,result,columns}=side;
  return {category:view[type][i],cluster:view.cluster[i],p:result.p[i],local:result.local[i],
    z:result.z[i],lag:result.lag[i],inputs:result.fields.map(f=>columns[f]![i]!),
    ...(result.extra?.length?{derived:result.extra[0]!.values[i]}:{})};
}

export const overlapLabels={both:'Both',left:'Main only',right:'Linked only',neither:'Neither',omitted:'Untested'};
export function pairedCounts(a:ClassView,b:ClassView,type:string){
  const {cells}=classTable(a,b,type);
  const slots:Record<keyof typeof overlapLabels,number[]>={both:[],left:[],right:[],neither:[],omitted:[]};
  const membership=a.cluster.map((x,i)=>{
    const y=b.cluster[i]!;
    const group=x<0||y<0?'omitted':x?(y?'both':'left'):(y?'right':'neither');
    slots[group].push(i);
    return group;
  });
  const overlap=Object.fromEntries(Object.entries(slots).map(([k,list])=>[k,list.length]));
  return {membership,slots,summary:{type,overlap,counts:cells.map(row=>row.map(c=>c.length)),
    left:{legend:a.legends[type],cutoff:a.cutoff},right:{legend:b.legends[type],cutoff:b.cutoff}}};
}
