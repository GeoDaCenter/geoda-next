const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process'),{createHash}=require('node:crypto');
const {createEngine}=require('../../apps/sql/native.mts');
const {dbase}=require('../../apps/shared/export-shapefile.ts');
const {localAnalysis}=require('./local-analysis.cjs');
const out=process.argv[2];
const area='2e8ee2fdf53ebb140ca3d385ff043dcfcfb952a6ba70cf5f0584d6a186140d9d';
const point='72f462167f4f20745ba596b29a3bee34d66cadd9ede5e2dfb7e1e24f3d74d11a';
const engine=localAnalysis(out,'ChicagoCCA',{fixture:area,revision:'GeoDa I §2.2.2 and §2.3.1'});
const {send,same,check,write}=engine;
const raw=fs.readFileSync('assets/demo/Carjackings.geojson');
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
assert.equal(sha(raw),point);
const incidents=JSON.parse(raw).features.map(f=>f.properties);
const profile=['area_num_1','community','districtno','TOT_POP','2000_POP','2010_POP'];
const source=['ID','Date','Latitude','Longitude','Commu_Area','Ward','District'];
const dataFile=ext=>path.join(out,'Chicago65.'+ext);
const names=profile.slice(0,4);
const data=dbase(names.map(name=>({name,numeric:name!=='community'})),engine.rows.map(row=>names.map(k=>row[k])));
// Fix the example DBF header's last-update date for a reproducible fixture.
data.dbf.set([120,1,1],1);
fs.writeFileSync(dataFile('dbf'),data.dbf);
execFileSync('python3',['-B','tests/integration/tabular_fixtures.py',out]);
const clock=value=>{
  const [cal,time,period]=value.split(' '),[m,d,y]=cal.split('/'),[h,min,sec]=time.split(':');
  const hour=+h%12+(period==='PM'?12:0);
  return y+'-'+m+'-'+d+' '+String(hour).padStart(2,'0')+':'+min+':'+sec;
};
function open(name,csv,options){
  const bytes=Buffer.from(csv);
  return send({op:'open',name,format:'csv',sizes:[bytes.length,0,0,0],options:{delimiter:',',...options}},bytes);
}
function verify(ext,item,pointMode){
  const fields=pointMode?source:ext==='dbf'?names:profile;
  const id=pointMode?'ID':'area_num_1';
  const types=pointMode?{...item.types,Date:'usdatetime'}:{...item.types,districtno:'string',TOT_POP:'integer'};
  delete types[id];
  const layer=ext+(pointMode?'Events':'Profiles');
  const options=pointMode?{id,types,x:'Longitude',y:'Latitude',epsg:4326}:{id,types};
  const result=open(layer,item.csv,options);
  const rows=pointMode?incidents:engine.rows;
  assert.equal(result.scene.keys.length,rows.length);
  const dataset=JSON.parse(send({op:'save'}).text).layers[0].dataset;
  assert.equal(dataset.epsg,pointMode?4326:0);
  same(dataset.columns,fields);
  same(dataset.keys,rows.map(row=>String(row[id])));
  const expected=rows.map(row=>fields.map(k=>k===id||k==='districtno'?String(row[k]):
    k==='Date'?clock(row.Date):row[k]));
  same(dataset.rows,expected);
  if(pointMode){
    assert.equal(dataset.formats.Date.kind,'datetime');
    same(dataset.geometries,rows.map(p=>({Point:[p.Longitude,p.Latitude]})));
  }else assert.equal(dataset.formats.TOT_POP.kind,'integer');
  const restored=check('Import65'+layer,{data:{model:'data'}}).data;
  const key=pointMode?'Commu_Area':'TOT_POP';
  same(restored.columns[key],rows.map(r=>r[key]));
  return {fields,rows:rows.length,epsg:dataset.epsg,first:expected[0],last:expected.at(-1),
    sum:rows.reduce((n,r)=>n+r[key],0),firstID:dataset.keys[0]};
}
// Independent native GDAL verification reads strictly the generated local fixtures.
async function gdal(){
  const {DuckDBInstance}=require('@duckdb/node-api');
  const db=await DuckDBInstance.create(':memory:',{threads:'1'}),conn=await db.connect();
  const quote=v=>"'"+v.replaceAll("'","''")+"'";
  const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'book65-gdal-'));
  const filename=ext=>quote(path.join(dir,'source.'+ext));
  let checks=0;
  try{
    await conn.run('LOAD '+quote(path.resolve('dist/sql-native/spatial.duckdb_extension')));
    for(const ext of ['dbf','xlsx','ods'])fs.copyFileSync(dataFile(ext),path.join(dir,'source.'+ext));
    await conn.run('SET allowed_directories=['+quote(dir+path.sep)+']');
    await conn.run('SET enable_external_access=false');
    for(const ext of ['dbf','xlsx','ods'])for(const points of ext==='dbf'?[false]:[false,true]){
      const fields=points?source:ext==='dbf'?names:profile;
      const rows=points?incidents:engine.rows;
      const layer=ext==='dbf'?'':",layer:='"+(points?'Carjackings':'ChicagoCCA')+"'";
      const result=await conn.runAndReadAll('SELECT * FROM ST_Read('+filename(ext)+layer+')');
      assert.deepEqual(result.columnNames(),fields);
      const values=result.getRowsJS();
      assert.equal(values.length,rows.length);
      values.forEach((r,i)=>r.forEach((v,j)=>{
        const expected=rows[i][fields[j]];
        if(typeof expected==='number')assert.ok(Math.abs(Number(v)-expected)<1e-11);
        else assert.equal(v,expected);
        checks++;
      }));
    }
    return checks;
  }finally{conn.closeSync();db.closeSync();fs.rmSync(dir,{recursive:true,force:true});}
}
async function exercise(db){
  const formats={},errors=[],files={};
  const read=(name,bytes,sheet)=>db.readSpatial([{name,bytes}],{tabular:true,sheet});
  for(const ext of ['xlsx','ods','dbf','csv']){
    const name='Chicago65.'+ext,bytes=fs.readFileSync(dataFile(ext));
    files[name]=sha(bytes);
    if(ext==='csv'){
      formats.csv={profiles:verify(ext,{csv:bytes.toString()},false)};
      continue;
    }
    const info=await read(name,bytes);
    assert.equal(info.driver,ext.toUpperCase());
    assert.deepEqual(info.sheets.map(s=>s.rows),ext==='dbf'?[77]:[77,1412]);
    const item=formats[ext]={sheets:info.sheets};
    item.profiles=verify(ext,await read(name,bytes,info.sheets[0].name),false);
    if(ext!=='dbf')item.events=verify(ext,await read(name,bytes,'Carjackings'),true);
  }
  async function reject(label,operation,pattern){
    await assert.rejects(operation,pattern);errors.push(label);
  }
  const zip=fs.readFileSync(dataFile('xlsx'));
  const altered=Buffer.from(zip);
  altered.writeUInt32LE(200*1024*1024,altered.indexOf(Buffer.from('504b0102','hex'))+24);
  await reject('legacy',()=>read('data.xls',zip),/Legacy Excel/);
  await reject('wrong extension',()=>read('data.ods',zip),/valid/);
  await reject('bad sheet',()=>read('data.xlsx',zip,'absent'),/nonempty sheet/);
  await reject('truncated',()=>read('data.xlsx',zip.subarray(0,150)),/valid/);
  await reject('expanded',()=>read('data.xlsx',altered),/96 MiB/);
  await reject('wrong DBF',()=>read('data.dbf',zip),/standalone/);
  const csv=fs.readFileSync(dataFile('csv'),'utf8');
  const before=send({op:'save'}).text;
  for(const [key,options,pattern] of [
    ['identifier',{id:'area_num_1',types:{area_num_1:'integer'}},/IDs/],
    ['missing column',{types:{UNKNOWN:'bool'}},/Unknown CSV field/],
    ['invalid text',{types:{community:'integer'}},/field community/],
    ['unknown type',{types:{TOT_POP:'category'}},/unknown variant/],
    ['invalid coordinate',{types:{community:'string'},x:'community',y:'TOT_POP'},/Coordinate/],
    ['late value',{types:{TOT_POP:'integer'}},/record 79/]]){
    assert.throws(()=>open('invalid',key==='late value'?csv+'90,Late,4,12.9,3,8\r\n':csv,options),pattern);
    assert.equal(send({op:'save'}).text,before);
    errors.push(key);
  }
  write('import65',{point,area,errors,formats,files,gdal:await gdal()});
}
(async()=>{
  const db=await createEngine();
  try{await exercise(db);}finally{await db.close();}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
