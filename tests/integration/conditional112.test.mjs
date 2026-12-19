import test from 'node:test';
import assert from 'node:assert/strict';
import {conditionalScene} from '../../apps/shared/multiview20.mjs';

test('LOWESS clips both ends inside each cell and preserves point identities',()=>{
  const points=[],lines=[];
  const result={cols:[0],rows:[0,1,2],panels:[
    {slots:[1,0,2],curve:[.5,-.5,1.5]},
    {slots:[3,4],curve:[1.5,-.5]},
    {slots:[5,6,7],curve:[-.3,-.5,-.8]},
  ]};
  const caption=conditionalScene({
    opts:{facet:'scatter',result},W:238,H:476,names:['X','Y'],
    vars:[[0,.5,1,0,1,0,.5,1],[.1,.8,.5,.8,.1,.7,.6,.4]],ranges:[[0,1],[0,1]],
    label(){},frame(){},domain(){},dot(x,y,i){points.push(i)},line(...args){lines.push(args)}
  });
  assert.match(caption,/LOWESS/);
  assert.deepEqual(lines,[
    [133,168,158,118,'#9c356c',2],
    [158,118,183,68,'#9c356c',2],
    [133,202,183,302,'#9c356c',2]
  ]);
  assert.deepEqual(points,[1,0,2,3,4,5,6,7]);
});
