const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {createEngine}=require('../../apps/sql/native.mts');
const {geopackage}=require('../../apps/shared/export-geopackage.ts');
const {createTools}=require('../../apps/shared/data-tools.ts');
const out=process.argv[2];
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const sample=fs.readFileSync('assets/demo/ChicagoCCA.geojson');
const rows=JSON.parse(sample).features.map(f=>f.properties);
async function fixture(db){
  const columns=['area_num_1','community','districtno','TOT_POP'].map(name=>({name,numeric:name!=='community'}));
  const attr=rows.map(p=>columns.map(c=>p[c.name]));
  await db.importFile('full_cca',[{name:'CCA.geojson',bytes:sample}]);
  const polygons=async epsg=>{
    const geom=epsg===4326?'geometry':"ST_Transform(geometry,'EPSG:4326','EPSG:32616',always_xy:=true)";
    const result=await db.query('SELECT area_num_1, hex(ST_AsWKB('+geom+')) FROM full_cca');
    assert.deepEqual(result.rows.map(r=>r[0]),rows.map(p=>p.area_num_1));
    return result.rows.map(r=>r[1]);
  };
  const a=await polygons(32616),b=await polygons(4326);
  const SQL=await db.sqlite();
  const bytes=await geopackage(db.sqlite,32616,columns,attr.slice(0,33),a.slice(0,33),[null,null,null,null],'GEOMETRY');
  const pkg=new SQL.Database(bytes);
  try{
    // Consecutive FIDs, one projected and one geographic layer. A separate
    // attribute table must not be passed off as another spatial layer.
    pkg.run(`CREATE TABLE "Other areas"(fid INTEGER PRIMARY KEY, geometry GEOMETRY,
      area_num_1 REAL, community TEXT, districtno REAL, TOT_POP REAL);
      INSERT INTO gpkg_contents(table_name,data_type,identifier,srs_id) VALUES('Other areas','features','Other areas',4326);
      INSERT INTO gpkg_geometry_columns VALUES ('Other areas','geometry','GEOMETRY',4326,0,0);
      INSERT INTO gpkg_ogr_contents VALUES ('Other areas',44);
      CREATE TABLE attributes(fid INTEGER PRIMARY KEY, name TEXT);
      INSERT INTO attributes VALUES(1,'annotation');
      INSERT INTO gpkg_contents(table_name,data_type,identifier) VALUES('attributes','attributes','attributes');
      UPDATE gpkg_contents SET last_change='2020-01-01T00:00:00.000Z'`);
    const insert=pkg.prepare('INSERT INTO "Other areas" VALUES(NULL,?,?,?,?,?)');
    try{
      for(let i=33;i<77;i++){
        const header=Buffer.from([71,80,0,1,230,16,0,0]);
        insert.run([Buffer.concat([header,Buffer.from(b[i],'hex')]),...attr[i]]);
      }
    }finally{insert.free();}
    return pkg.export();
  }finally{pkg.close();}
}
const names=['area_num_1','community','districtno','TOT_POP'];
const record=p=>names.map(k=>p[k]);
const fail=async (task,re)=>assert.rejects(task,re);
async function exercise(db,bytes){
  const files=[{name:'Chicago45.gpkg',bytes}];
  const {layers:catalog}=await db.readSpatial(files,{list:true});
  const layers=catalog.filter(layer=>!layer.tableOnly);
  assert.deepEqual(catalog.filter(layer=>layer.tableOnly),[{name:'attributes',rows:1,tableOnly:true}]);
  const table=await db.readSpatial(files,{layer:'attributes'});
  assert.equal(table.geojson,undefined);
  assert.match(table.csv,/"annotation"/);
  assert.deepEqual(layers.map(l=>[l.name,l.rows,l.crs]),[['features',33,'EPSG:32616'],['Other areas',44,'EPSG:4326']]);
  const decoded=[];
  for(const layer of layers){
    const {geojson,crs}=await db.readSpatial(files,{layer:layer.name});
    assert.equal(crs,layer.crs);
    decoded.push(...JSON.parse(geojson).features);
  }
  assert.deepEqual(decoded.map(f=>record(f.properties)),rows.map(record));
  const original=JSON.parse(sample).features;
  let maxError=0;
  let coordinates=0;
  for(let i=0;i<original.length;i++){
    const a=original[i].geometry.coordinates.flat(Infinity),b=decoded[i].geometry.coordinates.flat(Infinity);
    assert.equal(a.length,b.length);
    a.forEach((v,j)=>{maxError=Math.max(maxError,Math.abs(v-b[j]));});
    coordinates+=a.length;
  }
  assert(maxError<1e-8);
  await db.importFile('current_cca',files,false,'features');
  await db.query("CREATE TABLE geoda AS SELECT 'row:'||row_number() OVER () AS __geoda_id,* FROM current_cca");
  await db.importFile('overlay',files,false,'Other areas');
  const tools=createTools(db);
  const plan={op:'merge',name:'Stacked',table:'overlay',mode:'key',currentKey:'area_num_1',importKey:'area_num_1',
    stack:true,overwrite:true,fields:names.map(field=>({field,column:field}))};
  const from=result=>JSON.parse(result.geojson).features;
  async function check(params={}){
    const result=await tools({...plan,...params});
    assert.equal(result.linked,false);
    assert.equal(result.members.length,result.rows);
    assert.deepEqual(result.members,Array.from({length:result.rows},(_,i)=>i<33?['row:'+(i+1)]:[]));
    return result;
  }
  const keyed=await check();
  assert.deepEqual(from(keyed).map(f=>record(f.properties)),rows.map(record));
  assert.equal(keyed.stack.appended,44);
  assert.equal(keyed.stack.matched,0);
  const order=await check({mode:'order'});
  assert.deepEqual(from(order),from(keyed));
  await db.query('CREATE TABLE updates AS SELECT * FROM overlay UNION ALL SELECT * REPLACE (5555 AS TOT_POP) FROM current_cca WHERE area_num_1=35');
  const changed=await check({table:'updates'});
  assert.equal(changed.rows,77);
  assert.equal(changed.stack.matched,1);
  assert.equal(from(changed)[0].properties.TOT_POP,5555);
  const renamed=await check({table:'updates',overwrite:false,fields:[{column:'TOT_POP',field:'Revised'}]});
  const first=from(renamed)[0].properties;
  assert.deepEqual([first.TOT_POP,first.Revised],[21325,5555]);
  assert.equal(from(renamed)[33].properties.TOT_POP,null);
  const all=await check({table:'updates',mode:'order'});
  assert.equal(all.rows,78);
  assert.equal(from(all)[77].properties.TOT_POP,5555);
  await db.query('CREATE TABLE points45 AS SELECT * REPLACE (ST_Centroid(geometry) AS geometry) FROM overlay');
  await db.query('CREATE TABLE table45 AS SELECT * EXCLUDE (geometry) FROM overlay');
  await db.query('CREATE TABLE dup45 AS SELECT * FROM overlay UNION ALL SELECT * FROM overlay');
  const invalid=[
    [()=>db.readSpatial(files,{layer:"features'--"}),/Select a feature table/],
    [()=>db.readSpatial(files,{layer:'absent'}),/Select a feature table/],
    [()=>db.readSpatial([{name:'bad.gpkg',bytes:sample}],{list:true}),/GeoPackage database/],
    [()=>check({table:'dup45'}),/Duplicate keys/],
    [()=>check({table:'points45'}),/matching geometry types/],
    [()=>check({table:'table45'}),/spatial layers/],
    [()=>check({overwrite:false}),/Rename conflicting/],
    [()=>check({fields:[{field:'__geoda_id',column:'TOT_POP'}]}),/unique attribute names/],
    [()=>check({fields:[plan.fields[0],plan.fields[0]]}),/each import attribute once/],
  ];
  for(const [fn,re] of invalid)await fail(fn(),re);
  assert.deepEqual((await db.query('SELECT TOT_POP FROM geoda WHERE area_num_1=35')).rows,[[21325]]);
  const stacked=from(keyed).map(f=>record(f.properties));
  return {layers,coordinates,maxError,stacked,negative:invalid.length,
    order:all.rows,matched:changed.stack.matched,update:[first.TOT_POP,first.Revised]};
}
(async()=>{
  assert(out,'Supply output directory');
  fs.mkdirSync(out,{recursive:true});
  const db=await createEngine();
  try{
    const bytes=await fixture(db);
    const result=await exercise(db,bytes);
    const report={passed:true,fixture:sha(sample),database:sha(bytes),...result};
    fs.writeFileSync(path.join(out,'Chicago45.gpkg'),bytes);
    fs.writeFileSync(path.join(out,'database45.json'),JSON.stringify(report,null,2)+'\n');
    console.log('PASS GeoPackage and Stack',report.stacked.length,report.coordinates,report.maxError,report.negative);
  }finally{await db.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
