// Vol I §2.3.1. Two XY representations from the same Chicago sample.
// Use the published attributes as control points, not the exported file.
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {createHash}=require('node:crypto');
const {preparePointRows}=require('./shape-tools.cjs');
const {localAnalysis}=require('./local-analysis.cjs');
const {createEngine}=require('../../apps/sql/native.mts');
const {createTools}=require('../../apps/shared/data-tools.ts');
const out=process.argv[2];
const fixture='72f462167f4f20745ba596b29a3bee34d66cadd9ede5e2dfb7e1e24f3d74d11a';
const engine=localAnalysis(out,'Carjackings',{fixture,revision:'I §2.3.1 · §3.2–3.3'});
const {rows,send,open,check,same,arrow}=engine;
const source=JSON.parse(fs.readFileSync('assets/demo/Carjackings.geojson')).features;
const csv=Buffer.from(preparePointRows(source));
fs.writeFileSync(path.join(out,'Chicago97.csv'),csv);
const table=send({op:'open',format:'csv',name:'Chicago97',sizes:[csv.length,0,0,0],
  options:{delimiter:',',id:'ID'}},csv);
assert.equal(table.scene.project.layers[0].epsg,0);
const select=slots=>send({op:'brush',brush:{owner:97,phase:'select',mode:'replace',base:engine.rev,slots}});
const axes={degrees:['Longitude','Latitude',4326],feet:['X Coo_nate','Y Coo_nate',3435]};
const summary={fixture,sha:createHash('sha256').update(csv).digest('hex'),negative:[]};
const create=(name,[x,y,epsg])=>send({op:'applydata',edit:{name,shape:{kind:'points',x,y,epsg}}});
const recipe=epsg=>({model:'geometry',method:'mean',options:{epsg,precise:true}});
async function test(db){
  await db.register('geoda',arrow());
  const api=createTools(db);
  for(const [x,y] of [['ID','ID'],['Unknown','Latitude'],['Date','Longitude']]){
    await assert.rejects(api({op:'pointPreview',x,y}),/numeric coordinate/);
    summary.negative.push(x);
  }
  for(const [name,fields,pattern] of [
    ['same field',['Longitude','Longitude',4326],/distinct/],
    ['bad degree',[...axes.feet.slice(0,2),4326],/range/],
    ['bad foot',[...axes.degrees.slice(0,2),3435],/Illinois East/],
    ['reversed XY',[axes.feet[1],axes.feet[0],3435],/Illinois East/]
  ]){
    const prior=send({op:'save'}).text;
    assert.throws(()=>create('Rejected',fields),pattern);
    assert.equal(send({op:'save'}).text,prior);
    summary.negative.push(name);
  }
  const slots=[0,78,1411],selected=slots.map(i=>String(source[i].id));
  assert.equal(select(slots).selectedCount,slots.length);
  for(const [name,fields] of Object.entries(axes)){
    const [x,y,epsg]=fields;
    const expected=rows.map(row=>[row[x],row[y]]);
    const bounds=[...['min','max'].flatMap(op=>[x,y].map(axis=>Math[op](...rows.map(row=>row[axis]))))];
    const preview=await api({op:'pointPreview',x,y});
    same(preview.bounds,bounds);assert.equal(preview.total,1412);assert.equal(preview.count,1412);
    same(preview.sample,[...source].sort((a,b)=>String(a.id).localeCompare(String(b.id)))
      .map(f=>[f.properties[x],f.properties[y]]));
    const staged=create(name,fields);
    assert.equal(staged.selectedCount,slots.length);
    const saved=send({op:'save'}).text;
    const reopened=open(Buffer.from(saved),'project');
    const restored=JSON.parse(send({op:'save'}).text);
    assert.deepEqual(restored,JSON.parse(saved));
    assert.equal(reopened.selectedCount,slots.length);
    const current=reopened.scene.project.layers.find(l=>l.active);
    const layer=restored.layers[restored.active];
    assert.equal(current.epsg,epsg);
    assert.deepEqual(layer.selected,selected);
    const {control,points}=check('Projected97-'+name,{control:recipe(epsg),points:recipe(4326)});
    same(control.keys,source.map(f=>String(f.id)));
    const max=(got,want)=>Math.max(...got.flatMap((p,i)=>p.map((v,j)=>Math.abs(v-want[i][j]))));
    const delta=max(control.points,expected),geographic=max(points.points,source.map(f=>f.geometry.coordinates));
    assert(delta<1e-7&&geographic<1e-9,'control error '+delta+' / '+geographic);
    summary[name]={fields,epsg:layer.dataset.epsg,selected:layer.selected,count:control.points.length,bounds,delta,geographic,
      layers:reopened.scene.project.layers.map(l=>l.epsg)};
  }
  send({op:'applydata',edit:{name:'grid',shape:{kind:'grid',rows:10,columns:5,layer:2,epsg:3435}}});
  const {cells}=check('Grid97',{cells:{...recipe(3435),method:'centroid'}});
  const [x,y,r,t]=summary.feet.bounds;
  const width=(r-x)/5,height=(t-y)/10;
  assert.equal(cells.points.length,50);
  const error=Math.max(...cells.points.flatMap(([a,b],i)=>[
    Math.abs(a-x-width*(i%5+.5)),Math.abs(b-t+height*(Math.floor(i/5)+.5))]));
  assert(error<1e-7,'grid '+error);
  summary.grid={width,height,error,cells:cells.points.length};
  engine.write('points97',summary);
}
(async()=>{const db=await createEngine();try{await test(db);}finally{await db.close();}})()
  .catch(e=>{console.error(e);process.exitCode=1;});
