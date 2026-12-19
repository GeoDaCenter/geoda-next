// No application windows. Fresh artifacts are generated on both engines and
// independently reopened by GDAL and SQLite in export17.py.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {web}=require('./tools14.cjs');
const out=process.argv[2];
const folder=fs.mkdtempSync(path.join(out,'export17-'));

async function exportFixture(make,createTools,payload) {
  const input=JSON.parse(new TextDecoder().decode(payload));
  function decode(s) {return Uint8Array.from(atob(s),char=>char.charCodeAt(0));}
  function encode(bytes) {
    let s='';
    for(let i=0;i<bytes.length;i+=8192) s+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(s);
  }
  const db=await make();
  try {
    const request=createTools(db);
    await db.register('geoda',decode(input.car));
    const selectedKeys=input.ids;
    const files={};
    const result={negative:[],files};
    async function save(name,params) {
      const r=await request(params).catch(e=>{throw Error(name+' '+params.format+': '+e.message);});
      if (!r.bytes.length) throw Error('Empty file '+name);
      files[name+'.'+r.extension]={rows:r.rows,epsg:r.epsg,bytes:encode(r.bytes)};
      return r;
    }
    const common={op:'exportSelected',selectedKeys};
    await save('November',{...common,format:'geojson'});
    await save('November',{...common,format:'csv',coordinates:true,epsg:3435});
    await save('November',{...common,format:'dbf'});
    await save('November',{...common,format:'shp',epsg:32616});
    const gpkg=await save('November',{...common,format:'gpkg',epsg:3435});
    const source=[{name:'November.gpkg',bytes:gpkg.bytes.slice()}];
    result.copyCRS=await request({op:'inspectCRS',files:source}).catch(e=>{throw Error('Copy CRS: '+e.message);});
    const layer=await db.importFile('overlay',[{name:'November.gpkg',bytes:gpkg.bytes.slice()}]).catch(e=>{throw Error('reopen: '+e.message);});
    result.reopen={crs:layer.crs,rows:layer.rows};
    for (const [label,bad] of Object.entries({
      none:{selectedKeys:[]},duplicate:{selectedKeys:[selectedKeys[0],selectedKeys[0]]},
      foreign:{selectedKeys:['Unknown']},invalid:{format:'../bad'},
      unsupported:{epsg:99999,format:'shp'},projectedGeojson:{epsg:3435}
    })) {
      let rejected=false;
      try {await request({...common,format:'geojson',...bad});}
      catch(e) {rejected=true;}
      if (!rejected) throw Error('Expected rejection: '+label);
      result.negative.push(label);
    }
    const catalog=await request({op:'catalog'});
    result.tables=catalog.tables.map(t=>t.name);
    await db.register('geoda',decode(input.cca));
    await save('Communities',{op:'export',format:'shp',epsg:3435});
    await save('Communities',{op:'export',format:'gpkg',epsg:32616});
    return result;
  } finally {await db.close();}
}

(async()=>{
  const data=JSON.parse(fs.readFileSync('assets/demo/Carjackings.geojson')).features;
  const ids=data.filter(f=>f.properties.Date.startsWith('11/')).map(f=>String(f.id));
  assert.equal(ids.length,207);
  const arrow=name=>fs.readFileSync(path.join(out,name+'.arrow')).toString('base64');
  const payload=Buffer.from(JSON.stringify({car:arrow('Carjackings'),cca:arrow('ChicagoCCA'),ids}));
  const native=await exportFixture(require('../../apps/sql/native.cjs').createEngine,
    require('../../apps/shared/data-tools.cjs').createTools,payload);
  const browser=await web(exportFixture,payload);
  const reports={};
  for(const [name,r] of [['native',native],['web',browser]]) {
    const dir=path.join(folder,name);
    fs.mkdirSync(dir);
    assert.equal(r.copyCRS.crs,'EPSG:3435');
    assert.deepEqual(r.reopen,{crs:'EPSG:3435',rows:207});
    assert.equal(r.negative.length,6);
    assert.deepEqual(r.tables,['geoda','overlay']);
    for(const [file,info] of Object.entries(r.files)) {
      assert.equal(info.rows,file.startsWith('November')?207:77);
      const bytes=Buffer.from(info.bytes,'base64');
      fs.writeFileSync(path.join(dir,file),bytes);
      info.bytes=bytes.length;
    }
    reports[name]=r;
  }
  const independent=JSON.parse(execFileSync('python3',['-B','tests/sql/export17.py',folder],{encoding:'utf8'}));
  assert(independent.passed);
  fs.writeFileSync(path.join(out,'export17.json'),JSON.stringify({passed:true,...reports,independent},null,2)+'\n');
  console.log('PASS Save As and Save Selected As, 14 files verified independently',folder);
})().catch(e=>{console.error(e);process.exitCode=1;});
