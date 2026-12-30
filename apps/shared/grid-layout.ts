import type {GridQuery,GridLayout} from './gridMessages.ts';
// Indices always refer to source columns, even when a column is hidden or
// moved. They are the same indices used by Rust and the virtual LISA fields.
export function gridSort(query: Pick<GridQuery,'sort'|'desc'>, index: number|null) {
  if (index === query.sort && query.desc) index = null;
  return {start:0, sort:index, desc:index !== null && index === query.sort};
}

export function gridTop(rev: string|number) {
  return {start:0, sort:null, desc:false, front:String(rev)};
}

export function arrangeColumns(defaults: number[], order: number[], hidden: number[]) {
  const valid = new Set(defaults);
  const all = [...new Set([...order.filter(i => valid.has(i)), ...defaults])];
  const shown = all.filter(i => !hidden.includes(i));
  return {all, shown:shown.length ? shown : all};
}

export function moveColumn(order: number[], source: number, target: number) {
  const from = order.indexOf(source);
  const to = order.indexOf(target);
  if (from === -1 || to === -1 || to === from) return order;
  const next = order.slice();
  next.splice(from,1);
  next.splice(to,0,source);
  return next;
}

export function resizeColumn(widths: GridLayout['widths'], index: number, width: number|null) {
  const next = {...widths};
  if (width === null) delete next[index];
  else if (Number.isFinite(width)) next[index] = Math.max(76,Math.min(560,Math.round(width)));
  return next;
}

export function size(width?: number) {
  return width ? {width, minWidth:width, maxWidth:width} : undefined;
}
