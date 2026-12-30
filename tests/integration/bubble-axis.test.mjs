import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bubbleScene} from '../../apps/shared/multivariate-scenes.ts';

test('GeoDa Bubble Chart uses five intervals and can include a sixth (Oaxaca)',()=>{
  const labels=[];
  bubbleScene({dot(){},line(){},label:v=>labels.push(v),ctx:{},valid:[0,1],
    vars:[[5.4,60.9],[2.4,100]],names:['X','Y'],W:600,H:480,
    domain:v=>v,opts:{scale:1,result:{radii:[1,2]}}});
  assert.deepEqual(labels.slice(0,13).map(Number),[-1,12,25,38,51,64,-10,10,30,50,70,90,110]);
});
