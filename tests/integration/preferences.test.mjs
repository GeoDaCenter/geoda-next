import test from 'node:test';
import assert from 'node:assert/strict';
import {randomizationStorageKey,defaultRandomization,readRandomization,saveRandomization,observeRandomization,randomizationRanges} from '../../apps/shared/randomization.ts';

function profile(){
  const host=new EventTarget(),map=new Map();
  host.localStorage={setItem:(k,v)=>map.set(k,v),getItem:k=>map.get(k)??null,removeItem:k=>map.delete(k)};
  return host;
}

test('Profile storage is explicit and validates the entire settings object',()=>{
  const p=profile(),s=p.localStorage;
  assert.deepEqual(readRandomization(p),defaultRandomization);
  assert.equal(s.getItem(randomizationStorageKey),null);
  for(const seed of [0,4294967295]){
    for(const ranges of [1,256]){
      const settings={fixed:true,seed,manual:true,ranges};
      saveRandomization(settings,p);
      assert.deepEqual(readRandomization(p),settings);
      assert.equal(randomizationRanges(readRandomization(p)),ranges);
    }
  }
  const before=readRandomization(p);
  for(const invalid of [{fixed:1},{manual:'1'},{ranges:0},{ranges:257},{seed:' '},{seed:null},
      {seed:'1e9'},{seed:4294967296},{seed:1.2},{seed:-1},{seed:true},{seed:[1]}]){
    assert.throws(()=>saveRandomization({...defaultRandomization,...invalid},p));
    assert.deepEqual(readRandomization(p),before);
  }
  saveRandomization(defaultRandomization,p);
  assert.equal(s.getItem(randomizationStorageKey),null);
});

test('No write on unrelated local storage, bad data or permission denial',()=>{
  const p=profile();
  for(const bad of ['{','[]','{}','[true,123,1,2]']){
    p.localStorage.setItem(randomizationStorageKey,bad);
    assert.deepEqual(readRandomization(p),defaultRandomization);
    assert.equal(p.localStorage.getItem(randomizationStorageKey),bad);
  }
  Object.defineProperty(p,'localStorage',{get(){throw Error('permission denied')}});
  assert.deepEqual(readRandomization(p),defaultRandomization);
  assert.throws(()=>saveRandomization(defaultRandomization,p),/could not be saved/);
});

test('Both Same-document and cross-window updates unsubscribe cleanly',()=>{
  const p=profile(),seen=[];
  const cancel=observeRandomization(next=>seen.push(next),p);
  const custom={...defaultRandomization,fixed:false,seed:79};
  saveRandomization(custom,p);
  const storage=key=>p.dispatchEvent(Object.assign(new Event('storage'),{key}));
  p.localStorage.removeItem(randomizationStorageKey);
  storage('unrelated');
  storage(randomizationStorageKey);
  cancel();
  saveRandomization(custom,p);
  storage(randomizationStorageKey);
  assert.deepEqual(seen,[custom,defaultRandomization]);
});
