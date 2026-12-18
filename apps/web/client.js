const encoder = new TextEncoder(),
  decoder = new TextDecoder();
export async function connect() {
  const res = await fetch('./geoda.wasm');
  if (!res.ok) throw Error('Build the Rust WebAssembly module first.');
  const { instance } = await WebAssembly.instantiate(await res.arrayBuffer());
  const wasm = instance.exports;
  let epoch = '0';
  function command(body, parts = []) {
    const header = encoder.encode(JSON.stringify({ epoch, ...body }));
    const length = parts.reduce((n, a) => n + a.byteLength, header.length);
    const ptr = wasm.prepare_command(length);
    if (!ptr) throw Error('Combined input exceeds 128 MiB');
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
    return result;
  }
  async function open(files) {
    const set = Array.from(files);
    const main = set.filter((f) => /\.(shp|geojson|json)$/i.test(f.name));
    if (main.length !== 1)
      throw Error('Select one GeoJSON or one .shp with its matching .dbf, .prj and .cpg.');
    const data = main[0],
      name = data.name.replace(/\.[^.]+$/, '');
    const find = (ext) => set.find((f) => f.name.toLowerCase() === (name + '.' + ext).toLowerCase());
    const shp = /\.shp$/i.test(data.name);
    const group = shp ? [data, find('dbf'), find('prj'), find('cpg')] : [data, null, null, null];
    if (shp && !group[1]) throw Error('Include the matching .dbf when selecting a Shapefile.');
    const sizes = group.map((f) => f?.size || 0);
    if (sizes.some((n) => n > 64 * 1024 * 1024) || sizes.reduce((a, b) => a + b) > 127 * 1024 * 1024)
      throw Error('Files exceed the 64 MiB per-file or 127 MiB combined limit.');
    return command(
      { op: 'open', name, format: shp ? 'shp' : 'geojson', sizes },
      await Promise.all(group.filter(Boolean).map((f) => f.arrayBuffer()))
    );
  }
  return { command, open };
}
