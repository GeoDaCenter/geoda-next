import assert from 'node:assert/strict';
import test from 'node:test';
import { createSession } from '../../apps/shared/sql-client.cjs';
import service from '../../apps/shared/sql-service.cjs';

const descriptor = {id:'preview', chunks:2, size:4};
async function setup() {
  let epoch = '1';
  const indexes = [];
  const client = createSession({
    current:()=>({epoch,version:epoch}),
    snapshot:async()=>({keys:['01'],layers:[new Uint8Array()]}),
    start:()=>({
      request:async message=>{
        if(message.op==='register') return true;
        if(message.op==='tools') return {geojson:descriptor};
        assert.equal(message.op,'fetchLayer');
        if(message.id!==descriptor.id) throw Error('Expired layer preview');
        indexes.push(message.index);
        return new Uint8Array([message.index, 10]);
      },
    }),
  });
  const preview=await client.invoke({op:'tools',epoch,request:{op:'spatial'}});
  assert.deepEqual(preview.sourceKeys,['01']);
  return {client,indexes,invalidate:()=>{epoch='2';client.refresh();}};
}
test('layer transfer is ordered, single-flight and checks the exact byte count',async()=>{
  const {client,indexes}=await setup();
  const bytes=[];
  await client.readLayer('1',descriptor,async part=>{
    assert.equal(indexes.length,1+bytes.length/2);
    await assert.rejects(client.invoke({epoch:'1',op:'query',sql:'SELECT 1'}),/already/);
    bytes.push(...part);
  });
  assert.deepEqual(bytes,[0,10,1,10]);
  for(const patch of [{size:3},{size:5},{chunks:-1},{id:'old'},{size:268435457}])
    await assert.rejects(client.readLayer('1',{...descriptor,...patch},()=>{}),/layer/);
  client.close();
  await assert.rejects(client.readLayer('1',descriptor,()=>{}),/expired/);
});
test('a different data epoch cannot finish the transfer',async()=>{
  const {client,invalidate}=await setup();
  const received=[];
  await assert.rejects(client.readLayer('1',descriptor,bytes=>{
    received.push(bytes);
    invalidate();
  }),/expired|closed/);
  assert.equal(received.length,1);
});
test('SQL worker rejects chunk handles from other previews',async()=>{
  let reply;
  const worker=service(async()=>({register:async()=>{}}),message=>{reply=message;});
  await worker({op:'register',layers:[new Uint8Array()]});
  assert.equal(reply.result,true);
  await worker({op:'fetchLayer',id:'unknown',index:0});
  assert.match(reply.error,/Expired/);
});
