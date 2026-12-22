// One conversion per worker. Only a freshly generated GeoPackage is passed
// here. The output paths, layer names, drivers and options are all fixed.
async function encodeVector(g,input,format){
  const targets={
    tab:['MapInfo File'],mif:['MapInfo File','-dsco','FORMAT=MIF'],
    gdb:['OpenFileGDB'],sqlite:['SQLite','-lco','FORMAT=WKB','-lco','LAUNDER=NO']
  };
  if(!Object.hasOwn(targets,format))throw Error('Choose a supported GIS export format.');
  const src=(await g.open(input)).datasets[0];
  if(src?.info?.driverShortName!=='GPKG')throw Error('Missing GeoPackage input.');
  const expected=src.info.layers[0];
  try{
    await g.ogr2ogr(src,['-f',...targets[format],'-nln','features'],'features');
  }catch(e){
    // The JS wrapper rejects even successful GDAL field-name normalization.
    // Allow only those warnings, then verify all fields and records below.
    if(![6,502].includes(e.no)||!/^(Normalized\/laundered field name:|Field name .*contains invalid characters)/.test(e.message))
      throw Error(e.message||String(e));
  }finally{await g.close(src)}
  const output=(await g.open('/output/features.'+format)).datasets[0];
  if(!output)throw Error('Could not read the exported dataset.');
  try{
    const layer=output.info?.layers[0];
    if(format==='sqlite'&&expected.fields.some((f,i)=>f.name!==layer?.fields[i]?.name))
      throw Error('SQLite field names changed.');
    if(!layer||layer.featureCount!==expected.featureCount||layer.fields.length!==expected.fields.length)
      throw Error('Exported row or field count changed.');
  }finally{await g.close(output)}
  const parts={};
  let total=0;
  for(const {path,size} of await g.getOutputFiles()){
    if(!/^\/output\/features\.(?:gdb\/[a-z0-9_.]+|tab|map|dat|id|ind|mif|mid|sqlite)$/i.test(path))continue;
    if((total+=size)>96*1024*1024)throw Error('Export exceeds 96 MiB.');
    parts[path.slice(8)]=await g.getFileBytes(path);
  }
  const required={mif:['mif','mid'],tab:['tab','dat','map','id'],sqlite:['sqlite'],gdb:['gdb/a00000001.gdbtable']};
  if(required[format].some(ext=>!parts['features.'+ext]?.length))throw Error('Missing companion file.');
  return parts;
}

if(typeof module!=='undefined'&&module.exports){
  const {workerData,parentPort}=require('node:worker_threads');
  const path=require('node:path');
  const dir=path.dirname(require.resolve('gdal3.js/dist/package/gdal3.node.js'));
  require('gdal3.js/node')({useWorker:false,path:path.relative(process.cwd(),dir),logHandler(){}})
    .then(g=>encodeVector(g,workerData.input,workerData.format))
    .then(parts=>parentPort.postMessage({parts}))
    .catch(e=>parentPort.postMessage({error:e?.message||String(e)}));
}else self.encodeVector=encodeVector;
