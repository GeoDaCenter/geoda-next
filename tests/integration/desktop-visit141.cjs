const {visit141}=require('./visit141.cjs');
const {calls,validate}=require('./map-automation.cjs');
const {cycles,repeatLesson}=require('./lesson-session.cjs');
const {workspaceExercise}=require('./workspace-automation.cjs');
const {allTools}=require('../../apps/shared/mapCommands.mjs');
// Keep the same stdio client connected while projects and layer IDs change.
async function exerciseClient(h){
  const assert=require('node:assert/strict');
  const client=require('node:child_process').spawn(process.execPath,['tools/map-mcp.cjs'],{
    env:{...process.env,ELECTRON_RUN_AS_NODE:'1',GEODA_MAP_PID:String(process.pid)},
    stdio:['pipe','pipe','inherit']
  });
  const lines=require('node:readline').createInterface({input:client.stdout})[Symbol.asyncIterator]();
  let serial=0;
  async function request(method,params){
    const id=++serial;
    client.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n');
    const line=await lines.next();
    if(line.done)throw Error('Unexpected end of MCP connection');
    const {id:actual,result,error}=JSON.parse(line.value);
    assert.equal(actual,id);
    if(error)throw Error(error.message);
    if(result.isError)throw Error(result.content[0].text);
    return result;
  }
  const invoke=async(name,args)=>{
    const reply=await request('tools/call',{name,arguments:args});
    if(reply.content[0].type==='image'){
      const png=Buffer.from(reply.content[0].data,'base64');
      assert.equal(png.readUInt32BE(16),reply.structuredContent.width);
      assert.equal(png.readUInt32BE(20),reply.structuredContent.height);
      const name={conditional:'lisa-conditional',pair:'lisa-pair'}[process.env.GEODA_LISA_MAP]||'lisa-significance';
      require('fs').writeFileSync(require('path').join(process.env.GEODA_RESULTS,name+'.png'),png);
      return {...reply.structuredContent,png:true};
    }
    return reply.structuredContent;
  };
  try{
    await request('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'lesson',version:'1'}});
    client.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})+'\n');
    assert.deepEqual((await request('tools/list')).tools,allTools);
    if(process.env.GEODA_LISA_MAP==='rates')return await require('./lisa-pair.cjs').ratesExercise(h,invoke);
    if(process.env.GEODA_LISA_MAP==='pair')return await require('./lisa-pair.cjs').pairedExercise(h,invoke);
    if(process.env.GEODA_LISA_MAP==='scope')return await require('./lisa-map.cjs').scopeExercise(h,invoke);
    if(process.env.GEODA_LISA_MAP==='conditional')return await require('./lisa-map.cjs').conditionalExercise(h,invoke);
    if(process.env.GEODA_LISA_MAP==='1')return await require('./lisa-map.cjs').lisaExercise(h,invoke);
    const results=[];
    for(const [name,args] of calls)results.push(await invoke(name,args));
    validate(results);
    const workspace=await workspaceExercise(h,invoke,process.env.GEODA_TEST_TILES==='1');
    const count=cycles(process.env.GEODA_LESSON_CYCLES);
    if(count)workspace.session=await repeatLesson(h,invoke,count);
    return workspace;
  }finally{
    client.stdin.end();
    if(client.exitCode===null&&client.signalCode===null){
      const [code]=await require('node:events').once(client,'close');
      assert.equal(code,0,'MCP subprocess');
    }
  }
}
module.exports=require('./desktop-textbook.cjs')(141,async h=>{
  const workspace=process.argv.includes('--map-mcp')?await exerciseClient(h):undefined;
  if(['1','conditional','scope','pair','rates'].includes(process.env.GEODA_LISA_MAP))return workspace;
  return {...await visit141(h,process.env.GEODA_TEST_TILES==='1'?['positron','liberty','bright','dark']:[]),workspace};
});
