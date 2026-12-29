const fs=require('node:fs/promises'),path=require('node:path');
const {maxXmlBytes,maxGeoBytes,maxWeightsBytes,isCompanion,xmlHeader}=require('../shared/legacy-files.cjs');

// Accept paths only from the native chooser. Neither the renderer nor the
// project's XML can grant access to additional files in the directory.
async function selectedProject(paths,pending=false){
  const project=paths.find(file=>/\.gda$/i.test(file));
  if(!project&&!(pending&&paths.every(isCompanion)))return;
  const remaining={gda:maxXmlBytes,geojson:maxGeoBytes,weights:maxWeightsBytes};
  const files=[];
  for(const file of paths){
    const ext=path.extname(file).slice(1).toLowerCase();
    if(ext!=='gda'&&!isCompanion(file))throw Error('Select only the project and its companion files.');
    const key=ext==='gal'||ext==='gwt'?'weights':ext;
    const handle=await fs.open(file,'r');
    try{
      const info=await handle.stat();
      if(!info.isFile())throw Error('Select a regular file.');
      if(file===project){
        const {buffer,bytesRead}=await handle.read(Buffer.alloc(512),0,512,0);
        if(!xmlHeader(buffer.subarray(0,bytesRead)))return;
      }
      if(info.size>remaining[key])throw Error('Choose project XML up to 2 MiB, GeoJSON up to 64 MiB and weights up to 256 KiB combined.');
      remaining[key]-=info.size;
      const bytes=Buffer.alloc(info.size);
      let offset=0;
      while(offset<bytes.length){
        const {bytesRead}=await handle.read(bytes,offset,bytes.length-offset,offset);
        if(!bytesRead)throw Error('File changed. Choose it again.');
        offset+=bytesRead;
      }
      files.push({name:path.basename(file),bytes});
    }finally{await handle.close()}
  }
  return files;
}
module.exports={selectedProject};
