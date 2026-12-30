import test from 'node:test';
import assert from 'node:assert/strict';
import { gridSort, gridTop, arrangeColumns, moveColumn, resizeColumn, size } from '../../apps/shared/grid-layout.ts';

test('sort cycle, repeated Move Selected to Top, and source order have unambiguous payloads', ()=>{
  const base={start:0,sort:null,desc:false};
  const first=gridSort(base,0);
  assert.deepEqual(first,{start:0,sort:0,desc:false});
  const second=gridSort({...first,start:100},0);
  assert.deepEqual(second,{start:0,sort:0,desc:true});
  assert.deepEqual(gridSort(second,0),base);
  assert.deepEqual(gridSort(second,1),{start:0,sort:1,desc:false});
  const front=gridTop('9007199254740994');
  assert.deepEqual({...front,start:100},{start:100,sort:null,desc:false,front:'9007199254740994'});
  assert.deepEqual(gridSort(front,0),first);
  assert.deepEqual(gridSort(front,null),base);
});

test('field indices and hidden columns are independent of the visible positions', ()=>{
  const defaults=[3,6,0,1,2,4,5];
  const moved=moveColumn(defaults,0,3);
  assert.deepEqual(moved,[0,3,6,1,2,4,5]);
  assert.deepEqual(arrangeColumns(defaults,moved,[3,2]),{all:moved,shown:[0,6,1,4,5]});
  assert.deepEqual(moveColumn(moved,0,6),defaults);
  assert.deepEqual(moveColumn(moved,7,0),moved);
  assert.deepEqual(arrangeColumns([0,1],[4,5,0],[0,1]),{all:[0,1],shown:[0,1]});
});

test('column widths are keyed by source index and may be reset to automatic', ()=>{
  const widths=resizeColumn({},2,121.4);
  assert.deepEqual(size(widths[2]),{width:121,minWidth:121,maxWidth:121});
  assert.equal(resizeColumn(widths,2,-9)[2],76);
  assert.equal(resizeColumn(widths,2,40000)[2],560);
  assert.deepEqual(resizeColumn(widths,2,null),{});
  assert.equal(size(undefined),undefined);
});
