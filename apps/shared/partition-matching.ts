export type ClusterId=string|number;
export type Partition={ids: ClusterId[]; values: number[]};
type Pair={origin: Partition; target: Partition};

// Values exposed to maps are dense, 1-based slots into the actual indicator
// labels. Store original target IDs, leaving unmatched rows undefined.
export function matchPartitions(r: Pair,selected: Iterable<number>){
  const {origin:a,target:b}=r;
  const include=new Set(selected);
  if(!include.size||[...include].some(v=>!Number.isInteger(v)||v<0||v>=a.ids.length))throw Error('Choose one or more origin clusters.');
  const sizes=b.ids.map(()=>0);
  let unmatched=0;
  const masked=a.values.map((v,i)=>{
    if(!include.has(v-1)){unmatched++;return 0;}
    const target=b.values[i];
    if(target===undefined||!Number.isInteger(target)||target<1||target>sizes.length)throw Error('Invalid target cluster.');
    sizes[target-1]=sizes[target-1]!+1;
    return target;
  });
  return {masked,sizes,unmatched,values:masked.map(v=>v===0?null:b.ids[v-1]!)};
}
export function partitionPair<P,C>(r: {origin: P; target: P; comparison: C; matrix?: {additional: P[]; columns: C[][]}},i: number,j: number){
  const parts=[r.origin,r.target,...(r.matrix?.additional||[])];
  const origin=parts[i],target=parts[j],comparison=j===1?r.comparison:r.matrix?.columns[j-2]?.[i];
  if(!(i<j&&origin&&target&&comparison))throw Error('Choose solutions in table order.');
  return {origin,target,comparison};
}

// Prefer an example from the currently focused group. One example is
// sufficient per pair type, regardless of the size of the partition.
export function examplePair(r: Pair & {comparison: {pairs: Record<string,number>}},kind: string,focus: number){
  const a=r.origin.values,b=r.target.values;
  if(!r.comparison.pairs[kind])return [];
  const sameA=kind==='n11'||kind==='n01',sameB=kind==='n11'||kind==='n10';
  const first=a.flatMap((v,i)=>v===focus+1?[i]:[]);
  for(const i of [...first,...a.keys()])for(let j=0;j<a.length;j++){
    if(i!==j&&(a[i]===a[j])===sameA&&(b[i]===b[j])===sameB)return [i,j];
  }
  return [];
}
