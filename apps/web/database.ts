import type {ViewArchive} from '../shared/layer-views.ts';
import {isList,isRecord} from '../shared/guards.ts';
import {attributeTable} from '../sql/import-columnar.ts';
import {validate as validateGdb} from '../shared/file-geodatabase.ts';
import type {LegacyRecord} from '../shared/types.ts';
import {vectorRead} from '../sql/vector-reader.ts';
import {spatialFiles} from '../shared/table-preview.ts';
import {createSession, rpc, version, readSpatial,gridFile as requestGrid} from '../shared/sql-client.ts';

type DatabaseCore = {
  command: (command: {
    op: 'arrow';
    epoch: string;
    layer: number;
    offset: number;
  }) => Promise<{bytes: Uint8Array<ArrayBuffer>; rows: number}>;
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
  return rpc((message, buffers) => worker.postMessage(message, buffers),
    () => worker.terminate(), (receive, failed) => {
      worker.onmessage = event => receive(event.data);
      worker.onerror = worker.onmessageerror = failed;
    });
}
// Give each file its own worker, independent of the SQL editor's connection.
export function projectFile(payload: {file:File}): ReturnType<typeof import('./project.ts').unpack>;
export function projectFile(payload: {text:unknown;views:ViewArchive}): ReturnType<typeof import('./project.ts').pack>;
export async function projectFile(payload: LegacyRecord){
  if(!payload.file&&typeof payload.text!=='string')throw Error('Missing project data.');
  const worker=start();
  try{
    const result=await worker.request({op:'project',...payload});
    if(payload.file?(!isRecord(result)||!(result.file instanceof File)||!('views' in result)):!(result instanceof Uint8Array))
      throw Error('Invalid project response.');
    return result;
  }
  finally{worker.stop()}
}
export const gridFile=(message: LegacyRecord)=>requestGrid(start,message);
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

type Sheet = {name:string;rows:number;columns:number};
function isSheet(value:unknown):value is Sheet{
  return isRecord(value)&&typeof value.name==='string'&&typeof value.rows==='number'&&typeof value.columns==='number';
}
export function readTable(file:File):Promise<{driver:string;sheets:Sheet[]}>;
export function readTable(file:File,sheet:string):Promise<LegacyRecord>;
export async function readTable(file: File,sheet?: string){
  if(file.size>64*1024*1024)throw Error('Choose a table up to 64 MiB.');
  const bytes=new Uint8Array(await file.arrayBuffer());
  const data=await readSpatial(start,[{name:file.name,bytes}],{tabular:true,sheet});
  if(!sheet){
    if(!isList(data.sheets)||!data.sheets.every(isSheet)||typeof data.driver!=='string')throw Error('Invalid worksheet list.');
    return {sheets:data.sheets,driver:data.driver};
  }
  if(typeof data.csv!=='string')throw Error('Missing worksheet data.');
  return {sheet:data.sheet,types:data.types,dbf:data.dbf,text:data.csv.slice(0,65536),
    file:new File([data.csv],file.name.replace(/\.[^.]+$/,'.csv'),{type:'text/csv'})};
}
export async function packageFile(bytes: Uint8Array<ArrayBuffer>,layer: string | null,kind='gpkg'){
  const files=[{name:'database.'+kind,bytes}];
  let geojson,csv,options;
  if(kind==='gdb.zip'){
    validateGdb(bytes);
    const result=await vectorRead({files:[new File([bytes],'input.gdb.zip')],gdb:true,layer,preserveCrs:true});
    if(layer===null){
      if(!result.layers)throw Error('Missing database layers.');
      return {layers:result.layers};
    }
    if(result.columns){
      if(!result.rows)throw Error('Missing attribute rows.');
      ({csv,options}=attributeTable(result.columns,result.rows));
    }
    else geojson=result.geojson;
  }else{
    if(layer===null){
      const {layers}=await readSpatial(start,files,{list:true});
      if(!isList(layers))throw Error('Missing database layers.');
      return {layers};
    }
    ({geojson,csv,options}=await readSpatial(start,files,{layer,preserveCrs:true}));
  }
  const name=layer.replace(/[^\p{L}\p{N} _-]/gu,'_').slice(0,40).trim()||'features';
  if(typeof csv==='string')return {file:new File([csv],name+'.csv',{type:'text/csv'}),options:isRecord(options)?options:undefined};
  if(typeof geojson!=='string')throw Error('Missing converted geometry.');
  return new File([geojson],name+'.geojson',{type:'application/geo+json'});
}
export async function convertSpatial(file: File | File[],layer?: unknown) {
  if(Array.isArray(file)){
    const {geojson}=await readSpatial(start,await spatialFiles(file),{preserveCrs:true});
    if(typeof geojson!=='string')throw Error('Missing converted geometry.');
  return new File([geojson],file[0].name.replace(/\.[^.]+$/,'.geojson'),{type:'application/geo+json'});
  }
  if (file.size > 64*1024*1024) throw Error('Choose a spatial file up to 64 MiB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const {geojson,layers,csv,options}=await readSpatial(start,[{name:file.name,bytes}],{choose:/\.(kml|gpkg)$/i.test(file.name),
    layer:/\.gpkg$/i.test(file.name)?layer:undefined});
  if(typeof csv==='string')return {file:new File([csv],file.name.replace(/\.[^.]+$/,'.csv'),{type:'text/csv'}),options};
  if(isList(layers))return {layers};
  if(typeof geojson!=='string')throw Error('Missing converted geometry.');
  return new File([geojson], file.name.replace(/\.[^.]+$/,'.geojson'), {type:'application/geo+json'});
}
