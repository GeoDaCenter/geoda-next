const {visit141}=require('./visit141.cjs');
const {calls,validate}=require('./map-automation.cjs');
async function verifyMcp(){
  const requests=[{method:'initialize',params:{protocolVersion:'2025-06-18'}},{method:'tools/list'},
    ...calls.map(([name,args])=>({method:'tools/call',params:{name,arguments:args}}))];
  const out=await new Promise((resolve,reject)=>{
    const child=require('node:child_process').execFile(process.execPath,['tools/map-mcp.cjs'],{
      env:{...process.env,ELECTRON_RUN_AS_NODE:'1',GEODA_MAP_PID:String(process.pid)},timeout:30000
    },(e,stdout)=>e?reject(e):resolve(stdout));
    child.stdin.end(requests.map((r,id)=>JSON.stringify({jsonrpc:'2.0',id,...r})).join('\n')+'\n');
  });
  const results=out.trim().split('\n').map(line=>JSON.parse(line).result);
  if(results[1]?.tools?.length!==5||results.some(r=>r?.isError))throw Error(out.slice(-900));
  validate(results.slice(2).map(r=>r.structuredContent));
  console.log('PASS MCP stdio',calls.length);
}
module.exports=require('./desktop-textbook.cjs')(141,async h=>{
  if(process.argv.includes('--map-mcp'))await verifyMcp();
  return visit141(h,process.env.GEODA_TEST_TILES==='1'?['positron','liberty','bright','dark']:[]);
});
