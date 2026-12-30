import path from 'node:path';
import {buildSync} from 'esbuild';

// GDAL uses importScripts. Both entry points must run as classic scripts.
export function bundleVectorWorkers(outdir: string){
  buildSync({
    entryPoints:{
      'vector-worker':path.join(import.meta.dirname,'vector-worker.ts'),
      'vector-export':path.join(import.meta.dirname,'vector-export-web.ts')
    },
    bundle:true,format:'iife',platform:'browser',outdir
  });
}
