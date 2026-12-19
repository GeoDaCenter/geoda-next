// Work from the exact preview that will be assigned. Returned rows are
// normally ordered by key, whereas the shared selection uses source slots.
export function profile96({keys,sourceKeys,values},{mode,datePart,op}) {
  if(mode!=='date'&&!(mode==='univariate'&&['center','z','mad','adjust','range','shuffle'].includes(op)))return;
  if(values.length!==keys.length||keys.length!==sourceKeys.length)throw Error('Incomplete calculation.');
  const slots=new Map(sourceKeys.map((k,i)=>[k,i]));
  const calendar=mode==='date';
  const stats={n:0,mean:0,sd:null,mad:null,min:null,max:null};
  const frequencies=new Map(), missing=[];
  const low=[],high=[];
  let m2=0;
  for(let i=0;i<values.length;i++){
    const key=keys[i],slot=slots.get(key),v=values[i];
    if(!slots.delete(key))throw Error('Expected one result per source record.');
    if(v===null){missing.push(slot);continue;}
    if(!Number.isFinite(v)||(calendar&&!Number.isInteger(v)))throw Error('Unexpected calculation result.');
    if(calendar){
      if(!frequencies.has(v))frequencies.set(v,[]);
      frequencies.get(v).push(slot);
    }else{
      if(!stats.n||v<stats.min)low.length=0;
      if(!stats.n||v>stats.max)high.length=0;
      if(!stats.n||v<=stats.min)low.push(slot);
      if(!stats.n||v>=stats.max)high.push(slot);
    }
    stats.min=stats.n?Math.min(v,stats.min):v;
    stats.max=stats.n?Math.max(v,stats.max):v;
    const delta=v-stats.mean;
    stats.mean+=delta/(++stats.n);
    m2+=delta*(v-stats.mean);
  }
  if(stats.n===0)stats.mean=null;
  else{
    if(stats.n>1)stats.sd=Math.sqrt(m2/(stats.n-1));
    stats.mad=values.reduce((s,v)=>v===null?s:s+Math.abs(v-stats.mean)/stats.n,0);
  }
  return {part:calendar?datePart:null,stats,missing,low,high,
    groups:[...frequencies].sort(([a],[b])=>a-b),emptyDate:calendar&&stats.n===0};
}
