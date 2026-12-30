import assert from 'node:assert/strict';
import test from 'node:test';
import {openLayerViews} from '../../apps/shared/layer-views.ts';
import {parseRecord,write,read,header} from '../../apps/shared/project-storage.ts';

test('initial open keeps inactive recipes tied to stable layer IDs across a reorder',()=>{
  const current={kind:'matrix',fields:['x','y'],options:{}};
  const other={kind:'box',fields:['z'],options:{}};
  const first={viewIds:[10,11],layers:[{active:true},{active:false}]};
  const second={...first,viewIds:[11,10]};
  const {layerWindows,initialRecipes}=openLayerViews(first,{active:[current],inactive:[{layer:1,views:[other]}]});
  assert.deepEqual(initialRecipes,[current]);
  const visible=layerWindows.switchTo(first,second,()=>initialRecipes);
  assert.deepEqual(visible,[other]);
  assert.deepEqual(layerWindows.archive(second,visible),{active:[other],inactive:[{layer:1,views:[current]}]});
  assert.deepEqual(openLayerViews(first,[current]).initialRecipes,[current]);
});

test('DuckDB preserves numeric tokens and quotes user data in an insert',async()=>{
  const source='{"format":"GeoDa Next","layers":[{"name":"A","dataset":{"keys":["O\'Brien"],"rows":[[9007199254740993,1.0]],"geometries":[null]}}]}';
  assert.equal(JSON.stringify(parseRecord(source)),source);
  const statements: string[]=[];
  await write(async sql=>statements.push(sql),source);
  assert.ok(statements.some(sql=>sql.includes("'O''Brien','[9007199254740993,1.0]','null'")));
});

test('malformed projects fail before publishing the transaction',async()=>{
  const statements: string[]=[];
  const invalid=['null','{"format":"GeoDa Next","layers":[]}',
    '{"format":"GeoDa Next","layers":[{"name":"A","dataset":{"keys":[3],"rows":[{}],"geometries":[null]}}]}'];
  for(const source of invalid)await assert.rejects(write(async sql=>statements.push(sql),source),/Invalid GeoDa/);
  assert.ok(!statements.includes('COMMIT'));
  await assert.rejects(read(async()=>[]),/Invalid GeoDa/);
  assert.throws(()=>header(new Uint8Array(16)),/DuckDB/);
});
