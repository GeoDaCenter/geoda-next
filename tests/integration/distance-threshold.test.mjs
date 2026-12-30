import test from 'node:test';
import assert from 'node:assert/strict';
import {automatic120,components120,units120} from '../../apps/shared/weights-components.ts';

test('labels weakly connected and isolated points in stable source order',()=>{
  const rows=[[1],[],[1],[3],[5],[4],[7],[]];
  assert.deepEqual(components120(rows),[[0,1,2],[4,5],[6,7],[3]]);
  assert.deepEqual(components120([]),[]);
  assert.deepEqual(components120([[1],[2],[]]),[[0,1,2]]);
});

test('recover automatic distance from all rows of saved projects',()=>{
  assert.equal(automatic120([[10,7],[7,8],[10,8]]),8);
  assert.equal(automatic120([[0],[0]]),0);
  assert.equal(automatic120([[1],[]]),null);
  assert.equal(automatic120(null),null);
  assert.equal(units120({metric:'km',epsg:3435}), 'km');
  assert.equal(units120({fields:['X','Y']}), 'Field units');
  assert.equal(units120({fields:['X','Y'],source:'xy',xyUnits:'m'}), 'm');
  assert.equal(units120({fields:['X','Y'],transform:'standardize',xyUnits:'m'}),'Transformed variables');
});
