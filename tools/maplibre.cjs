const fs=require('node:fs');
const dir=process.argv[2];
for(const file of ['maplibre-gl-csp.js','maplibre-gl-csp-worker.js','LICENSE.txt']){
  fs.copyFileSync('node_modules/maplibre-gl/dist/'+file,dir+'/'+(file==='LICENSE.txt'?'MapLibre-GL-LICENSE.txt':file));
}
