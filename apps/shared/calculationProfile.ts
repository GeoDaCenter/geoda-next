// Work from the exact preview that will be assigned. Returned rows are
// normally ordered by key, whereas the shared selection uses source slots.
export function calculationProfile(
  {keys,sourceKeys,values}: {keys: string[];sourceKeys: string[];values: (number|null)[]},
  {mode,datePart,op}: {mode: string;datePart?: string;op?: string}
) {
  if(mode!=='date'&&!(mode==='univariate'&&op&&['center','z','mad','adjust','range','shuffle'].includes(op)))return;
  if(values.length!==keys.length||keys.length!==sourceKeys.length)throw Error('Incomplete calculation.');
  const slots=new Map(sourceKeys.map((k,i)=>[k,i]));
  const calendar=mode==='date';
  let mean=0;
  const stats: {n: number;mean: number|null;sd: number|null;mad: number|null;min: number|null;max: number|null}=
    {n:0,mean:null,sd:null,mad:null,min:null,max:null};
  const frequencies=new Map<number,number[]>(), missing: number[]=[];
  const low: number[]=[],high: number[]=[];
  let m2=0;
  for(let i=0;i<values.length;i++){
    const key=keys[i]!,slot=slots.get(key),v=values[i];
    if(slot===undefined||!slots.delete(key))throw Error('Expected one result per source record.');
    if(v===null){missing.push(slot);continue;}
    if(v===undefined||!Number.isFinite(v)||(calendar&&!Number.isInteger(v)))throw Error('Unexpected calculation result.');
    if(calendar){
      if(!frequencies.has(v))frequencies.set(v,[]);
      frequencies.get(v)!.push(slot);
    }else{
      if(stats.min===null||v<stats.min)low.length=0;
      if(stats.max===null||v>stats.max)high.length=0;
      if(stats.min===null||v<=stats.min)low.push(slot);
      if(stats.max===null||v>=stats.max)high.push(slot);
    }
    stats.min=stats.min!==null?Math.min(v,stats.min):v;
    stats.max=stats.max!==null?Math.max(v,stats.max):v;
    const delta=v-mean;
    mean+=delta/(++stats.n);
    m2+=delta*(v-mean);
  }
  if(stats.n){
    stats.mean=mean;
    if(stats.n>1)stats.sd=Math.sqrt(m2/(stats.n-1));
    stats.mad=values.reduce<number>((s,v)=>v===null?s:s+Math.abs(v-mean)/stats.n,0);
  }
  return {part:calendar?datePart??null:null,stats,missing,low,high,
    groups:[...frequencies].sort(([a],[b])=>a-b),emptyDate:calendar&&stats.n===0};
}
