import test from 'node:test';
import assert from 'node:assert/strict';
import {wkt,parseCRS} from '../../apps/shared/export-crs17.cjs';
import {shapefile,dbase} from '../../apps/shared/export-shape17.cjs';
import {createSession} from '../../apps/shared/sql-client.cjs';

test('Save As accepts only supported projections, including southern hemisphere UTM',()=>{
  for (const code of [4326,3857,3435,...Array.from({length:120},(_,i)=>i<60?32601+i:32701+i-60)]) {
    assert.equal(parseCRS('EPSG:'+code),code);
    for (const esri of [false,true]) assert.equal(parseCRS(wkt(code,esri)),code);
  }
  assert.match(wkt(32701),/false_northing",10000000/i);
  assert.match(wkt(32660),/central_meridian",177/i);
  for (const bad of ['32600','32761','0','EPSG:1000',wkt(3435).replace('984250','999999')])
    assert.throws(()=>parseCRS(bad));
});

test('Shapefile rejects invalid shapes and unrepresentable attributes',()=>{
  const fields=[{name:'abcdefghij01'},{name:'ABCDEFGHIJ02'}];
  assert.deepEqual(dbase(fields,[['A','汉字']]).mapping,{abcdefghij:'abcdefghij01',ABCDEFGH_1:'ABCDEFGHIJ02'});
  assert.throws(()=>dbase(fields,[['汉'.repeat(85),'ok']]),/254 bytes/);
  assert.throws(()=>dbase([{name:'x',numeric:true}],[[1e-30]]),/range/);
  const broken={type:'Polygon',coordinates:[[[1,0],[1,1],[0,1]]]};
  assert.throws(()=>shapefile([],fields,[broken],wkt(4326)),/closed/);
});

test('Save Selected As maps row slots from a fresh snapshot and rejects stale results',async()=>{
  let version=1;
  const session=createSession({
    current:()=>({version,epoch:5}),
    snapshot:async()=>({layers:[],keys:['b','a','c']}),
    start:()=>({request:async({request})=>{
      if(request?.format==='csv') version++;
      return request;
    }})
  });
  const save=(slots,format)=>session.invoke({op:'tools',epoch:5,request:{op:'exportSelected',slots,format}});
  assert.deepEqual((await save([2,0],'gpkg')).selectedKeys,['c','b']);
  await assert.rejects(save([3],'shp'),/Invalid selected row/);
  await assert.rejects(save([1],'csv'),/Stale SQL/);
  session.close();
});
