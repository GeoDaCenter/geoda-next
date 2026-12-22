const assert=require('node:assert/strict');
const {readDatabase}=require('../../apps/shared/database-reader.cjs');
const {bridge,endpoint}=require('../../tools/database-bridge.cjs');
async function main(){
  const user={host:'127.0.0.1',port:'49632',database:'postgres',user:'reader332',password:'fixture-only-332'};
  const read=patch=>readDatabase({...user,...patch});
  const {layers,error}=await read({});
  assert(!error,error);
  assert.deepEqual(layers.map(l=>l.geometry),['POINT','POLYGON']);
  assert.equal(layers[0].crs,'EPSG:3857');
  assert.match((await read({password:'wrong'})).error,/password/);
  assert.match((await read({layer:'hidden'})).error,/unavailable/);
  assert.match((await read({layer:layers[1].name})).error,/empty/);
  const out=await read({layer:layers[0].name});
  assert(!out.error,out.error);
  const {features}=JSON.parse(out.geojson);
  assert.equal(features.length,5);
  for(const {properties:p,geometry:g} of features){
    assert.deepEqual(p,{name:'城市 '+p.id,people:100*p.id,id:p.id});
    assert(Math.abs(g.coordinates[0]+94-p.id)<1e-9&&Math.abs(g.coordinates[1]-32-p.id)<1e-9);
  }
  const app=require('node:http').createServer(bridge(user.host,user.port));
  await new Promise(r=>app.listen(0,'127.0.0.1',r));
  try{
    const origin='http://127.0.0.1:'+app.address().port;
    const post=(o,input)=>fetch(origin+endpoint,{method:'POST',headers:{origin:o,'Content-Type':'application/json','X-GeoDa-Source':'1'},body:JSON.stringify(input)});
    assert.equal((await post('http://example.com',{})).status,403);
    assert.match((await (await post(origin,{...user,port:'5432'})).json()).error,/not enabled/);
  }finally{app.close()}
  console.log('PASS restricted database catalog, read-only account, transformed coordinates and Web origin');
}
main().catch(e=>{console.error(e);process.exitCode=1});
