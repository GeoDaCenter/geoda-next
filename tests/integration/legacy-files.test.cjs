const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {selectedProject}=require('../../apps/desktop/legacy-files.cjs');
const {maxWeightsBytes,xmlHeader}=require('../../apps/shared/legacy-files.cjs');

test('distinguish UTF-8 project XML from a DuckDB header starting with <',()=>{
  assert(xmlHeader(Buffer.from('\uFEFF  \n<project>')));
  assert(xmlHeader(Buffer.from('<?xml version="1.0"?>')));
  assert(!xmlHeader(Buffer.from('<1234567DUCK')));
});

test('Browse returns only explicitly selected legacy files and bounds weights before IPC',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'gda-browse-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  function fixture(name,data){
    const file=path.join(dir,name);
    fs.writeFileSync(file,data);
    return file;
  }
  const project=fixture('map.GDA','<project><path>points.geojson</path></project>');
  const layer=fixture('points.geojson','{}'),gal=fixture('a.gal','a'),gwt=fixture('b.gwt','b');
  assert.equal(await selectedProject([layer]),undefined);
  assert.equal(await selectedProject([fixture('next.gda','12345678DUCK')]),undefined);
  assert.equal(await selectedProject([fixture('snapshot.gdan','{}')]),undefined);
  const initial=await selectedProject([project]);
  assert.deepEqual(initial.map(f=>f.name),['map.GDA']);
  assert.deepEqual(Object.keys(initial[0]).sort(),['bytes','name']);
  const rest=await selectedProject([gwt,layer,gal],true);
  assert.deepEqual(rest.map(f=>f.name),['b.gwt','points.geojson','a.gal']);
  assert.deepEqual(await selectedProject([project,gwt,layer,gal]),[...initial,...rest]);
  fs.truncateSync(gal,maxWeightsBytes);
  await assert.rejects(selectedProject([project,layer,gal,gwt]),/256 KiB/);
});
