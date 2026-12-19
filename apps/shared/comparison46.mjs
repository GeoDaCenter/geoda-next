// Display the applied cutoff returned by Rust. GeoDa stops at the first
// failed rank, which can differ from a BH step-up procedure.
export function rankTests({p,inference}){
  const {tested,alpha,fdr,bonferroni}=inference;
  const rows=[];
  p.forEach((v,i)=>{if(Number.isFinite(v))rows.push({slot:i,p:v})});
  if(rows.length!==tested||!tested)throw Error('Inconsistent local test count.');
  rows.sort((a,b)=>a.p-b.p||a.slot-b.slot);
  const keep={alpha:[],bonferroni:[],fdr:[]},bounds={alpha,bonferroni,fdr};
  const ranks=p.map(()=>null),limits=p.map(()=>null);
  for(const [index,row] of rows.entries()){
    const rank=index+1;
    row.rank=ranks[row.slot]=rank;
    row.limit=limits[row.slot]=rank*alpha/tested;
    for(const [key,bound] of Object.entries(bounds))if(row.p<=bound)keep[key].push(row.slot);
  }
  return {rows,keep,ranks,limits};
}

// A common observation universe is required. Exclude isolates and undefined
// data instead of silently counting them as nonsignificant.
export function classTable(a,b) {
  const left=a.legends.cluster.filter(x=>x.i>=0);
  const right=b.legends.cluster.filter(x=>x.i>=0);
  if(a.cluster.length!==b.cluster.length)throw Error('Cluster maps use different samples.');
  const cells=left.map(()=>right.map(()=>[]));
  let omitted=0;
  a.cluster.forEach((x,i)=>{
    const y=b.cluster[i];
    if(x<0||y<0)omitted++;
    else cells[x][y].push(i);
  });
  return {cells,omitted,left,right};
}
