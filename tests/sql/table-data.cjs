// Vol I §§2.2.1, 2.3.1.1, 2.5.4, 3.2. Native and headless DuckDB-Wasm.
// Requires the arrow_axes example and locally prepared SQL assets.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {proj4,parseCRS}=require('../../apps/shared/export-crs.ts');
const {gml}=require('../../apps/shared/export-gml.ts');
const out=process.argv[2]||'runs/data32';
fs.mkdirSync(out,{recursive:true});
process.argv[2]=out;
const arrow=name=>{
  const file=path.join(out,name+'.arrow');
  if(!fs.existsSync(file))execFileSync('target/release/examples/arrow_axes',['assets/demo/'+name+'.geojson',file]);
  return fs.readFileSync(file).toString('base64');
};
const geo=fs.readFileSync('assets/demo/Carjackings.geojson'),rows=JSON.parse(geo).features;
const readFileSync=fs.readFileSync;
const core=new WebAssembly.Instance(new WebAssembly.Module(readFileSync('target/wasm32-unknown-unknown/release/geoda_plot_core.wasm'))).exports;
let epoch='0',rev='0';
function send(cmd,body=Buffer.alloc(0)){
  const header=Buffer.from(JSON.stringify({epoch,...cmd})),ptr=core.prepare_command(header.length+body.length);assert(ptr);
  new Uint8Array(core.memory.buffer).set(Buffer.concat([header,body]),ptr);
  const reply=core.dispatch(header.length);
  const r=JSON.parse(Buffer.from(core.memory.buffer,reply,core.reply_len()));
  if(r.error)throw Error(r.error);
  if(r.epoch)epoch=r.epoch;if(r.rev)rev=r.rev;
  return r;
}
const study=spec=>send({op:'study',spec}).result;
const open=(body,format)=>send({op:'open',name:'Carjackings',format,sizes:[body.length,0,0,0]},body);
const keys=open(geo,'geojson').scene.keys;

const values=rows.map(f=>parseInt(f.properties.Date.split('/')[0],10));
send({op:'applydata',edit:{keys,fields:[{field:'Month',values}]}});
const {scene:{theme}}=send({op:'theme',x:'Longitude',y:'Latitude',field:'Month',method:'unique',k:5});
assert.equal(theme.legend.length,12);
const index=theme.legend.findIndex(c=>c.label==='11');
assert.equal(index,10);
const marked=send({op:'legend',field:'Month',method:'unique',k:theme.k,index,base:rev});
const selected=Array.from(new Uint32Array(core.memory.buffer,core.selected_slots_ptr(),core.selected_slots_len()));
const ids=selected.map(i=>keys[i]);
assert.deepEqual(ids,rows.filter(f=>f.properties.Date.startsWith('11/')).map(f=>String(f.id)));
assert.equal(ids.length,207);assert.equal(marked.bins.reduce((n,v)=>n+v,0),207);
const flags=[];
for(let start=0;start<keys.length;start+=100)flags.push(...send({op:'flags',keys:keys.slice(start,start+100),start,request:start+1}).flags);
assert.deepEqual(flags.map(Boolean),values.map(m=>m===11));

async function work(make,createTools,bytes){
  const input=JSON.parse(new TextDecoder().decode(bytes));
  const read=s=>Uint8Array.from(atob(s),v=>v.charCodeAt(0));
  const db=await make();
  try{
    const query=createTools(db);
    const files=[];
    async function save(label,params){
      const {extension,rows,bytes,epsg}=await query({op:'export',format:'gml',...params});
      if(extension!=='gml')throw Error('Missing GML');
      const result=await db.readSpatial([{name:label+'.gml',bytes:bytes.slice()}]);
      const data=JSON.parse(result.geojson);
      if(result.crs!=='EPSG:'+epsg||rows!==data.features.length)throw Error('Failed GML round-trip.');
      files.push({name:label+'.gml',rows,epsg,text:new TextDecoder().decode(bytes),reopened:data.features.map(f=>f.id)});
    }
    await db.register('geoda',read(input.car));
    const selectedKeys=input.ids;
    const indicator=await query({op:'indicator',field:'SELECTED',selected:1,unselected:0,selectedKeys});
    await save('November',{op:'exportSelected',selectedKeys,epsg:32616});
    await db.register('geoda',read(input.cca));
    await save('Chicago_community_areas',{});
    await save('Chicago_Illinois',{epsg:3435});
    let refused=false;
    try{await db.importFile('unsupported',[{name:'external.gml',bytes:new TextEncoder().encode('<!DOCTYPE features><features/>')}])}
    catch(e){refused=e.message.includes('standalone GML')}
    if(!refused)throw Error('Expected an external GML declaration to be rejected.');
    return {indicator,files};
  }finally{await db.close()}
}
function verify(files,folder){
  const result=[];
  const areas=JSON.parse(fs.readFileSync('assets/demo/ChicagoCCA.geojson')).features;
  for(const {name,text,epsg,rows:n,reopened}of files){
    const file=path.join(folder,name);
    fs.writeFileSync(file,text);
    const authority=execFileSync('gdalsrsinfo',['-o','epsg',file],{encoding:'utf8'}).trim();
    assert.equal(authority,'EPSG:'+epsg);
    const parsed=JSON.parse(execFileSync('ogr2ogr',['-f','GeoJSON','/vsistdout/',file,'-t_srs','EPSG:'+(epsg===3435?4269:4326)],{maxBuffer:32<<20}));
    const points=epsg===32616;
    const expected=points?selected.map(i=>rows[i]):areas;
    assert.deepEqual(reopened,expected.map(r=>String(r.id)));
    assert.equal(n,points?207:77);assert.equal(parsed.features.length,n);
    let maxError=0,vertices=0;
    for(const [i,f]of parsed.features.entries()){
      const ref=expected[i];
      assert.equal(String(f.properties.geoda_id),String(ref.id));
      const attr=points?'Date':'TOT_POP';
      assert.equal(f.properties[attr],ref.properties[attr]);
      if(!points)assert.equal(f.properties._2010_POP,ref.properties['2010_POP']);
      const coords=f=>f.geometry.coordinates.flat(Infinity);
      const a=coords(f),b=coords(ref);
      assert.equal(a.length,b.length);vertices+=a.length/2;
      for(let j=0;j<a.length;j++)maxError=Math.max(maxError,Math.abs(a[j]-b[j]));
    }
    assert(maxError<2e-6);
    result.push({name,epsg,rows:n,maxError,vertices});
  }
  return result;
}

(async()=>{
  const {datasetFiles}=await import('../../apps/shared/datasetFiles.ts');
  const files=(...a)=>a.map(name=>({name}));
  assert.equal(datasetFiles(files('a.dbf','A.shp','a.prj','a.shx'))[0].name,'A.shp');
  assert.equal(datasetFiles(files('points.shp'),true)[0].name,'points.shp');
  assert.equal(datasetFiles(files('Chicago.geojson'))[0].name,'Chicago.geojson');
  for(const f of [files('a.shp'),files('a.shp','b.dbf'),files('a.shp','a.dbf','a.DBF'),files('a.json','b.csv'),files('a.prj')])
    assert.throws(()=>datasetFiles(f));
  for(const code of [4326,3857,3435,...Array.from({length:120},(_,i)=>i<60?32601+i:32701+i-60)])
    assert.equal(parseCRS(proj4(code)),code);
  assert.equal(parseCRS('+proj=longlat +datum=WGS84 + no_defs.'),4326);
  assert.equal(parseCRS('+proj=utm +zone=16 +ellps=WGS84 +datum=WGS84 +units=m +no_defs'),32616);
  for(const bad of ['+proj=utm +zone=0 +datum=WGS84 +units=m',proj4(3435).replace('300000','984250'),proj4(4326)+' +datum=WGS84',proj4(32616)+' +towgs84=1,2,3'])
    assert.throws(()=>parseCRS(bad));
  const point={type:'Point',coordinates:[0,0]};
  const escaped=gml([{name:'2010 pop'},{name:'2010_pop'}],[['<test>& 汉字','x']],[point],[0,0,0,0],4326);
  assert.match(new TextDecoder().decode(escaped),/<ogr:_2010_pop>&lt;test&gt;&amp; 汉字<\/ogr:_2010_pop><ogr:__2010_pop>x/);
  assert.throws(()=>gml([{name:'a'}],[['\u0001']],[point],[0,0,0,0],4326));
  const payload=Buffer.from(JSON.stringify({car:arrow('Carjackings'),cca:arrow('ChicagoCCA'),ids}));
  arrow('Guerry');
  const {web}=require('./web.mts');
  const report={passed:true,projections:123,months:theme.legend.map(c=>c.count),november:ids.length};
  const native=await work(require('../../apps/sql/native.mts').createEngine,require('../../apps/shared/data-tools.ts').createTools,payload);
  for(const host of ['native','wasm']){
    const result=host==='native'?native:await web(work,payload);
    const index=new Map(result.indicator.keys.map((key,i)=>[key,result.indicator.values[i]]));
    assert.deepEqual(keys.map(k=>index.get(k)),values.map(m=>+(m===11)));
    const folder=fs.mkdtempSync(path.join(out,'data32-'+host+'-'));
    report[host]=verify(result.files,folder);
  }
  const byId=new Map(native.indicator.keys.map((key,i)=>[key,native.indicator.values[i]]));
  send({op:'applydata',edit:{keys,fields:[{field:'SELECTED',values:keys.map(k=>byId.get(k))}]}});
  assert.deepEqual(study({model:'data'}).columns.SELECTED,values.map(m=>+(m===11)));
  fs.writeFileSync(path.join(out,'data32.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report));
})().catch(e=>{console.error(e);process.exitCode=1});
