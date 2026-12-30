// GeoDa II §2.5. Save PCA scores, reload the project natively and share Queen weights.
const assert=require('node:assert/strict');
const {localAnalysis}=require('./local-analysis.cjs');
const {x}=require('./italy-banks.cjs');
const source='https://lanselin.github.io/introbook_vol2/spatializing-principal-components.html';
const fixture='77c871de2c8d790cc02b96f516694b1fa76a8bc8f188fc70f637d8b460f8a168';
const engine=localAnalysis(process.argv[2],'ItalyBanks',{fixture});
const {rows,run,send,check,write}=engine;
assert.equal(rows.length,261);
const options={solver:'SVD',transform:'z'};
const pca={model:'cluster_tool',method:'pca',x,options};
const components=['PC1','PC2'];
send({op:'applydata',edit:{components,x,options}});
// Hold the solver fixed when checking the sign reversal against saved map cuts.
const mirror={...options,reverseComponent:2};
for(const reverseComponent of [0,-1,11,1.5,'2'])assert.throws(()=>run({...pca,options:{...mirror,reverseComponent}}),/principal component/);
send({op:'applydata',edit:{components:['PC1e','PC2e'],x,options:mirror}});
const boxes=[];
for(const [field,index] of [['PC2',5],['PC2e',0]]){
  const spec={field,k:6,method:'box15'};
  const {theme}=send({op:'theme',x:'PC1',y:'PC2',...spec}).scene;
  const picked=send({op:'legend',base:engine.rev,...spec,index});
  const keys=[];
  for(let start=0;start<261;start+=100){
    const page=send({op:'page',start,limit:100,sort:0,desc:true,request:start+1});
    keys.push(...page.items.filter(item=>item.selected).map(item=>item.key));
  }
  keys.sort();
  assert.deepEqual(keys,['224','385']);
  assert.deepEqual(picked.legendCounts,Array.from({length:6},(_,i)=>i===index?2:0));
  assert.equal(picked.bins.reduce((a,b)=>a+b,0),2);
  boxes.push({field,index,keys,cuts:theme.breaks});
}
const name='italy_q';
send({op:'weights22',edit:{action:'create',name,id:'idd',kind:'distance',params:{method:'queen',fields:['COORD_X','COORD_Y']}}});
const params={seed:123456789,ranges:6,permutations:99999,alpha:.01};
const lisa=(kind,...fields)=>({model:'weights22',options:{name,action:'lisa',params:{...params,kind,fields}}});
const eigen={...pca,options:{...mirror,solver:'Eigen'}};
const recipe={pca,mirrored:{...pca,options:mirror},eigen,pc:lisa('gearyLocal','PC1'),multi:lisa('gearyMulti','CAPRAT13','INTR_13','EQLN_13')};
const fit=check('component32',recipe);
const slots=(r,c)=>rows.map((row,i)=>i).filter(i=>r.p[i]<=params.alpha&&(!c||r.quadrant[i]===c));
const count=(r,n)=>[rows.length-slots(r).length,...Array.from({length:n},(_,i)=>slots(r,i+1).length)];
const {pc,multi}=fit;
// Compare all 261 keyed rows with a separate build of GeoDa's C++ coordinator.
const reference=require('../reference/geary143-legacy.json');
assert.equal(reference.fixture,fixture);
assert.deepEqual(reference.keys,rows.map(row=>String(row.idd)));
for(const [kind,actual] of Object.entries({pc,multi})){
  const expected=reference.cases[kind];
  for(const field of ['local','p','quadrant']){
    assert.equal(actual[field].length,rows.length);
    actual[field].forEach((v,i)=>{
      const gap=Math.abs(v-expected[field][i]);
      assert(gap<=(field==='local'?1e-11:0),kind+' '+field+' bank '+reference.keys[i]);
    });
  }
}

const clusters={pc:count(pc,4),multi:count(multi,2)};
const shared=slots(multi,2).filter(i=>pc.p[i]<=params.alpha&&pc.quadrant[i]===4);
assert.deepEqual(clusters,{pc:[222,14,19,3,3],multi:[219,38,4]});
assert.deepEqual(shared.map(i=>rows[i].City),['SAN CATALDO','AGRIGENTO']);
assert(shared.every(i=>rows[i].REGNAME==='SICILIA'));
const close=(a,b)=>assert(Math.abs(a-b)<1e-11,[a,b]);
boxes[0].cuts.forEach((cut,i)=>close(cut,-boxes[1].cuts[4-i]));
// Eigen uses the population RMS while SVD uses sample standard deviations.
const rmsScale=Math.sqrt(rows.length/(rows.length-1));
fit.pca.coordinates.forEach(([x,y],i)=>{
  close(x,fit.mirrored.coordinates[i][0]);
  close(y,-fit.mirrored.coordinates[i][1]);
  close(x*rmsScale,fit.eigen.coordinates[i][0]);
  close(-y*rmsScale,fit.eigen.coordinates[i][1]);
});
fit.pca.pca.loadings[1].forEach((v,i)=>{
  close(v,-fit.mirrored.pca.loadings[1][i]);
  close(v,-fit.eigen.pca.loadings[1][i]);
});
const ids=(r,c)=>slots(r,c).map(i=>rows[i].idd);
const lowLow=ids(pc,2),negative=ids(multi,2);
assert.deepEqual(lowLow,[18,74,92,100,127,153,168,217,220,228,256,262,263,265,278,284,285,303,316]);
assert.deepEqual(negative,[69,94,207,353]);
const nearCutoff=rows.flatMap((row,i)=>Math.abs(multi.p[i]-.01)<=.001?[{id:row.idd,p:multi.p[i]}]:[]);
write('component32',{chapter:source,fixture,n:rows.length,params,boxes,clusters,lowLow,negative,
  sharedSicily:shared.map(i=>rows[i].City),nearCutoff,
  book:{pc:39,lowLow:19,multi:43,sharedSicily:2},observed:{pc:slots(pc).length,lowLow:lowLow.length,multi:slots(multi).length,sharedSicily:shared.length},
  exceptions:['Fig 2.14 has 43 significant multivariate sites. This fixed permutation stream has 42.']});
