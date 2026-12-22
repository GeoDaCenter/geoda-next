// Opt-in local transport. A native reply follows the corresponding state update.
const fs=require('node:fs'),net=require('node:net'),path=require('node:path'),os=require('node:os');
const dir=process.env.GEODA_MAP_DIR||path.join(os.homedir(),'.geoda-next');
exports.directory=dir;

exports.serve=({getState,send,allowTiles,redraw,workspace})=>{
  const {workspaceCommand}=require('../shared/workspaceCommands.mjs');
  const {mapCommand,mapState}=require('../shared/mapCommands.mjs');
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const stat=fs.lstatSync(dir);
  if(!stat.isDirectory()||stat.uid!==process.getuid()||(stat.mode&0o077))throw Error('MCP needs a private directory');
  let pending,working=false,id=0;
  function call(name,args){
    const state=getState();
    if(!state||pending||working)throw Error('Workspace is busy');
    if(state.empty&&name.startsWith('geoda_map_'))throw Error('Open a project first');
    if(!name.startsWith('geoda_map_')){
      working=true;
      return workspaceCommand(name,args,{...workspace,state:getState}).finally(()=>{working=false});
    }
    const edit=mapCommand(name,args,state);
    if(!edit)return mapState(state);
    const request=++id;
    return new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>{pending=null;reject(Error('Map update timed out'))},15000);
      pending={request,finish(error){
        clearTimeout(timeout);
        pending=null;
        const current=getState();
        if(error||current?.epoch!==state.epoch)return reject(Error(error||'Map changed'));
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
        const {name,args}=JSON.parse(text);
        socket.end(JSON.stringify({result:await call(name,args)}));
      }catch(e){socket.end(JSON.stringify({error:e.message}))}
    });
  });
  server.on('error',e=>console.error('Local map MCP unavailable',e.message));
  server.listen(path.join(dir,'map-'+process.pid+'.sock'));
  return {
    reply({request,error}){if(pending?.request===request)pending.finish(error)},
    close(){pending?.finish('Workspace closed');server.close()}
  };
};
