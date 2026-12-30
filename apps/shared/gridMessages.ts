// The web worker can use numeric epochs. Desktop IPC carries canonical
// decimal strings so the full u64 revision survives a JavaScript round trip.
export type GridLayout = {order: number[]; hidden: number[]; widths: Record<number, number>};
export type GridQuery = {start: number; sort: number|null; desc: boolean; front?: string};
export type GridMessage<Revision extends string|number=string|number> = {epoch: Revision} & (
  | {op: 'tableview'; view: GridLayout & GridQuery}
  | {op: 'flags'; request: number; start: number; keys: string[]}
  | ({op: 'page'; request: number; limit: number} & GridQuery)
  | {op: 'rows'; base: Revision; mode: string; keys: string[]}
);
