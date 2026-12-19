// A calculator can return values in key order, current rank order or source
// order. Join by exact row key and verify every value again at commit time.
export function reviewReplacement(next,current){
  const {keys,values,field}=next;
  const n=keys.length;
  if(!n||current.field!==field||current.keys.length!==n||current.values.length!==n||
      values.length!==n||new Set(keys).size!==n)
    throw Error('Replacement requires one result per source key.');
  const prior=new Map(current.keys.map((key,i)=>[key,current.values[i]]));
  const before=keys.map(k=>prior.get(k));
  if(field.toUpperCase()==='CODE_DE'||before.every((v,i)=>v!=null&&String(v)===keys[i]))
    throw Error('Keep row identifiers unchanged. Choose another variable.');
  let changed=0,cleared=0,filled=0,missing=0;
  const numeric=v=>v===null||Number.isFinite(v);
  for(let i=0;i<n;i++){
    const a=before[i],b=values[i];
    if(!numeric(a)||!numeric(b))throw Error('Expected matching numeric values or missing data for every key.');
    if(a!==b)changed++;
    if(b===null)missing++;
    if(a!==null&&b===null)cleared++;
    if(a===null&&b!==null)filled++;
  }
  return {field,before,changed,cleared,filled,missing};
}

export function replaceEdit({field,keys,values},review,confirm){
  if(review?.field!==field||field!==confirm||!review.changed)throw Error('Review and confirm the replacement.');
  return {variable:{action:'replace',field,confirm,keys,values,before:review.before}};
}
