// I §13.2.3: fixed-seed exercise using the real community incomes.
// Figures 13.2, 13.5 and 13.6 specify a distribution and SAR coefficient,
// but no seed or neighbor rule. spatial_grid.py documents those additional choices.
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const assert=require('node:assert/strict');
const {localAnalysis}=require('./local-analysis.cjs');
const {shuffled}=require('../../apps/shared/calculator-operations.ts');
const output=process.argv[2];
const legacy=require('../reference/moran23-legacy.json');
const chicago=localAnalysis(output,'ChicagoCCA',legacy);
const keys=chicago.rows.map(r=>String(r.area_num_1));
const income=chicago.rows.map(r=>r.INCPERCAP);
const {values}=shuffled({keys,sourceKeys:keys,values:income},{op:'shuffle',mode:'univariate',fixedShuffle:true,shuffleSeed:'123456789'});
assert.deepEqual(values.slice().sort(),income.slice().sort());
chicago.send({op:'applydata',edit:{keys,fields:[{field:'R_INCOME',values}]}});
const project=Buffer.from(chicago.send({op:'save'}).text);
chicago.open(project,'project');
function maps(x,style){return {model:'statmap',method:'compare',x,options:{style}};}
function moran(field,name=''){
  return {model:'weights22',options:{action:'moran',name,params:{fields:[field],kind:'moran',analytical:true}}};
}
function compact(r){
  const counts=r.cells.flat().map(v=>v.length);
  return {data:[r.left.classes,r.right.classes],counts};
}
const {compare,observed,reassigned}=chicago.check('shuffle39',{
  compare:maps(['INCPERCAP','R_INCOME'],'octiles'),observed:moran('INCPERCAP'),reassigned:moran('R_INCOME'),
});
assert.equal(compare.left.legend.length,8);
assert.deepEqual(compare.left.legend,compare.right.legend);
assert(Math.abs(observed.i-legacy.cases.queen.i)<1e-12);
assert(Math.abs(reassigned.i)<.25);
chicago.write('shuffle39',{fixture:legacy.fixture,values,observed:observed.i,random:reassigned.i,compare:compact(compare)});
const fixture=createHash('sha256').update(fs.readFileSync('assets/demo/SpatialGrid.geojson')).digest('hex');
const grid=localAnalysis(output,'SpatialGrid',{fixture});
const recipes={grid:maps(['POSITIVE','NEGATIVE'],'sextiles')};
for(const field of ['IID','POSITIVE','NEGATIVE'])recipes[field]=moran(field,'@rook');
const data=grid.check('grid39',recipes);
const scores=Object.fromEntries(['IID','POSITIVE','NEGATIVE'].map(k=>[k,data[k].i]));
assert(scores.POSITIVE>.4&&scores.NEGATIVE<-.4&&Math.abs(scores.IID)<.3);
grid.write('grid39',{fixture,scores,grid:compact(data.grid)});
