// Vol I Figure 2.3 through 2.7. Exercise the real Shapefile writer,
// both ZIP encodings, the Wasm open request and native project round-trip.
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {shapefile}=require('../../apps/shared/export-shape17.ts');
const {readShapeZip}=require('../../apps/shared/archive82.ts');
const {wkt}=require('../../apps/shared/export-crs17.ts');
const {localAnalysis}=require('./local-analysis.cjs');
const sha=b=>createHash('sha256').update(b).digest('hex');
const out=process.argv[2];
const fixtures={
  ChicagoCCA:['Chicago82','2e8ee2fdf53ebb140ca3d385ff043dcfcfb952a6ba70cf5f0584d6a186140d9d',['area_num_1','community','districtno','TOT_POP','2000_POP','2010_POP']],
  Carjackings:['Cars82','72f462167f4f20745ba596b29a3bee34d66cadd9ede5e2dfb7e1e24f3d74d11a',['ID','Case _mber','IUCR','Beat','FBI Code']]
};
// Keep the published DBF date fixed. Exercise both ordinary stored ZIPs
// and a nested, deflated download without relying on a platform extractor.
function packageData(bytes,variant){
  return execFileSync('python3',['-B','-c',`
import sys,io,zipfile
variant=sys.argv[1]
z=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()))
dest=io.BytesIO()
with zipfile.ZipFile(dest,'w') as target:
    data={k:z.read(k) for k in z.namelist()}
    d=data['features.dbf']
    data['features.dbf']=d[:1]+bytes([120,1,1])+d[4:]
    if variant=='traversal':data['../file.txt']=b'bad'
    if variant=='multiple':data['two.shp']=data['features.shp']
    if variant=='duplicate':data['Features.DBF']=data['features.dbf']
    if variant=='mismatch':data['renamed.dbf']=data.pop('features.dbf')
    if variant=='plain':
        del data['fields.json']
        del data['features.shx']
    if variant=='missing':del data['features.dbf']
    if variant=='index':data['features.shx']=data['features.shx'][:-2]
    if variant=='metadata':data['features.prj']=b'X'*65537
    for k,v in data.items():
        name=('course/'+k) if variant=='deflated' else k
        target.writestr(zipfile.ZipInfo(name),v,compress_type=8 if variant=='deflated' else 0)
sys.stdout.buffer.write(dest.getvalue())
`,variant],{input:bytes,maxBuffer:5e6});
}
async function main(){
  const {datasetFiles}=await import('../../apps/shared/datasetFiles.ts');
  const report={passed:true,layers:{},rejected:[]};
  for(const [name,[base,fixture,names]] of Object.entries(fixtures)){
    const {send,check,metrics}=localAnalysis(out,name,{fixture,revision:'I §2.2.1'});
    const features=JSON.parse(fs.readFileSync('assets/demo/'+name+'.geojson')).features;
    const rows=features.map(f=>[String(f.id),...names.map(k=>f.properties[k])]);
    const columns=['geoda_id',...names].map((name,j)=>({name,numeric:typeof rows[0][j]==='number'}));
    const raw=shapefile(rows,columns,features.map(f=>f.geometry),wkt(4326,true));
    const zip=packageData(raw,name==='ChicagoCCA'?'stored':'deflated');
    fs.writeFileSync(path.join(out,base+'.zip'),zip);
    const drop=[new File([zip],base+'.zip')];
    assert.deepEqual(datasetFiles(drop),drop);
    const {fields,...parts}=await readShapeZip(zip);
    const seq=['shp','dbf','prj','cpg'].map(k=>parts[k]);
    const open=map=>send({op:'open',name:base,format:'shp',sizes:seq.map(a=>a.length),fields:map},Buffer.concat(seq));
    const data=open(fields);
    assert.deepEqual(data.scene.keys,rows.map(row=>row[0]));
    const {study}=check(base+'-replay',{study:{model:'data',geometry:true}});
    assert.deepEqual(study.keys,data.scene.keys);
    assert.deepEqual(Object.keys(study.columns).sort(),columns.filter(k=>k.numeric).map(k=>k.name).sort());
    for(const k of Object.keys(study.columns))assert.deepEqual(study.columns[k],features.map(f=>f.properties[k]));
    function points(geometry){
      const coords=geometry.coordinates.flat(Infinity);
      return Array.from({length:coords.length/2},(_,i)=>coords.slice(2*i,2*i+2).join(',')).sort();
    }
    let vertices=0;
    study.geometry.forEach((g,i)=>{
      const p=points(features[i].geometry);
      assert.deepEqual(points(g),p);
      vertices+=p.length;
    });
    report.layers[name]={fixture,zip:sha(zip),count:features.length,vertices,keys:study.keys,
      columns:study.columns,...metrics()};
    if(name==='Carjackings'){
      const reject=async(label,fn)=>{
        let rejected=false;
        try{await fn()}catch{rejected=true}
        assert(rejected,label);report.rejected.push(label);
      };
      for(const type of ['multiple','duplicate','missing','mismatch','traversal','index','metadata'])
      {
        const bad=packageData(raw,type);
        await reject(type,()=>readShapeZip(bad));
      }
      await reject('truncated',()=>readShapeZip(zip.subarray(0,-2)));
      const broken=Buffer.from(zip);
      broken[60]^=1;
      await reject('checksum',()=>readShapeZip(broken));
      await reject('mixed drop',()=>datasetFiles([...drop,new File([''],'a.csv')]));
      const missing={...fields};delete missing.ID;
      await reject('missing field',()=>open(missing));
      await reject('duplicate mapping',()=>open({...fields,ID:'Beat'}));
      await reject('bad key',()=>open({...fields,geoda_id:'ID2'}));
      const plain=await readShapeZip(packageData(raw,'plain'));
      assert(!plain.fields&&plain.shp.length===parts.shp.length);
      assert.deepEqual(open(undefined).scene.keys.slice(0,2),['row:1','row:2']);
    }
  }
  fs.writeFileSync(path.join(out,'shape82.json'),JSON.stringify(report)+'\n');
  console.log('PASS ZIP Shapefile',Object.values(report.layers).map(l=>[l.count,l.vertices,l.comparisons]),report.rejected.length);
}
main().catch(e=>{console.error(e);process.exitCode=1});
