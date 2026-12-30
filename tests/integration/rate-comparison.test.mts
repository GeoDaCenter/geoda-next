import assert from 'node:assert/strict';
import test from 'node:test';
import {compareRateMaps,rateComparisonSpec} from '../../apps/shared/rate-comparison.ts';

test('independent classification thresholds and stable changes in either direction',()=>{
  const a={values:[9,8,7,6],map:{classes:[5,4,1,1]}};
  const b={values:[3,4,5,6],map:{classes:[4,5,2,1]}};
  const {changes,different,transitions,correlation}=compareRateMaps(a,b);
  assert.deepEqual(changes,[0,1,2]);
  assert.deepEqual(different,[0,1,2]);
  assert.deepEqual(transitions,[{from:1,to:2,slots:[2]},{from:4,to:5,slots:[1]},{from:5,to:4,slots:[0]}]);
  assert.notEqual(correlation,null);
  assert.ok(correlation!==null&&Math.abs(correlation+1)<1e-12);
  assert.equal(compareRateMaps(a,{...b,values:[9,9,9,9]}).correlation,null);
  assert.throws(()=>compareRateMaps(a,{...b,values:[2,3]}),/same observations/);
});
test('a saved matrix named eb is different from the non-spatial estimator',()=>{
  const fields=['DIS20','PTOT20'],opts={classification:'box15',classes:6,scale:1};
  const spec=(source:string)=>rateComparisonSpec(source,'spatialeb',fields,opts);
  assert.equal(spec('eb').method,'eb');
  assert.equal(spec('queen').method,'spatialeb');
  assert.deepEqual(spec('weights:eb'),{model:'weights22',options:{action:'transform',name:'eb',
    params:{op:'spatialeb',x:'DIS20',y:'PTOT20',...opts}}});
  assert.throws(()=>spec('weights:'),/Select/);
  assert.throws(()=>rateComparisonSpec('weights:eb','spatialeb',['DIS20'],opts),/population/);
  assert.throws(()=>compareRateMaps({values:[1],map:{classes:[1]}},{values:[2],map:{classes:Array<number>(1)}}),/classification/);
});
