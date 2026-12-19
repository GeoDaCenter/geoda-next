// Values exposed to maps are dense, 1-based slots into the actual indicator
// labels. Store original target IDs, leaving unmatched rows undefined.
export function match63(r,selected){
  const {origin:a,target:b}=r;
  const include=new Set(selected);
  if(!include.size||[...include].some(v=>!Number.isInteger(v)||v<0||v>=a.ids.length))throw Error('Choose one or more origin clusters.');
  const sizes=b.ids.map(()=>0);
  let unmatched=0;
  const masked=a.values.map((v,i)=>{
    if(!include.has(v-1)){unmatched++;return 0;}
    const target=b.values[i];
    sizes[target-1]++;
    return target;
  });
  return {masked,sizes,unmatched,values:masked.map(v=>v===0?null:b.ids[v-1])};
}
export function pair63(r,i,j){
  const parts=[r.origin,r.target,...(r.matrix?.additional||[])];
  if(!(i<j&&parts[i]&&parts[j]))throw Error('Choose solutions in table order.');
  return {origin:parts[i],target:parts[j],comparison:j===1?r.comparison:r.matrix.columns[j-2][i]};
}

// Prefer an example from the currently focused group. One example is
// sufficient per pair type, regardless of the size of the partition.
export function example63(r,kind,focus){
  const a=r.origin.values,b=r.target.values;
  if(!r.comparison.pairs[kind])return [];
  const sameA=kind==='n11'||kind==='n01',sameB=kind==='n11'||kind==='n10';
  const first=a.flatMap((v,i)=>v===focus+1?[i]:[]);
  for(const i of [...first,...a.keys()])for(let j=0;j<a.length;j++){
    if(i!==j&&(a[i]===a[j])===sameA&&(b[i]===b[j])===sameB)return [i,j];
  }
  return [];
}
