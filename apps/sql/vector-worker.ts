import {errorMessage} from '../shared/errorMessage.ts';

type Projection = {
  id?: {authority: string; code: number};
  base_crs?: {id?: {code: number}};
  conversion?: {method?: {id?: {code: number}}; parameters?: VectorWorkerParameterItem[]};
  coordinate_system?: {axis?: VectorWorkerAxiItem[]};
};
type VectorWorkerLayerItem = {
  name: string;
  featureCount: number;
  fields: {name: string; type: string}[];
  geometryFields: {coordinateSystem?: {projjson?: Projection}; type: string}[];
};
type VectorWorkerFilterItem = VectorWorkerLayerItem;

type VectorWorkerParameterItem = {
  value: number;
};

type VectorWorkerAxiItem = {
  unit: string;
};

// Classic worker. WORKERFS exposes only the in-memory files provided below.
// Use one isolated instance per conversion, with no user-supplied GDAL flags.
interface Dataset {
  type: string;
  info?: LayerInfo;
}
interface LayerInfo {
  driverShortName: string;
  layers: VectorWorkerLayerItem[];
}
interface VectorReader {
  open(files: File[]): Promise<{datasets: Dataset[]}>;
  ogrinfo(dataset: Dataset): Promise<LayerInfo>;
  ogr2ogr(dataset: Dataset, args: string[], name: string): Promise<string>;
  getFileBytes(file: string): Promise<Uint8Array>;
}

declare const self: DedicatedWorkerGlobalScope & {
  initGdalJs(options: {useWorker:false; path:string}): Promise<VectorReader>;
  encodeVector(gdal:unknown, files:File[], target:string):Promise<unknown>;
};
importScripts('./gdal3.js');
self.onmessage=async({data:{files,fallback,preserveCrs,gdb,layer,target}})=>{
  try{
    const g=await self.initGdalJs({useWorker:false,path:new URL('.',self.location.href).href});
    if(target){
      importScripts('./vector-export.js');
      return self.postMessage({parts:await self.encodeVector(g,files,target)});
    }
    const {datasets}=await g.open(files);
    if(datasets.length!==1||datasets[0].type!=='vector')throw Error('Choose one vector dataset.');
    const dataset=datasets[0];
    const info=dataset.info||await g.ogrinfo(dataset);
    if(gdb){
      if(info.driverShortName!=='OpenFileGDB')throw Error('Expected a File Geodatabase.');
      const layers=info.layers.filter((l)=>l.geometryFields?.length<=1).map((l: VectorWorkerFilterItem)=>{
        if(!l.geometryFields.length)return {name:l.name,rows:l.featureCount??-1,tableOnly:true};
        const field=l.geometryFields[0],id=field.coordinateSystem?.projjson?.id;
        const crs=id?.authority==='EPSG'&&/^\d+$/.test(String(id.code))?'EPSG:'+id.code:null;
        return {name:l.name,rows:l.featureCount??-1,geometry:field.type,crs};
      });
      if(!layers.length||layers.length>1024||layers.some((l)=>!l.name||/^-|[\x00-\x1f]/.test(l.name))||
        new Set(layers.map((l)=>l.name.toLowerCase())).size!==layers.length)throw Error('Expected 1–1,024 unique vector layer names.');
      if(layer===null)return self.postMessage({layers});
      const selected=layers.find((l)=>l.name===layer);
      if(selected?.tableOnly){
        const fields=info.layers.find(l=>l.name===layer)!.fields;
        if(!fields?.length||fields.length>512)throw Error('Choose a table with 1–512 columns.');
        const max=Math.min(100000,Math.floor(8000000/fields.length));
        const types={Integer:'INTEGER',Integer64:'VARCHAR',Real:'DOUBLE',String:'VARCHAR',Date:'VARCHAR',Time:'VARCHAR',DateTime:'VARCHAR'};
        const columns=fields.map(({name,type}: { name: string; type: string })=>{
          if(!Object.hasOwn(types,type))throw Error('Choose scalar attributes and one supported geometry column.');
          return [name,types[type as keyof typeof types]];
        });
        // Keep 64-bit IDs as strings before crossing JSON's numeric boundary.
        const file=await g.ogr2ogr(dataset,['-f','GeoJSON','-limit',String(max+1),'-mapFieldType','Integer64=String',layer],'attributes');
        const bytes=await g.getFileBytes(file);
        if(bytes.length>64*1024*1024)throw Error('Converted table exceeds 64 MiB.');
        const {features}=JSON.parse(new TextDecoder().decode(bytes));
        if(!features.length||features.length>max)throw Error('Choose 1–100,000 rows and at most eight million cells.');
        const rows=features.map(({properties:p}: { properties: Record<string, unknown> | null })=>columns.map(([name])=>p&&Object.hasOwn(p,name)?p[name]:null));
        return self.postMessage({columns,rows});
      }
      if(!selected?.crs)throw Error('Select a feature layer with a supported EPSG code.');
      info.layers=[info.layers.find(l=>l.name===layer)!];
    }else if(info.driverShortName!=='MapInfo File')throw Error('Expected MapInfo data.');
    const p=info.layers[0]?.geometryFields?.[0]?.coordinateSystem?.projjson;
    let epsg=p?.id?.authority==='EPSG'?p.id.code:undefined;
    // Native TAB can encode EPSG:3857 via the conversion rather than a CRS ID.
    if(!epsg&&p?.base_crs?.id?.code===4326&&p.conversion?.method?.id?.code===1024&&
       p.conversion.parameters?.length===4&&p.conversion.parameters.every((v: VectorWorkerParameterItem)=>v.value===0)&&
       p.coordinate_system?.axis?.every((v: VectorWorkerAxiItem)=>v.unit==='metre'))epsg=3857;
    const crs=epsg?'EPSG:'+epsg:fallback;
    if(!crs)throw Error('Missing or unsupported MapInfo CRS.');
    const args=['-f','GeoJSON','-dim','XY'];
    if(!preserveCrs&&crs!=='EPSG:4326')args.push('-s_srs',crs,'-t_srs','EPSG:4326');
    if(gdb)args.push(layer);
    const file=await g.ogr2ogr(dataset,args,'features');
    const bytes=await g.getFileBytes(file);
    if(bytes.length>64*1024*1024)throw Error('Converted file exceeds 64 MiB.');
    const doc=JSON.parse(new TextDecoder().decode(bytes));
    if(preserveCrs)doc.crs={type:'name',properties:{name:crs}};
    else delete doc.crs;
    self.postMessage({geojson:JSON.stringify(doc),crs});
  }catch(e){self.postMessage({error:errorMessage(e)})}
};
