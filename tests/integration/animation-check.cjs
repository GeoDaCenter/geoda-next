// Independently check the two host reports against the source rows and §5.5.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const root=process.argv[2];
const desktop=read(path.join(root,'desktop.json'));
const web=read(path.join(root,'web.json'));
assert.deepEqual(web,desktop);
const {features}=read(path.join(__dirname,'../../assets/demo/Ceara.geojson'));
const expected=features.filter(({properties:{sanitation:v}})=>Number.isFinite(v)&&Number(v.toFixed(6))<=0.536)
  .map(f=>String(f.id)).sort();
assert.equal(expected.length,21);
assert.deepEqual(desktop.keys,expected);
assert.deepEqual(desktop.solo,['2301208']);
assert.match(desktop.text,/21 \/ 184 .*Obs\. 14 .*2301208 .*0\.536$/);
assert.equal(desktop.paused,true);
console.log('PASS Animation · 21 matching keys · singleton 2301208 · paused');
