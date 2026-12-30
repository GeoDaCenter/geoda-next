// HistogramView::UpdateSelection treats a click on a full bin differently
// from a rectangle or a row-wise toggle. Partial bins are completed first.
export function histogramClick<T>(items: T[],current: Iterable<T>,shift: boolean){
  const selected=new Set(current);
  const full=items.length>0&&items.every(item=>selected.has(item));
  if(shift)return {items,mode:full?'subtract':'add'};
  return {items:full?[]:items,mode:'replace'};
}
