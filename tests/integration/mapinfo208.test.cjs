const {test}=require('node:test');
const assert=require('node:assert/strict');
const m=require('../../apps/shared/mapinfo208.cjs');
const files=(...names)=>names.map(name=>({name}));
test('MapInfo matching requires one family, primary first, and complete browser files',()=>{
  assert.equal(m.group(files('A.mid','a.MIF'))[0].name,'a.MIF');
  assert.equal(m.group(files('Chicago.mid'),true).length,1);
  for(const f of [[],['a.mid'],['b.mif','a.mid'],['a.mif','a.mid','A.MID'],['a.mif','a.tab'],['a.tab','a.dat','a.map']])
    assert.throws(()=>m.group(files(...f)),/Include|Choose/);
});
test('MIF coordinate metadata and native TAB references',()=>{
  const mif=coord=>m.header([{name:'a.mif',bytes:Buffer.from('CoordSys Earth Projection '+coord+'\nData\n')},{name:'a.mid'}]);
  assert.equal(mif('8, 104, "m", -87, 0, 0.9996, 500000, 0'),'EPSG:32616');
  assert.equal(mif('10, 157, "m", 0'),'EPSG:3857');
  assert.equal(mif('1, 888'),undefined);
  assert.throws(()=>m.header([{name:'x.tab',bytes:Buffer.from('!table\nDefinition Table\nFile "other"\nType NATIVE\n')},...files('x.map','x.id','x.dat')]),/standalone/);
});
