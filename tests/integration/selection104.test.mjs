import test from 'node:test';
import assert from 'node:assert/strict';
import {selectionReport} from '../../apps/shared/selectionReport.ts';

test('Repeated slots count once and range history has the reversible delta',()=>{
  const current=[1,2,1];
  const hits=[2,3,3];
  assert.deepEqual(selectionReport(5,current,hits,'append'),
    {slots:[1,2,3],before:2,matched:2,kept:2,added:1,removed:0,total:3});
  assert.deepEqual(selectionReport(5,current,hits,'sub'),
    {slots:[2],before:2,matched:2,kept:1,added:0,removed:1,total:1});
  assert.deepEqual(selectionReport(5,[],hits,'sub'),
    {slots:[2,3],before:0,matched:2,kept:0,added:2,removed:0,total:2});
  assert.deepEqual(selectionReport(5,current,[],'invert'),
    {slots:[0,3,4],before:2,matched:0,kept:0,added:3,removed:2,total:3});
  assert.throws(()=>selectionReport(5,[0],[5],'sub'),/selection no longer/i);
});
