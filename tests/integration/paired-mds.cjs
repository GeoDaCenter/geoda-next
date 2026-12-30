// Vol II, Fig 3.15. The fixed seed is explicit because the book gives no seed.
const assert=require('node:assert/strict');
const {localAnalysis}=require('./local-analysis.cjs');
const {x}=require('./italy-banks.cjs');
const legacy=require('../reference/embedding70-legacy.json');
const {rows,send,check,write}=localAnalysis(process.argv[2],'ItalyBanks',legacy);
const name='italy_q',field='TE_OUT_13';
send({op:'weights22',edit:{action:'create',name,id:'idd',kind:'distance',params:{method:'queen',fields:['COORD_X','COORD_Y']}}});
const params={...legacy.params,kind:'lisa26',fields:[field],standard:true,medianAxes:'legacy'};
const {lisa,mds,bins}=check('Mds70',{
  lisa:{model:'weights22',options:{name,action:'lisa',params}},
  mds:{model:'cluster_tool',method:'mds',x,options:{algorithm:'smacof',distance:'euclidean',transform:'z',dimensions:2,iterations:1000}},
  bins:{model:'category_preview',options:{field,k:6,method:'geoquantile'}}
});
let checked=0,delta=0;
assert.deepEqual(rows.map(row=>String(row.idd)),legacy.result.keys);
for(const key of ['z','lag','local','p','quadrant']){
  assert.equal(lisa[key].length,261);
  lisa[key].forEach((v,i)=>{
    const gap=Math.abs(v-legacy.result[key][i]);
    assert(Number.isFinite(v)&&gap<1e-12,[key,i,v,legacy.result[key][i]]);
    checked++;delta=Math.max(delta,gap);
  });
}
const clusters=cut=>lisa.p.map((p,i)=>p<=cut?lisa.quadrant[i]:0);
const groups=clusters(.01);
const counts=[0,1,2,3,4].map(q=>groups.filter(v=>v===q).length);
assert.deepEqual(counts,[224,23,8,2,4]);
assert.equal(mds.metrics.iterations,421);
const ids=rows.flatMap((row,i)=>groups[i]===1?[String(row.idd)]:[]).sort();
const first=rows.flatMap((row,i)=>bins.classes[i]===0?[String(row.idd)]:[]).sort();
write('paired70',{field,fixture:legacy.fixture,counts,checked,delta,ids,first,groups,
   params,bands:bins.classes,legend:bins.theme.legend,coordinates:mds.coordinates,metrics:mds.metrics});
