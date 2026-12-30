// Same layer names and row representation on both hosts.
import {createTools,isInput} from './data-tools.ts';
import {readShapeZip} from './archive82.ts';
import {isRecord,isList,isStringList,safeInteger,oneOf} from './guards.ts';
import {errorMessage} from './errorMessage.ts';
import type {Engine,Snapshot,Input,CsvOptions,ReadOptions} from '../sql/common.ts';

type Reply = {result:unknown}|{error:string};
type Staged = {id:string;parts:Uint8Array[]};
function inputFiles(value:unknown):asserts value is Input[]{
  if(!isList(value)||!value.length||!value.every(isInput))throw Error('Choose a spatial file.');
}
function snapshot(value:unknown):value is Snapshot{
  if(value instanceof Uint8Array)return value.buffer instanceof ArrayBuffer;
  return isRecord(value)&&typeof value.file==='string';
}
function options(value:unknown):ReadOptions & {shapeZip?:boolean}{
  if(value===undefined)return {};
  if(!isRecord(value)||value.layer!==undefined&&typeof value.layer!=='string'||
    value.sheet!=null&&typeof value.sheet!=='string'||
    ['shapeZip','list','choose','tabular','preserveCrs'].some(key=>value[key]!==undefined&&typeof value[key]!=='boolean'))
    throw Error('Invalid spatial import options.');
  return value;
}
function csvOptions(value:unknown):CsvOptions|undefined{
  if(value===undefined)return;
  if(!isRecord(value)||typeof value.header!=='boolean'||typeof value.delimiter!=='string'||
    value.types!==undefined&&!isStringList(value.types)||value.preview!==undefined&&typeof value.preview!=='boolean'||
    value.x!==undefined&&typeof value.x!=='string'||value.y!==undefined&&typeof value.y!=='string')
    throw Error('Invalid CSV options.');
  return value as CsvOptions;
}
const table = (index:number) => index ? 'layer_' + index : 'geoda';

export default function service(createEngine:()=>Promise<Engine>, reply:(message:Reply)=>void) {
  let engine:Engine|undefined,tools:ReturnType<typeof createTools>|undefined,staged:Staged|null=null;
  function stage(parts:Uint8Array[], size:number) {
    const id = crypto.randomUUID();
    staged = {id, parts};
    return {id, size, chunks:parts.length};
  }
  let next = 0, position = 0, expected = 0;
  return async (message:unknown) => {
    try {
      if(!isRecord(message))throw Error('Invalid SQL message.');
      const {op,layers,files,sql,request}=message;
      if(op==='read'){
        inputFiles(files);
        const read=options(message.options);
        if(read.shapeZip){
          if(files.length!==1)throw Error('Open one Shapefile ZIP at a time.');
          return reply({result:await readShapeZip(files[0]!.bytes)});
        }
        engine = await createEngine();
        reply({result:await engine.readSpatial(files,read)});
      } else if (op === 'batch') {
        const {index, offset, total, rows, bytes} = message;
        if (tools || !snapshot(bytes) || index !== next || offset !== position ||
            !safeInteger(total) || !safeInteger(rows) ||
            rows <= 0 || rows + offset > total || (position && total !== expected))
          throw Error('Out-of-order Arrow batch');
        engine ??= await createEngine();
        expected = total;
        const info = await engine.register(table(index), bytes, offset !== 0);
        position += rows;
        if (info.rows !== position) throw Error('Incomplete Arrow batch');
        if (position === total) {
          next++;
          position = 0;
        }
        reply({result:true});
      } else if (op === 'register') {
        if (layers) {
          if(!isList(layers)||!layers.every(snapshot))throw Error('Invalid Arrow snapshot.');
          if (engine) throw Error('Duplicate Arrow registration');
          engine = await createEngine();
          for (const [index, source] of layers.entries())
            await engine.register(table(index), source);
        } else if (tools || !engine || position || !next || message.count !== next) {
          throw Error('Incomplete Arrow registration');
        }
        tools = createTools(engine, stage);
        reply({result:true});
      } else if (!tools||!engine) {
        throw Error('Register all project layers before running SQL');
      } else if (op === 'fetchLayer') {
        const {id, index} = message;
        if (!staged || id !== staged.id || !safeInteger(index) || !staged.parts[index])
          throw Error('Expired layer preview');
        reply({result:staged.parts[index]});
      } else if (op === 'tools') {
        if(!isRecord(request))throw Error('Invalid data tool request.');
        if (oneOf(request.op,['layer','spatial','subset','merge'])) staged = null;
        reply({result:await tools(request)});
      } else if (op === 'import') {
        inputFiles(files);
        const params=isRecord(request)?request:{};
        if(params.layer!==undefined&&typeof params.layer!=='string')throw Error('Invalid import layer.');
        reply({result:await engine.importFile('overlay',files,false,params.layer,false,false,csvOptions(params.csv))});
      } else if (op === 'query') {
        if(typeof sql!=='string')throw Error('Invalid SQL statement.');
        reply({result:await engine.query(sql)});
      } else throw Error('Unsupported request.');
    } catch (error) {
      reply({error:errorMessage(error)});
    }
  };
};
