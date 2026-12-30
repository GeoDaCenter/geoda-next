import test from 'node:test';
import assert from 'node:assert/strict';
import {coloredClasses,recolor,palette} from '../../apps/shared/map-palette.ts';
import {seed} from '../../apps/shared/category-draft.ts';
import ref from '../reference/legacy-classifications.json' with {type:'json'};

test('Original C++ colors for every available class count',()=>{
  for(let n=2;n<=10;n++)for(const name of ['diverging','sequential','thematic']){
    const original=ref.colors[name==='thematic'?'qualitative':name][n];
    const current=palette(name,n);
    assert.deepEqual(current,original);
    current.reverse();
    assert.deepEqual(palette(name,n),original);
  }
});
test('Use the current visual order, preserve No data and manual labels',()=>{
  const theme={breaks:[1,2],legend:[{label:'No data'},{},{},{label:'No data'}],mapStyle:{order:[1,3,2,0]}};
  assert.deepEqual(coloredClasses(theme),[1,2,0]);
  assert.deepEqual(recolor(theme,['a','b','c','missing'],['x','y','z']),['z','x','y','missing']);
  assert.throws(()=>recolor(theme,['a'],['x','y','z']));
  assert.deepEqual(coloredClasses({...theme,breaks:[]}),[]);
  assert.deepEqual(coloredClasses({...theme,breaks:Array(11).fill(0)}),[]);
});
test('Reseeding a manually colored map with a new class count is safe',()=>{
  const draft={scheme:'custom',source:'geoquantile',colors:['#112233','#445566']};
  assert.equal(seed(draft,{theme:{breaks:[1,2]},range:[0,3]}).colors.length,3);
});
