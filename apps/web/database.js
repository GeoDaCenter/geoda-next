import {createSession, rpc, version, readSpatial} from '../shared/sql-client.cjs';

function start() {
  const worker = new Worker('./sql-worker.js', {type:'module', name:'geoda-sql'});
  return rpc((message, buffers) => worker.postMessage(message, buffers),
    () => worker.terminate(), (receive, failed) => {
      worker.onmessage = event => receive(event.data);
      worker.onerror = worker.onmessageerror = failed;
    });
}
export function database(core, latest) {
  return createSession({
    start,
    current() {
      const {epoch,scene} = latest.current;
      return {epoch, version:version(epoch,scene.project.layers)};
    },
    async snapshot(epoch) {
      const {scene} = latest.current;
      const layers = [];
      const indices = [-1, ...scene.project.layers.flatMap((l,i) => l.active ? [] : [i])];
      for (const layer of indices) {
        const answer = await core.command({op:'arrow',epoch,layer});
        layers.push(answer.bytes);
      }
      return {keys:scene.keys, layers};
    }
  });
}

export async function convertSpatial(file) {
  if (file.size > 64*1024*1024) throw Error('Choose a spatial file up to 64 MiB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const {geojson} = await readSpatial(start, [{name:file.name,bytes}]);
  return new File([geojson], file.name.replace(/\.[^.]+$/,'.geojson'), {type:'application/geo+json'});
}
