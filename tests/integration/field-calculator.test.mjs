import assert from 'node:assert/strict';
import test from 'node:test';
import { formula, dateFormula, enumerate, shuffled } from '../../apps/shared/calculator-operations.ts';
import { toolPreview } from '../../apps/shared/table-preview.ts';

const keys = Array.from({length:208},(_,i)=>'key:'+(12*i));
const result = {field:'rank',sourceKeys:keys,keys:keys.slice().sort(),values:keys.map(()=>1)};

test('ENUMERATE uses the source snapshot, ignoring SQL scan order',async()=>{
  const preview = await enumerate(result,{tableOrder:{sort:null}},null,()=>true);
  assert.equal(preview.keys[12],'key:144');
  assert.equal(preview.values[12],13);
});

test('ENUMERATE traverses all pages with the original sort or selection snapshot',async()=>{
  for (const order of [{start:100,sort:4,desc:true},{start:100,sort:null,desc:false,front:'5'}]) {
    let receive, released=0;
    const starts=[];
    const sorted=keys.slice().reverse();
    const client={
      onPage(fn) {receive=fn; return ()=>{released++};},
      send(page) {
        const {epoch,start,limit,request} = page;
        assert.deepEqual(page,{...order,start,epoch:'7',limit:100,op:'page',request});
        starts.push(start);
        receive({epoch, request:request-1});
        receive({epoch,start,request,items:sorted.slice(start,start+limit).map(key=>({key}))});
      }
    };
    const proposal=await enumerate(result,{tableOrder:order,epoch:'7'},client,()=>true);
    assert.deepEqual(starts,[0,100,200]);
    assert.equal(released,3);
    assert.deepEqual(proposal.keys,sorted);
    assert.equal(proposal.values.at(-1),208);
    const preview=toolPreview(proposal,208);
    assert.equal(preview.count,208);
    assert.equal(preview.linked,100);
    assert.deepEqual(preview.links[0],[207]);
  }
});

test('ENUMERATE rejects interrupted or malformed snapshots',async()=>{
  const stats={tableOrder:{sort:0,desc:false},epoch:'5'};
  for (const key of ['duplicate','foreign','stale','cancel']) {
    let receive;
    const client={
      onPage(fn){receive=fn; return ()=>{};},
      send(page){receive({...page,epoch:key==='stale'?'9':'5',
        items:keys.slice(page.start,page.start+page.limit).map((k,i)=>({key:i?k:key==='foreign'?'?':keys[1]}))});}
    };
    await assert.rejects(enumerate(result,stats,client,()=>key!=='cancel'),/Table closed|Unexpected table/);
  }
});

test('Calculator validates constants and escapes field names',()=>{
  for (const a of ['', 'Infinity', '3; DROP TABLE geoda', '0x10'])
    assert.throws(()=>formula({op:'assign',a}));
  assert.equal(formula({op:'assign',x:'a"b'}),'("a""b"::DOUBLE)');
  assert.throws(()=>formula({op:'normal',a:'0',b:'0'}));
  assert.throws(()=>formula({op:'unrecognized',a:'4'}));
  assert.throws(()=>dateFormula('Date','bad','Month'));
  assert.throws(()=>dateFormula('Date','%d/%m/%Y','bad'));
});

test('Seeded SHUFFLE preserves IDs and missing values across query order and time slices',()=>{
  const settings={mode:'univariate',op:'shuffle',x:'income',fixedShuffle:true,shuffleSeed:'123456789'};
  assert.equal(formula(settings),'("income"::DOUBLE)');
  const sourceKeys=['A','B','C','D','E','F'];
  const r={sourceKeys,keys:sourceKeys,values:[1,2,null,4,5,6]};
  const mixed=shuffled(r,settings);
  assert.deepEqual(mixed.values.slice().sort(),r.values.slice().sort());
  assert.notDeepEqual(mixed.values,r.values);
  const reversed={...r,keys:r.keys.slice().reverse(),values:r.values.slice().reverse()};
  assert.deepEqual(shuffled(reversed,settings),mixed);
  const second=r.values.map(n=>n===null?null:n+10);
  assert.deepEqual(shuffled({...r,values:second},settings).values,mixed.values.map(n=>n===null?null:n+10));
  for(const shuffleSeed of ['-1','+9','1.5','0x10','4294967296','']){
    assert.throws(()=>formula({...settings,shuffleSeed}),/seed/);
  }
  assert.throws(()=>shuffled({...r,keys:r.keys.map(()=>1)},settings),/keys/);
  assert.notDeepEqual(shuffled(r,{...settings,shuffleSeed:'0'}),mixed);
  assert.equal(shuffled(r,{...settings,fixedShuffle:false}),r);
});
