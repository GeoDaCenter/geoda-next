// Classic worker. WORKERFS exposes only the in-memory files provided below.
// Use one isolated instance per conversion, with no user-supplied GDAL flags.
importScripts('./gdal3.js');
self.onmessage=async({data:{files,fallback,preserveCrs}})=>{
  try{
    const g=await self.initGdalJs({useWorker:false,path:new URL('.',self.location.href).href});
    const {datasets}=await g.open(files);
    if(datasets.length!==1||datasets[0].type!=='vector')throw Error('Choose one MapInfo vector layer.');
    const dataset=datasets[0];
    const info=dataset.info||await g.ogrinfo(dataset);
    if(info.driverShortName!=='MapInfo File')throw Error('Expected MapInfo data.');
    const p=info.layers[0]?.geometryFields?.[0]?.coordinateSystem?.projjson;
    let epsg=p?.id?.authority==='EPSG'?p.id.code:undefined;
    // Native TAB can encode EPSG:3857 via the conversion rather than a CRS ID.
    if(!epsg&&p?.base_crs?.id?.code===4326&&p.conversion?.method?.id?.code===1024&&
       p.conversion.parameters?.length===4&&p.conversion.parameters.every(v=>v.value===0)&&
       p.coordinate_system?.axis?.every(v=>v.unit==='metre'))epsg=3857;
    const crs=epsg?'EPSG:'+epsg:fallback;
    if(!crs)throw Error('Missing or unsupported MapInfo CRS.');
    const args=['-f','GeoJSON','-dim','XY'];
    if(!preserveCrs&&crs!=='EPSG:4326')args.push('-s_srs',crs,'-t_srs','EPSG:4326');
    const file=await g.ogr2ogr(dataset,args,'features');
    const bytes=await g.getFileBytes(file);
    if(bytes.length>64*1024*1024)throw Error('Converted file exceeds 64 MiB.');
    const doc=JSON.parse(new TextDecoder().decode(bytes));
    if(preserveCrs)doc.crs={type:'name',properties:{name:crs}};
    else delete doc.crs;
    self.postMessage({geojson:JSON.stringify(doc),crs});
  }catch(e){self.postMessage({error:e?.message||String(e)})}
};
