// II §12.4. Rates are ratios of totals. Never average the published, rounded
// rates. The minimum base only marks small denominators in an existing fit.
export function poolRates(events: number[],base: number[],origin: number[],target: number[],minimum=0,scale=100000){
  const n=events.length;
  if(!n||base.length!==n||origin.length!==n||target.length!==n||
    events.some(e=>!Number.isFinite(e)||e<0)||base.some(b=>!Number.isFinite(b)||b<=0))
    throw Error('Use complete nonnegative events and a positive denominator for every observation.');
  if(!(scale>0&&minimum>=0&&Number.isFinite(scale)&&Number.isFinite(minimum)))
    throw Error('Choose a positive multiplier and a nonnegative minimum base.');
  function total(slots: number[]){
    let e=0,b=0;
    for(const i of slots){e+=events[i]!;b+=base[i]!}
    const rate=e/b*scale;
    if(!Number.isFinite(rate)||!Number.isFinite(b))throw Error('Totals or rates exceed the numeric range.');
    return {slots,events:e,base:b,rate};
  }
  const ids=Array.from({length:n},(_,i)=>i);
  const overall=total(ids);
  function pool(labels: number[]){
    const grouped=new Map<number,number[]>();
    labels.forEach((v,i)=>{
      if(!Number.isSafeInteger(v))throw Error('Grouping requires a complete cluster indicator.');
      if(!grouped.has(v))grouped.set(v,[]);
      grouped.get(v)!.push(i);
    });
    const groups=Array.from(grouped,([id,slots])=>({id,...total(slots)})).sort((a,b)=>b.rate-a.rate||a.id-b.id);
    const values=new Array<number>(n),above: number[]=[],small: number[]=[];
    let flagged=0;
    for(const row of groups){
      if(row.base<minimum){flagged++;small.push(...row.slots)}
      if(row.rate>overall.rate)above.push(...row.slots);
      for(const i of row.slots)values[i]=row.rate;
    }
    return {groups,values,above,small,flagged};
  }
  const raw=pool(ids),a=pool(origin),b=pool(target);
  const changed=ids.filter(i=>(a.values[i]!>overall.rate)!==(b.values[i]!>overall.rate));
  return {overall,raw,a,b,changed};
}

export function pooledRateColumns(model: ReturnType<typeof poolRates>,prefix: string){
  const text=prefix.trim();
  if(!text)throw Error('Choose a field prefix.');
  return (['a','b'] as const).map(k=>({field:text+'_'+k.toUpperCase(),values:model[k].values}));
}
