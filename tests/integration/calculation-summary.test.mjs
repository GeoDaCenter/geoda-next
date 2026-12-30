import test from 'node:test';
import assert from 'node:assert/strict';
import {calculationProfile} from '../../apps/shared/calculationProfile.ts';

const date={mode:'date',datePart:'Hour'};
const sample={sourceKeys:['a','b','c','d'],keys:['a','d','b','c'],values:[0,12,null,0]};

test('Calendar links back to slots, including midnight and missing times',()=>{
  const p=calculationProfile(sample,date);
  assert.deepEqual(p.groups,[[0,[0,2]],[12,[3]]]);
  assert.deepEqual(p.missing,[1]);
  assert.equal(p.emptyDate,false);
  const unparsed=calculationProfile({...sample,values:[null,null,null,null]},date);
  assert.equal(unparsed.emptyDate,true);
  assert.equal(unparsed.stats.mean,null);
});

test('Mean absolute deviation and sample SD exclude missing values, with tied extrema',()=>{
  const p=calculationProfile(sample,{mode:'univariate',op:'range'});
  assert.deepEqual(p.low,[0,2]);
  assert.deepEqual(p.high,[3]);
  assert.equal(p.stats.mean,4);
  assert.equal(p.stats.mad,16/3);
  assert.equal(p.stats.sd,Math.sqrt(48));
});

test('IDs beyond the visible 100 rows cannot duplicate or change',()=>{
  const keys=Array.from({length:101},(_,i)=>String(i));
  for(const invalid of [keys[0],'other']){
    const bad={sourceKeys:keys,keys:[...keys.slice(0,-1),invalid],values:keys.map(()=>1)};
    assert.throws(()=>calculationProfile(bad,date),/one result/);
  }
  for(const invalid of [1.4,NaN,undefined,Infinity]){
    assert.throws(()=>calculationProfile({...sample,values:[0,12,null,invalid]},date),/Unexpected/);
  }
});
