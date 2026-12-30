// No application windows. Fresh artifacts are generated on both engines and
// independently reopened by GDAL and SQLite in data_export.py.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {web} from './web.mts';
import {createEngine} from '../../apps/sql/native.mts';
import {createTools} from '../../apps/shared/data-tools.ts';
const out=process.argv[2];
assert(out);
type Encoded={rows:number;epsg:unknown;bytes:string};
const folder=fs.mkdtempSync(path.join(out,'export17-'));

async function exportFixture(make:typeof createEngine,tools:typeof createTools,payload:Uint8Array) {
  const input:{car:string;cca:string;ids:string[]}=JSON.parse(new TextDecoder().decode(payload));
  function decode(s:string) {return Uint8Array.from(atob(s),char=>char.charCodeAt(0));}
  function encode(bytes:Uint8Array) {
    let s='';
    for(let i=0;i<bytes.length;i+=8192) s+=String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(s);
  }
  const db=await make();
  try {
    const request=tools(db);
    await db.register('geoda',decode(input.car));
    const selectedKeys=input.ids;
    const files:Record<string,Encoded>={};
    const negative:string[]=[];
    async function save(name:string,params:Record<string,unknown>) {
      const r=await request(params).catch(e=>{throw Error(name+' '+params.format+': '+e.message);});
      if (!r||!('bytes' in r)||!(r.bytes instanceof Uint8Array)||!r.bytes.length||typeof r.extension!=='string'||!('rows' in r)||typeof r.rows!=='number'||!('epsg' in r)) throw Error('Empty file '+name);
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
    const copyCRS=await request({op:'inspectCRS',files:source}).catch(e=>{throw Error('Copy CRS: '+e.message);});
    const layer=await db.importFile('overlay',[{name:'November.gpkg',bytes:gpkg.bytes.slice()}]).catch(e=>{throw Error('reopen: '+e.message);});
    if(!('crs' in layer&&'rows' in layer))throw Error('Expected a spatial layer.');
    const reopen={crs:layer.crs,rows:layer.rows};
    for (const [label,bad] of Object.entries({
      none:{selectedKeys:[]},duplicate:{selectedKeys:[selectedKeys[0],selectedKeys[0]]},
      foreign:{selectedKeys:['Unknown']},invalid:{format:'../bad'},
      unsupported:{epsg:99999,format:'shp'},projectedGeojson:{epsg:3435}
    })) {
      let rejected=false;
      try {await request({...common,format:'geojson',...bad});}
      catch(e) {rejected=true;}
      if (!rejected) throw Error('Expected rejection: '+label);
      negative.push(label);
    }
    const catalog=await request({op:'catalog'});
    if(!catalog||!('tables' in catalog)||!Array.isArray(catalog.tables))throw Error('Missing table catalog');
    const tables=catalog.tables.map(t=>t.name);
    await db.register('geoda',decode(input.cca));
    await save('Communities',{op:'export',format:'shp',epsg:3435});
    await save('Communities',{op:'export',format:'gpkg',epsg:32616});
    return {files,copyCRS,reopen,negative,tables};
  } finally {await db.close();}
}

(async()=>{
  const data:{properties:{Date:string};id:string|number}[]=JSON.parse(fs.readFileSync('assets/demo/Carjackings.geojson','utf8')).features;
  const ids=data.filter(f=>f.properties.Date.startsWith('11/')).map(f=>String(f.id));
  assert.equal(ids.length,207);
  const arrow=(name:string)=>fs.readFileSync(path.join(out,name+'.arrow')).toString('base64');
  const payload=Buffer.from(JSON.stringify({car:arrow('Carjackings'),cca:arrow('ChicagoCCA'),ids}));
  const native=await exportFixture(createEngine,
    createTools,payload);
  // Chicago has 75 Polygon and two MultiPolygon features. OpenFileGDB
  // needs a homogeneous declared geometry type even for a plain Save As.
  const engine=await createEngine();
  try {
    await engine.register('geoda',Buffer.from(arrow('ChicagoCCA'),'base64'));
    const request=createTools(engine);
    const gdb=await request({op:'export',format:'gdb',epsg:4326});
    assert(gdb&&'bytes' in gdb&&gdb.bytes instanceof Uint8Array);
    const {bytes}=gdb;
    const file=path.join(folder,'Communities.gdb.zip');
    fs.writeFileSync(file,bytes);
    const info=JSON.parse(execFileSync('ogrinfo',['-ro','-so','-al','-json',file],{encoding:'utf8'}));
    assert.equal(info.layers[0].featureCount,77);
    assert.equal(info.layers[0].geometryFields[0].type,'MultiPolygon');
  } finally { await engine.close(); }
  const browser=await web(exportFixture,payload);
  const reports:Record<string,unknown>={};
  for(const [name,r] of [['native',native],['web',browser]] as const) {
    const dir=path.join(folder,name);
    fs.mkdirSync(dir);
    assert(r.copyCRS&&'crs' in r.copyCRS);
    assert.equal(r.copyCRS.crs,'EPSG:3435');
    assert.deepEqual(r.reopen,{crs:'EPSG:3435',rows:207});
    assert.equal(r.negative.length,6);
    assert.deepEqual(r.tables,['geoda','overlay']);
    const sizes:Record<string,object>={};
    for(const [file,info] of Object.entries(r.files)) {
      assert.equal(info.rows,file.startsWith('November')?207:77);
      const bytes=Buffer.from(info.bytes,'base64');
      fs.writeFileSync(path.join(dir,file),bytes);
      sizes[file]={...info,bytes:bytes.length};
    }
    reports[name]={...r,files:sizes};
  }
  const independent=JSON.parse(execFileSync('python3',['-B','tests/sql/data_export.py',folder],{encoding:'utf8'}));
  assert(independent.passed);
  fs.writeFileSync(path.join(out,'export17.json'),JSON.stringify({passed:true,...reports,independent},null,2)+'\n');
  console.log('PASS Save As and Save Selected As, 14 files verified independently',folder);
})().catch(e=>{console.error(e);process.exitCode=1;});
