// I §§11.3, 11.6. Independent coordinate ranking, matrix identities,
// deterministic handling of tied KNN cutoffs, and a project round trip.
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {localAnalysis}=require('./local-analysis.cjs');
const {calculatorSpec}=require('../../apps/shared/rateCalculations.ts');
const ref=require('../reference/weightlab35-legacy.json');
const out=process.argv[2];
const model=localAnalysis(out,'ItalyBanks',{fixture:ref.ItalyBanks.fixture,revision:ref.revision});
const {send,open,run,check,write,rows}=model;
const id=i=>String(rows[i].idd);
const fields=['XKM','YKM'];
const pair=['TE_OUT_11','TE_OUT_17'];
const from=(method,left='k6',right)=>({method,left,right});
const cases={
  d73:{fields,threshold:73,method:'band'},
  k6:{fields,method:'knn',k:6,ties:'random',tieSeed:42},
  intersection:from('intersection','k6','d73'),
  union:from('union','k6','d73'),
  inclusive:from('inclusive'),mutual:from('mutual'),average:from('average'),
  three:{...from('union','k6','d73'),additional:['inclusive']},
  source:{fields:pair,method:'knn',k:3,ties:'source'},
  random:{fields:pair,method:'knn',k:3,ties:'random',tieSeed:42},
  alternate:{fields:pair,method:'knn',k:3,ties:'random',tieSeed:43},
  all:{fields:pair,method:'knn',k:3,ties:'all'},
};
const request=options=>({model:'weights22',options});
const make=(name,params,id='idd')=>send({op:'weights22',edit:{action:'create',id,name,kind:'distance',params}});
const recipe={};
for(const [name,p] of Object.entries(cases)){
  make(name,p);
  recipe[name]=request({action:'inspect',name});
}
const lag=opts=>calculatorSpec({op:'lag',x:'SERV_16',name:'average',...opts});
recipe.total=lag({standard:false});
recipe.standard=lag({standard:true});
recipe.binary=lag({standard:true,binary:true});
recipe.maxMin=request({action:'distance',params:{fields}});
const save=()=>send({op:'save'}).text;
const before=save();
open(Buffer.from(before),'project');
assert.equal(save(),before);
const live=check('Ops39Italy',recipe);
const all=Object.fromEntries(Object.keys(cases).map(k=>[k,live[k].matrix.neighbors]));
const summary={};
const digest=graph=>createHash('sha256').update(JSON.stringify(graph)).digest('hex');
for(const [name,graph] of Object.entries(all)){
  const {links,min,max,median,density,symmetric}=live[name].entry.summary;
  const fingerprint=digest(graph);
  const legacy=ref.ItalyBanks.graphs[name];
  if(legacy)assert.equal(fingerprint,legacy.sha256,name+' C++ topology');
  summary[name]={links,min,max,median,density:+density.toFixed(2),symmetric,
    isolated:graph.flatMap((v,i)=>v.length?[]:[id(i)]),fingerprint};
}
const direct=(i,cols)=>rows.map((_,j)=>{
  const d=cols.map(k=>rows[i][k]-rows[j][k]);
  return {j,d:Math.hypot(...d)};
}).filter(p=>p.j!==i).sort((a,b)=>a.d-b.d||a.j-b.j);
const slots=items=>items.map(o=>o.j).sort((a,b)=>a-b);
const atK=directed=>directed.filter(item=>item.d<=directed[2].d);
let threshold=0;
const ties=[];
for(let i=0;i<rows.length;i++){
  const spatial=direct(i,fields),attribute=direct(i,pair);
  threshold=Math.max(threshold,spatial[0].d);
  assert.deepEqual(all.d73[i],slots(spatial.filter(p=>p.d<=73)));
  assert.deepEqual(all.k6[i],slots(spatial.slice(0,6)));
  const tied=slots(atK(attribute));
  const mandatory=slots(attribute.filter(p=>p.d<attribute[2].d));
  assert.deepEqual(all.all[i],tied);
  assert.deepEqual(all.source[i],slots(attribute.slice(0,3)));
  for(const row of [all.random[i],all.alternate[i]]){
    assert.equal(row.length,3);
    assert(row.every(j=>tied.includes(j)));
    assert(mandatory.every(j=>row.includes(j)));
  }
  if(tied.length>3)ties.push({source:id(i),all:tied.map(id),random:all.random[i].map(id),alternate:all.alternate[i].map(id)});
  const want={intersection:[],union:[],inclusive:[],mutual:[],three:[]},weights=[];
  let num=0,den=0;
  for(let j=0;j<rows.length;j++){
    const k=all.k6[i].includes(j),d=all.d73[i].includes(j),back=all.k6[j].includes(i);
    if(k&&d)want.intersection.push(j);
    if(k||d)want.union.push(j);
    if(k&&back)want.mutual.push(j);
    if(k||d||back)want.three.push(j);
    if(k||back){
      const weight=(Number(k)+Number(back))/2;
      weights.push(weight);
      want.inclusive.push(j);
      num+=rows[j].SERV_16*weight;
      den+=weight;
    }
  }
  for(const [name,row] of Object.entries(want))assert.deepEqual(all[name][i],row);
  assert.deepEqual(all.average[i],want.inclusive);
  assert.deepEqual(live.average.matrix.values[i],weights);
  model.same(live.total.values[i],num);
  model.same(live.standard.values[i],num/den);
  model.same(live.binary.values[i],want.inclusive.reduce((s,j)=>s+rows[j].SERV_16,0)/want.inclusive.length);
}
model.same(live.maxMin.threshold,threshold);
assert.notDeepEqual(all.random,all.alternate);
const exported=run(request({action:'export',name:'average'}));
assert.equal(exported.format,'gwt');
assert.deepEqual(run(request({action:'preview',kind:'gwt',params:{text:exported.text}})).matrix,live.average.matrix);
make('different_id',cases.k6,'__geoda_id');
const state=save();
const invalid=[
  {...cases.k6,ties:'invalid'},{...cases.k6,tieSeed:-1},
  {...cases.k6,tieSeed:2**32},{...cases.k6,k:0},
  {...cases.union,right:'different_id'},{...cases.three,additional:['d73']},
  {...cases.three,additional:['missing']},{...cases.inclusive,additional:['k6']},
];
for(const test of invalid){
  assert.throws(()=>make('bad',test));
  assert.equal(save(),state);
}
write('weightops39',{fixture:ref.ItalyBanks.fixture,summary,threshold,ties,negative:invalid.length,
  first:{sum:live.total.values[0],weighted:live.standard.values[0],binary:live.binary.values[0]}});
