// Proposed client boundary, v1. M0 will generate the binding from the
// accepted Rust contract. No WebGPU, Electron or native pointers on the wire.
export type Id = string
export type Revision = string // canonical decimal u64, including "0"
export type Scope = { session: Id; dataset: Id; epoch: Revision }
export type Field = { column: Id; time?: Id }
export type Point = readonly [number, number]
export type View =
  | { kind: 'map'; layers: readonly Id[]; activeLayer: Id }
  | { kind: 'scatter'; x: Field; y: Field }
  | { kind: 'histogram'; x: Field; bins: number }
  | { kind: 'table'; columns: readonly Field[] }
export type Mode = 'replace' | 'add' | 'subtract' | 'toggle'
export type Gesture = { view: Id; gesture: Id; transform: Revision }
export type InputStamp = { data: Revision; weights?: Revision; selection?: Revision; filter?: Revision; time?: Id }
export type Analysis =
  | { method: 'ols'; y: Field; x: readonly Field[]; intercept: boolean }
  | { method: 'local-moran'; field: Field; weights: Id; seed: Revision; permutations: number }
export type Intent =
  | { op: 'openView'; spec: View }
  | { op: 'closeView' | 'focusView'; view: Id }
  | ({ op: 'begin'; mode: Mode; at: Point; base: Revision } & Gesture)
  | ({ op: 'move' | 'end'; at: Point; seq: number } & Gesture)
  | ({ op: 'cancel' } & Gesture)
  | { op: 'rows'; view: Id; mode: Mode; keys: readonly Id[]; base: Revision }
  | { op: 'clear' | 'invert' | 'undo'; base: Revision }
  | { op: 'page'; view: Id; order: Revision; start: number; limit: number }
  | { op: 'run'; job: Id; stamp: InputStamp; analysis: Analysis }
  | { op: 'cancelJob'; job: Id }
  | { op: 'snapshot' }
export type Command = Scope & { version: 1; request: Id; body: Intent }
export type Failure = 'Unsupported' | 'StaleEpoch' | 'StaleRevision' | 'UnknownView'
  | 'StaleTransform' | 'BadInput' | 'Busy' | 'Cancelled' | 'ResourceLimit' | 'DeviceLost'
export type Reply =
  | { ok: true; request: Id; cursor: Revision; created?: Id }
  | { ok: false; request: Id; error: Failure; retryable: boolean }
export type Summary = { rev: Revision; selected: number; total: number }
export type Change =
  | ({ kind: 'selection'; phase: 'preview' | 'final'; source: Id } & Summary)
  | { kind: 'view'; view: Id; action: 'opened' | 'closed' | 'focused' }
  | { kind: 'page'; request: Id; view: Id; order: Revision; rev: Revision; binary: Id }
  | { kind: 'analysis'; job: Id; stamp: InputStamp; result: Id }
  | { kind: 'jobStopped'; job: Id; error: Failure }
  | { kind: 'stats'; rev: Revision; slope: number | null }
  | { kind: 'snapshot'; selection: Summary; views: readonly {id: Id; spec: View}[] }
export type Notice = Scope & { version: 1; cursor: Revision; body: Change }
export type Capabilities = { version: 1; drawing: boolean; maxViews: number; formats: readonly string[] }
export interface GeoDaClient {
  connect(): Promise<Capabilities>
  open(input: {kind:'file'|'sample'; handle:Id}): Promise<Scope>
  send(command: Command): Promise<Reply>
  subscribe(scope: Scope, consume: (event: Notice) => void): () => void
  readBinary(id: Id): Promise<Uint8Array>
  close(session: Id, action: 'save'|'discard'|'cancel'): Promise<void>
}
