// Build the chapter 5–7 projects from the shipped inputs, never from an
// earlier release folder. Reopen the DuckDB files with the public reader.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {join} = require('node:path');
const {localAnalysis} = require('./local-analysis.cjs');
const {project} = require('../../apps/desktop/project.cjs');
const {viewState} = require('../../apps/shared/view-state.cjs');

const inputs = {
  Ceara: {count:184, fixture:'d22fafa06bcae23a08272cb20a2d5a06d75f6b86b54b05f78323757205a2ec6c'},
  Oaxaca: {count:570, fixture:'67d112a1178f072cc4309b869ce1336fec7f86def2acc62037d13b9d60fe2254'},
};
const left = {x:8,y:8,width:616,height:580};
const right = {x:633,y:8,width:606,height:580};
const large = {x:12,y:8,width:920,height:650};
const histogram = {displayDigits:3,axisDigits:1,status:true,showAxes:true,binColumns:true,
  multicolor:true,intervals:7};
const recipes = [
  ['Ceara-Cartogram', [
    viewState('cartogram',['housing','housing'],{style:'box15',k:5,cartIterations:200,linkedMap:true},large),
  ]],
  ['Ceara-Rates', [
    viewState('eb',['acu_zik_3q','pop_zikv'],{classification:'geoquantile',scale:1,classes:6,referenceRate:'rate'},left),
  ]],
  ['Oaxaca-Histogram', [
    viewState('HISTOGRAM',['ppov_20'],{...histogram,method:'histogram',showStats:true},large),
  ]],
  ['Oaxaca-Linked', [
    viewState('mapView',['ALTID'],{style:'sextiles'},left),
    viewState('HISTOGRAM',['CATMAX20'],{...histogram,method:'unique',showStats:false},right),
  ], row=>[1,2].includes(row.CATMAX20),99],
  ['Oaxaca-Averages', [
    viewState('mapView',['pfood_20'],{style:'box15'},left),
    viewState('averages',['pfood_20'],{meanGroups:['selected','unselected'],fixed:true,axisDigits:2},right),
  ], row=>row.Region===8,121],
  ['Oaxaca-Correlations', [
    viewState('matrix',['ppov_20','pfood_20','c_ptot12','ALTID'],
      {standard:true,linear:true,slopes:true,multicolor:true,intervals:23},large),
  ]],
];

async function create(out){
  fs.mkdirSync(out,{recursive:true});
  for(const [name,views,select=()=>false,count=0] of recipes){
    const sample=name.split('-')[0];
    const work=fs.mkdtempSync(join(out,'chapter-'));
    const api=localAnalysis(work,sample,inputs[sample]);
    assert.equal(api.rows.length,inputs[sample].count);
    for(const view of views){
      assert(view,name);
      for(const field of view.fields)assert(Object.hasOwn(api.rows[0],field),field);
    }
    const keys=api.rows.filter(select).map(row=>String(row.ID));
    assert.equal(keys.length,count,name);
    if(count)api.send({op:'rows',base:api.rev,mode:'replace',keys});
    const source=join(work,'source.gdan'),target=join(out,name+'.gda'),reopen=join(work,'opened.gdan');
    fs.writeFileSync(source,api.send({op:'save'}).text);
    await project({source,target,save:true,views});
    const decoded=await project({source:target,target:reopen});
    assert.deepEqual(decoded,views);
    api.open(fs.readFileSync(reopen),'project');
    assert.deepEqual(api.run({model:'workspace'}).selectedKeys.sort(),keys.sort());
    console.log('PASS',name,views.map(v=>v.kind),count);
  }
}

create(process.argv[2]);
