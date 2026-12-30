export type MergeStep={groups:number[][];costs:number[][];pair:number[]};
// Lance–Williams updates use dissimilarities from the previous matrix.
// Ward.D2 operates on squared distances, matching the dendrogram heights.
export function updateLinkage(step:MergeStep,next:MergeStep|undefined,linkage:string){
  if(!next)return [];
  const {groups,costs,pair:[a,b]}=step;
  if(a===undefined||b===undefined||!groups[a]?.length||!groups[b]?.length)throw Error('Invalid merge pair.');
  const m=groups[a].length,n=groups[b].length;
  const merged=next.groups.findIndex(g=>g.includes(groups[a]![0]!));
  if(merged<0||!next.groups[merged]!.includes(groups[b]![0]!))throw Error('The next partition did not merge A and B.');
  const result:{ids:number[];m:number;n:number;p:number;u:number;v:number;d:number;value:number;observed:number}[]=[];
  groups.forEach((ids,j)=>{
    if(j===a||j===b)return;
    const p=ids.length,u=costs[a]![j]!,v=costs[b]![j]!,d=costs[a]![b]!;
    const target=next.groups.findIndex(g=>g.includes(ids[0]!));
    const observed=next.costs[merged]![target]!;
    const value=linkage==='single'?Math.min(u,v):linkage==='complete'?Math.max(u,v):
      linkage==='average'?(m*u+n*v)/(m+n):
      Math.sqrt(Math.max(0,((m+p)*u*u+(n+p)*v*v-p*d*d)/(m+n+p)));
    result.push({ids,m,n,p,u,v,d,value,observed});
  });
  return result;
}

// Count unordered pairs without materializing an n-by-n co-membership matrix.
export function compareLinkages(a:number[],b:number[]){
  if(a.length!==b.length)throw Error('Compare cuts of the same observations.');
  const old=new Map<number,number>(),now=new Map<number,number>(),both=new Map<string,number>();
  const increment=<T>(m:Map<T,number>,k:T)=>m.set(k,(m.get(k)||0)+1);
  const token=(i:number)=>a[i]!+','+b[i]!;
  for(let i=0;i<a.length;i++){
    increment(old,a[i]!);increment(now,b[i]!);increment(both,token(i));
  }
  const positions=new Map<string,{old:number;current:number;out:number;added:number;slots:number[]}>();
  const changed=[],split=[],joined=[];
  let lost=0,gained=0;
  for(let i=0;i<a.length;i++){
    const count=both.get(token(i))!,out=old.get(a[i]!)!-count,added=now.get(b[i]!)!-count;
    lost+=out;
    gained+=added;
    if(out)split.push(i);
    if(added)joined.push(i);
    if(out||added)changed.push(i);
    if(!positions.has(token(i)))positions.set(token(i),{old:a[i]!,current:b[i]!,out,added,slots:[]});
    positions.get(token(i))!.slots.push(i);
  }
  const cells=[...positions.values()].sort((u,v)=>u.old-v.old||u.current-v.current);
  return {lost:lost/2,gained:gained/2,split,joined,changed,cells};
}
