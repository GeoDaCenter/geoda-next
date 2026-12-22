import test from 'node:test';
import assert from 'node:assert/strict';
import {axisRange,axisPages,pcpLimit,viewState} from '../../apps/shared/view-state.cjs';

test('Every consecutive axis pair appears once across all parallel coordinate pages',()=>{
  for(let length=2;length<=pcpLimit;length++){
    let edge=0;
    for(let page=1;page<=axisPages(length);page++){
      const {start,end}=axisRange(length,page);
      assert.equal(start,edge);
      assert(end-start>=2&&end-start<=32);
      edge=end-1;
    }
    assert.equal(edge,length-1);
  }
  const names=Array.from({length:pcpLimit},(_,i)=>'axis'+i);
  assert(viewState('pcp',names,{axisPage:axisPages(names.length)}));
  assert.equal(viewState('pcp',names.concat('extra')),null);
  assert.equal(viewState('pcp',names,{axisPage:axisPages(names.length)+1}),null);
  assert.equal(viewState('matrix',names),null);
});
