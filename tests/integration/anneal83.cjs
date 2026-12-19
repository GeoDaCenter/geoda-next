// Vol II §11.2. Serial AZP-SA decisions versus independently traced C++.
const assert=require('node:assert/strict');
const legacy=require('../reference/zoning22-legacy.json');
const ref=require('../reference/anneal83-legacy.json');
const engine=require('./local-analysis.cjs').localAnalysis(process.argv[2],'Ceara',{fixture:ref.sha256,revision:ref.revision});
const {check,run,send,write}=engine;
const spec=(options,method='azp')=>({model:'cluster_tool',method,x:ref.fields,options});
const {keys}=run({model:'data'});
const schc=run(spec({method:'schc',k:12,linkage:'ward',weights:'queen',distance:'euclidean',transform:'zscore',minSize:1,bound:0,boundField:''},'regional21'));
assert.deepEqual(schc.values,require('../reference/regional21-legacy.json').cases.schcward.labels);
send({op:'applydata',edit:{keys,fields:[{field:'CLschc',values:schc.values}]}});
const plans={};
for(const key of Object.keys(ref.cases)){
  const options=legacy.cases[key].options;
  plans[key]=spec({...options,serialSa:true,searchTrace:true,statistics:true});
  plans[key+'Plain']=spec({...options,serialSa:true,statistics:true});
  plans[key+'Default']=spec({...options,statistics:true});
}
plans.shortcut=spec({...plans.schc.options,initialField:'',initialSchc:true});
const results=check('anneal83',plans);
assert.deepEqual(results.shortcut,results.schc);
const canonical=a=>a.map(v=>a.indexOf(v));
const cases={};
for(const [name,trace] of Object.entries(ref.cases)){
  const c=legacy.cases[name],{searchTrace:t,...r}=results[name];
  assert.deepEqual(results[name+'Plain'],r);
  const moved=t.final.flatMap((v,i)=>v!==t.initial[i]?[i]:[]);
  const expected=t.steps;
  const {initialSS,withinSS,betweenRatio}=r.metrics;
  assert.equal(t.total,trace.length);
  assert.equal(expected.length,t.total);
  assert.deepEqual(r.values,c.values);
  assert.deepEqual(canonical(t.final),canonical(r.values));
  engine.same(initialSS,c.initialSS);
  engine.same(withinSS,c.withinSS);
  engine.same(betweenRatio,c.ratio);
  let events=0;
  for(const [i,s] of expected.entries()){
    const row=trace[i],a=s.audit;
    for(const key of ['signature','tests','accepted','direct'])assert.equal(a[key],row[key],name+' '+i+' '+key);
    for(const key of ['temperature','before','wss'])engine.same(s[key],row[key]);
    engine.same(s.proposal,row.proposal);
    events+=a.direct+a.tests+2*row.passes;
  }
  const selected=name==='schc'?moved:[expected[3].proposal.slot];
  const state=send({op:'brush',brush:{owner:83,base:engine.rev,phase:'select',mode:'replace',slots:selected}});
  assert.equal(state.selectedCount,selected.length);
  cases[name]={initialSS,withinSS,betweenRatio,events,labels:r.values,initial:t.initial,final:t.final,
    steps:t.steps,bestSeed:t.starts[t.chosen].seed,defaultSS:results[name+'Default'].metrics.withinSS,
    moved:moved.length,keys:selected.map(i=>keys[i]).sort()};
}
const totals=Object.values(cases).reduce((s,c)=>[s[0]+c.steps.length,s[1]+c.events],[0,0]);
assert.deepEqual(totals,[96,174534]);
const bad={...plans.sa.options};
for(const patch of [{search:'azp'},{search:'tabu'},{serialSa:1},{cooling:0},{cooling:1},{iterations:0}]){
  assert.throws(()=>run(spec({...bad,...patch})),/Serial move|parameters|cooling/);
}
assert.throws(()=>run(spec({...legacy.cases.max5.options,search:'tabu',serialSa:true},'maxp')),/Serial move/);
write('anneal83',{cases,fields:ref.fields,fixture:ref.sha256,temperatures:totals[0],events:totals[1],rejections:7,
  boundary:'Serial AZP-SA matches the pinned GeoDa C++ driver on the six recorded settings. Boost 1.90, disabled floating-point contraction, skip increment of an erased iterator. Printed textbook optima differ. Max-p and the standard search keep their previous order.'});
