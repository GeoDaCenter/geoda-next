import test from 'node:test';
import assert from 'node:assert/strict';
import {conditionalScene} from '../../apps/shared/multivariate-scenes.ts';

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
  // Each cell starts with two axes and six ticks. Test the curve in
  // cell coordinates so padding changes cannot hide a clipping error.
  const axes=lines.filter(([,y1,,y2,color])=>color==='#183e61'&&y2>y1+10);
  const spans=lines.filter(([x1,,x2,,color])=>color==='#183e61'&&x2>x1+10);
  assert.equal(axes.length,3);
  assert.equal(spans.length,3);
  const curves=lines.filter(([, , , ,color])=>color==='#9c356c');
  assert.equal(curves.length,3);
  const expected=[[0,.25,1,.5,.5],[0,.5,.5,.75,0],[1,.25,0,.75,1]];
  for(const [i,[cell,u,v,s,t]] of expected.entries()){
    const [left,top,,bottom]=axes[cell], right=spans[cell][2];
    const [x1,y1,x2,y2,,weight]=curves[i];
    assert.equal(weight,2);
    const actual=[(x1-left)/(right-left),(y1-top)/(bottom-top),(x2-left)/(right-left),(y2-top)/(bottom-top)];
    for(const [j,value] of [u,v,s,t].entries())assert.ok(Math.abs(actual[j]-value)<1e-10);
  }
  assert.deepEqual(points,[1,0,2,3,4,5,6,7]);
});
