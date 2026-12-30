import test from 'node:test';
import assert from 'node:assert/strict';
import {automaticDistanceThreshold,connectedComponents,distanceUnits} from '../../apps/shared/weights-components.ts';

test('labels weakly connected and isolated points in stable source order',()=>{
  const rows=[[1],[],[1],[3],[5],[4],[7],[]];
  assert.deepEqual(connectedComponents(rows),[[0,1,2],[4,5],[6,7],[3]]);
  assert.deepEqual(connectedComponents([]),[]);
  assert.deepEqual(connectedComponents([[1],[2],[]]),[[0,1,2]]);
});

test('recover automatic distance from all rows of saved projects',()=>{
  assert.equal(automaticDistanceThreshold([[10,7],[7,8],[10,8]]),8);
  assert.equal(automaticDistanceThreshold([[0],[0]]),0);
  assert.equal(automaticDistanceThreshold([[1],[]]),null);
  assert.equal(automaticDistanceThreshold(null),null);
  assert.equal(distanceUnits({metric:'km',epsg:3435}), 'km');
  assert.equal(distanceUnits({fields:['X','Y']}), 'Field units');
  assert.equal(distanceUnits({fields:['X','Y'],source:'xy',xyUnits:'m'}), 'm');
  assert.equal(distanceUnits({fields:['X','Y'],transform:'standardize',xyUnits:'m'}),'Transformed variables');
});
