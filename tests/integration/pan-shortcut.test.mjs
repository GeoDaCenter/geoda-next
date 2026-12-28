import assert from 'node:assert/strict';
import test from 'node:test';
import {panShortcut} from '../../apps/shared/panShortcut.ts';

for(const [platform,key,label] of [
  ['MacIntel','metaKey','Command'], ['macOS','metaKey','Command'],
  ['Win32','ctrlKey','Ctrl'], ['Linux x86_64','ctrlKey','Ctrl']
]){
  test(platform+' map pan and status hint agree',()=>{
    const pan=panShortcut(platform);
    assert.equal(pan.tip,label+' + drag to pan');
    for(let bits=0;bits<16;bits++){
      const keys={metaKey:!!(bits&1),ctrlKey:!!(bits&2),altKey:!!(bits&4),shiftKey:!!(bits&8)};
      assert.equal(pan.matches(keys),keys[key]&&Object.values(keys).filter(Boolean).length===1);
    }
  });
}
