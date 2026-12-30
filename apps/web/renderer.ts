import {selectionAlpha} from '../shared/map-palette.ts';
import {isDark} from '../shared/displayPreference.ts';
import { type Histogram, linkedViews, damageRect, surfaceSources, QUADS, writeQuadIndices, drawPointBatches } from './linked-views.ts';
import {currentFrame} from '../shared/onlineMap.tsx';
import shader from './renderer.wgsl';
import associationShader from '../shared/association-lines.wgsl';

interface RendererLayer {
  appearance?: {boundary: boolean; visible: boolean; outline: number[]; fill?: number[]; radius?: number};
  opacity: number;
}
type RendererOverlay = {
  polygons: {slot: number; rings: number[][][]}[];
  colors: number[][];
  rows: number[][];
};

export interface RendererLayerItem extends RendererLayer {
  active?:boolean; epsg:number;
  visible:boolean;
  meanCenters?:boolean;
}

export type RendererScene = {
  project: import('../shared/onlineMap.tsx').OnlineMapProject & {
    layers: RendererLayerItem[];
    neighbors?: {fill: number[]; outline: number[]};
    coverage: boolean;
    // Older projects derive opacity from the active layer and its visibility.
    mapOpacity?: number;
    associations?: {layers:number[]}[];
  };
  theme?: {mapStyle: {outline: string; map_background: string; boundary: boolean; outlines: boolean}};
  overlays: (RendererOverlay | null)[];
  analysis?: {
    moran_rows: number[][];
    summary: {stats: {moran: number}};
    cluster_colors: number[][];
    significance_colors: number[][];
  };
  polygons: RendererOverlay['polygons'];
  tiles: Parameters<typeof paintTiles>[1];
  rowCount: number;
  rows: Float32Array<ArrayBuffer>;
  colors: Uint32Array<ArrayBuffer>;
  hasMapPoints: boolean;
  total: number[];
};

type RendererState = {
  selected: Uint32Array;
  association?: Uint32Array<ArrayBuffer>;
  neighbors?: Uint32Array;
  inputSeq?: number;
  bins: number[];
  scene?: RendererScene;
};

interface RendererWindow extends WindowTarget {
  surface:GPUCanvasContext;
  capture:boolean;
  camera:number[]|null;
  axes:number[]|null;
  below?:GPUTexture|null;
  above?:GPUTexture|null;
  group?:GPUBindGroup|null;
  histogram?:Histogram;
  bundle?:{binding:GPUBindGroup;points:boolean;top:boolean;commands:GPURenderBundle[]};
  base?:{texture:GPUTexture;last?:GPUTexture;binding:GPUBindGroup;key:string;revision?:number};
}


interface Viewport {
  x: number;
  y: number;
  width: number;
  height: number;
  kind?: number;
  fit?: number[];
  clip?: Pick<Viewport, "x" | "y" | "width" | "height">;
}

interface WindowTarget {
  canvas: HTMLCanvasElement;
  rect: Viewport;
  view?: number[];
}

// Static vector content is redrawn only on project, camera or viewport changes.
// Both the vector painter and the active polygon ID pass use physical pixels.
function transform(width: number, height: number, [cx, cy, zoom]: number[], [fitW,fitH]:number[]=[width,height]) {
  return {
    x: (u: number) => (u - cx) * zoom * fitW + width / 2,
    y: (v: number) => (v - cy) * zoom * fitH + height / 2,
  };
}

function path(ctx: OffscreenCanvasRenderingContext2D, lines: number[][][], projection: ReturnType<typeof transform>, closed: boolean) {
  ctx.beginPath();
  for (const line of lines) {
    if (!line.length) continue;
    ctx.moveTo(projection.x(line[0][0]), projection.y(line[0][1]));
    for (let i = 1; i < line.length; i++) ctx.lineTo(projection.x(line[i][0]), projection.y(line[i][1]));
    if (closed) ctx.closePath();
  }
}

function paintTiles(ctx: OffscreenCanvasRenderingContext2D, { land, rivers, cities, palette, transport, roads, borders }: {
  land: number[][][][];
  rivers: number[][][];
  cities: [[number, number], string][];
  palette?: Record<string, number[]>;
  transport?: number[][];
  roads?: number[][][];
  borders?: number[][][];
 }, projection: ReturnType<typeof transform>, dpi: number) {
  const { width, height } = ctx.canvas;
  const color=(key: string,fallback: string)=>palette?'rgb('+palette[key].join(',')+')':fallback;
  ctx.fillStyle = color('water','#c1dded');
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = ctx.fillStyle = color('land','#f6f6e6');
  ctx.lineWidth = 0.7 * dpi;
  for (const rings of land) {
    path(ctx, rings, projection, true);
    ctx.fill('evenodd');
    ctx.stroke();
  }
  if(transport)for(const [i,lines] of [roads,borders].entries()){
    path(ctx,lines||[],projection,false);
    ctx.strokeStyle='rgb('+transport[i].join(',')+')';
    ctx.stroke();
  }
  path(ctx, rivers, projection, false);
  ctx.strokeStyle = color('river','#68add2');
  ctx.stroke();

  const used: number[][] = [];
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

function paintLayer(ctx: OffscreenCanvasRenderingContext2D, { rows, polygons, colors }: { rows: number[][]; polygons: {slot: number; rings: number[][][]}[]; colors: number[][] }, projection: ReturnType<typeof transform>, dpi: number, style?: {radius?: number; visible: boolean; outline: number[]}) {
  const { width, height } = ctx.canvas;
  const color = (slot: number) => 'rgb(' + colors[slot].join(',') + ')';
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#f7faff';
  for (const { slot, rings } of polygons) {
    path(ctx, rings, projection, true);
    ctx.fillStyle = color(slot);
    ctx.fill('evenodd');
    ctx.stroke();
  }
  const radius = (style?.radius ?? (rows.length < 1000 ? 4 : 1.65)) * dpi;
  if (style?.visible) {
    ctx.strokeStyle = 'rgb(' + style.outline.join(',') + ')';
    ctx.lineWidth = dpi;
  }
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
    if (style?.visible) {
      const opacity = ctx.globalAlpha;
      ctx.globalAlpha = 1;
      ctx.stroke();
      ctx.globalAlpha = opacity;
    }
  }
}

// Keep an outline visible when the polygon fill is transparent. Edges
// between two nonempty cells disappear in Only Map Boundary mode.
function paintStyled(ctx: OffscreenCanvasRenderingContext2D, layer: RendererLayer, overlay: RendererOverlay, projection: ReturnType<typeof transform>, dpi: number) {
  const {width,height}=ctx.canvas;
  const {opacity}=layer,style=layer.appearance!;
  const {polygons,rows,colors}=overlay;
  const scratch=new OffscreenCanvas(width,height).getContext('2d')!;
  if (polygons.length) {
    const ids=rasterize(polygons,width,height,projection);
    const img=scratch.createImageData(width,height);
    const rgba=img.data;
    for(let i=0;i<ids.length;i++){
      const id=ids[i];
      if (!id) continue;
      const different=(j: number)=>style.boundary?!ids[j]:ids[j]!==id;
      const edge=style.visible && ((i%width && different(i-1)) ||
        (i%width+1<width && different(i+1)) || (i>=width && different(i-width)) ||
        (i+width<ids.length && different(i+width)));
      if (!edge && (!opacity || style.boundary)) continue;
      rgba.set(edge?style.outline:(style.fill||colors[id-1]),i*4);
      rgba[i*4+3]=edge?255:Math.round(opacity*255);
    }
    scratch.putImageData(img,0,0);
  }
  if (!style.boundary && (opacity>0 || style.visible) && rows.some((p: number[])=>p[0]>=0 && p[1]>=0)) {
    scratch.globalAlpha=opacity;
    paintLayer(scratch,{polygons:[],rows,colors:style.fill?rows.map(()=>style.fill!):colors},projection,dpi,style);
  }
  ctx.drawImage(scratch.canvas,0,0);
}

function staticMap(scene: RendererScene, width: number, height: number, projection: ReturnType<typeof transform>, dpi: number) {
  const { project, tiles, overlays } = scene;
  if (!project) return {};
  const { layers, background, coverage } = project;
  const active = layers.findIndex((layer: RendererLayerItem) => layer.active);
  const surface = () => {
    const ctx = new OffscreenCanvas(width, height).getContext('2d');
    if (!ctx) throw Error('Cannot create a 2D map surface.');
    return ctx;
  };
  let below, above, scratch;
  if (background && coverage && tiles) {
    below = surface();
    paintTiles(below, tiles, projection, dpi);
    const online=currentFrame(project,true);
    if(online){
      const [x,y,w,h]=online.bounds;
      below.drawImage(online.image,projection.x(x),projection.y(y),projection.x(w)-projection.x(0),projection.y(h)-projection.y(0));
    }
  } else if (scene.theme?.mapStyle?.map_background){
    below=surface();
    below.fillStyle=scene.theme.mapStyle.map_background;
    below.fillRect(0,0,width,height);
  }
  for (const [i, layer] of layers.entries()) {
    if (i === active || !layer.visible || !layer.epsg ||
        (!layer.opacity && !layer.appearance?.visible)) continue;
    if (i < active && !below) {
      below = surface();
      below.fillStyle = isDark()?'#141d27':'white';
      below.fillRect(0, 0, width, height);
    }
    if (i > active && !above) above = surface();
    const ctx = i < active ? below : above;
    if (!ctx) throw Error("Missing map layer surface");
    if (layer.appearance) paintStyled(ctx,layer,overlays[i]!,projection,dpi);
    else if (layer.opacity < 1) {
      // Apply opacity once per layer, including overlapping features.
      scratch ??= surface();
      scratch.clearRect(0, 0, width, height);
      paintLayer(scratch, overlays[i]!, projection, dpi);
      ctx.globalAlpha = layer.opacity;
      ctx.drawImage(scratch.canvas, 0, 0);
      ctx.globalAlpha = 1;
    } else paintLayer(ctx, overlays[i]!, projection, dpi);
  }
  return { below: below?.canvas, above: above?.canvas };
}

// Cache row IDs rather than colors, so brushes only need a shared mask upload.
// Even-odd scan conversion samples pixel centers. An antialiased 2D canvas
// would blend neighboring IDs and could introduce false hits at boundaries.
function rasterize(polygons: {slot: number; rings: number[][][]}[], width: number, height: number, projection: ReturnType<typeof transform>) {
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
      xs.sort((a: number, b: number) => a - b);
      for (let j = 1; j < xs.length; j += 2) pixels.fill(slot + 1, y * width + xs[j - 1], y * width + xs[j]);
      xs.length = 0;
    }
  }
  return pixels;
}

function pointIndices(device: GPUDevice) {
  const indices = device.createBuffer({
    size: QUADS * 6 * 2,
    usage: GPUBufferUsage.INDEX,
    mappedAtCreation: true,
  });
  writeQuadIndices(new Uint16Array(indices.getMappedRange()));
  indices.unmap();
  return indices;
}

async function pipelines(device: GPUDevice, format: GPUTextureFormat) {
  const module = device.createShaderModule({ code: shader+associationShader });
  const entries: GPUBindGroupLayoutEntry[] = (['read-only-storage', 'read-only-storage', 'read-only-storage', 'uniform'] as const).map(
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
  const blend: GPUBlendComponent = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' };
  const make = (vertex: string, fragment: string, pointLayer = 0) =>
    device.createRenderPipelineAsync({
      layout,
      vertex: {
        module,
        entryPoint: vertex,
        buffers: vertex==='association_vertex'?[{arrayStride:32,stepMode:'instance',attributes:[
          {shaderLocation:0,offset:0,format:'float32x4'},{shaderLocation:1,offset:16,format:'float32x4'}
        ]}]:[],
        constants: vertex === 'point' ? { quads: QUADS, pointLayer } : {},
      },
      fragment: {
        module,
        entryPoint: fragment,
        targets: [{ format, blend: { color: blend, alpha: blend } }],
      },
      primitive: { topology: vertex==='association_vertex'?'triangle-strip':'triangle-list' },
    });
  const [backdrop, points, foreground, dim, highlight, association] = await Promise.all([
    make('whole', 'backdrop'),
    make('point', 'dot'),
    make('whole', 'foreground'),
    make('point', 'dot', 1),
    make('point', 'dot', 2),
    make('association_vertex','association_fragment'),
  ]);
  return { group, backdrop, points, foreground, dim, highlight, association };
}

// Diagnostic builds only. Keep timestamps on-device for the whole stroke.
// The span covers all render passes; it excludes any trailing texture copies
// and CPU callback delivery. The acceptance metric stays onSubmittedWorkDone.
function gpuTiming(device: GPUDevice) {
  const capacity = 4096;
  const records: number[] = [];
  const querySet = device.createQuerySet({ type: 'timestamp', count: 2 });
  const result = device.createBuffer({
    size: 256 * capacity,
    usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC,
  });
  return {
    writes(first: boolean, last: boolean) {
      if (!first && !last) return undefined;
      return {
        querySet,
        beginningOfPassWriteIndex: first ? 0 : undefined,
        endOfPassWriteIndex: last ? 1 : undefined,
      };
    },
    resolve(encoder: GPUCommandEncoder, seq: number) {
      if (records.length === capacity) throw Error('GPU timing capacity exceeded');
      encoder.resolveQuerySet(querySet, 0, 2, result, records.length * 256);
      records.push(seq);
    },
    async report() {
      const size = records.length * 256;
      const read = device.createBuffer({
        size,
        usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
      });
      try {
        const encoder = device.createCommandEncoder();
        encoder.copyBufferToBuffer(result, 0, read, 0, size);
        device.queue.submit([encoder.finish()]);
        await read.mapAsync(GPUMapMode.READ);
        const ns = new BigUint64Array(read.getMappedRange());
        return records.map((seq, i) => ({
          seq,
          startNs: Number(ns[i * 32] - ns[0]),
          spanNs: Number(ns[i * 32 + 1] - ns[i * 32]),
        }));
      } finally {
        read.destroy();
      }
    },
  };
}

// One WebGPU context, scene upload and submission per frame. Rectangles are
// in physical pixels. The shell owns layout, input and the transparent gutters.
export async function createRenderer(canvas: HTMLCanvasElement | null, onError = console.error) {
  if (!navigator.gpu) throw new Error('WebGPU requires a supported browser on localhost or HTTPS.');
  if (!canvas) throw Error('Missing WebGPU canvas.');
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw new Error('No WebGPU adapter available.');
  const context = canvas!.getContext('webgpu')!;
  if (!context) throw new Error('Cannot create a WebGPU canvas.');
  const format = navigator.gpu.getPreferredCanvasFormat();
  const profile = typeof GEODA_GPU_TIMING !== 'undefined' && GEODA_GPU_TIMING;
  const requiredFeatures: GPUFeatureName[] = profile ? ['timestamp-query'] : [];
  const device = await adapter.requestDevice({ requiredFeatures });
  const timing = profile ? gpuTiming(device) : null;
  let stopped = false;
  const fail = (error: Error) => {
    if (stopped) return;
    destroy();
    onError(error);
  };
  device.lost.then((info) => fail(new Error('WebGPU device lost: ' + info.message)));
  device.addEventListener('uncapturederror', (event) => fail(new Error(event.error.message)));
  let pipeline: Awaited<ReturnType<typeof pipelines>>;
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
  const indices = pointIndices(device);
  const uniformSize = 144;
  const stride =
    Math.ceil(uniformSize / device.limits.minUniformBufferOffsetAlignment) *
    device.limits.minUniformBufferOffsetAlignment;
  const uniforms = device.createBuffer({
    size: stride * 24,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  const params = new Float32Array((stride * 24) / 4);
  let current: RendererScene,
    buffers: GPUBuffer[] = [],
    linked: ReturnType<typeof linkedViews> | undefined,
    ids: GPUTexture,
    below: GPUTexture,
    above: GPUTexture,
    hasAbove: boolean,
    mapKey: string | null,
    idKey: string | null,
    group: GPUBindGroup,
    analysisBuffers: GPUBuffer[] = [],
    diagnosticBase: GPUTexture | null,
    spatialGroups: GPUBindGroup[] | null,
    frame: GPUTexture,
    hasMapPoints: boolean;

  let windows: RendererWindow[] | undefined, independent: number[] | null, copied = 0;
  // Distinct views render independently. Identical views get the first
  // matching window's pixels from this submission on their own swap chain.
  function attachWindows(targets: WindowTarget[], { capture = false } = {}) {
    if (stopped || windows || !targets.length || targets.length > 24 ||
        new Set(targets.map(t => t.canvas.ownerDocument.defaultView)).size !== targets.length)
      throw Error('Expected distinct live windows');
    mapKey = null;
    linked = undefined;
    // Unique immutable parameter tuples cannot match even on resize.
    const signatures = targets.map(({ view }) => view?.join(','));
    independent = new Set(signatures).size === targets.length ? targets.map((_: unknown, i) => i) : null;
    windows = targets.map(({ canvas, rect, view }) => {
      if (view && (view[0] !== rect.kind || view.length !== 4 || !view.every(Number.isInteger) ||
          (view[0] === 0 ? view[1] <= 0 : view.slice(1, 3).some(i => i < 0 || i > 3))))
        throw Error('Invalid detached view parameters.');
      const camera = view?.[0] === 0 ? [view[2] / 100, view[3] / 100, view[1] / 100] : null;
      const axes = view?.[0] === 1 ? view.slice(1, 3) : null;
      const surface = canvas.getContext('webgpu');
      if (!surface) throw Error('Cannot create a detached WebGPU canvas.');
      const usage = GPUTextureUsage.RENDER_ATTACHMENT |
        (capture || !independent ? GPUTextureUsage.COPY_SRC : 0) |
        GPUTextureUsage.COPY_DST;
      surface.configure({ device, format, alphaMode: 'opaque', usage });
      return { surface, canvas, rect, view: view?.slice(), camera, axes, capture };
    });
  }

  function destroy() {
    if (stopped) return;
    stopped = true;
    windows?.forEach(({surface}) => surface.unconfigure());
    context.unconfigure();
    device.destroy();
  }

  function layerTexture(image: OffscreenCanvas | null | undefined,night=false) {
    const size: GPUExtent3D = image ? [image.width, image.height] : [1, 1];
    const texture = device.createTexture({
      size,
      format: 'rgba8unorm',
      usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT,
    });
    if (image)
      queue.copyExternalImageToTexture({ source: image }, { texture, premultipliedAlpha: true }, size);
    else queue.writeTexture({ texture }, new Uint8Array(night?[20,29,39,255]:[255,255,255,255]), {}, size);
    return texture;
  }

  function upload(scene: RendererScene, map: Pick<Viewport,'width'|'height'|'fit'>, camera: number[]) {
    // Settings updates retain buffer identities and only change project metadata.
    const storage = (data: Uint32Array<ArrayBuffer> | Float32Array<ArrayBuffer>) => {
      const buffer = device.createBuffer({
        size: data.byteLength,
        usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
      });
      if (data !== linked?.order) queue.writeBuffer(buffer, 0, data);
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
        moran_rows.forEach((v: number[], i: number) => moran.set(v, i * 4));
        const pack = (colors: number[][]) => Uint32Array.from(colors, ([r, g, b]) => r | (g << 8) | (b << 16));
        analysisBuffers = [moran, pack(cluster_colors), pack(significance_colors)].map(storage);
      }
    }
    if (!linked || scene.rows !== current?.rows || scene.colors !== current?.colors ||
        !!scene.polygons.length !== !!current?.polygons.length) {
      const n = scene.rowCount;
      if (!n || n * 16 > device.limits.maxStorageBufferBindingSize)
        throw new Error('Dataset does not fit this WebGPU device.');
      const { rows, colors } = scene;
      hasMapPoints = scene.hasMapPoints;
      linked = linkedViews(scene, windows);
      for (const buffer of buffers) buffer.destroy();
      buffers = [rows, colors, linked.order].map(storage);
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
      map.fit, scene.project?.background, currentFrame(scene.project,true)?.id,
      JSON.stringify(scene.project?.baseMap),
      isDark(),scene.theme?.mapStyle?.map_background,
      ...(scene.project?.layers.map((layer: RendererLayerItem) =>
        layer.active ? 'active' : layer.visible ? JSON.stringify([layer.opacity,layer.appearance]) : 'hidden'
      ) ?? []),
    ].join(',');
    if (mapKey === key) return;
    const projection = transform(map.width, map.height, camera, map.fit);
    const layers = staticMap(scene, map.width, map.height, projection, dpi);
    below?.destroy();
    above?.destroy();
    below = layerTexture(layers.below,isDark());
    above = layerTexture(layers.above);
    hasAbove = !!layers.above;
    const nextIdKey = scene.polygons.length ? [width, height, map.fit, ...camera].join(',') : 'empty';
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
    const bind = (buffers: GPUBuffer[], below: GPUTexture, top = above) =>
      device.createBindGroup({
        layout: pipeline.group,
        entries: [
          ...buffers.map((buffer, binding) => ({ binding, resource: { buffer } })),
          { binding: 3, resource: { buffer: uniforms, size: uniformSize } },
          { binding: 4, resource: ids.createView() },
          { binding: 5, resource: below.createView() },
          { binding: 6, resource: top.createView() },
        ],
      });
    group = bind(buffers, below);
    // Independent cameras also change projection of basemaps and overlays.
    // The polygon ID raster currently requires a shared camera.
    for (const target of windows ?? []) {
      if (!target.camera) continue;
      target.below?.destroy();
      target.above?.destroy();
      target.group = null;
      target.below = target.above = null;
      if (camera.every((v, i) => v === target.camera![i])) continue;
      if (scene.polygons.length) throw Error('Independent map cameras require a point layer.');
      if (!layers.below && !layers.above) continue;
      const projected = transform(map.width, map.height, target.camera);
      const image = staticMap(scene, map.width, map.height, projected, dpi);
      if (image.below) target.below = layerTexture(image.below);
      if (image.above) target.above = layerTexture(image.above);
      target.group = bind(buffers, target.below ?? below, target.above ?? above);
    }
    diagnosticBase?.destroy();
    diagnosticBase = null;
    if (scene.analysis) {
      // Thematic diagnostics use the active layer only. All maps share the ID raster,
      // camera and selection mask. Other layers cannot hide a statistically significant row.
      if (scene.project.layers.length > 1) {
        const project = { ...scene.project, layers: scene.project.layers.filter((l: RendererLayerItem) => l.active) };
        diagnosticBase = layerTexture(
          staticMap({ ...scene, project }, map.width, map.height, projection, dpi).below
        );
      }
      const [moran, cluster, significance] = analysisBuffers;
      const bindSpatial = (rows: GPUBuffer, colors: GPUBuffer) => bind([rows, colors, buffers[2]], diagnosticBase ?? below);
      spatialGroups = [
        bindSpatial(moran, cluster),
        bindSpatial(buffers[0], cluster),
        bindSpatial(buffers[0], significance),
      ];
    }
    mapKey = key;
  }

  // Bundle immutable draw commands only. The slot order, view uniforms
  // and swap chain are live on every submission.
  function record(pass: GPURenderPassEncoder | GPURenderBundleEncoder, binding: GPUBindGroup, index: number, n: number, points: boolean, top: boolean, expanded?: [number, number, number, number]) {
    pass.setBindGroup(0, binding, [index * stride]);
    pass.setPipeline(pipeline.backdrop);
    pass.draw(3);
    if (points) {
      if (expanded && 'setScissorRect' in pass) pass.setScissorRect(...expanded);
      pass.setPipeline(pipeline.points);
      pass.setIndexBuffer(indices, 'uint16');
      drawPointBatches(pass, n);
    }
    if (top) {
      pass.setPipeline(pipeline.foreground);
      pass.draw(3);
    }
  }

  // Each opaque point view can retain its own dimmed, unselected background.
  // At DPR >= 2 a highlight grows by >= 2.5 physical pixels. This covers the
  // entire old glyph with alpha 1 even at a 2 px derivative bound. The
  // top layer still draws all selected glyphs in stable source order.
  function layered(target: RendererWindow, texture: GPUTexture, encoder: GPUCommandEncoder, begin: (texture: GPUTexture, index: number, load?: GPULoadOp) => GPURenderPassEncoder, binding: GPUBindGroup, i: number, rect: number[], n: number, count: number, dirty: number[] | null | undefined) {
    const [x, y, w, h] = rect;
    const { width, height } = texture;
    const key = [width, height, x, y, w, h, devicePixelRatio, params[(i*stride)/4+13]].join(',');
    let base = target.base;
    if (base?.binding !== binding || base.key !== key) {
      base?.texture.destroy();
      base?.last?.destroy();
      base = target.base = { binding, key, texture: device.createTexture({
        size: [width, height], format,
        usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
      }) };
      const pass = begin(base.texture, -1);
      pass.setScissorRect(x, y, w, h);
      pass.setBindGroup(0, binding, [i * stride]);
      pass.setPipeline(pipeline.backdrop);
      pass.draw(3);
      pass.setPipeline(pipeline.dim);
      pass.setIndexBuffer(indices, 'uint16');
      drawPointBatches(pass, n);
      pass.end();
    }
    // Keep only this view's most recent attachment. A fallback redraw or
    // skipped frame, projection change, or layer change invalidates it.
    const retain = dirty !== undefined && width * height <= 2000000;
    let surface = texture;
    if (retain) {
      base.last ??= device.createTexture({ size: [width, height], format,
        usage: GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
      surface = base.last;
    }
    const incremental = retain && base.revision === revision - 1;
    const area = incremental ? dirty : rect;
    if (!incremental)
      encoder.copyTextureToTexture({ texture: base.texture }, { texture: surface }, [width, height]);
    else if (area) {
      const [left, top, dx, dy] = area;
      const origin = [left, top];
      encoder.copyTextureToTexture({ texture: base.texture, origin }, { texture: surface, origin }, [dx, dy]);
    }
    const pass = begin(surface, i, 'load');
    if (area) {
      pass.setScissorRect(...area as [number, number, number, number]);
      pass.setBindGroup(0, binding, [i * stride]);
      pass.setPipeline(pipeline.highlight);
      pass.setIndexBuffer(indices, 'uint16');
      drawPointBatches(pass, count);
    }
    pass.end();
    if (retain) {
      base.revision = revision;
      encoder.copyTextureToTexture({ texture: surface }, { texture }, [width, height]);
    }
    layers++;
  }

  let layers = 0, revision = 0, associationBuffer: GPUBuffer | null = null;
  function draw(scene: RendererScene, state: RendererState, rects: Viewport[], fullRedraw = false) {
    if (stopped) return;
    let { width, height } = canvas!;
    if (windows) rects = windows.map((w: RendererWindow) => w.rect);
    if (!width || !height) return;
    if (!rects.length || rects.length > 24) throw Error('Expected 1–24 viewports.');
    const views = rects.map(({ x, y, width, height, kind, fit, clip }, i) => ({
      fit, clip,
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
    const isMap = (kind: number) => kind === 0 || kind === 4 || kind === 5;
    const maps = views.filter((v) => isMap(v.kind));
    if (maps.some((m) => m.width !== maps[0].width || m.height !== maps[0].height))
      throw Error('Shared maps require identical projected dimensions.');
    const active = scene.project?.layers.find((layer: RendererLayerItem) => layer.active);
    const opacity = scene.project?.mapOpacity ?? (active ? (active.visible ? active.opacity : 0) : 1);
    const camera = scene.project?.camera ?? [0.5, 0.5, 1];
    const map = maps[0];
    upload(scene, { fit: map?.fit, width: Math.max(1, map?.width ?? 0), height: Math.max(1, map?.height ?? 0) }, camera);
    if (!linked) throw Error('Missing linked views after upload.');
    const selection = state.selected.length > 0;
    const association=state.association;
    if (association?.length) {
      if (!associationBuffer || associationBuffer.size<association.byteLength) {
        associationBuffer?.destroy();
        associationBuffer=device.createBuffer({
          size:2**Math.ceil(Math.log2(association.byteLength)),
          usage:GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
        });
      }
      queue.writeBuffer(associationBuffer,0,association);
    } else if (associationBuffer && !scene.project?.associations) {
      associationBuffer.destroy();
      associationBuffer=null;
    }
    // A translucent selected glyph cannot cover its dim copy in the retained layer.
    const [selectedAlpha,otherAlpha]=selectionAlpha(scene.theme?.mapStyle);
    const layeredPoints = selectedAlpha===255 && windows && !scene.project?.neighbors && !fullRedraw && !association?.length && selection && devicePixelRatio >= 2 &&
      scene.rowCount >= 1000 && scene.rowCount <= 0xffffff && !scene.polygons.length;
    const onlyHighlights = layeredPoints && !hasAbove && opacity === 1 &&
      views.every(({kind}: { kind: string | number }) => kind === 0 || kind === 1 || kind === 2);
    revision++;
    let damage;
    if (onlyHighlights) {
      damage = linked.highlights(state.selected);
      queue.writeBuffer(buffers[2], 0, linked.order, 0, state.selected.length);
    } else {
      linked.update(state.selected, scene.project?.neighbors ? state.neighbors! : null);
      queue.writeBuffer(buffers[2], 0, linked.order);
    }
    copied = 0;
    layers = 0;
    const sources = windows ? (independent ?? surfaceSources(windows)) : [];
    const textures: GPUTexture[] | null = windows && !independent ? [] : null;
    const timed = windows && timing && Number.isInteger(state.inputSeq) && state.inputSeq! >= 0;
    const last = timed && Math.max(...sources);
    const encoder = device.createCommandEncoder();
    const begin = (texture: GPUTexture, i = -1, loadOp: GPULoadOp = "clear") => encoder.beginRenderPass({
      timestampWrites: timed && i >= 0 ? timing.writes(i === 0, i === last) : undefined,
      colorAttachments: [
        {
          view: texture.createView(),
          loadOp,
          storeOp: 'store',
          clearValue: [0, 0, 0, 0],
        },
      ],
    });
    let pass = windows ? null : begin(frame);
    for (const [i, v] of views.entries()) {
      const target = windows?.[i];
      let texture;
      if (target) {
        if (target.canvas.ownerDocument.defaultView?.closed !== false)
          throw Error('Detached view closed');
        ({width, height} = target.canvas);
        texture = target.surface.getCurrentTexture();
        textures?.push(texture);
        const source = sources[i];
        if (source !== i) {
          const prior = source === undefined ? undefined : textures?.[source];
          if (!prior) throw Error('Missing detached source texture.');
          encoder.copyTextureToTexture({ texture: prior }, { texture }, [width, height]);
          copied++;
          continue;
        }
      }
      // A shared raster is centered in each window. Its usable area
      // stops at the individual viewport, including when a legend wraps.
      const clip = v.clip ?? v;
      const x = Math.max(0, clip.x),
        y = Math.max(0, clip.y);
      const w = Math.min(width, clip.x + clip.width) - x,
        h = Math.min(height, clip.y + clip.height) - y;
      if (w <= 0 || h <= 0) {
        if (windows) throw Error('Detached view outside canvas');
        continue;
      }
      const total = target?.histogram?.total ?? scene.total;
      const counts = target?.histogram?.selected ?? state.bins;
      const axes = target?.axes ?? (isMap(v.kind) ? [0, 1] : [2, 3]);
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
          !scene.polygons.length ? 0 : active?.visible && scene.project.layers.length > 1 ? 2 : 1,
          Math.max(1, ...total),
          isMap(v.kind) ? opacity : 1,
          ...total,
          ...counts,
          ...(target?.camera ?? camera),
          scene.analysis?.summary.stats.moran ?? 0,
          ...axes,
          onlyHighlights ? 0 : scene.rowCount - state.selected.length,
          +isDark(),
        ],
        (i * stride) / 4
      );
      if (isMap(v.kind)) {
        params.set(v.fit ? [v.fit[0]/v.width, v.fit[1]/v.height] : [1,1], (i*stride)/4+22);
      }
      // As on Desktop, map outlines use the last four histogram slots.
      if(v.kind===0){
        const active=scene.project?.layers.find((l: RendererLayerItem)=>l.active);
        const border=active?.appearance;
        const [r,g,b]=border?.outline||[0,0,0];
        params[(i*stride)/4+14]=border?.visible&&active!.meanCenters?1+r+256*g+65536*b:0;
        const neighbors=scene.project?.neighbors;
        if(neighbors){
          const packed=([r,g,b]: number[])=>r|(g<<8)|(b<<16);
          params.set([packed(neighbors.fill),packed(neighbors.outline)],(i*stride)/4+20);
        }
        params.set([selectedAlpha/255,otherAlpha/255],(i*stride)/4+12);
        const style=scene.theme?.mapStyle;
        const color=parseInt(style?.outline?.slice(1)||'f7faff',16);
        params.set([(color>>16)/255,((color>>8)&255)/255,(color&255)/255,
          style?.boundary?-.8:style?.outlines===false?0:.8], (i*stride)/4+24);
      }
      const binding = v.kind < 3 ? (target?.group ?? group) : spatialGroups![v.kind - 3];
      const scatter = v.kind === 1 || v.kind === 3;
      const points = scatter || (isMap(v.kind) && hasMapPoints && opacity > 0);
      const top = v.kind === 0 && hasAbove;
      if (target && layeredPoints && points && !top &&
          (v.kind === 0 || v.kind === 1) && (scatter || opacity === 1)) {
        const rect = [x, y, w, h];
        // Projection and clip rectangles only coincide for whole viewports.
        const dirty = damage && scene.rowCount >= 16384 &&
          x === v.x && y === v.y && w === v.width && h === v.height
          ? damageRect(damage, axes, scatter ? null : (target.camera ?? camera), rect, devicePixelRatio)
          : undefined;
        layered(target, texture!, encoder, begin, binding, i, rect,
                scene.rowCount, state.selected.length, dirty);
        continue;
      }
      if (target) pass = begin(texture!, i);
      if (!pass) throw Error("No active WebGPU render pass");
      pass.setScissorRect(x, y, w, h);
      let expanded: [number, number, number, number] | undefined;
      // The plot border crosses the centers of extreme values. Give
      // their glyphs space inside the surrounding chart margins.
      if (scatter && (views.length === 3 || views.length === 6)) {
        const pad = Math.ceil(6 * devicePixelRatio);
        const l = Math.max(x - pad, 0), t = Math.max(y - pad, 0);
        expanded = [l, t, Math.min(width, x + w + pad) - l, Math.min(height, y + h + pad) - t];
      }
      if (target && !expanded) {
        const cached = target.bundle;
        if (cached?.binding !== binding || cached.points !== points || cached.top !== top) {
          const bundle = device.createRenderBundleEncoder({ colorFormats: [format] });
          record(bundle, binding, i, scene.rowCount, points, top);
          target.bundle = { binding, points, top, commands: [bundle.finish()] };
        }
        pass.executeBundles(target.bundle!.commands);
      } else {
        record(pass, binding, i, scene.rowCount, points, top, expanded);
      }
      if (v.kind===0 && association?.length) {
        pass.setBindGroup(0,binding,[i*stride]);
        pass.setPipeline(pipeline.association);
        pass.setVertexBuffer(0,associationBuffer);
        pass.draw(4,association.length/8);
      }
      if (windows) pass.end();
    }
    if (!windows) pass!.end();
    if (!windows) encoder.copyTextureToTexture({ texture: frame }, { texture: context.getCurrentTexture() }, [
      width,
      height,
    ]);
    if (timed) timing.resolve(encoder, state.inputSeq!);
    queue.writeBuffer(uniforms, 0, params, 0, (views.length * stride) / 4);
    queue.submit([encoder.finish()]);
  }

  // Re-render synchronously so each read starts before its swap chain expires.
  // Enabled only by the optional pixel audit outside timed interaction.
  function readWindows(state: RendererState & {scene:RendererScene}, fullRedraw = false) {
    if (stopped || !windows?.every((w: RendererWindow) => w.capture)) throw Error('Detached capture is disabled.');
    draw(state.scene, state, [], fullRedraw);
    return Promise.all(windows.map((w: RendererWindow) => readTexture(w.surface.getCurrentTexture())));
  }

  async function readTexture(frame: GPUTexture) {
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
    readback: () => readTexture(frame),
    readWindows,
    copied: () => copied,
    layers: () => layers,
    gpuTiming: () => timing?.report(),
    detachedStats: () => ({
      views: windows?.map((w: RendererWindow) => w.view),
      histograms: linked?.histograms.map((hist: {selected:Uint32Array}) => Array.from(hist.selected)),
    }),
    loseDevice: () => device.destroy(),
    completed: () => queue.onSubmittedWorkDone(),
  };
}
