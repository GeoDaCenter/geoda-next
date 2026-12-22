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

// A group name is virtual. Freeze its physical columns, period order and
// previous cells for Rust to verify together during the assignment.
export function seriesReview(group,{labels,groups},{keys,columns}){
  const fields=group.fields.filter(Boolean);
  if(!fields.length||columns.length!==fields.length||columns.some((c,i)=>c.field!==fields[i]))
    throw Error('Time groups changed. Refresh the preview.');
  const reviews=columns.map(c=>reviewReplacement({...c,keys},{keys,field:c.field,values:c.before}));
  const sum=name=>reviews.reduce((n,r)=>n+r[name],0);
  return {field:group.name,group:group.name,labels,groups,fields,previous:reviews.map(r=>r.before),
    before:reviews[0].before,changed:sum('changed'),cleared:sum('cleared'),filled:sum('filled'),missing:sum('missing'),
    integer:columns.some(c=>c.integer)};
}
export function seriesEdit(keys,columns,review,confirm){
  if(confirm!==review.group||!review.changed)throw Error('Review and confirm the replacement.');
  return {variable:{action:'replaceseries',groups:review.groups,group:review.group,confirm,labels:review.labels,fields:review.fields,
    keys,values:columns.map(c=>c.values),before:review.previous}};
}
