import code from './plot-gpu.wgsl';
import { type Scene,describe, pack, selection } from './plot-geometry.ts';

// All Explore windows in one JS realm share the same pipeline and device.
// Electron's isolated renderers cannot pass a GPUDevice across process boundaries.
type Pool={device:GPUDevice;format:GPUTextureFormat;token:string;clients:Set<(error:Error)=>void>;
  error?:Error;pipeline?:GPURenderPipeline};
type FrameScene=Scene & {dpr:number;fade:number;scatter:boolean};
let pending:Promise<Pool>|undefined;
async function createPool() {
  const adapter = await navigator.gpu?.requestAdapter();
  if (!adapter) throw Error('WebGPU unavailable');
  const format = navigator.gpu.getPreferredCanvasFormat();
  const device = await adapter.requestDevice();
  const pool:Pool = { device, format, token: crypto.randomUUID(), clients: new Set() };
  function fail(reason:unknown) {
    const error=reason instanceof Error?reason:Error(reason instanceof GPUError?reason.message:String(reason));
    if (pool.error) return;
    pool.error = error;
    pending = undefined;
    for (const listener of [...pool.clients]) listener(error);
    device.destroy();
  }
  device.lost.then((info) => fail(Error('Plot device lost. ' + info.message)));
  device.addEventListener('uncapturederror', (e) => fail(e.error));
  try {
    const module = device.createShaderModule({ code });
    const blend:GPUBlendComponent = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' };
    pool.pipeline = await device.createRenderPipelineAsync({
      layout: 'auto',
      vertex: { module, entryPoint: 'vertex' },
      fragment: {
        module,
        entryPoint: 'fragment',
        targets: [{ format, blend: { color: blend, alpha: blend } }],
      },
      primitive: { topology: 'triangle-strip' },
    });
    return pool;
  } catch (e) {
    fail(e);
    throw e;
  }
}

export async function plotGPU(canvas:HTMLCanvasElement, probe:boolean, onLoss:(error:Error)=>void) {
  const request = (pending ??= createPool());
  let pool:Pool;
  try {
    pool = await request;
  } catch (error) {
    if (pending === request) pending = undefined;
    throw error;
  }
  if (pool.error) throw pool.error;
  const {device,format}=pool;
  if(!pool.pipeline)throw Error('No plot pipeline');
  const pipeline=pool.pipeline;
  const surfaceContext=canvas.getContext('webgpu');
  if(!surfaceContext)throw Error('No plot surface');
  const context=surfaceContext;
  context.configure({
    device,
    format,
    alphaMode: 'premultiplied',
    usage: GPUTextureUsage.RENDER_ATTACHMENT | (probe ? GPUTextureUsage.COPY_SRC : 0),
  });
  const params = new Float32Array(8);
  const words = new Uint32Array(params.buffer);
  const view = device.createBuffer({
    size: params.byteLength,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  });
  let marks:GPUBuffer|undefined,flags:GPUBuffer,mask:Uint32Array<ArrayBuffer>,bindings:GPUBindGroup;
  let uploaded:FrameScene|undefined,geometry:ReturnType<typeof describe>,frame:GPUTexture|undefined;
  let submissions = 0,
    uploads = 0;

  function upload(scene:FrameScene) {
    geometry = describe(scene);
    if (
      geometry.bytes > device.limits.maxStorageBufferBindingSize ||
      Math.max(canvas.width, canvas.height) > device.limits.maxTextureDimension2D
    )
      throw Error('Plot exceeds GPU limits');
    marks?.destroy();
    flags?.destroy();
    marks = device.createBuffer({
      size: geometry.bytes,
      usage: GPUBufferUsage.STORAGE,
      mappedAtCreation: true,
    });
    pack(scene, marks.getMappedRange());
    marks.unmap();
    mask = new Uint32Array(1 + scene.rows + scene.bars.length);
    flags = device.createBuffer({
      size: mask.byteLength,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST,
    });
    bindings = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [marks, flags, view].map((buffer, binding) => ({ binding, resource: { buffer } })),
    });
    params.set([canvas.width / scene.dpr, canvas.height / scene.dpr, 1 / scene.dpr]);
    words[3] = geometry.count;
    uploaded = scene;
    uploads++;
  }
  function draw(scene:FrameScene, selected:readonly number[]|Uint32Array) {
    if (uploaded !== scene) upload(scene);
    selection(scene, selected, mask);
    words[4] = Number(selected.length > 0);
    params[5] = scene.fade;
    words[6] = Number(scene.scatter);
    device.queue.writeBuffer(flags, 0, mask);
    device.queue.writeBuffer(view, 0, params);
    const encoder = device.createCommandEncoder();
    const surface = context.getCurrentTexture();
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        { view: surface.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] },
      ],
    });
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, bindings);
    pass.draw(4, geometry.count * (selected.length ? 2 : 1));
    pass.end();
    // Only test builds opt into keeping a snapshot beyond presentation.
    if (probe) {
      const { width, height } = canvas;
      if (frame?.width !== width || frame.height !== height) {
        frame?.destroy();
        frame = device.createTexture({
          size: [width, height],
          format,
          usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.COPY_SRC,
        });
      }
      encoder.copyTextureToTexture({ texture: surface }, { texture: frame }, [width, height]);
    }
    device.queue.submit([encoder.finish()]);
    submissions++;
  }
  async function read() {
    if (!frame) throw Error('No plot frame');
    const { width, height } = frame;
    const bytesPerRow = Math.ceil(width / 64) * 256;
    const buffer = device.createBuffer({
      size: bytesPerRow * height,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    });
    const stats = {
      width,
      height,
      uploads,
      submissions,
      device: pool.token,
      primitives: geometry.primitives,
    };
    try {
      const encoder = device.createCommandEncoder();
      encoder.copyTextureToBuffer({ texture: frame }, { buffer, bytesPerRow }, [width, height]);
      device.queue.submit([encoder.finish()]);
      await buffer.mapAsync(GPUMapMode.READ);
      const bytes = new Uint8Array(buffer.getMappedRange());
      let hash = 2166136261,
        orange = 0,
        opaque = 0,
        yellow = 0,
        ink = 0;
      const red = format === 'bgra8unorm' ? 2 : 0;
      for (let y = 0; y < height; y++) {
        for (let j = y * bytesPerRow; j < y * bytesPerRow + width * 4; j += 4) {
          const r = bytes[j + red]!,
            g = bytes[j + 1]!,
            b = bytes[j + 2 - red]!,
            a = bytes[j + 3]!;
          hash = Math.imul(
            Math.imul(Math.imul(Math.imul(hash ^ r, 16777619) ^ g, 16777619) ^ b, 16777619) ^ a,
            16777619
          );
          if (a===255) opaque++;
          if (r>=245 && g>=245 && b<30) yellow++;
          if (r >= 245 && Math.abs(g - 104) <= 8 && b < 30) orange++;
          else if (a) ink++;
        }
      }
      return { ...stats, hash: hash >>> 0, orange, opaque, yellow, ink };
    } finally {
      buffer.destroy();
    }
  }
  function dispose() {
    pool.clients.delete(onLoss);
    marks?.destroy();
    flags?.destroy();
    frame?.destroy();
    view.destroy();
    context.unconfigure();
  }
  pool.clients.add(onLoss);
  return { draw, dispose, read, lose: () => device.destroy() };
}
