// Verify Create Grid with an independent file, a project layer and numeric
// input. The two sidecars are reconstructed from the Chicago sample, not a
// copy of the book's .shp. No installed desktop application is required.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {shapes}=require('../../apps/shared/export-shapefile.ts');
const {wkt}=require('../../apps/shared/export-crs.ts');
const {createEngine}=require('../../apps/sql/native.mts');
const {localAnalysis}=require('./local-analysis.cjs');
const out=process.argv[2],raw=name=>fs.readFileSync('assets/demo/'+name+'.geojson');
const area='2e8ee2fdf53ebb140ca3d385ff043dcfcfb952a6ba70cf5f0584d6a186140d9d';
const point='72f462167f4f20745ba596b29a3bee34d66cadd9ede5e2dfb7e1e24f3d74d11a';
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const {send,same,check,write}=localAnalysis(out,'Carjackings',{fixture:point,revision:'GeoDa I §2.3.2'});
assert.equal(sha(raw('ChicagoCCA')),area);
const polygons=JSON.parse(raw('ChicagoCCA')).features.map(f=>f.geometry);
const {shp}=shapes(polygons);
const prj=wkt(4326,true);
const files={'Chicago77.shp':shp,'Chicago77.prj':prj};
for(const [name,bytes] of Object.entries(files))fs.writeFileSync(path.join(out,name),bytes);
const geometry=new File([shp],'Chicago77.shp'),crs=new File([prj],'Chicago77.prj');
const data=()=>JSON.parse(send({op:'save'}).text);
const create=(name,options)=>{
  send({op:'applydata',edit:{name,shape:{kind:'grid',rows:10,columns:5,...options}}});
  const d=data();
  return d.layers[d.active].dataset;
};
async function test(db){
  const {readExtent}=await import('../../apps/shared/grid-extent.ts');
  const {parseGrid}=await import('../../apps/shared/shape-input.ts');
  const ext=await readExtent([geometry,crs]);
  const other=await readExtent([new File([raw('ChicagoCCA')],'areas.geojson')]);
  assert.equal(ext.features,77);assert.equal(ext.epsg,4326);assert(!ext.recomputed);
  const bounds=ext.bounds;
  same(other.bounds,bounds);assert.equal(other.points,ext.points);
  const [west,south,east,north]=bounds;
  const dx=(east-west)/5,dy=(north-south)/10;
  const counts=Array(50).fill(0);
  let outside=0;
  for(const f of JSON.parse(raw('Carjackings')).features){
    const [x,y]=f.geometry.coordinates;
    if(!(x>west&&x<east&&y>south&&y<north)){outside++;continue;}
    counts[Math.floor((north-y)/dy)*5+Math.floor((x-west)/dx)]++;
  }
  const shape=create('Chicago grid',{bounds,epsg:4326});
  assert.equal(shape.epsg,4326);
  same(shape.keys,Array.from({length:50},(_,i)=>String(i+1)));
  for(const [i,cell] of shape.geometries.entries()){
    const r=Math.floor(i/5),c=i%5;
    same(shape.rows[i],[i+1,r+1,c+1]);
    same(cell.Polygons[0][0],[[0,0],[1,0],[1,1],[0,1],[0,0]].map(([x,y])=>[west+(c+x)*dx,north-(r+y)*dy]));
  }
  send({op:'applydata',edit:{keys:shape.keys,field:'SC',values:counts}});
  const {data:replay}=check('Grid77',{data:{model:'data'}});
  same(replay.columns.SC,counts);
  same(create('ASCII',parseGrid('10 5 '+bounds.join(' '))),shape);
  same(create('From open grid',{layer:1}),shape);
  const projections={};
  for(const [epsg,box] of [[3857,[-9780000,5050000,-9750000,5150000]],[32616,[430000,4610000,450000,4650000]]]){
    const projected=create('Grid '+epsg,{epsg,bounds:box});
    assert.equal(projected.epsg,epsg);
    const [l,b,r,t]=box;
    const query=`WITH pts AS (SELECT j,i,ST_Transform(ST_Point(${l} + j*${(r-l)/5}, ${t}-i*${(t-b)/10}),
      'EPSG:${epsg}','EPSG:4326',always_xy:=true) AS p FROM range(6) AS x(j) CROSS JOIN range(11) AS y(i))
      SELECT ST_X(p),ST_Y(p) FROM pts ORDER BY i,j`;
    const {rows}=await db.query(query);
    let max=0;
    for(const [i,{Polygons:p}] of projected.geometries.entries()){
      const at=Math.floor(i/5)*6+i%5;
      for(const [j,index] of [0,1,7,6,0].entries()){
        const want=rows[at+index];
        const point=p[0][0][j];
        max=Math.max(max,...want.map((x,k)=>Math.abs(x-point[k])));
        same(point,want,1e-9);
      }
    }
    projections[epsg]={first:projected.geometries[0].Polygons[0][0][0],max};
  }
  const errors=[];
  const stale=shp.slice();new DataView(stale.buffer).setFloat64(36,-180,true);
  const corrected=await readExtent([new File([stale],'stale.shp')]);
  assert(corrected.recomputed);same(corrected.bounds,bounds);
  assert.equal(corrected.epsg,null);
  for(const [label,items] of [
    ['missing source',[crs]],['two layers',[geometry,geometry]],['wrong sidecar',[geometry,new File([prj],'other.prj')]],
    ['duplicate sidecar',[geometry,crs,crs]],['invalid projection',[geometry,new File(['?'],'Chicago77.prj')]],
    ['truncated',[new File([shp.slice(0,-1)],'short.shp')]],['invalid coordinates',[new File(['{"type":"FeatureCollection","features":[{"type":"Feature","geometry":{"type":"Point","coordinates":[1,null]}}]}'],'bad.geojson')]],
    ['zero extent',[new File(['{"type":"FeatureCollection","features":[{"type":"Feature","geometry":{"type":"Point","coordinates":[1,1]}}]}'],'point.geojson')]]]){
    await assert.rejects(readExtent(items));errors.push(label);
  }
  const snapshot=send({op:'save'}).text;
  for(const [label,settings] of [
    ['invalid CRS',{bounds,epsg:1234}],['too many cells',{bounds,rows:501,columns:500}],
    ['collapsed cells',{bounds:[1,1,1+Number.EPSILON,2]}],['outside projection',{bounds,epsg:32616}],
    ['reversed',{bounds:[east,north,west,south]}],['ambiguous',{layer:0,bounds}]]){
    assert.throws(()=>create('Invalid',settings));
    assert.equal(send({op:'save'}).text,snapshot);errors.push(label);
  }
  const empty=counts.flatMap((c,i)=>c?[]:[String(i+1)]).sort();
  write('grid77',{area,point,files:Object.fromEntries(Object.entries(files).map(([n,b])=>[n,sha(b)])),
    ext,counts,empty,outside,projections,errors});
}
(async()=>{const db=await createEngine();try{await test(db);}finally{await db.close();}})()
  .catch(error=>{console.error(error.stack);process.exitCode=1;});
