const {visit141}=require('./visit141.cjs');
const {calls,validate}=require('./map-automation.cjs');
const {workspaceExercise}=require('./workspace-automation.cjs');
const {allTools}=require('../../apps/shared/mapCommands.mjs');
async function rpc(calls){
  const requests=[{method:'initialize',params:{protocolVersion:'2025-06-18'}},{method:'tools/list'},
    ...calls.map(([name,args])=>({method:'tools/call',params:{name,arguments:args}}))];
  const out=await new Promise((resolve,reject)=>{
    const child=require('node:child_process').execFile(process.execPath,['tools/map-mcp.cjs'],{
      env:{...process.env,ELECTRON_RUN_AS_NODE:'1',GEODA_MAP_PID:String(process.pid)},timeout:30000
    },(e,stdout)=>e?reject(e):resolve(stdout));
    child.stdin.end(requests.map((r,id)=>JSON.stringify({jsonrpc:'2.0',id,...r})).join('\n')+'\n');
  });
  const results=out.trim().split('\n').map(line=>JSON.parse(line).result);
  require('node:assert/strict').deepEqual(results[1].tools,allTools);
  const failure=results.find(r=>r?.isError);
  if(failure)throw Error(failure.content[0].text);
  return results;
}
async function verifyMcp(){
  const results=await rpc(calls);
  validate(results.slice(2).map(r=>r.structuredContent));
  console.log('PASS MCP stdio',calls.length);
}
module.exports=require('./desktop-textbook.cjs')(141,async h=>{
  if(process.argv.includes('--map-mcp'))await verifyMcp();
  const workspace=process.argv.includes('--map-mcp')?await workspaceExercise(h,
    async(name,args)=>(await rpc([[name,args]]))[2].structuredContent,process.env.GEODA_TEST_TILES==='1'):undefined;
  return {...await visit141(h,process.env.GEODA_TEST_TILES==='1'?['positron','liberty','bright','dark']:[]),workspace};
});
