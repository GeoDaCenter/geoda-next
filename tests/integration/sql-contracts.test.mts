import {createdTable} from '../../apps/shared/database-input.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import {rpc,createSession} from '../../apps/shared/sql-client.ts';
import {describe,rowCount,type QueryResult} from '../../apps/sql/query.ts';
import {sqlResult} from '../../apps/shared/SqlRows.ts';
import {seriesPreview} from '../../apps/shared/series-preview.ts';

test('a concurrent request cannot replace the pending SQL reply',async()=>{
  let receive!: (message:unknown)=>void;
  const worker=rpc(()=>{},()=>{},onMessage=>{receive=onMessage});
  const first=worker.request({op:'query'});
  await assert.rejects(worker.request({op:'query'}),/already running/);
  receive({result:17});
  assert.equal(await first,17);
});

test('cancellation releases the worker and prevents reuse of an abandoned query',async()=>{
  let generation=0,stops=0;
  const started=Promise.withResolvers<void>();
  const session=createSession({
    current:()=>({epoch:'one',version:1}),
    snapshot:async()=>({keys:['001'],layers:[]}),
    start(){
      const id=++generation;
      return {stop:()=>{stops++},async request(message){
        if(message.op==='register')return true;
        if(id===1){
          started.resolve();
          return new Promise<never>(()=>{});
        }
        return {id};
      }};
    }
  });
  const query={op:'query',epoch:'one',sql:'SELECT 1'} as const;
  const old=session.invoke(query);
  await started.promise;
  await session.invoke({op:'cancel',epoch:'one'});
  await assert.rejects(old,/canceled/);
  assert.equal(stops,1);
  assert.deepEqual(await session.invoke(query),{id:2,keys:['001']});
  session.close();
});

test('reject invalid schema and count metadata before using names or indexing rows',async()=>{
  const result:QueryResult={rows:[[1,'VARCHAR']],columns:[],types:[],truncated:false};
  await assert.rejects(describe(async()=>result,'SELECT 1'),/column metadata/);
  assert.throws(()=>rowCount({...result,rows:[]}),/row count/);
  assert.throws(()=>sqlResult(result,1),/shape/);
  assert.throws(()=>sqlResult({columns:[42],rows:[[1]]},1),/shape/);
});

test('a group with no periods cannot create an empty table edit',async()=>{
  await assert.rejects(seriesPreview({
    time:{labels:[],groups:[{name:'a',fields:[]}]},
    settings:{mode:'univariate',xAll:true,x:'a'},target:'b',count:1,
    calculate:async()=>{throw Error('unexpected calculation')}
  }),/time group/i);
});

test('database writes require a table name and a nonnegative integer row count',()=>{
  assert.deepEqual(createdTable({table:'sample',rows:0}),{table:'sample',rows:0});
  assert.deepEqual(createdTable({error:'Already exists'}),{error:'Already exists'});
  for(const invalid of ['sample',null,{table:'sample'},{table:'sample',rows:-1},{table:'sample',rows:1.2}])
    assert.throws(()=>createdTable(invalid),/Invalid table creation/);
});
