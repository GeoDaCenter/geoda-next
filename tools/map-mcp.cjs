// Standard MCP stdio adapter for one running GeoDa Next session.
const {allTools:mapTools}=require('../apps/shared/mapCommands.mjs');
const {directory}=require('../apps/desktop/mapMcp.cjs');
const net=require('node:net'),path=require('node:path'),fs=require('node:fs');
function connectedSession(name,args){
  return new Promise((resolve,reject)=>{
    const sessions=(fs.existsSync(directory)?fs.readdirSync(directory):[]).filter(file=>{
      const match=/^map-(\d+)\.sock$/.exec(file);
      if(!match||(process.env.GEODA_MAP_PID&&match[1]!==process.env.GEODA_MAP_PID))return false;
      try{process.kill(+match[1],0);return true}catch{return false}
    });
    if(sessions.length!==1)throw Error(sessions.length?'Set GEODA_MAP_PID to choose the running session':'Open GeoDa Next with --map-mcp first');
    const socket=net.connect(path.join(directory,sessions[0]),()=>socket.write(JSON.stringify({name,args})+'\n'));
    socket.setTimeout(18000,()=>socket.destroy(Error('Map request timed out')));
    let text='';
    socket.on('error',reject);
    socket.setEncoding('utf8').on('data',s=>{text+=s});
    socket.on('end',()=>{
      try{
        const {result,error}=JSON.parse(text);
        if(error)throw Error(error);
        resolve(result);
      }catch(e){reject(e)}
    });
  });
}
const write=msg=>process.stdout.write(JSON.stringify({jsonrpc:'2.0',...msg})+'\n');
async function dispatch(line){
  let r;
  try{r=JSON.parse(line)}catch{return write({id:null,error:{code:-32700,message:'Parse error'}})}
  if(r?.jsonrpc!=='2.0'||typeof r.method!=='string')return write({id:null,error:{code:-32600,message:'Invalid request'}});
  const {id,method,params}=r;
  if(id===undefined)return;
  const ok=result=>write({id,result});
  switch(method){
    case 'initialize':{
      const versions=['2025-11-25','2025-06-18','2025-03-26','2024-11-05'];
      return ok({protocolVersion:versions.includes(params?.protocolVersion)?params.protocolVersion:versions[0],
        capabilities:{tools:{}},serverInfo:{name:'geoda-next-map',version:'1.0.0'}});
    }
    case 'ping':return ok({});
    case 'tools/list':return ok({tools:mapTools});
    case 'tools/call':{
      if(!mapTools.some(t=>t.name===params?.name))return write({id,error:{code:-32602,message:'Unknown map tool'}});
      try{
        const result=await connectedSession(params.name,params.arguments??{});
        if(['geoda_lisa_map','geoda_plot_image'].includes(params.name)&&result.base64){
          const {base64,...metadata}=result;
          return ok({content:[{type:'image',mimeType:result.mimeType,data:base64}],structuredContent:metadata});
        }
        return ok({content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result});
      }catch(e){return ok({isError:true,content:[{type:'text',text:e.message}]})}
    }
    default:return write({id,error:{code:-32601,message:'Method not found'}});
  }
}
async function main(){
  for await(const line of require('node:readline').createInterface({input:process.stdin}))await dispatch(line);
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
