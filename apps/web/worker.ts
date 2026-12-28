declare const self: DedicatedWorkerGlobalScope;

// esbuild resolves these CommonJS helpers into the browser worker.
declare function require(path: '../shared/archive82.cjs'): {
  readShapeZip(bytes: Uint8Array): Promise<{fields?:Record<string,string>} & Partial<Record<'shp'|'dbf'|'prj'|'cpg',Uint8Array<ArrayBuffer>>>>;
};
declare function require(path: '../shared/encoding113.cjs'): {
  convert(bytes: Uint8Array, encoding:string): Uint8Array<ArrayBuffer>;
};

interface CoreExports extends WebAssembly.Exports {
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

const encoder = new TextEncoder(),
  decoder = new TextDecoder();
async function connect() {
  const res = await fetch('./geoda.wasm');
  if (!res.ok) throw Error('Build the Rust WebAssembly module first.');
  const { instance } = await WebAssembly.instantiate(await res.arrayBuffer());
  const wasm = instance.exports as CoreExports;
  let epoch = '0';
  function command(body: Record<string, unknown>, parts: ArrayBuffer[] = []) {
    const header = encoder.encode(JSON.stringify({ epoch, ...body }));
    const length = parts.reduce((n, a) => n + a.byteLength, header.length);
    const ptr = wasm.prepare_command(length);
    if (!ptr) throw Error('Insufficient Wasm memory or input exceeds the project budget');
    const input = new Uint8Array(wasm.memory.buffer, ptr, length);
    input.set(header);
    let offset = header.length;
    for (const a of parts) {
      input.set(new Uint8Array(a), offset);
      offset += a.byteLength;
    }
    const output = wasm.dispatch(header.length);
    const result = JSON.parse(decoder.decode(new Uint8Array(wasm.memory.buffer, output, wasm.reply_len())));
    if (result?.error) throw Error(result.error);
    if (result?.epoch) epoch = result.epoch;
    if (result?.selectedCount !== undefined) {
      const n = wasm.selected_slots_len();
      if (n !== result.selectedCount) throw Error('Wasm selection length mismatch.');
      // Never transfer the live Wasm heap. Copy just the sorted row slots.
      result.selected = new Uint32Array(wasm.memory.buffer, wasm.selected_slots_ptr(), n).slice();
      if (result.associationLength)
        result.association = new Float32Array(wasm.memory.buffer, wasm.association_ptr(), result.associationLength).slice();
    }
    return result;
  }
  async function open(files: File[], options: {encoding?:string; [key:string]:unknown} | undefined, add: boolean | 'overlay', classic: object | undefined) {
    let fields: Record<string,string> | undefined, set = Array.from(files);
    if(set.length===1&&set[0]&&/\.zip$/i.test(set[0].name)){
      const file=set[0];
      if(file.size>64*1024*1024)throw Error('Choose a Shapefile ZIP up to 64 MiB.');
      const {fields:mapping,...parts}=await require('../shared/archive82.cjs').readShapeZip(new Uint8Array(await file.arrayBuffer()));
      fields=mapping;
      set=Object.entries<Uint8Array<ArrayBuffer>>(parts).map(([ext,bytes])=>new File([bytes],file.name.slice(0,-3)+ext));
    }
    const main = set.filter((f) => /\.(shp|geojson|json|arrow|csv|tsv|gdan)$/i.test(f.name));
    if (main.length !== 1)
      throw Error('Select one CSV, TSV, project, GeoJSON or one .shp with its matching .dbf, .prj and .cpg.');
    const data = main[0]!,
      name = data.name.replace(/\.[^.]+$/, '');
    const find = (ext: string) => set.find((f) => f.name.toLowerCase() === (name + '.' + ext).toLowerCase());
    const shp = /\.shp$/i.test(data.name);
    const group = shp ? [data, find('dbf'), find('prj'), find('cpg')] : [data, null, null, null];
    if (shp && !group[1]) throw Error('Include the matching .dbf when selecting a Shapefile.');
    const sizes = group.map((f) => f?.size || 0);
    if (/\.gdan$/i.test(data.name)) {
      if (data.size > 384 * 1024 * 1024) throw Error('Project exceeds 384 MiB.');
    } else if (sizes.some((n) => n > 64 * 1024 * 1024) || sizes.reduce((a, b) => a + b) > 127 * 1024 * 1024)
      throw Error('Files exceed the 64 MiB per-file or 127 MiB combined limit.');
    const parts=await Promise.all(group.filter((file): file is File => !!file).map(f=>f.arrayBuffer()));
    if(options?.encoding!==undefined){
      if(!/\.[ct]sv$/i.test(data.name))throw Error('Encoding applies to CSV or TSV only.');
      const {encoding,...config}=options;
      options=config;
      if(encoding!=='utf-8'){
        parts[0]=require('../shared/encoding113.cjs').convert(new Uint8Array(parts[0]!),encoding).buffer;
        sizes[0]=parts[0]!.byteLength;
      }
    }
    return command(
      {
        op: 'open',
        name,
        options,
        fields,
        classic,
        add:!!add,
        overlay:add==='overlay',
        sizes,
        format: shp
          ? 'shp'
          : /\.gdan$/i.test(data.name)
          ? 'project'
          : /\.[ct]sv$/i.test(data.name)
          ? 'csv'
          : /\.arrow$/i.test(data.name)?'arrow':'geojson',
      },
      parts
    );
  }
  function arrow(layer: number, expected: string, offset?: number) {
    if (expected !== epoch) throw Error('Stale Arrow export');
    const paged = offset !== undefined;
    const ptr = paged ? wasm.arrow_ipc_page(layer, offset) : wasm.arrow_ipc(layer);
    const size = wasm.reply_len();
    if (!ptr) {
      const error = decoder.decode(new Uint8Array(wasm.memory.buffer, wasm.reply_ptr(), size));
      throw Error(JSON.parse(error).error);
    }
    // The Wasm heap stays with the computation worker. Transfer the resulting
    // IPC bytes onwards without structured-cloning them through the UI.
    const bytes = new Uint8Array(wasm.memory.buffer, ptr, size);
    if (!paged) return {epoch, bytes:bytes.slice()};
    const rows = new DataView(wasm.memory.buffer, ptr, 4).getUint32(0, true);
    return {epoch, rows, bytes:bytes.slice(4)};
  }
  function project(expected=epoch) {
    if (expected !== epoch) throw Error('StaleEpoch');
    const ptr = wasm.project_bytes();
    const view = new Uint8Array(wasm.memory.buffer, ptr || wasm.reply_ptr(), wasm.reply_len());
    if (!ptr) throw Error(JSON.parse(decoder.decode(view)).error);
    return view;
  }
  return { command, open, arrow, project, epoch:()=>epoch };
}

// Convert large, nested Rust replies to GPU-ready transferables once per
// scene change. Neither hover/brush nor table requests republish the scene.
interface RawScene {
  rows: [number,number,number,number][];
  colors: [number,number,number][];
  classEdges?: number[];
}
function pack(scene: RawScene, transfers: Transferable[]) {
  const n = scene.rows.length;
  const rows = new Float32Array(n * 4),
    colors = new Uint32Array(scene.classEdges ? 2*n : n);
  if(scene.classEdges)colors.set(scene.classEdges,n);
  delete scene.classEdges;
  let hasMapPoints = false;
  for (let i = 0; i < n; i++) {
    const row = scene.rows[i]!;
    rows.set(row, i * 4);
    if (row[0] >= 0 && row[1] >= 0) hasMapPoints = true;
    const [r, g, b] = scene.colors[i]!;
    colors[i] = r | (g << 8) | (b << 16);
  }
  Object.assign(scene, { rowCount: n, rows, colors, hasMapPoints });
  transfers.push(rows.buffer, colors.buffer);
}

async function start() {
  const core = await connect();
  let slots: Map<string | number,number>;
  self.onmessage = async ({ data: { id, message } }) => {
    try {
      if (message.op === 'restore' || message.op === 'recover') message.slots = Array.from(message.slots);
      const result =
        message.op === 'arrow'
          ? core.arrow(message.layer, message.epoch, message.offset)
          : message.op === 'open'
          ? await core.open(message.files, message.options, message.add, message.classic)
          : message.op === 'applydata' && message.layer instanceof Blob
          ? core.command({op:'applydata',epoch:message.epoch,edit:message.edit}, [await message.layer.arrayBuffer()])
          : message.op === 'save'
          ? {epoch:core.epoch(),text:decoder.decode(core.project(message.epoch))}
          : core.command(message);
      const transfers: Transferable[] = [];
      if (result?.bytes) transfers.push(result.bytes.buffer);
      if (result?.selected) transfers.push(result.selected.buffer);
      if (result?.association) transfers.push(result.association.buffer);
      if (result?.scene) {
        pack(result.scene, transfers);
        // Snapshot inactive layers only when the row domain or stack changes.
        // Oversized projects remain usable but cannot be auto-restored.
        if (
          ['layer', 'analyze', 'clear_analysis', 'applydata', 'categories', 'time', 'weights22'].includes(message.op) ||
          (message.op === 'open' && message.add)
        ) {
          try {
            result.checkpoint = new File([core.project()], 'workspace.gdan');
          } catch {
            result.checkpoint = null;
          }
        }
        slots = new Map(result.scene.keys.map((key: string | number, slot: number) => [key, slot]));
      }
      if (result?.items) result.slots = result.items.map(({ key }: {key: string | number}) => slots.get(key));
      self.postMessage({ id, result }, transfers);
    } catch (error) {
      self.postMessage({ id, error: error instanceof Error && error.message || String(error) });
    }
  };
  self.postMessage({
    ready: { name: self.name, dedicated: self instanceof DedicatedWorkerGlobalScope, wasm: true },
  });
}
start().catch((error) => self.postMessage({ error: error instanceof Error && error.message || String(error) }));
