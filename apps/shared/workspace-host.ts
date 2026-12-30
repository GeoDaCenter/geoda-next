import type {WindowRecipe} from './layer-views.ts';
import type {ViewTheme,ViewOptions} from './build-view.ts';
import type {WindowDescription,WindowSummary} from './workspace-windows.ts';
import type {details} from './project-files.ts';
import type {TimeGroups} from './time-groups.ts';
import {isRecord} from './guards.ts';

export type Row=Record<string,unknown>;
type Time=TimeGroups&{index:number};
type Theme=ViewTheme&{time:Time;method:string;field:string;legend:{color:string;label:string}[];breaks:number[]};
type Layer={name:string;active:boolean;rows:number;visible:boolean;selected?:number;epsg:number};
export type State={
  epoch:string;theme:Theme;rows:number;rev?:string|number;selectedSlots:number[]|Uint32Array;hasAnalysis?:boolean;
  project:{layers:Layer[];viewIds?:number[];background?:boolean;coverage?:boolean;
    activeWeights?:string;weightNames?:string[];tableUndo?:{label:string};tableRedo?:{label:string}};
};
export type EmptyHost={
  state():{empty:true}|null;
  emptyGrid(preset:Row):unknown;
  connectSource(entry:Row):unknown;
  openSample(id:string):Promise<unknown>;
};
export type Run={result:Row;signature?:string;comparison?:string;paired?:Run|null};
export type WorkspaceHost={
  state():State|null|undefined;
  windows(layout?:boolean):WindowDescription[];
  close(id:string):void;
  show(view:WindowRecipe,id?:string,allowTiles?:boolean,lisaRun?:Run,movieRevision?:string,moviePlay?:boolean):{id:string;version:number};
  windowAction(id:string,action:string):void;
  showPlayer():boolean;
  timeExport():boolean;
  showTable():boolean;
  tableDigits?():number|null;
  projectFiles():Parameters<typeof details>[1];
  promptProject(filename:string):unknown;
  basemapSettings(live:boolean):unknown;
  layerSettings():unknown;
  addMapLayer(id:string|undefined,entry:Row):Promise<unknown>;
  tableTool(detail:Row):unknown;
  query(epoch:string,spec:Row):Promise<unknown>;
  edit(epoch:string,edit:Row,resultView?:Row):Promise<string|void>;
  select(epoch:string,changes:Row):Promise<unknown>;
  selectionFilter(request:{epoch:string;base:string;options:Row}):Promise<unknown>;
  weights(epoch:string,edit:Row&{action:string}):Promise<unknown>;
  time(epoch:string,edit:Row):Promise<{time:Time}>;
  categories(epoch:string,edit:Row):Promise<unknown>;
  dissolve(epoch:string,params:Row):Promise<unknown>;
  aggregate(epoch:string,params:Row):Promise<unknown>;
  join(epoch:string,params:Row):Promise<unknown>;
  merge(epoch:string,params?:Row):Promise<unknown>;
  encodeTime(epoch:string,params:Row):Promise<unknown>;
  preview(args:{epoch:string;previewId?:string;page?:number;filter?:string;search?:string}):unknown;
  lisaMap(args:Row):Promise<unknown>;
  analysisRows(id:string):Row|undefined;
  clusterMembers(id:string):Row|undefined;
  lisaRun(id:string):Run|undefined;
  infer(id:string,version:number,action:Row):unknown;
  referenceGraph(id:string,version:number,graph:Row|undefined):unknown;
  scatterDisplay(id:string,version:number,style:Row):unknown;
  outlineDisplay(id:string,version:number,frame:Row):unknown;
};
export type StudyWindow=WindowDescription&{fields:string[];options:ViewOptions;summary?:WindowSummary|undefined};
export type Page=Row&{
  epoch:string;rows:{key:string;values:unknown[]}[];fields:string[];offset:number;columns:string[];numeric:string[];
  revision:string;selectedCount:number;selectedKeys:string[];rowCount:number;included?:number;
};
export type Context={
  initial:State;host:WorkspaceHost;current():State;windows(layout?:boolean):WindowDescription[];
  query(params:Row,version?:string):Promise<Page>;
};
// The native and worker transports both return model-specific objects. The
// caller describes the part of the Rust response consumed by its command.
export function record<T extends object=Row>(value:unknown,model='workspace'):Row&T{
  if(!isRecord(value))throw Error('Invalid '+model+' response.');
  return value as Row&T;
}
export async function waitFor<T>(read:()=>T|false|undefined|null):Promise<NonNullable<T>>{
  const end=Date.now()+10000;
  do{
    const result=read();
    if(result)return result;
    await new Promise(resolve=>setTimeout(resolve,20));
  }while(Date.now()<end);
  throw Error('The window did not confirm its state. Refresh geoda_workspace_state.');
}
export async function checkNetwork({host,initial,current}:Context,network:{matrix?:string;showGraph?:boolean;showNeighbors?:boolean}){
  if(!network.matrix||!initial.project?.weightNames?.includes(network.matrix))throw Error('Choose an available weights matrix.');
  if(network.showGraph||network.showNeighbors){
    await host.query(initial.epoch,{model:'weights22',options:{action:'lisaGraph',name:network.matrix,params:{}}});
    current();
  }
}
