// GeoDa I 17.2–17.4. No GUI. Run after building both Wasm and examples/study.
const assert=require('node:assert/strict');
const {localAnalysis}=require('./local-analysis.cjs');
const legacy=require('../reference/moran24-legacy.json');
const study=localAnalysis(process.argv[2],'Oaxaca',legacy);
const {rows,run,open,send,check,same,write}=study;
assert.equal(rows.length,570);
send({op:'time',edit:{action:'define',labels:['2000','2010','2020'],groups:[{name:'p_PHA',fields:['p_PHA00','p_PHA10','p_PHA20']}]}});
send({op:'weights22',edit:{action:'create',kind:'queen',name:'oaxaca_q',id:'mun'}});
const query=options=>({model:'weights22',options:{name:'oaxaca_q',...options}});
const permutations=99999, seed=123456789, ranges=6;
const lisa=(kind,...fields)=>query({action:'lisa',params:{kind,fields,seed,ranges,permutations,alpha:.05}});
const recipe={
  lisa26:lisa('lisa26','p_PHA10'), medianLocal:lisa('medianLocal','p_PHA10'),
  diffLocal:lisa('diffLocal','p_PHA20','p_PHA10'), year20:lisa('lisa26','p_PHA20'),
  ebLocal:lisa('ebLocal','DIS20','PTOT20'), crude:lisa('lisa26','p_DIS20'),
  gearyLocal:lisa('gearyLocal','p_PHA10'), getis:lisa('getis','p_PHA10'), getisStar:lisa('getisStar','p_PHA10'),
};
const result=check('lisa27',recipe);
// Full GeoDa C++ output from local_statistics.py --full, not only legend totals.
// Share the 99,999-permutation run with the earlier figure checks.
const original=require('../reference/lisa46-legacy.json');
const classic=require('../reference/lisa26-legacy.json');
const cpp={revision:original.revision,comparisons:0,maxError:0};
assert.equal(legacy.fixture,original.fixture);
assert.equal(classic.fixture,original.fixture);
assert.equal(original.seed,seed);
assert.equal(original.permutations,permutations);
assert.equal(original.ranges,ranges);
for(const [kind,r] of Object.entries({...original.cases,lisa26:classic.cases[permutations]})){
  const next=result[kind];
  for(const column of ['p','quadrant','local']){
    assert.equal(r[column].length,rows.length);
    for(let i=0;i<rows.length;i++){
      const a=next[column][i],b=r[column][i];
      assert(Number.isFinite(a)&&Number.isFinite(b));
      const error=Math.abs(a-b);
      cpp.maxError=Math.max(cpp.maxError,error);
      if(column==='local')assert(error<1e-12,[kind,column,i,a,b]);
      else assert.equal(a,b,[kind,column,i,a,b].join(' '));
      cpp.comparisons++;
    }
  }
}
const periods=require('../reference/lisa50-legacy.json');
assert.equal(periods.fixture,legacy.fixture);
assert.equal(periods.seed,seed);
const periodComparisons={comparisons:0,maxError:0,revision:periods.revision};
for(const [kind,r] of Object.entries(periods.cases)){
  assert.equal(r.permutations,permutations);
  assert.equal(r.ranges,ranges);
  for(const column of ['p','quadrant','local']){
    const values=result[kind][column];
    assert.equal(values.length,570);
    for(const [i,value] of values.entries()){
      const error=Math.abs(value-r[column][i]);
      assert(column==='local'?error<1e-12:!error&&Number.isFinite(error),[kind,column,i,error]);
      periodComparisons.maxError=Math.max(periodComparisons.maxError,error);
      periodComparisons.comparisons++;
    }
  }
}
const report={cpp,cpp50:periodComparisons,n:rows.length,seed,permutations,ranges,book:{}};
const counts={
  lisa26:[453,42,48,12,15],medianLocal:[471,35,49,10,5],
  diffLocal:[412,57,78,11,12],year20:[418,51,69,16,16],
  ebLocal:[424,50,67,11,18],crude:[425,47,67,12,19],
  gearyLocal:[446,51,51,6,16],getis:[453,54,63],getisStar:[453,54,63],
};
const code=(r,i)=>r.p[i]<=.05?r.quadrant[i]:0;
const tabulate=(r,statistic,k)=>rows.reduce((acc,_,i)=>{acc[statistic(r,i)]++;return acc;},Array(k).fill(0));
const cuts=(r,i)=>[.05,.01,.001,.0001,.00001].filter(a=>r.p[i]<=a).length;
for(const [name,r] of Object.entries(result)){
  const clusters=tabulate(r,code,counts[name].length);
  assert.deepEqual(clusters,counts[name],name);
  report.book[name]={clusters,cuts:tabulate(r,cuts,6)};
}
// Figures 17.1–17.3. Median-PHA lag and its own center differ from the median of PHA.
const {lisa26:localMoran,medianLocal,diffLocal,ebLocal,gearyLocal,getis,getisStar}=result;
assert.deepEqual(report.book.lisa26.cuts,[453,70,34,11,1,1]);
assert.deepEqual(report.book.medianLocal.cuts,[471,60,29,9,0,1]);
assert.equal(+medianLocal.center.z.toFixed(4),.1613);
assert.equal(+medianLocal.center.lag.toFixed(4),.1786);
const separate=run(query({action:'lisa',params:{...recipe.medianLocal.options.params,medianAxes:'separate',permutations:999}}));
same(separate.center.reference,[medianLocal.center.z,medianLocal.center.lag]);
// Save Results returns original, unstandardized difference and EB standardized rate.
assert.equal(diffLocal.extra[0].field,'DIFF_VAL2');
same(diffLocal.extra[0].values,rows.map(r=>r.p_PHA20-r.p_PHA10));
assert.equal(ebLocal.extra[0].field,'LISA_EB');
same(ebLocal.extra[0].values,legacy.cases.eb.rate);
// Figures 17.17–17.20. 16 common High-High locations and 15 matching outliers.
const cross=(r,c)=>tabulate(r,(v,i)=>code(v,i)===c?code(localMoran,i):5,6).slice(0,5);
assert.deepEqual(cross(gearyLocal,1),[35,16,0,0,0]);
assert.deepEqual(cross(gearyLocal,4),[0,0,1,7,8]);
// Figures 17.23–17.24. Getis-Ord hot and cold spots split at the sign of Wz.
assert.deepEqual(cross(getis,1),[0,42,0,12,0]);
assert.deepEqual(cross(getisStar,2),[0,0,48,0,15]);
for(const i of rows.keys()){
  assert.equal(code(getis,i),code(getisStar,i));
  if(code(getis,i))assert.equal(code(getis,i),localMoran.lag[i]>0?1:2);
}
const slots=Array.from(rows.keys()).filter(i=>code(gearyLocal,i)===1);
assert.equal(send({op:'brush',brush:{owner:27,phase:'select',mode:'replace',slots,base:study.rev}}).selectedCount,51);
const project=send({op:'save'}).text;
assert.equal(open(Buffer.from(project),'project').selectedCount,51);
const fields=[...diffLocal.extra,...ebLocal.extra].map(({field,values})=>({field,values}));
fields.push({field:'Geary_CL',values:rows.map((_,i)=>code(gearyLocal,i))});
const saved=send({op:'applydata',edit:{keys:JSON.parse(project).layers[0].dataset.keys,fields}});
assert.equal(saved.selectedCount,51);
assert.equal(saved.scene.project.activeWeights,'oaxaca_q');
const columns=run({model:'data'}).columns;
for(const {field,values} of fields)same(columns[field],values);
for(const invalid of [lisa('diffLocal','p_PHA10','p_PHA10'),lisa('ebLocal','DIS20','missing'),
  lisa('medianLocal'),lisa('gearyLocal','p_PHA10','p_PHA20')])assert.throws(()=>run(invalid));
write('lisa27',{...report,selected:slots.length});
