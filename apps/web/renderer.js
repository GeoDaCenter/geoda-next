import shader from './renderer.wgsl';

// Cache row IDs rather than colors, so brushes only need a shared mask upload.
// Even-odd scan conversion samples pixel centers. An antialiased 2D canvas
// would blend neighboring IDs and could introduce false hits at boundaries.
function rasterize(polygons, width, height) {
  const pixels = new Uint32Array(width * height);
  const lines = new Array(height);
  for (const { slot, rings } of polygons) {
    let first = height,
      last = 0;
    for (const ring of rings) {
      for (let i = 1; i < ring.length; i++) {
        const [a, b] = ring[i - 1],
          [c, d] = ring[i];
        if (b === d) continue;
        const start = Math.max(0, Math.ceil(Math.min(b, d) * height - 0.5));
        const end = Math.min(height, Math.ceil(Math.max(b, d) * height - 0.5));
        first = Math.min(first, start);
        last = Math.max(last, end);
        for (let y = start; y < end; y++) {
          const x = a + ((c - a) * ((y + 0.5) / height - b)) / (d - b);
          (lines[y] ??= []).push(Math.min(width, Math.max(0, Math.ceil(x * width - 0.5))));
        }
      }
    }
    for (let y = first; y < last; y++) {
      const xs = lines[y];
      if (!xs?.length) continue;
      xs.sort((a, b) => a - b);
      for (let j = 1; j < xs.length; j += 2) pixels.fill(slot + 1, y * width + xs[j - 1], y * width + xs[j]);
      xs.length = 0;
    }
  }
  return pixels;
}

async function pipelines(device, format) {
  const module = device.createShaderModule({ code: shader });
  const entries = ['read-only-storage', 'read-only-storage', 'read-only-storage', 'uniform'].map(
    (type, binding) => ({
      binding,
      visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
      buffer: { type, hasDynamicOffset: type === 'uniform' },
    })
  );
  entries.push({ binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'uint' } });
  const group = device.createBindGroupLayout({ entries });
  const layout = device.createPipelineLayout({ bindGroupLayouts: [group] });
  const blend = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' };
  const make = (vertex, fragment) =>
    device.createRenderPipelineAsync({
      layout,
      vertex: { module, entryPoint: vertex },
      fragment: {
        module,
        entryPoint: fragment,
        targets: [{ format, blend: { color: blend, alpha: blend } }],
      },
      primitive: { topology: 'triangle-strip' },
    });
  const [backdrop, points] = await Promise.all([make('whole', 'backdrop'), make('point', 'dot')]);
  return { group, backdrop, points };
}

// One WebGPU context, scene upload and submission per frame. Rectangles are
// in physical pixels. The shell owns layout, input and the transparent gutters.
export async function createRenderer(canvas, onError = console.error) {
  if (!navigator.gpu) throw new Error('WebGPU requires a supported browser on localhost or HTTPS.');
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw new Error('No WebGPU adapter available.');
  const context = canvas.getContext('webgpu');
  if (!context) throw new Error('Cannot create a WebGPU canvas.');
  const format = navigator.gpu.getPreferredCanvasFormat();
  const device = await adapter.requestDevice();
  let stopped = false;
  const fail = (error) => {
    if (stopped) return;
    destroy();
    onError(error);
  };
  device.lost.then((info) => fail(new Error('WebGPU device lost: ' + info.message)));
  device.addEventListener('uncapturederror', (event) => fail(new Error(event.error.message)));
  let pipeline;
  try {
    pipeline = await pipelines(device, format);
    context.configure({
      device,
      format,
      alphaMode: 'premultiplied',
      usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
    });
  } catch (error) {
    destroy();
    throw error;
  }
  const { queue } = device;
  const stride =
    Math.ceil(112 / device.limits.minUniformBufferOffsetAlignment) *
    device.limits.minUniformBufferOffsetAlignment;
  const uniforms = device.createBuffer({
    size: stride * 24,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const params = new Float32Array((stride * 24) / 4);
  let current,
    buffers = [],
    mask,
    ids,
    group,
    frame,
    hasMapPoints;

  function destroy() {
    if (stopped) return;
    stopped = true;
    context.unconfigure();
    device.destroy();
  }

  function upload(scene, map) {
    if (scene !== current) {
      const n = scene.rows.length;
      if (!n || n * 16 > device.limits.maxStorageBufferBindingSize)
        throw new Error('Dataset does not fit this WebGPU device.');
      const rows = new Float32Array(n * 4),
        colors = new Uint32Array(n);
      hasMapPoints = false;
      for (let i = 0; i < n; i++) {
        const row = scene.rows[i];
        rows.set(row, i * 4);
        if (row[0] >= 0 && row[1] >= 0) hasMapPoints = true;
        const [r, g, b] = scene.colors[i];
        colors[i] = r | (g << 8) | (b << 16);
      }
      mask = new Uint32Array(n);
      for (const buffer of buffers) buffer.destroy();
      buffers = [rows, colors, mask].map((data) => {
        const buffer = device.createBuffer({
          size: data.byteLength,
          usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
        });
        if (data !== mask) queue.writeBuffer(buffer, 0, data);
        return buffer;
      });
      current = scene;
      ids?.destroy();
      ids = null;
    }
    const width = scene.polygons.length ? Math.max(1, map.width) : 1;
    const height = scene.polygons.length ? Math.max(1, map.height) : 1;
    if (ids?.width === width && ids.height === height) return;
    ids?.destroy();
    ids = device.createTexture({
      size: [width, height],
      format: 'r32uint',
      usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING,
    });
    const pixels = rasterize(scene.polygons, width, height);
    queue.writeTexture({ texture: ids }, pixels, { bytesPerRow: width * 4 }, [width, height]);
    group = device.createBindGroup({
      layout: pipeline.group,
      entries: [
        ...buffers.map((buffer, binding) => ({ binding, resource: { buffer } })),
        { binding: 3, resource: { buffer: uniforms, size: 112 } },
        { binding: 4, resource: ids.createView() },
      ],
    });
  }

  function draw(scene, state, rects) {
    if (stopped) return;
    const { width, height } = canvas;
    if (!width || !height) return;
    if (!rects.length || rects.length > 24) throw Error('Expected 1–24 viewports.');
    const views = rects.map(({ x, y, width, height, kind }, i) => ({
      kind: kind ?? i,
      x: Math.round(x),
      y: Math.round(y),
      width: Math.round(width),
      height: Math.round(height),
    }));
    if (Math.max(width, height, views[0].width, views[0].height) > device.limits.maxTextureDimension2D) {
      throw new Error('Workspace exceeds the WebGPU texture limit. Reduce the browser zoom or window size.');
    }
    if (frame?.width !== width || frame.height !== height) {
      frame?.destroy();
      // The swap chain expires at presentation. Retain only the latest frame
      // on the GPU for async verification, never map it during interaction.
      frame = device.createTexture({
        size: [width, height],
        format,
        usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
      });
    }
    const maps = views.filter((v) => v.kind === 0);
    if (scene.polygons.length && maps.some((m) => m.width !== maps[0].width || m.height !== maps[0].height))
      throw Error('Shared polygon maps require identical projected dimensions.');
    upload(scene, maps[0] ?? { width: 1, height: 1 });
    mask.fill(0);
    for (const slot of state.selected) mask[slot] = 1;
    queue.writeBuffer(buffers[2], 0, mask);
    const selection = state.selected.length > 0;
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view: frame.createView(),
          loadOp: 'clear',
          storeOp: 'store',
          clearValue: [0, 0, 0, 0],
        },
      ],
    });
    for (const [i, v] of views.entries()) {
      const x = Math.max(0, v.x),
        y = Math.max(0, v.y);
      const w = Math.min(width, v.x + v.width) - x,
        h = Math.min(height, v.y + v.height) - y;
      if (w <= 0 || h <= 0) continue;
      params.set(
        [
          v.x,
          v.y,
          v.width,
          v.height,
          width,
          height,
          window.devicePixelRatio || 1,
          v.kind,
          +selection,
          +(scene.polygons.length > 0),
          Math.max(1, ...scene.total),
          0,
          ...scene.total,
          ...state.bins,
        ],
        (i * stride) / 4
      );
      pass.setScissorRect(x, y, w, h);
      pass.setBindGroup(0, group, [i * stride]);
      pass.setPipeline(pipeline.backdrop);
      pass.draw(3);
      if ((v.kind === 0 && hasMapPoints) || v.kind === 1) {
        // The plot border crosses the centers of extreme values. Give
        // their glyphs space inside the surrounding chart margins.
        if (v.kind === 1 && views.length === 3) {
          const pad = Math.ceil(6 * devicePixelRatio);
          const l = Math.max(x - pad, 0),
            t = Math.max(y - pad, 0);
          pass.setScissorRect(l, t, Math.min(width, x + w + pad) - l, Math.min(height, y + h + pad) - t);
        }
        pass.setPipeline(pipeline.points);
        pass.draw(4, scene.rows.length * (selection ? 2 : 1));
      }
    }
    pass.end();
    encoder.copyTextureToTexture({ texture: frame }, { texture: context.getCurrentTexture() }, [
      width,
      height,
    ]);
    queue.writeBuffer(uniforms, 0, params, 0, (views.length * stride) / 4);
    queue.submit([encoder.finish()]);
  }

  async function readback() {
    if (!frame || stopped) throw new Error('No rendered WebGPU frame available.');
    const { width, height } = frame;
    const bytesPerRow = Math.ceil(width / 64) * 256;
    const buffer = device.createBuffer({
      size: bytesPerRow * height,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    });
    try {
      const encoder = device.createCommandEncoder();
      encoder.copyTextureToBuffer({ texture: frame }, { buffer, bytesPerRow }, [width, height]);
      queue.submit([encoder.finish()]);
      await buffer.mapAsync(GPUMapMode.READ);
      const raw = new Uint8Array(buffer.getMappedRange());
      const pixels = new Uint8Array(width * height * 4);
      for (let y = 0; y < height; y++)
        pixels.set(raw.subarray(y * bytesPerRow, y * bytesPerRow + width * 4), y * width * 4);
      if (format === 'bgra8unorm') {
        for (let i = 0; i < pixels.length; i += 4) {
          const b = pixels[i];
          pixels[i] = pixels[i + 2];
          pixels[i + 2] = b;
        }
      }
      return { width, height, pixels };
    } finally {
      buffer.destroy();
    }
  }
  return { draw, destroy, readback, completed: () => queue.onSubmittedWorkDone() };
}
