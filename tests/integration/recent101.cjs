// I §2.2.1.2–3. Retain the six ChicagoCCA attributes visible in the book
// and available in the current data release. All rings are original.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {createHash}=require('node:crypto');
const {createEngine}=require('../../apps/sql/native.cjs');
const {createTools}=require('../../apps/shared/data-tools.cjs');
const {localAnalysis}=require('./local-analysis.cjs');
const {recentFiles,browserSource}=require('../../apps/shared/recent101.cjs');
const {localSource,checkSource}=require('../../apps/desktop/recent101.cjs');
const {inspect}=require('./inspect101.cjs');
const book=require('../reference/figure101.json');
const out=process.argv[2];
const fixture='2e8ee2fdf53ebb140ca3d385ff043dcfcfb952a6ba70cf5f0584d6a186140d9d';
const {same,open,check,write,arrow}=localAnalysis(out,'ChicagoCCA',{fixture,revision:'I §2.2.1.2–3 Fig. 2.6'});
const source=JSON.parse(fs.readFileSync('assets/demo/ChicagoCCA.geojson'));
for(const f of source.features)
  f.properties=Object.fromEntries(Object.keys(book.first).map(name=>[name,f.properties[name]]));
const bytes=Buffer.from(JSON.stringify(source));
const file=path.resolve(out,'Chicago101.geojson');
fs.writeFileSync(file,bytes);
const scene=open(bytes,'geojson').scene;
const negative=[];
async function test(db){
  assert.equal(scene.keys.length,77);
  const recent=recentFiles();
  const local=await localSource(file);
  recent.remember(local,scene.project);
  const entry=(await recent.act('list'))[0];
  assert.deepEqual(Object.keys(entry).sort(),['epsg','id','name','rows']);
  assert.equal(entry.name,'Chicago101.geojson');
  await recent.act('open',entry.id,checkSource);
  recent.remember(local,scene.project);
  assert.equal((await recent.act('list')).length,1);
  await assert.rejects(recent.act('open',file,checkSource),/no longer/);
  negative.push('unknown handle');
  await assert.rejects(checkSource({...local,stamp:'old'}),/changed/);
  negative.push('stale source');
  const src=browserSource([new File(['dummy'],'sample.dbf'),new File(['dummy'],'sample.shp')]);
  assert.equal(src.name,'sample.shp');
  recent.remember(src,scene.project);
  const next=(await recent.act('list'))[0];
  await recent.act('open',next.id,({files})=>assert.equal(files.length,2));
  await recent.act('forget',next.id);
  await assert.rejects(recent.act('open',next.id),/no longer/);
  negative.push('forgotten file');
  for(let i=0;i<10;i++)recent.remember(browserSource([new File([i],i+'.csv')]),scene.project);
  assert.equal((await recent.act('list')).length,8);
  await assert.rejects(recent.act('open',entry.id),/no longer/);
  negative.push('evicted handle');
  assert.deepEqual(await recent.act('clear'),[]);
  await db.register('geoda',arrow());
  const api=createTools(db);
  const input={op:'export',format:'gml',epsg:4326,version:'3.2',layerName:'Chicago_community_areas'};
  const read=bytes=>db.readSpatial([{name:'Chicago_community_areas.gml',bytes}]);
  const exported=await api(input),text=new TextDecoder().decode(exported.bytes);
  const printed=inspect(text);
  for(const key of ['first','box','tail','head'])same(printed[key],book[key],1e-14);
  const reopened=await read(exported.bytes);
  const collection=JSON.parse(reopened.geojson);
  assert.equal(reopened.crs,'EPSG:4326');
  assert.equal(collection.features.length,77);
  let edges=0;
  const closed=shape=>shape.type==='Polygon'?[shape.coordinates]:shape.coordinates;
  for(const [i,row] of collection.features.entries()){
    const original=source.features[i];
    assert.equal(row.id,String(original.id));
    same(row.properties,original.properties);
    same(closed(row.geometry),closed(original.geometry));
    edges+=closed(row.geometry).flat().reduce((n,ring)=>n+ring.length,0);
  }
  const loaded=open(Buffer.from(reopened.geojson),'geojson');
  same(loaded.scene.keys,scene.keys);
  const {data}=check('Reopened101',{data:{model:'data',geometry:true}});
  assert.equal(data.keys.length,77);
  const legacy=await read((await api({...input,version:'2'})).bytes);
  assert.deepEqual(JSON.parse(legacy.geojson).features.map(f=>f.id),scene.keys);
  for(const [name,xml] of [
    ['DTD','<!DOCTYPE root><root/>'],['link','<r xmlns:l="http://www.w3.org/1999/xlink" l:href="#r"/>'],
    ['include','<inc:include xmlns:inc="http://www.w3.org/2001/XInclude"/>'],
    ['schema','<r noNamespaceSchemaLocation="external.xsd"/>'],
    ['instruction','<?xml-stylesheet?><r/>'],['depth','<a>'.repeat(129)+'</a>'.repeat(129)]
  ]){
    await assert.rejects(read(Buffer.from(xml)),/standalone GML|nesting/);negative.push(name);
  }
  write('recent101',{printed,fixture,sha:createHash('sha256').update(bytes).digest('hex'),
    fields:data.fields,edges,negative,legacy:77});
}
(async()=>{const db=await createEngine();try{await test(db);}finally{await db.close();}})()
  .catch(e=>{console.error(e);process.exitCode=1;});
