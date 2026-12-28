// One active command at a time, including asynchronous file reads. Only
// intermediate previews are replaceable. Finish/cancel form FIFO barriers.
type Command = { op: string; epoch?: string | undefined; [key: string]: any };
interface Scene {
  tiles?: unknown;
  rowCount: number;
  keys: (string | number)[];
  theme: {x:string; y:string; field:string; method:string; k:number};
  project: {
    layers: {visible:boolean; opacity:number}[];
    camera: number[];
    background: boolean;
  };
}
type Reply = Record<string, any>;
interface Job {
  id: number;
  message: Command;
  resolve(value: Reply | null): void;
  reject(error: Error): void;
  skip?: boolean;
}
async function transport(onFatal: (error: Error) => void) {
  const worker = new Worker('./worker.js', { type: 'module', name: 'geoda-core' });
  const queue: Job[] = [];
  let terminate!: (error: Error) => void;
  let active: Job | undefined,
    failure: Error | undefined,
    info: {name:string; dedicated:true; wasm:true} | undefined,
    sequence = 0,
    maxDepth = 0;
  const depth = () => queue.length + Number(Boolean(active));
  function send() {
    if (active || !queue.length) return;
    active = queue.shift()!;
    const { id, message } = active;
    worker.postMessage({ id, message });
  }
  function command(message: Command) {
    if (failure) return Promise.reject(failure);
    const { op } = message;
    if (op === 'brush' && ['preview', 'finish', 'cancel'].includes(message.brush.phase)) {
      const last = queue.at(-1)?.message;
      if (last?.op === 'brush' && last.brush.owner === message.brush.owner && last.brush.phase === 'preview')
        queue.pop()!.resolve(null);
    }
    if (op === 'preview' || op === 'finish' || op === 'cancel') {
      if (queue.at(-1)?.message.op === 'preview') queue.pop()!.resolve(null);
      if (op !== 'preview' && active?.message.op === 'preview') active.skip = true;
    }
    return new Promise<Reply | null>((resolve, reject) => {
      queue.push({ id: ++sequence, message, resolve, reject });
      maxDepth = Math.max(maxDepth, depth());
      send();
    });
  }

  await new Promise<void>((resolve, reject) => {
    function stop(error: Error) {
      if (failure) return;
      failure = error;
      worker.terminate();
      reject(error);
      active?.reject(error);
      active = undefined;
      for (const job of queue.splice(0)) job.reject(error);
      if (info) onFatal(error);
    }
    terminate = stop;
    worker.onerror = (event) => stop(Error(event.message || 'Workspace Worker failed to start.'));
    worker.onmessageerror = () => stop(Error('Unreadable Workspace Worker response.'));
    worker.onmessage = ({ data }) => {
      if (!info) {
        if (!data.ready?.dedicated || !data.ready.wasm) return stop(Error(data.error || 'Invalid Worker.'));
        info = data.ready;
        return resolve();
      }
      if (!active || data.id !== active.id) return stop(Error('Out-of-order Worker response.'));
      if (data.error) active.reject(Error(data.error));
      else active.resolve(active.skip ? null : data.result);
      active = undefined;
      send();
    };
  });
  return {
    command,
    terminate,
    depth,
    workerInfo: () => ({ ...info, maxDepth }),
  };
}

// Recreate from a local File snapshot and the last acknowledged selection.
// Never replay an unfinished gesture or apply an old-page request to a new
// Worker whose internal Rust epoch might otherwise collide with an old one.
export async function connect(initialEpoch=0) {
  let source: Command | null,
    scene: Scene,
    committed: Uint32Array,
    epoch = initialEpoch,
    wireEpoch: string | undefined,
    restarts = 0,
    recovering = false;
  let recovery: ((error: Error) => void) | null;
  const fail = (error: Error) => {
    if (!recovering) recovery?.(error);
  };
  let channel = await transport(fail);
  // Rust acknowledges Begin with null. The queue may also drop previews.
  // Operations that require a payload expose a non-null reply to callers.
  function command(message: Command & {op: 'open' | 'theme' | 'restore' | 'study' | 'ols' | 'weights' | 'save'}): Promise<Reply>;
  function command(message: Command): Promise<Reply | null>;
  async function command(message: Command) {
    if (recovering) throw Error('Restoring the workspace.');
    if (message.epoch !== undefined && message.epoch !== String(epoch)) throw Error('StaleEpoch');
    // A restarted Worker has its own epoch. Translate the window scope with
    // the enclosing command only after checking the renderer's public epoch.
    if(message.op==='study' && message.spec?.method==='tsne' && message.spec.job){
      const {spec}=message, {job}=spec;
      if(!job.id.startsWith(epoch+'/'))throw Error('Expired t-SNE window');
      message={...message,spec:{...spec,job:{...job,id:wireEpoch+job.id.slice(String(epoch).length)}}};
    }
    const result = await channel.command({ ...message, epoch: wireEpoch });
    if (!result) {
      if (message.op === 'begin' || message.op === 'preview' ||
          (message.op === 'brush' && message.brush?.phase === 'preview')) return null;
      throw Error('Missing worker reply for ' + message.op);
    }
    if (message.op==='study'&&message.spec?.model==='standalone_grid') return result;
    if (message.op === 'open') source = message;
    if ('checkpoint' in result) {
      source = result.checkpoint && { op: 'open', files: [result.checkpoint] };
      delete result.checkpoint;
    }
    if (result.epoch !== wireEpoch) {
      wireEpoch = result.epoch;
      epoch++;
    }
    // Settings replies reuse the existing geometry buffers.
    if (result.project) result.scene = { ...scene, project: result.project, tiles: result.tiles ?? scene.tiles };
    if (result.scene) scene = result.scene;
    if (result.selected && message.op !== 'preview' && !['preview', 'start'].includes(message.brush?.phase))
      committed = result.selected;
    result.epoch = String(epoch);
    return result;
  }
  async function restore() {
    if (recovering || !source) throw Error('Cannot restore the workspace.');
    recovering = true;
    restarts++;
    let next: typeof channel | undefined;
    try {
      const candidate = await transport(fail);
      next = candidate;
      // Recovery never issues a coalescible preview. Every step needs a reply.
      async function replay(message: Command) {
        const reply = await candidate.command(message);
        if (!reply) throw Error('Missing workspace recovery response.');
        return reply;
      }
      const fresh = await replay(source);
      if (fresh.scene.rowCount !== scene.rowCount || fresh.scene.keys.some((k: string | number, i: number) => k !== scene.keys[i]))
        throw Error('The source rows changed. Reopen the dataset.');
      const { x, y, field, method, k } = scene.theme;
      const themed = await replay({ op: 'theme', x, y, field, method, k });
      const { layers, camera, background } = scene.project;
      async function apply(action: 'visible' | 'opacity' | 'background' | 'camera', value: boolean | number | number[], index = 0) {
        const result = await replay({ op: 'layer', edit: { action, index, value } });
        themed.scene.project = result.project;
        if (result.tiles) themed.scene.tiles = result.tiles;
      }
      for (const [i, layer] of layers.entries()) {
        for (const key of ['visible', 'opacity'] as const) {
          if (layer[key] !== fresh.scene.project.layers[i][key]) await apply(key, layer[key], i);
        }
      }
      if (background !== fresh.scene.project.background) await apply('background', background);
      await apply('camera', camera);
      const state = await replay({ op: 'recover', slots: committed });
      if (state.selected.length !== committed.length || state.selected.some((v: number, i: number) => v !== committed[i]))
        throw Error('Selection recovery mismatch.');
      channel = next;
      wireEpoch = state.epoch;
      scene = themed.scene;
      committed = state.selected;
      return { ...state, scene, epoch: String(++epoch) };
    } catch (error) {
      next?.terminate(error instanceof Error ? error : Error(String(error)));
      throw error;
    } finally {
      recovering = false;
    }
  }
  return {
    command,
    open: (files: Iterable<File> | ArrayLike<File>, options?: object, add: boolean | 'overlay' = false, classic?: object) => command({ op: 'open', files: Array.from(files), options, add, classic }),
    canRestore: () => !!source,
    depth: () => channel.depth() + Number(recovering),
    workerInfo: () => ({ ...channel.workerInfo(), restarts }),
    onFailure(fn: typeof recovery) {
      recovery = fn;
    },
    terminate: () => channel.terminate(Error('Worker terminated.')),
    restore,
  };
}
