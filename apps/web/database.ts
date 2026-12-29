import type {LegacyRecord} from '../shared/types.ts';
import {vectorRead} from '../sql/vector-reader.ts';
import {spatialFiles} from '../shared/DataTools.mjs';
import {createSession, rpc, version, readSpatial} from '../shared/sql-client.cjs';

type DatabaseCore = {
  command: (command: {
    op: 'arrow';
    epoch: string;
    layer: number;
    offset: number;
  }) => Promise<{bytes: Uint8Array; rows: number}>;
};

type DatabaseLatest = {
  current: {scene: {project: {layers: DatabaseStackItem[]}; keys: string[]}; epoch: string};
};

type DatabaseStackItem = {
  active: boolean;
  rows: number;
};


function start() {
  const worker = new Worker('./sql-worker.js', {type:'module', name:'geoda-sql'});
  return rpc((message: string, buffers: LegacyRecord) => worker.postMessage(message, buffers),
    () => worker.terminate(), (receive: (message: unknown) => void, failed: (error: Event) => void) => {
      worker.onmessage = event => receive(event.data);
      worker.onerror = worker.onmessageerror = failed;
    });
}
// Give each file its own worker, independent of the SQL editor's connection.
export async function projectFile(payload: LegacyRecord){
  const worker=start();
  try{return await worker.request({op:'project',...payload})}
  finally{worker.stop()}
}
export const gridFile=(message: LegacyRecord)=>require('../shared/sql-client.cjs').gridFile(start,message);
export function database(core: DatabaseCore, latest: DatabaseLatest) {
  return createSession({
    start,
    current() {
      const {epoch,scene} = latest.current;
      return {epoch, version:version(epoch,scene.project.layers)};
    },
    async snapshot(epoch:string) {
      const {scene} = latest.current;
      const stack = scene.project.layers;
      const indices = [-1, ...stack.flatMap((l: DatabaseStackItem,i: number) => l.active ? [] : [i])];
      // Pull only after the previous batch was inserted into DuckDB.
      async function* pages() {
        for (const [index, layer] of indices.entries()) {
          const total = layer === -1 ? scene.keys.length : stack[layer].rows;
          for (let offset = 0; offset < total;) {
            const {bytes, rows} = await core.command({op:'arrow', epoch, layer, offset});
            if (!Number.isSafeInteger(rows) || rows <= 0 || rows + offset > total)
              throw Error('Invalid Arrow batch size');
            yield {bytes, index, total, offset, rows};
            offset += rows;
          }
        }
      }
      return {keys:scene.keys, pages:pages(), count:indices.length};
    }
  });
}

export async function readTable(file: File,sheet?: unknown){
  if(file.size>64*1024*1024)throw Error('Choose a table up to 64 MiB.');
  const bytes=new Uint8Array(await file.arrayBuffer());
  const data=await readSpatial(start,[{name:file.name,bytes}],{tabular:true,sheet});
  if(!sheet)return data;
  return {sheet:data.sheet,types:data.types,dbf:data.dbf,text:data.csv.slice(0,65536),
    file:new File([data.csv],file.name.replace(/\.[^.]+$/,'.csv'),{type:'text/csv'})};
}
export async function packageFile(bytes: BlobPart,layer: string | null,kind='gpkg'){
  const files=[{name:'database.'+kind,bytes}];
  let geojson,csv,options;
  if(kind==='gdb.zip'){
    require('../shared/gdb209.cjs').validate(bytes);
    const result=await vectorRead({files:[new File([bytes],'input.gdb.zip')],gdb:true,layer,preserveCrs:true});
    if(layer===null)return result;
    if(result.columns)({csv,options}=require('../sql/columnar376.cjs').attributeTable(result.columns,result.rows));
    else geojson=result.geojson;
  }else{
    if(layer===null)return readSpatial(start,files,{list:true});
    ({geojson,csv,options}=await readSpatial(start,files,{layer,preserveCrs:true}));
  }
  const name=layer.replace(/[^\p{L}\p{N} _-]/gu,'_').slice(0,40).trim()||'features';
  if(csv)return {file:new File([csv],name+'.csv',{type:'text/csv'}),options};
  return new File([geojson],name+'.geojson',{type:'application/geo+json'});
}
export async function convertSpatial(file: File | File[],layer?: unknown) {
  if(Array.isArray(file)){
    const {geojson}=await readSpatial(start,await spatialFiles(file),{preserveCrs:true});
    return new File([geojson],file[0].name.replace(/\.[^.]+$/,'.geojson'),{type:'application/geo+json'});
  }
  if (file.size > 64*1024*1024) throw Error('Choose a spatial file up to 64 MiB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const {geojson,layers,csv,options}=await readSpatial(start,[{name:file.name,bytes}],{choose:/\.(kml|gpkg)$/i.test(file.name),
    layer:/\.gpkg$/i.test(file.name)?layer:undefined});
  if(csv)return {file:new File([csv],file.name.replace(/\.[^.]+$/,'.csv'),{type:'text/csv'}),options};
  if(layers)return {layers};
  return new File([geojson], file.name.replace(/\.[^.]+$/,'.geojson'), {type:'application/geo+json'});
}
