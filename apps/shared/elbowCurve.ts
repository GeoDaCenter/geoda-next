export type ElbowPoint = {k: number; within: number; ratio: number};
type Fit = {model: string; options?: {elbow?: boolean}};

// Change and percentage change use the previous ratio as the baseline.
// At k=1 BSS/TSS is zero, so the relative change into k=2 is undefined.
export function elbowInterval(rows: ElbowPoint[],from: number,to: number){
  if(!Number.isInteger(from)||!Number.isInteger(to)||from<1||from>=to||to>rows.length)
    throw Error('Choose increasing k values from the fitted curve.');
  const first=rows[from-1],last=rows[to-1];
  if(first?.k!==from||last?.k!==to)throw Error('Inconsistent k sequence.');
  const gain=last.ratio-first.ratio;
  return {from,to,gain,relative:first.ratio>0?100*gain/first.ratio:null,perGroup:gain/(to-from)};
}
export function elbowTable(rows: ElbowPoint[]){
  return rows.map((r,i)=>({...r,...(i?elbowInterval(rows,i,i+1):{gain:null,relative:null})}));
}

// Refit only the selected point. Reuse the original curve if the new result
// agrees with its plotted coordinates, keeping the complete options on save.
export function elbowRefitOptions<C extends Fit>(config: C,point: ElbowPoint){
  if(config.model!=='kmeans'||!config.options?.elbow||!Number.isInteger(point?.k)||point.k<2)
    throw Error('Choose a fitted K-Means point with k ≥ 2.');
  return {...config,k:point.k,options:{...config.options,elbow:false}};
}
export function verifyElbowRefit<C extends Fit,R extends ElbowPoint>(config: C,rows: ElbowPoint[],result: R){
  const item=rows[result.k-1];
  const near=(x: number,y: number)=>Math.abs(x-y)<=1e-10*Math.max(1,Math.abs(y));
  if(!item||item.k!==result.k||!near(result.ratio,item.ratio)||!near(result.within,item.within))
    throw Error('Fit differs from the elbow plot. Run the full analysis again.');
  return {result:{...result,options:config.options,elbow:rows},config:{...config,k:result.k}};
}
