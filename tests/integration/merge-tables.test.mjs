import assert from 'node:assert/strict';
import test from 'node:test';
import {include,initialMerge,mergePreview} from '../../apps/shared/merge-plan.ts';

const col = name=>({name,type:'DOUBLE',numeric:true});
const left = {name:'geoda',columns:['area_num_1','POP','POP_1'].map(col)};
const right = {name:'overlay',columns:['GEOID','pop','MEDINC'].map(col)};
const config=initialMerge(left,right);

test('Chicago merge by ID defaults and conflict handling',()=>{
  assert.equal(config.mode,'key');
  assert.equal(config.currentKey,'area_num_1');
  assert.equal(config.importKey,'GEOID');
  const all=['GEOID','pop','MEDINC','MEDINC'];
  const fields=include(left,config,all);
  assert.deepEqual(fields.map(f=>f.field),['GEOID','pop_2','MEDINC']);
  assert.deepEqual(include(left,{...config,fields},all),fields);
  assert.deepEqual(include(left,{...config,skip:true},all).map(f=>f.field),['GEOID','MEDINC']);
});

test('Merge preview links by key and rejects partial or duplicate columns',()=>{
  const values=[3,2,1], fields=[{field:'A',values},{field:'B',values}];
  const input={sourceKeys:['1','2','3'],keys:['3','2','1'],matched:3,unmatched:0,unused:1,matchedRows:[true,true,true],fields};
  const result=mergePreview(input,3);
  assert.deepEqual(result.links,[[2],[1],[0]]);
  assert.deepEqual(result.apply,{keys:input.keys,fields});
  assert.equal(result.merge.unused,1);
  for (const bad of [{keys:['1','2','2']},{keys:['1','2','foreign']},
    {fields:[fields[0],{field:'B',values:[3]}]},{matched:2},{matchedRows:[true,true,false]},{matchedRows:[true,1,true]},{matchedRows:[]},{unused:-1}])
    assert.throws(()=>mergePreview({...input,...bad},3));
});
