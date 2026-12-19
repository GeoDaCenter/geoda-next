// §3.2.3. Restore the example's state-plane point file directly from
// its published X/Y fields. Compare the Rust inverse with all 1,412 known
// longitude/latitude pairs and every Chicago vertex transformed by PROJ.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const {shapefile}=require('../../apps/shared/export-shape17.cjs');
const {readShapeZip}=require('../../apps/shared/archive82.cjs');
const {wkt,parseCRS}=require('../../apps/shared/export-crs17.cjs');
const {localAnalysis}=require('./local-analysis.cjs');
const {createEngine}=require('../../apps/sql/native.cjs');
const {createTools}=require('../../apps/shared/data-tools.cjs');
const out=process.argv[2];
const src=name=>JSON.parse(fs.readFileSync('assets/demo/'+name+'.geojson')).features;
const fixtures={
  Carjackings:'72f462167f4f20745ba596b29a3bee34d66cadd9ede5e2dfb7e1e24f3d74d11a',
  ChicagoCCA:'2e8ee2fdf53ebb140ca3d385ff043dcfcfb952a6ba70cf5f0584d6a186140d9d'
};
const engine=name=>localAnalysis(out,name,{fixture:fixtures[name],revision:'I §3.2.3'});
const points=src('Carjackings'),areas=src('ChicagoCCA');
const xy=f=>[f.properties['X Coo_nate'],f.properties['Y Coo_nate']];
const columns=['geoda_id','ID','Commu_Area','X Coo_nate','Y Coo_nate'].map((name,i)=>({name,numeric:i>0}));
const raw=shapefile(points.map(f=>[String(f.id),f.properties.ID,f.properties.Commu_Area,...xy(f)]),columns,
  points.map(f=>({type:'Point',coordinates:xy(f)})),wkt(3435,true));
// Keep the exercise archive byte-for-byte reproducible across test days.
const zip=execFileSync('python3',['-B','-c',`
import sys,io,zipfile
z=zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read()))
output=io.BytesIO()
with zipfile.ZipFile(output,'w') as out:
    for name in z.namelist():
        value=z.read(name)
        if name.endswith('.dbf'):value=value[:1]+bytes([120,1,1])+value[4:]
        out.writestr(zipfile.ZipInfo(name),value)
sys.stdout.buffer.write(output.getvalue())
`],{input:raw});
fs.writeFileSync(path.join(out,'Cars89.zip'),zip);
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
function shp(engine,parts,name,crs){
  const seq=[parts.shp,parts.dbf,crs?Buffer.from(crs):parts.prj,parts.cpg];
  return engine.send({op:'open',name,format:'shp',sizes:seq.map(b=>b.length),fields:parts.fields},Buffer.concat(seq));
}
function compare(ref,result){
  const coords=g=>{
    const v=g.coordinates.flat(Infinity);
    return Array.from({length:v.length/2},(_,j)=>v.slice(j*2,j*2+2));
  };
  let max=0,vertices=0;
  for(const [i,f] of ref.entries()){
    const expected=coords(f.geometry),actual=coords(result.geometry[i]);
    assert.equal(expected.length,actual.length);
    // Ring orientation may reverse during SHP export.
    for(const [j,[x,y]] of expected.entries()){
      const dist=([lon,lat])=>Math.max(Math.abs(lon-x),Math.abs(lat-y));
      let err=dist(actual[j]);
      if(err>1e-8){
        const best=actual.reduce((d,p)=>Math.min(d,dist(p)),Infinity);
        err=best;
      }
      max=Math.max(max,err);
      vertices++;
    }
  }
  assert(max<1e-8,'projection residual '+max);
  return {vertices,max};
}
async function run(db){
  const {readExtent}=await import('../../apps/shared/Bounds77.mjs');
  const {coordinateError}=await import('../../apps/shared/Shape17.mjs');
  const cars=engine('Carjackings'),cca=engine('ChicagoCCA');
  const parts=await readShapeZip(zip);
  const extent=await readExtent([new File([zip],'Cars89.zip')]);
  assert.equal(extent.epsg,3435);
  assert.equal(extent.features,1412);
  assert.deepEqual(extent.bounds,[1099640,1816728,1203211,1950354]);
  assert.equal(coordinateError(...xy(points[0]),3435),'');
  assert.match(coordinateError(...points[0].geometry.coordinates,3435),/US survey feet/);
  const prj=wkt(3435,true),foot=prj.replace('US survey foot','Foot_US');
  for(const crs of [prj,wkt(3435),foot,'EPSG:3435']){
    assert.equal(parseCRS(crs),3435);
    const {scene}=shp(cars,parts,'Cars89',crs);
    assert.equal(scene.project.layers[0].epsg,3435);
    assert.deepEqual(scene.keys,points.map(f=>String(f.id)));
  }
  const negative=[];
  for(const [name,from,to] of [
    ['unit','US survey foot','Foot'],['conversion','0.304800609601219','0.3048'],
    ['offset','984250.0','300000.0'],['datum','D_North_American_1983','D_WGS_1984'],
    ['scale','0.999975','0.9996'],['meridian','-88.3333333333333','-87.0'],
    ['origin','36.6666666666667','0.0'],['flattening','298.257222101','298.257223563']
  ]){
    const wrong=prj.replace(from,to);assert.notEqual(wrong,prj);
    assert.throws(()=>parseCRS(wrong),/Unrecognized/);
    assert.throws(()=>shp(cars,parts,'Cars89',wrong),/Illinois East/);
    negative.push(name);
  }
  const source={model:'data',geometry:true};
  const {data,centers}=cars.check('CarsRound89',{data:source,centers:{model:'geometry',method:'mean',options:{epsg:3435}}});
  const pointsError=compare(points,data);
  const ftMax=centers.points.reduce((m,p,i)=>Math.max(m,...p.map((x,j)=>Math.abs(x-xy(points[i])[j]))),0);
  assert(ftMax<.002);
  await db.register('geoda',cca.arrow());
  const api=createTools(db);
  const shape=await api({op:'export',format:'shp',epsg:3435});
  const areaParts=await readShapeZip(shape.bytes);
  const {scene}=shp(cca,areaParts,'community_areas_proj');
  assert.equal(scene.project.layers[0].epsg,3435);
  assert.deepEqual(scene.keys,areas.map(f=>String(f.id)));
  const round=cca.check('AreasRound89',{data:source,centers:{model:'geometry',method:'centroid',options:{epsg:3435}}});
  const areasError=compare(areas,round.data);
  for(const field of ['area_num_1','districtno','TOT_POP','2000_POP','2010_POP']){
    assert.deepEqual(round.data.columns[field],areas.map(f=>f.properties[field]));
  }
  const means=centers.points[0],centroid=round.centers.points[0];
  const report={passed:true,fixtures,sha:sha(zip),extent,pointsError,areasError,ftMax,means,centroid,
    fields:round.data.fields.length,negative,comparisons:cars.metrics().comparisons+cca.metrics().comparisons};
  fs.writeFileSync(path.join(out,'state89.json'),JSON.stringify(report,null,2)+'\n');
  console.log('PASS Illinois East',report);
}
(async()=>{const db=await createEngine();try{await run(db);}finally{await db.close();}})()
  .catch(e=>{console.error(e);process.exitCode=1});
