// GeoDa I 19.2–19.5. No GUI. Run after building both Wasm and examples/study.
const assert=require('node:assert/strict');
const {localAnalysis}=require('./local-analysis.cjs');
const legacy=require('../reference/lisa29-legacy.json');
const study=localAnalysis(process.argv[2],'ChicagoSDOH',legacy);
const {rows,run,open,send,check,same,write}=study;
assert.equal(rows.length,791);
send({op:'weights22',edit:{action:'create',kind:'queen',name:'Chi_SDOH_q',id:'OBJECTID'}});
const test=(kind,fields,options={})=>({model:'weights22',options:{name:'Chi_SDOH_q',action:'lisa',params:{kind,fields,permutations:99999,seed:123456789,ranges:6,alpha:.05,...options}}});
const bin=at=>({k:5,at});
const qt=(fields,at,noColocation=true)=>test(fields.length===1?'quantileLocal':'quantileMulti',fields,{quantiles:at.map(bin),noColocation});
const recipe={
  hisp:test('joinLocal',['Hisp']),blk:test('joinLocal',['Blk']),
  hispBlk:test('joinBi',['Hisp','Blk']),blkHisp:test('joinBi',['Blk','Hisp']),
  blkCar:test('joinCo',['Blk','CAR']),
  top:qt(['ChldPvt14'],[5]), lowHigh:qt(['ChldPvt14','ChldPvt14'],[1,5]),
  highLow:qt(['ChldPvt14','ChldPvt14'],[5,1]),
  mixed:qt(['ChldPvt14','EP_CROWD','EP_UNINSUR'],[5,5,5],false),
};
// Figure 18.3 uses projected six-nearest neighbors, Figure 19.6 Queen.
recipe.poverty=test('lisa26',['ChldPvt14'],{knn:{k:6,metric:'euclidean',epsg:3435}});
recipe.poverty.options.name='';
const results=check('lisa29',recipe);
const report={n:rows.length,seed:123456789,permutations:99999,ranges:6,book:{}};
const expected={
  hisp:[659,29,35,28,27,13],blk:[564,39,81,97,9,1],
  hispBlk:[779,11,1,0,0,0],blkHisp:[784,5,1,0,0,1],
  blkCar:[701,33,29,17,8,3],top:[713,13,31,18,13,3],
  lowHigh:[790,1,0,0,0,0],highLow:[791,0,0,0,0,0],mixed:[783,2,3,3,0,0]
};
for(const [name,r] of Object.entries(results)){
  if(name==='poverty')continue;
  const counts=[0,0,0,0,0,0];
  for(const [i,p] of r.p.entries()){
    assert.equal(p===null,r.local[i]===0);
    counts[p===null?0:[.05,.01,.001,.0001,.00001].filter(a=>p<=a).length]++;
  }
  assert.deepEqual(counts,expected[name],name);
  report.book[name]={sites:r.sites,counts,tested:r.inference.tested};
  if(name in legacy.cases){
    const ref=legacy.cases[name],spec=structuredClone(recipe[name]);
    spec.options.params.permutations=legacy.permutations;
    const sample=run(spec);
    same(sample.local,ref.local,0);
    same(sample.p,ref.p,0);
  }
}
const {blkCar,blkHisp,mixed,top,lowHigh,highLow}=results;
assert.equal(blkCar.sites,167);
assert.equal(rows.filter(r=>!r.Blk&&!r.CAR).length,254);
assert.equal(rows.filter(r=>r.Blk!==r.CAR).length,370);
const selected=(r,a=.05)=>Array.from(rows.keys()).filter(i=>r.p[i]!=null&&r.p[i]<=a);
assert.equal(selected(blkCar).length,90);
assert.equal(selected(blkCar,.01).length,57);
assert.equal(selected(mixed).length,8);
assert.equal(selected(lowHigh).length,1);
assert.equal(selected(highLow).length,0);
assert.deepEqual(mixed.breaks.map(b=>b.count),[158,158,157]);
assert.equal(top.sites,158);
const hh=selected(results.poverty,.01).filter(i=>results.poverty.quadrant[i]===1);
assert.equal(hh.length,101);
assert.deepEqual(hh,legacy.figure19_6.hh);
assert.deepEqual(top.p,legacy.figure19_6.top);
const overlap=a=>hh.filter(i=>top.p[i]!=null&&top.p[i]<=a).length;
const observed=overlap(.05),strict=overlap(.01),highest=overlap(.00001);
// The published 61 differs from the measured C++ overlap. Keep this
// disagreement visible, alongside the exact row-by-row parity checks above.
assert.deepEqual([observed,strict,highest],[69,62,3]);
report.figure19_6={reported:61,observed,strict,highest,matched:observed===61,reference:'GeoDa C++'};
const slots=selected(blkHisp,.00001);
assert.equal(slots.length,1);
const neighbor=run({model:'weights22',options:{name:'Chi_SDOH_q',action:'lisaSelect',params:{cores:slots}}});
assert(rows[slots[0]].Blk&&neighbor.neighbors.every(i=>rows[i].Hisp));
assert.equal(neighbor.neighbors.length,blkHisp.local[slots[0]]);
const chosen=neighbor.both;
assert.equal(send({op:'brush',brush:{owner:29,phase:'select',mode:'replace',slots:chosen,base:study.rev}}).selectedCount,chosen.length);
const project=send({op:'save'}).text;
assert.equal(open(Buffer.from(project),'project').selectedCount,chosen.length);
const fields=mixed.extra.map(({field,values})=>({field,values}));
fields.push({field:'JC',values:mixed.local},{field:'PP_VAL',values:mixed.p});
const saved=send({op:'applydata',edit:{keys:JSON.parse(project).layers[0].dataset.keys,fields}});
assert.equal(saved.selectedCount,chosen.length);
assert.equal(saved.scene.project.activeWeights,'Chi_SDOH_q');
const columns=run({model:'data'}).columns;
for(const {field,values} of fields)same(columns[field],values);
for(const invalid of [test('joinLocal',['ChldPvt14']),test('joinBi',['Blk','CAR']),
  test('joinCo',['Blk','Hisp']),test('joinBi',['Hisp','Hisp']),qt(['ChldPvt14'],[0]),
  qt(['ChldPvt14','EP_CROWD','EP_UNINSUR'],[1,1,1]),qt(['ChldPvt14','ChldPvt14'],[5,5])])assert.throws(()=>run(invalid));
write('lisa29',{...report,selected:chosen.length,outlier:rows[slots[0]].geoid10,neighbors:neighbor.neighbors.length});
