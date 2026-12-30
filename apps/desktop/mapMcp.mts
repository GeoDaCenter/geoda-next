// Opt-in local transport. A native reply follows the corresponding state update.
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import os from 'node:os';
import {workspaceCommand} from '../shared/workspaceCommands.ts';
import {mapCommand,mapState,type MapState} from '../shared/mapCommands.ts';
import type {EmptyHost,WorkspaceHost,State,Row} from '../shared/workspace-host.ts';
import {isRecord} from '../shared/guards.ts';

export const directory=process.env.GEODA_MAP_DIR||path.join(os.homedir(),'.geoda-next');
type MapProject=MapState['project'];
type DataProject=State['project'];
export type DesktopState=Omit<MapState,'project'>&Omit<State,'project'>&{empty?:false;
  project:Omit<MapProject,'layers'>&Omit<DataProject,'layers'>&{
    layers:Array<MapProject['layers'][number]&DataProject['layers'][number]>;
  };
};
type Bridge={
  getState():DesktopState|{empty:true;epoch:string}|false|null|undefined;
  send(message:Row):void;allowTiles(epoch:string):void;redraw():void;
  workspace:Omit<WorkspaceHost,'state'>&Omit<EmptyHost,'state'>;
};

export function serve({getState,send,allowTiles,redraw,workspace}:Bridge){
  const dir=directory;
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const stat=fs.lstatSync(dir);
  if(!stat.isDirectory()||stat.uid!==process.getuid?.()||(stat.mode&0o077))throw Error('MCP needs a private directory');
  let pending:{request:number;finish(error?:string):void}|null=null;
  let working=false,id=0;
  function call(name:string,args:Row){
    const state=getState();
    if(!state||pending||working)throw Error('Workspace is busy');
    if(!name.startsWith('geoda_map_')){
      working=true;
      const host=state.empty?{...workspace,state:()=>state}:{...workspace,state(){
        const current=getState();
        return current&&!current.empty?current:null;
      }};
      return workspaceCommand(name,args,host).finally(()=>{working=false});
    }
    if(state.empty)throw Error('Open a project first');
    const edit=mapCommand(name,args,state);
    if(!edit)return mapState(state);
    const request=++id;
    return new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>{pending=null;reject(Error('Map update timed out'))},15000);
      pending={request,finish(error){
        clearTimeout(timeout);
        pending=null;
        const current=getState();
        if(error||!current||current.empty||current.epoch!==state.epoch)return reject(Error(error||'Map changed'));
        if(edit.action==='basemap'&&args.online)allowTiles(state.epoch);
        if(edit.action==='refresh')redraw();
        resolve(mapState(current));
      }};
      send({op:'mapedit',request,epoch:state.epoch,edit});
    });
  }
  const server=net.createServer(socket=>{
    let text='',complete=false;
    socket.setTimeout(20000,()=>socket.destroy());
    socket.on('error',()=>socket.destroy());
    socket.setEncoding('utf8').on('data',async chunk=>{
      if(complete)return;
      text+=chunk;
      if(text.length>16384)return socket.destroy();
      if(!text.includes('\n'))return;
      complete=true;
      try{
        const message:unknown=JSON.parse(text);
        if(!isRecord(message)||typeof message.name!=='string'||!isRecord(message.args))throw Error('Invalid tool call');
        const {name,args}=message;
        socket.end(JSON.stringify({result:await call(name,args)}));
      }catch(e){socket.end(JSON.stringify({error:e instanceof Error?e.message:String(e)}))}
    });
  });
  server.on('error',e=>console.error('Local map MCP unavailable',e.message));
  server.listen(path.join(dir,'map-'+process.pid+'.sock'));
  return {
    reply(message:unknown){
      if(pending&&isRecord(message)&&pending.request===message.request)
        pending.finish(message.error==null?undefined:String(message.error));
    },
    close(){pending?.finish('Workspace closed');server.close()}
  };
};
