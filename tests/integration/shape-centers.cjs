// Verify all 40 numeric cells transcribed from Fig. 3.6, then export and
// re-open both point variants and the derived Thiessen polygon layer.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {localAnalysis}=require('./local-analysis.cjs');
const {readShapeZip}=require('../../apps/shared/archive.ts');
const ref=require('../reference/shape-centers-figure.json');
const out=process.argv[2];
const fixtures={
  Carjackings:'72f462167f4f20745ba596b29a3bee34d66cadd9ede5e2dfb7e1e24f3d74d11a',
  ChicagoCCA:'2e8ee2fdf53ebb140ca3d385ff043dcfcfb952a6ba70cf5f0584d6a186140d9d'
};
const source=name=>JSON.parse(fs.readFileSync('assets/demo/'+name+'.geojson')).features;
function engine(name){
  return localAnalysis(out,name,{fixture:fixtures[name],revision:'I §3.3.1.1'});
}
const areas=source('ChicagoCCA');
const geometry=method=>({model:'geometry',method,options:{epsg:3435,precise:true}});
const page=(start,limit)=>({model:'geometry',method:'attributes',options:{start,limit}});
const data={model:'data',geometry:true};
async function main(){
  const {createShapefile}=await import('../../apps/shared/shapefile.ts');
  const base=engine('ChicagoCCA');
  const {mean,centroid}=base.check('ShapeCenters93',{mean:geometry('mean'),centroid:geometry('centroid'),rows:page(0,77)});
  const coordinates=areas.map((f,i)=>[+f.id,f.properties.community,...mean.points[i],...centroid.points[i]]);
  const figure=coordinates.slice(0,10).map(([id,name,...v])=>[id,name,...v.map(x=>+x.toFixed(6))]);
  assert.deepEqual(figure,ref.rows);
  const files={},negative=[];
  async function write(e,obs){
    const name=obs.method;
    const file=await createShapefile(obs,e.run,name+'.shp');
    assert.equal(file.name,name);
    const {fields,...parts}=await readShapeZip(file.bytes);
    const seq=['shp','dbf','prj','cpg'].map(k=>parts[k]);
    const loaded=e.send({op:'open',name,format:'shp',sizes:seq.map(b=>b.length),fields},Buffer.concat(seq));
    assert.deepEqual(loaded.scene.keys,obs.keys);
    assert.equal(loaded.scene.project.layers[0].epsg,3435);
    const {replay,rows}=e.check('Replay93-'+name,{replay:data,rows:page(0,77)});
    assert.deepEqual(rows.fields,obs.columns);
    const key=rows.fields.indexOf('community'),pop=rows.fields.indexOf('TOT_POP');
    assert.deepEqual(rows.rows.map(r=>[r[key],r[pop]]),areas.map(f=>[f.properties.community,f.properties.TOT_POP]));
    const cells=name==='thiessen';
    assert(replay.geometry.every(g=>cells?g.type.endsWith('Polygon'):g.type==='Point'));
    files[name]={fields:rows.fields.length,count:obs.keys.length,epsg:replay.epsg,kind:cells?'Polygon':'Point'};
  }
  for(const [label,fn,pattern] of [
    ['empty name',()=>createShapefile(mean,base.run,'.zip'),/file name/],
    ['path',()=>createShapefile(mean,base.run,'../file'),/file name/],
    ['stale key',()=>createShapefile(mean,s=>({...base.run(s),keys:['stale']}),'mean'),/source changed/],
    ['truncated',()=>createShapefile({...mean,points:mean.points.slice(1)},base.run,'missing'),/complete/],
    ['too many fields',()=>createShapefile({...mean,columns:Array(512).fill('x')},base.run,'wide'),/511/]
  ]){
    await assert.rejects(fn,pattern);negative.push(label);
  }
  for(const [start,n] of [[77,1],[0,0],[0,1025],[0,283]]){
    assert.throws(()=>base.run(page(start,n)),/page/);
    negative.push('page '+start+','+n);
  }
  await write(base,centroid);
  const point=engine('ChicagoCCA');
  await write(point,mean);
  const {thiessen}=point.check('CentersThiessen93',{thiessen:geometry('thiessen')});
  assert.equal(thiessen.duplicates.filter(Boolean).length,0);
  function area(r){
    assert.deepEqual(r[0],r.at(-1));
    let value=0;
    for(let i=1;i<r.length;i++)value+=r[i-1][0]*r[i][1]-r[i-1][1]*r[i][0];
    return Math.abs(value)/2;
  }
  const cells=thiessen.rings.map(area);
  assert.equal(cells.length,77);assert(cells.every(v=>v>0));
  await write(point,thiessen);
  const cars=engine('Carjackings');
  const {events}=cars.check('CarsVoronoi93',{events:geometry('thiessen'),rows:page(1024,1024)});
  const seen=new Map(),duplicate=[];
  for(const [i,f] of source('Carjackings').entries()){
    const key=['X Coo_nate','Y Coo_nate'].map(c=>f.properties[c]).join(',');
    if(!seen.has(key)){seen.set(key,i);assert.equal(events.duplicates[i],null);continue;}
    const first=seen.get(key);
    assert.equal(events.duplicates[i],first+1);
    assert.deepEqual(events.rings[i],events.rings[first]);
    duplicate.push([String(f.id),first+1]);
  }
  const comparisons=[base,point,cars].reduce((s,e)=>s+e.metrics().comparisons,0);
  const report={passed:true,files,negative,comparisons,coordinates,cells,duplicate};
  fs.writeFileSync(path.join(out,'centers93.json'),JSON.stringify(report,null,2)+'\n');
  console.log('PASS Fig 3.6',figure.length*4,'coordinates,',comparisons,'native/Wasm comparisons,',
    cells.length,'Thiessen cells,',duplicate.length,'duplicate incidents');
}
main().catch(e=>{console.error(e);process.exitCode=1});
