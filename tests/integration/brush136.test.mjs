import test from 'node:test';
import assert from 'node:assert/strict';
import {advance,arm,containsCenter,inside} from '../../apps/shared/rectangle.mjs';

test('Map centers preserve directed segments and distinguish drag handles',()=>{
  assert.equal(containsCenter(null,[3,4]),false);
  assert.equal(containsCenter([0,0,10,10],null),false);
  for(const box of [[0,0,10,10],[10,10,0,0]]){
    assert.equal(containsCenter(box,[3,7],'line'),true);
    assert.equal(containsCenter(box,[3,8],'line'),false);
    assert.equal(inside(box,[3,8],'line'),true);
    assert.equal(containsCenter(box,[11,11],'line'),false);
    assert.equal(containsCenter(box,[NaN,NaN],'line'),false);
  }
  assert.equal(containsCenter([0,0,10,0],[3,1],'line'),false);
  assert.equal(inside([0,0,10,0],[3,1],'line'),true);
  assert.equal(containsCenter([0,0,3,4],[0,5],'circle'),true);
  assert.equal(containsCenter([0,0,3,4],[0,5.01],'circle'),false);
});

test('All three movable brushes use the original reference when moves coalesce',()=>{
  for(const shape of ['rectangle','circle','line']){
    const box=[10,15,20,25];
    const g=arm({shiftKey:true},[15,20],box,shape);
    assert.equal(g.moving,true);
    assert.equal(g.mode,'replace');
    advance(g,[11,27]);
    assert.deepEqual(advance(g,[20,35]),[15,30,25,40]);
    assert.deepEqual(box,[10,15,20,25]);
    assert.equal(arm({altKey:true},[100,200],box,shape).mode,'subtract');
  }
});
