import test from 'node:test';
import assert from 'node:assert/strict';
import {key128,defaults128,read128,save128,observe128,ranges128} from '../../apps/shared/preferences128.mjs';

function profile(){
  const host=new EventTarget(),map=new Map();
  host.localStorage={setItem:(k,v)=>map.set(k,v),getItem:k=>map.get(k)??null,removeItem:k=>map.delete(k)};
  return host;
}

test('Profile storage is explicit and validates the entire settings object',()=>{
  const p=profile(),s=p.localStorage;
  assert.deepEqual(read128(p),defaults128);
  assert.equal(s.getItem(key128),null);
  for(const seed of [0,4294967295]){
    for(const ranges of [1,256]){
      const settings={fixed:true,seed,manual:true,ranges};
      save128(settings,p);
      assert.deepEqual(read128(p),settings);
      assert.equal(ranges128(read128(p)),ranges);
    }
  }
  const before=read128(p);
  for(const invalid of [{fixed:1},{manual:'1'},{ranges:0},{ranges:257},{seed:' '},{seed:null},
      {seed:'1e9'},{seed:4294967296},{seed:1.2},{seed:-1},{seed:true},{seed:[1]}]){
    assert.throws(()=>save128({...defaults128,...invalid},p));
    assert.deepEqual(read128(p),before);
  }
  save128(defaults128,p);
  assert.equal(s.getItem(key128),null);
});

test('No write on unrelated local storage, bad data or permission denial',()=>{
  const p=profile();
  for(const bad of ['{','[]','{}','[true,123,1,2]']){
    p.localStorage.setItem(key128,bad);
    assert.deepEqual(read128(p),defaults128);
    assert.equal(p.localStorage.getItem(key128),bad);
  }
  Object.defineProperty(p,'localStorage',{get(){throw Error('permission denied')}});
  assert.deepEqual(read128(p),defaults128);
  assert.throws(()=>save128(defaults128,p),/could not be saved/);
});

test('Both Same-document and cross-window updates unsubscribe cleanly',()=>{
  const p=profile(),seen=[];
  const cancel=observe128(next=>seen.push(next),p);
  const custom={...defaults128,fixed:false,seed:79};
  save128(custom,p);
  const storage=key=>p.dispatchEvent(Object.assign(new Event('storage'),{key}));
  p.localStorage.removeItem(key128);
  storage('unrelated');
  storage(key128);
  cancel();
  save128(custom,p);
  storage(key128);
  assert.deepEqual(seen,[custom,defaults128]);
});
