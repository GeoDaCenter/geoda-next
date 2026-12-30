import {periodLabel} from './periods.ts';
import {validateVariable} from './variable-format.ts';
import {selectionEdit} from './SelectionForm.ts';
import {matrixOperation} from './matrixOps.ts';
import {kernelOptions} from './kernel-weights.ts';

import {isRecord,isList,isStringList,oneOf} from './guards.ts';
import type {WorkspaceArgs} from './workspace-tools.ts';

type Row=Record<string,unknown>;
type State={epoch:string;rows:number;project?:{weightNames?:string[];activeWeights?:string};theme?:{time?:unknown}};
type WindowInfo={id:string;kind:string;version:number|string;fields?:string[];sourceId?:string|null;weightSources?:string[]};
export type RemovalHost={
  owner?:unknown;state():Pick<State,'epoch'|'project'>|false|null|undefined;windows():WindowInfo[];
  check?(id:string):void;close(id:string):void;weights(epoch:string,edit:Row&{action:string}):Promise<unknown>;
};
type WeightHost=RemovalHost&{
  edit(epoch:string,edit:Row):Promise<unknown>;
  query(epoch:string,spec:Row):Promise<unknown>;
};
type Removal={epoch:string;name:unknown;closeWindows?:unknown};
type Entry={params?:{block?:string;blockFields?:string[];fields?:string[]};inputLabels?:string[]};

function inspection(value:unknown){
  if(!isRecord(value)||!isRecord(value.entry)||!isRecord(value.matrix)||!isList(value.matrix.neighbors)||
    !isStringList(value.ids)||!isList(value.isolates)||!isStringList(value.sourceKeys))
    throw Error('Invalid weights inspection.');
  // Neighbor indexes and optional aligned values come from the Rust weights planner.
  return value as {entry:Entry;matrix:{neighbors:number[][];values?:number[][]};ids:string[];isolates:number[];sourceKeys:string[]};
}

// Keep the decision about dependent windows in one place for UI, MCP and WebMCP.
// A derived matrix has its own copy of the links, so it is not a live view.
export async function weightsRemoval({epoch,name,closeWindows}:Removal,host:RemovalHost){
  const state=host.state();
  if(typeof name!=='string'||!state||state.epoch!==epoch||!state.project?.weightNames?.includes(name))
    throw Error('Choose existing weights on this layer.');
  const views=host.windows();
  const affected=new Set(views.filter(v=>v.id!==host.owner&&v.weightSources?.includes(name)).map(v=>v.id));
  for(const view of views)if(view.sourceId&&affected.has(view.sourceId))affected.add(view.id);
  const targets=views.filter(v=>affected.has(v.id)).map(({id,version,kind,fields,sourceId})=>
    ({id,version,kind,fields,sourceId}));
  const expected=targets.map(v=>v.id+'@'+v.version).sort();
  const plan={epoch,name,dependents:targets,closeWindows:expected};
  if(closeWindows===undefined)return {...plan,removed:false};
  if(!Array.isArray(closeWindows)||JSON.stringify([...closeWindows].sort())!==JSON.stringify(expected))
    throw Error('Dependent windows changed. Review weights removal again.');
  for(const v of targets)host.check?.(v.id);
  await host.weights(epoch,{action:'remove',name});
  // Never close an unrelated window that was reconfigured while Rust was busy.
  const current=new Map(host.windows().map(w=>[w.id,w]));
  const closed=[];
  for(const target of targets.sort((a,b)=>Number(!!b.sourceId)-Number(!!a.sourceId))){
    if(current.get(target.id)?.version!==target.version)continue;
    host.close(target.id);
    closed.push(target.id);
  }
  return {...plan,removed:true,closed};
}

export function studySelectionEdit({name,options}:{name:unknown;options:unknown},activeWeights?:string){
  if(!isRecord(options)||options.source!=='selection'||(options.include&&(!name||name!==activeWeights)))
    throw Error('Choose an available weights matrix.');
  return connectivityEdit(name,options);
}

export async function connectivityEdit(name:unknown,options:unknown,query?:(options:Row)=>Promise<unknown>){
  if(!isRecord(options))throw Error('Missing connectivity options.');
  if((options.include||options.source==='counts')&&typeof name!=='string')throw Error('Missing matrix name.');
  const field=typeof options.field==='string'?options.field.trim():undefined;
  if(!field||new TextEncoder().encode(field).length>128||/[\x00-\x1f\x7f-\x9f]/.test(field))
    throw Error('Choose a name of 1–128 bytes without control characters.');
  if(options.source==='selection'){
    const {revision,selected,unselected,include}=options;
    if(typeof revision!=='string'&&typeof revision!=='number'||selected!==undefined&&typeof selected!=='string'||
       unselected!==undefined&&typeof unselected!=='string')throw Error('Invalid selection.');
    const kind=[selected,unselected].some(v=>v!=null&&!Number.isInteger(Number(v)))?'number':'integer';
    return selectionEdit({field,revision,kind,...(selected!==undefined&&{selected}),...(unselected!==undefined&&{unselected}),...(!!include&&typeof name==='string'&&{neighborWeights:{matrix:name}})});
  }
  if(options.source!=='counts')throw Error('Choose connectivity or selection.');
  const result=await query?.({action:'degrees',name});
  if(!isRecord(result)||!isStringList(result.keys)||!isList(result.values)||result.keys.length!==result.values.length)
    throw Error('Invalid connectivity counts.');
  const {keys,values}=result;
  return {action:'add',name:field,position:'first',format:{kind:'integer'},initial:{keys,values}};
}

export function weightsId(field:unknown){
  if(typeof field!=='string')throw Error('Missing ID field.');
  const error=validateVariable(field,[]);
  if(error)throw Error(error);
  return {action:'add',name:field,position:'first',format:{kind:'integer'},initial:{sequence:'recordIds'}};
}

// Keep the existing distance22 record format for saved matrices.
export function blockParams(fields?:string[]){
  if(!Array.isArray(fields)||!fields.length)throw Error('Choose a block field');
  if(new Set(fields).size!==fields.length)throw Error('Choose distinct block fields');
  return {method:'block',block:fields[0]!,blockFields:fields.slice(1)};
}

// Only expose the weights operations used by the manager. Preview is read-only.
export async function weightsCommand(args:WorkspaceArgs<'geoda_weights'>,host:WeightHost,current:()=>State){
  const {epoch,action,name,kind,idField,order,includeLower,k,metric,offset=0,limit=100,isolates=false,key}=args;
  if(action==='precision'){
    if(Object.keys(args).some(k=>!['epoch','action'].includes(k)))throw Error('Request suggested precision with epoch only.');
    const result=await host.query(epoch,{model:'weights22',options:{action:'precision'}});
    if(!isRecord(result))throw Error('Invalid weights precision.');
    const {value,epsg}=result;
    current();
    return {epoch,precision:value,epsg};
  }
  if(args.precision!==undefined&&(!['preview','create'].includes(action)||!oneOf(kind,['rook','queen'])))
    throw Error('Use precision only for Queen or Rook contiguity.');
  if(action==='addId'){
    if(!args.field||Object.keys(args).some(k=>!['epoch','action','field'].includes(k)))
      throw Error('Supply only a new ID field name.');
    const variable=weightsId(args.field),written=current().rows;
    const next=await host.edit(epoch,{variable});
    if(!next||next===epoch)throw Error('No table change confirmed');
    return {epoch:next,field:variable.name,written};
  }
  if(action==='saveCounts'){
    if(!args.field||!name||Object.keys(args).some(k=>!['epoch','name','action','field'].includes(k)))
      throw Error('Supply a matrix name and a new field name.');
    const variable=await connectivityEdit(name,{source:'counts',field:args.field},options=>host.query(epoch,{model:'weights22',options}));
    current();
    const next=await host.edit(epoch,{variable});
    if(!next||next===epoch)throw Error('No table change confirmed');
    if(!variable.initial||!('values' in variable.initial))throw Error('Missing connectivity counts.');
    return {epoch:next,field:variable.name,name,written:variable.initial.values.length};
  }
  if(args.field!==undefined)throw Error('Use field with addId or saveCounts only.');
  if(action==='dependencies'||action==='remove'){
    if(!name||Object.keys(args).some(k=>!['epoch','name','action','closeWindows'].includes(k))||
       (action==='remove')!==(args.closeWindows!==undefined))throw Error('Review dependencies before removing named weights.');
    const result=await weightsRemoval({...args,name},host);
    current();
    return result;
  }
  if(args.closeWindows!==undefined)throw Error('Choose remove to close dependent windows.');
  const query=async (options:Row)=>{
    const result=await host.query(epoch,{model:'weights22',options});
    current();
    return result;
  };
  const create=action==='preview'||action==='create';
  const block=kind==='block',kernel=kind==='kernel',metricKind=kernel||kind==='band'||kind==='knn';
  const {fields,transform,threshold,bandwidth,diagonal}=args;
  if(create!==!!kind||(!create&&[idField,order,includeLower].some(v=>v!==undefined))||
      (block&&[order,includeLower].some(v=>v!==undefined))||
      (!metricKind&&[block?undefined:fields,transform,k,metric,threshold].some(v=>v!==undefined))||
      (!kernel&&[args.kernel,bandwidth,diagonal].some(v=>v!==undefined)))
    throw Error('Choose a method only for preview or creation');
  const combine=oneOf(kind,['intersection','union','inclusive','mutual','average']);
  if(combine!==(args.matrices!==undefined)||combine&&[order,includeLower,idField].some(v=>v!==undefined))
    throw Error('Choose only the source matrices for weights operations.');
  const fixed=kind==='band'||kernel&&bandwidth==='manual';
  if(metricKind&&(order!==undefined||includeLower!==undefined||
     kind==='knn'&&!k||(fixed?k!==undefined:threshold!==undefined)||
     transform&&!fields||fields&&new Set(fields).size!==fields.length))
    throw Error('Choose distinct fields, k for nearest neighbors or a threshold for a fixed band.');
  const edit=['create','activate'].includes(action);
  if(edit&&(!name?.trim()||[args.offset,args.limit,args.isolates,key,args.includeNeighbors].some(v=>v!==undefined)))
    throw Error('Use a weights name without read filters');
  if(key!=null&&(args.includeNeighbors||isolates||args.offset!==undefined||args.limit!==undefined))
    throw Error('Choose a single ID without paging or isolate filters');
  const params=!create?undefined:block?blockParams(fields):metricKind?{
    ...(kernel?kernelOptions(current().rows,args):fixed?{method:'band',threshold}:{method:'knn',k}),
    ...(fields&&{fields,transform:transform??'raw'}),metric:metric??'euclidean'
  }:{order:order??1,includeLower:includeLower??false,precision:args.precision??0};
  const request=create?{action,id:idField??'__geoda_id',kind:kernel?'advanced':metricKind||block?'distance':kind,params,name:name?.trim()||'Preview'}:
    {action,name:name??current().project?.activeWeights};
  if(combine){
    const catalog=await query({action:'catalog'});
    if(!isRecord(catalog)||!isList(catalog.entries)||!catalog.entries.every((v):v is {name:string;id:string}=>
      isRecord(v)&&typeof v.name==='string'&&typeof v.id==='string'))throw Error('Invalid weights catalog.');
    Object.assign(request,matrixOperation(kind,args.matrices!,catalog.entries));
  }
  if(!request.name)throw Error('Choose a named matrix or activate one first');
  if(edit){
    await host.weights(epoch,request);
    current();
    return {epoch,active:request.name};
  }
  const {entry:stored,matrix,ids,isolates:slots,sourceKeys}=inspection(await query({...request,sourceKeys:true}));
  const entry={...stored},p=entry.params;
  const inputs=p?.block?[p.block,...(p.blockFields??[])]:p?.fields;
  if(Array.isArray(inputs)&&inputs.length){
    const time=current().theme?.time;
    entry.inputLabels=inputs.map(field=>periodLabel(time,field));
  }
  if(key!=null){
    const i=ids.indexOf(key);
    if(i<0)throw Error('Unknown weights ID');
    const neighbors=matrix.neighbors[i]!;
    return {epoch,entry,key,sourceKey:sourceKeys[i],count:neighbors.length,neighbors:neighbors.slice(0,1000).map(j=>ids[j]),
      ...(matrix.values&&{values:matrix.values[i]!.slice(0,1000)})};
  }
  const rows=[];
  let matches=0,budget=1000;
  for(const i of isolates?slots:matrix.neighbors.keys()){
    const row=matrix.neighbors[i]!;
    if(matches++>=offset&&rows.length<limit){
      const item:Row={key:ids[i],sourceKey:sourceKeys[i],neighbors:row.length};
      if(args.includeNeighbors){
        if(row.length>budget)throw Error('Use a smaller page or query one weights ID.');
        item.ids=row.map(j=>ids[j]);
        budget-=row.length;
      }
      rows.push(item);
    }
  }
  return {epoch,entry,matches,offset,rows};
}
