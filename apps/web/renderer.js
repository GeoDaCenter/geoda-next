import shader from './renderer.wgsl';

// Static vector content is redrawn only on project, camera or viewport changes.
// Both the vector painter and the active polygon ID pass use physical pixels.
function transform(width, height, [cx, cy, zoom]) {
  return {
    x: (u) => ((u - cx) * zoom + 0.5) * width,
    y: (v) => ((v - cy) * zoom + 0.5) * height,
  };
}

function path(ctx, lines, projection, closed) {
  ctx.beginPath();
  for (const line of lines) {
    if (!line.length) continue;
    ctx.moveTo(projection.x(line[0][0]), projection.y(line[0][1]));
    for (let i = 1; i < line.length; i++) ctx.lineTo(projection.x(line[i][0]), projection.y(line[i][1]));
    if (closed) ctx.closePath();
  }
}

function paintTiles(ctx, { land, rivers, cities }, projection, dpi) {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = '#c1dded';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = ctx.fillStyle = '#f6f6e6';
  ctx.lineWidth = 0.7 * dpi;
  for (const rings of land) {
    path(ctx, rings, projection, true);
    ctx.fill('evenodd');
    ctx.stroke();
  }
  path(ctx, rivers, projection, false);
  ctx.strokeStyle = '#68add2';
  ctx.stroke();

  const used = [];
  ctx.font = 11 * dpi + 'px Arial, sans-serif';
  ctx.fillStyle = '#263d4f';
  for (const [[u, v], label] of cities) {
    const x = projection.x(u),
      y = projection.y(v);
    if (x < 3 * dpi || y < 18 * dpi || y > height - 6 * dpi || x > width) continue;
    const right = x + ctx.measureText(label).width;
    if (
      right > width - 3 * dpi ||
      used.some(([a, b, end]) => x < end + 7 * dpi && right + 7 * dpi > a && Math.abs(b - y) < 15 * dpi)
    )
      continue;
    ctx.fillText(label, x, y);
    used.push([x, y, right]);
  }
}

function paintLayer(ctx, { rows, polygons, colors }, projection, dpi) {
  const { width, height } = ctx.canvas;
  const color = (slot) => 'rgb(' + colors[slot].join(',') + ')';
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#f7faff';
  for (const { slot, rings } of polygons) {
    path(ctx, rings, projection, true);
    ctx.fillStyle = color(slot);
    ctx.fill('evenodd');
    ctx.stroke();
  }
  const radius = (rows.length < 1000 ? 4 : 1.65) * dpi;
  for (let i = 0; i < rows.length; i++) {
    const [u, v] = rows[i];
    if (u < 0 || v < 0) continue;
    const x = projection.x(u),
      y = projection.y(v);
    if (x < -radius || x > width + radius || y < -radius || y > height + radius) continue;
    ctx.fillStyle = color(i);
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fill();
  }
}

function staticMap(scene, width, height, projection, dpi) {
  const { project, tiles, overlays } = scene;
  if (!project) return {};
  const { layers, background, coverage } = project;
  const active = layers.findIndex((layer) => layer.active);
  const surface = () => new OffscreenCanvas(width, height).getContext('2d');
  let below, above, scratch;
  if (background && coverage && tiles) {
    below = surface();
    paintTiles(below, tiles, projection, dpi);
  }
  for (const [i, layer] of layers.entries()) {
    if (i === active || !layer.visible || !layer.opacity || !layer.epsg) continue;
    if (i < active && !below) {
      below = surface();
      below.fillStyle = 'white';
      below.fillRect(0, 0, width, height);
    }
    if (i > active && !above) above = surface();
    const ctx = i < active ? below : above;
    if (layer.opacity < 1) {
      // Apply opacity once per layer, including overlapping features.
      scratch ??= surface();
      scratch.clearRect(0, 0, width, height);
      paintLayer(scratch, overlays[i], projection, dpi);
      ctx.globalAlpha = layer.opacity;
      ctx.drawImage(scratch.canvas, 0, 0);
      ctx.globalAlpha = 1;
    } else paintLayer(ctx, overlays[i], projection, dpi);
  }
  return { below: below?.canvas, above: above?.canvas };
}

// Cache row IDs rather than colors, so brushes only need a shared mask upload.
// Even-odd scan conversion samples pixel centers. An antialiased 2D canvas
// would blend neighboring IDs and could introduce false hits at boundaries.
function rasterize(polygons, width, height, projection) {
  const pixels = new Uint32Array(width * height);
  const lines = new Array(height);
  for (const { slot, rings } of polygons) {
    let first = height,
      last = 0;
    for (const ring of rings) {
      for (let i = 1; i < ring.length; i++) {
        const a = projection.x(ring[i - 1][0]),
          b = projection.y(ring[i - 1][1]),
          c = projection.x(ring[i][0]),
          d = projection.y(ring[i][1]);
        if (b === d) continue;
        const start = Math.max(0, Math.ceil(Math.min(b, d) - 0.5));
        const end = Math.min(height, Math.ceil(Math.max(b, d) - 0.5));
        first = Math.min(first, start);
        last = Math.max(last, end);
        for (let y = start; y < end; y++) {
          const x = a + ((c - a) * (y + 0.5 - b)) / (d - b);
          (lines[y] ??= []).push(Math.min(width, Math.max(0, Math.ceil(x - 0.5))));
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
  for (const binding of [5, 6])
    entries.push({ binding, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } });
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
  const [backdrop, points, foreground] = await Promise.all([
    make('whole', 'backdrop'),
    make('point', 'dot'),
    make('whole', 'foreground'),
  ]);
  return { group, backdrop, points, foreground };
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
    Math.ceil(128 / device.limits.minUniformBufferOffsetAlignment) *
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
    below,
    above,
    hasAbove,
    mapKey,
    idKey,
    group,
    analysisBuffers = [],
    diagnosticBase,
    spatialGroups,
    frame,
    hasMapPoints;

  let windows;
  // All detached canvases share this device, scene and mask. Each window
  // still gets a separate swap chain, render pass and full draw call.
  function attachWindows(targets) {
    if (stopped || windows || !targets.length || targets.length > 24 ||
        new Set(targets.map(t => t.canvas.ownerDocument.defaultView)).size !== targets.length)
      throw Error('Expected distinct live windows');
    windows = targets.map(({canvas, rect}) => {
      const surface = canvas.getContext('webgpu');
      surface.configure({ device, format, alphaMode: 'opaque' });
      return {surface, canvas, rect};
    });
  }

  function destroy() {
    if (stopped) return;
    stopped = true;
    windows?.forEach(({surface}) => surface.unconfigure());
    context.unconfigure();
    device.destroy();
  }

  function layerTexture(image) {
    const size = image ? [image.width, image.height] : [1, 1];
    const texture = device.createTexture({
      size,
      format: 'rgba8unorm',
      usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT,
    });
    if (image)
      queue.copyExternalImageToTexture({ source: image }, { texture, premultipliedAlpha: true }, size);
    else queue.writeTexture({ texture }, new Uint8Array([255, 255, 255, 255]), {}, size);
    return texture;
  }

  function upload(scene, map, camera) {
    // Settings updates retain buffer identities and only change project metadata.
    const storage = (data) => {
      const buffer = device.createBuffer({
        size: data.byteLength,
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      });
      if (data !== mask) queue.writeBuffer(buffer, 0, data);
      return buffer;
    };
    if (scene.analysis !== current?.analysis) {
      for (const b of analysisBuffers) b.destroy();
      analysisBuffers = [];
      spatialGroups = null;
      mapKey = null;
      if (scene.analysis) {
        const { moran_rows, cluster_colors, significance_colors } = scene.analysis;
        if ([moran_rows, cluster_colors, significance_colors].some((a) => a.length !== scene.rowCount))
          throw Error('Moran and layer row counts differ.');
        const moran = new Float32Array(scene.rowCount * 4);
        moran_rows.forEach((v, i) => moran.set(v, i * 4));
        const pack = (colors) => Uint32Array.from(colors, ([r, g, b]) => r | (g << 8) | (b << 16));
        analysisBuffers = [moran, pack(cluster_colors), pack(significance_colors)].map(storage);
      }
    }
    if (scene.rows !== current?.rows || scene.colors !== current?.colors) {
      const n = scene.rowCount;
      if (!n || n * 16 > device.limits.maxStorageBufferBindingSize)
        throw new Error('Dataset does not fit this WebGPU device.');
      const { rows, colors } = scene;
      hasMapPoints = scene.hasMapPoints;
      mask = new Uint32Array(n);
      for (const buffer of buffers) buffer.destroy();
      buffers = [rows, colors, mask].map(storage);
      mapKey = idKey = null;
    }
    if (scene.polygons !== current?.polygons) mapKey = idKey = null;
    if (scene.tiles !== current?.tiles || scene.overlays !== current?.overlays) mapKey = null;
    current = scene;
    const width = scene.polygons.length ? Math.max(1, map.width) : 1;
    const height = scene.polygons.length ? Math.max(1, map.height) : 1;
    const dpi = window.devicePixelRatio || 1;
    // Active opacity and visibility are uniforms. Inactive edits invalidate
    // only the static map composite, and brushes reuse the cached textures.
    const key = [
      map.width,
      map.height,
      dpi,
      ...camera,
      scene.project?.background,
      ...(scene.project?.layers.map((layer) =>
        layer.active ? 'active' : layer.visible ? layer.opacity : 0
      ) ?? []),
    ].join(',');
    if (mapKey === key) return;
    const projection = transform(map.width, map.height, camera);
    const layers = staticMap(scene, map.width, map.height, projection, dpi);
    below?.destroy();
    above?.destroy();
    below = layerTexture(layers.below);
    above = layerTexture(layers.above);
    hasAbove = !!layers.above;
    const nextIdKey = scene.polygons.length ? [width, height, ...camera].join(',') : 'empty';
    if (nextIdKey !== idKey) {
      ids?.destroy();
      ids = device.createTexture({
        size: [width, height],
        format: 'r32uint',
        usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING,
      });
      const pixels = rasterize(scene.polygons, width, height, projection);
      queue.writeTexture({ texture: ids }, pixels, { bytesPerRow: width * 4 }, [width, height]);
      idKey = nextIdKey;
    }
    const bind = (buffers, below) =>
      device.createBindGroup({
        layout: pipeline.group,
        entries: [
          ...buffers.map((buffer, binding) => ({ binding, resource: { buffer } })),
          { binding: 3, resource: { buffer: uniforms, size: 128 } },
          { binding: 4, resource: ids.createView() },
          { binding: 5, resource: below.createView() },
          { binding: 6, resource: above.createView() },
        ],
      });
    group = bind(buffers, below);
    diagnosticBase?.destroy();
    diagnosticBase = null;
    if (scene.analysis) {
      // Thematic diagnostics use the active layer only. All maps share the ID raster,
      // camera and selection mask. Other layers cannot hide a statistically significant row.
      if (scene.project.layers.length > 1) {
        const project = { ...scene.project, layers: scene.project.layers.filter((l) => l.active) };
        diagnosticBase = layerTexture(
          staticMap({ ...scene, project }, map.width, map.height, projection, dpi).below
        );
      }
      const [moran, cluster, significance] = analysisBuffers;
      const bindSpatial = (rows, colors) => bind([rows, colors, buffers[2]], diagnosticBase ?? below);
      spatialGroups = [
        bindSpatial(moran, cluster),
        bindSpatial(buffers[0], cluster),
        bindSpatial(buffers[0], significance),
      ];
    }
    mapKey = key;
  }

  function draw(scene, state, rects) {
    if (stopped) return;
    let { width, height } = canvas;
    if (windows) rects = windows.map(w => w.rect);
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
    if (!windows && (frame?.width !== width || frame.height !== height)) {
      frame?.destroy();
      // The swap chain expires at presentation. Retain only the latest frame
      // on the GPU for async verification, never map it during interaction.
      frame = device.createTexture({
        size: [width, height],
        format,
        usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
      });
    }
    const isMap = (kind) => kind === 0 || kind === 4 || kind === 5;
    const maps = views.filter((v) => isMap(v.kind));
    if (maps.some((m) => m.width !== maps[0].width || m.height !== maps[0].height))
      throw Error('Shared maps require identical projected dimensions.');
    const active = scene.project?.layers.find((layer) => layer.active);
    const opacity = active ? (active.visible ? active.opacity : 0) : 1;
    const camera = scene.project?.camera ?? [0.5, 0.5, 1];
    const map = maps[0];
    upload(scene, { width: Math.max(1, map?.width ?? 0), height: Math.max(1, map?.height ?? 0) }, camera);
    mask.fill(0);
    for (const slot of state.selected) mask[slot] = 1;
    queue.writeBuffer(buffers[2], 0, mask);
    const selection = state.selected.length > 0;
    const encoder = device.createCommandEncoder();
    const begin = texture => encoder.beginRenderPass({
      colorAttachments: [
        {
          view: texture.createView(),
          loadOp: 'clear',
          storeOp: 'store',
          clearValue: [0, 0, 0, 0],
        },
      ],
    });
    let pass = windows ? null : begin(frame);
    for (const [i, v] of views.entries()) {
      if (windows) {
        const target = windows[i];
        if (target.canvas.ownerDocument.defaultView?.closed !== false)
          throw Error('Detached view closed');
        ({width, height} = target.canvas);
        pass = begin(target.surface.getCurrentTexture());
      }
      const x = Math.max(0, v.x),
        y = Math.max(0, v.y);
      const w = Math.min(width, v.x + v.width) - x,
        h = Math.min(height, v.y + v.height) - y;
      if (w <= 0 || h <= 0) {
        if (windows) throw Error('Detached view outside canvas');
        continue;
      }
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
          isMap(v.kind) ? opacity : 1,
          ...scene.total,
          ...state.bins,
          ...camera,
          scene.analysis?.summary.stats.moran ?? 0,
        ],
        (i * stride) / 4
      );
      pass.setScissorRect(x, y, w, h);
      pass.setBindGroup(0, v.kind < 3 ? group : spatialGroups[v.kind - 3], [i * stride]);
      pass.setPipeline(pipeline.backdrop);
      pass.draw(3);
      if ((isMap(v.kind) && hasMapPoints && opacity) || v.kind === 1 || v.kind === 3) {
        // The plot border crosses the centers of extreme values. Give
        // their glyphs space inside the surrounding chart margins.
        if ((v.kind === 1 || v.kind === 3) && (views.length === 3 || views.length === 6)) {
          const pad = Math.ceil(6 * devicePixelRatio);
          const l = Math.max(x - pad, 0),
            t = Math.max(y - pad, 0);
          pass.setScissorRect(l, t, Math.min(width, x + w + pad) - l, Math.min(height, y + h + pad) - t);
        }
        pass.setPipeline(pipeline.points);
        pass.draw(4, scene.rowCount * (selection ? 2 : 1));
      }
      if (v.kind === 0 && hasAbove) {
        pass.setPipeline(pipeline.foreground);
        pass.draw(3);
      }
      if (windows) pass.end();
    }
    if (!windows) pass.end();
    if (!windows) encoder.copyTextureToTexture({ texture: frame }, { texture: context.getCurrentTexture() }, [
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
  return {
    draw,
    attachWindows,
    destroy,
    readback,
    loseDevice: () => device.destroy(),
    completed: () => queue.onSubmittedWorkDone(),
  };
}
