export function plotNumber(x,digits,fixed=true){
  if(!Number.isFinite(x))return '—';
  const value=x.toFixed(digits);
  return fixed?value:String(Number(value));
}

// HistogramView uses AxisScale(0, largest frequency, 5). Keep frequencies
// integral even for a sparse histogram and use separate horizontal precision.
export function histogramAxes(bins,digits,fixed,unique){
  const peak=Math.max(1,...bins.map(b=>b.count));
  const unit=10**Math.max(0,Math.floor(Math.log10(peak))-1);
  const maximum=Math.ceil(peak/unit)*unit;
  const step=Math.max(1,Math.floor(maximum/unit/5))*unit;
  const ticks=Array.from({length:Math.min(6,Math.floor(maximum/step))+1},(_,i)=>i*step);
  const format=n=>unique&&Number.isInteger(n)?String(n):plotNumber(n,digits,fixed);
  const labels=bins.map(b=>b.label??format(b.lo));
  if(!unique&&bins.length&&bins.at(-1).label==null)labels.push(format(bins.at(-1).hi));
  return {maximum,ticks,labels};
}
