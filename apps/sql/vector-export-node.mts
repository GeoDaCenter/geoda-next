import {createRequire} from 'node:module';
import path from 'node:path';
import {parentPort,workerData} from 'node:worker_threads';
import {encodeVector,type VectorExporter} from './vector-export.ts';
import {errorMessage} from '../shared/errorMessage.ts';
import {isRecord} from '../shared/guards.ts';

const require=createRequire(import.meta.url);
const dir=path.dirname(require.resolve('gdal3.js/dist/package/gdal3.node.js'));
const initGdal: (options: {useWorker: false;path: string;logHandler: ()=>void})=>Promise<VectorExporter>=require('gdal3.js/node');
if(!parentPort)throw Error('Use a dedicated vector worker.');
try{
  const job: unknown=workerData;
  if(!isRecord(job)||typeof job.input!=='string')throw Error('Missing GeoPackage input.');
  const g=await initGdal({useWorker:false,path:path.relative(process.cwd(),dir),logHandler(){}});
  parentPort.postMessage({parts:await encodeVector(g,job.input,job.format)});
}catch(e){
  parentPort.postMessage({error:errorMessage(e)});
}
