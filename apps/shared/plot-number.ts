export function plotNumber(x: number|undefined|null,digits?: number,fixed=true){
  if(x==null||!Number.isFinite(x))return '—';
  const value=x.toFixed(digits);
  return fixed?value:String(Number(value));
}

// DblToStr keeps fractional precision even in automatic mode. Only
// integral observations omit the decimal point unless fixed is requested.
export function classicNumber(value: number|null|undefined,digits?: number,fixed?: boolean){
  return plotNumber(value,digits,fixed||!Number.isInteger(value));
}

export function scatterAxis(values: readonly (number|null)[],limits?: number[]|null,digits?: number,fixed?: boolean){
  let lo=Infinity,hi=-Infinity;
  if(limits){lo=limits[0]!;hi=limits[1]!;}
  else for(const value of values)if(value!==null&&Number.isFinite(value)){
    lo=Math.min(lo,value);
    hi=Math.max(hi,value);
  }
  if(!Number.isFinite(lo))return plotScale(0,1,digits,fixed);
  const margin=.1*(hi-lo);
  return plotScale(lo-margin,hi+margin,digits,fixed);
}

// Classic GenUtils::AxisScale. Data limits (including fences) come from
// Rust. Rounding the drawing domain must never change outlier membership.
export function plotScale(low: number,high: number,digits=2,fixed=false,intervals=5){
  const span=high-low;
  const unit=10**(Math.floor(Math.log10(span))-1);
  let minimum: number,maximum: number,ticks: number[];
  if(span>0&&unit>0&&Number.isFinite(unit)){
    minimum=Math.floor(low/unit)*unit;
    maximum=Math.ceil(high/unit)*unit;
    const step=Math.max(1,Math.floor((maximum-minimum)/unit/intervals))*unit;
    ticks=Array.from({length:minimum+(intervals+1)*step<=maximum?intervals+2:intervals+1},(_,i)=>minimum+i*step);
  }else{
    const pad=Math.max(.05,Math.abs(low)*Number.EPSILON);
    minimum=Math.floor((low-pad)*10)/10;
    maximum=Math.ceil((high+pad)*10)/10;
    ticks=[minimum,minimum+(maximum-minimum)/2,maximum];
  }
  return {minimum,maximum,ticks,labels:ticks.map(v=>classicNumber(v,digits,fixed))};
}

// HistogramView uses AxisScale(0, largest frequency, 5). Keep frequencies
// integral even for a sparse histogram and use separate horizontal precision.
export function histogramAxes(bins: {count: number; label?: string|null; lo: number; hi: number}[],digits?: number,fixed?: boolean,unique?: boolean){
  const peak=Math.max(1,...bins.map(b=>b.count));
  const unit=10**Math.max(0,Math.floor(Math.log10(peak))-1);
  const maximum=Math.ceil(peak/unit)*unit;
  const step=Math.max(1,Math.floor(maximum/unit/5))*unit;
  const ticks=Array.from({length:Math.min(6,Math.floor(maximum/step))+1},(_,i)=>i*step);
  const format=(n: number)=>unique&&Number.isInteger(n)?String(n):plotNumber(n,digits,fixed);
  const labels=bins.map(b=>b.label??format(b.lo));
  const last=bins.at(-1);
  if(!unique&&last&&last.label==null)labels.push(format(last.hi));
  return {maximum,ticks,labels};
}
