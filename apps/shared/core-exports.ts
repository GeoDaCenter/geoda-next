export interface CoreExports extends WebAssembly.Exports {
  memory: WebAssembly.Memory;
  prepare_command(size: number): number;
  dispatch(headerSize: number): number;
  selected_slots_len(): number;
  selected_slots_ptr(): number;
  association_ptr(): number;
  arrow_ipc_page(layer: number, offset: number): number;
  arrow_ipc(layer: number): number;
  reply_len(): number;
  reply_ptr(): number;
  project_bytes(): number;
}
