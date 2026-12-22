export function plotNumber(x,digits,fixed=true){
  if(!Number.isFinite(x))return '—';
  const value=x.toFixed(digits);
  return fixed?value:String(Number(value));
}
