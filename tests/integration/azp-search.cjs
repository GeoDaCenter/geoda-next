// Ceará, II §§11.2.2–5, 11.2.7–8. Persist SCHC as a real table field, then
// compare every AZP search with and without a journal in native Rust and Wasm.
const assert=require('node:assert/strict');
const ref=require('../reference/zoning22-legacy.json');
const {fields}=require('../reference/spatial21-legacy.json');
const engine=require('./local-analysis.cjs').localAnalysis(process.argv[2],'Ceara',{fixture:ref.sha256,revision:ref.revision});
const {run,send,write,check}=engine;
const spec=(method,options)=>({model:'cluster_tool',method,x:fields,options});
const {schc}=check('start59',{schc:spec('regional21',{method:'schc',k:12,linkage:'ward',weights:'queen',
  distance:'euclidean',transform:'zscore',minSize:1,bound:0,boundField:''})});
assert.deepEqual(schc.values,require('../reference/regional21-legacy.json').cases.schcward.labels);
const keys=JSON.parse(require('fs').readFileSync('assets/demo/Ceara.geojson')).features.map(f=>String(f.id));
send({op:'applydata',edit:{keys,fields:[{field:'CLschc',values:schc.values}]}});
const plans={};
for(const [name,c] of Object.entries(ref.cases)){
  if(c.method!=='azp')continue;
  plans[name]=spec('azp',{...c.options,statistics:true,searchTrace:true});
  plans[name+'Plain']=spec('azp',{...c.options,statistics:true});
}
plans.shortcut=spec('azp',{...plans.schc.options,initialField:'',initialSchc:true});
const results=check('search59',plans);
assert.deepEqual(results.schc,results.shortcut);
const close=(x,y)=>assert(Math.abs(x-y)<1e-8,x+' vs '+y);
const canonical=a=>a.map(v=>a.indexOf(v));
const cases={};
for(const [name,c] of Object.entries(ref.cases)){
  if(c.method!=='azp')continue;
  const {searchTrace:t,...result}=results[name],{options:o}=plans[name];
  assert.deepEqual(result,results[name+'Plain']);
  const {initialSS,withinSS,betweenRatio}=result.metrics;
  close(initialSS,c.initialSS);
  assert.deepEqual(canonical(t.final),canonical(result.values));
  const equal=canonical(c.values).every((id,i)=>id===canonical(result.values)[i]);
  if(['greedy','tabu','tabu50'].includes(name)){
    assert(equal);close(withinSS,c.withinSS);
  }
  const {chosen,starts}=t;
  close(starts[chosen].wss,initialSS);
  assert.equal(starts.length,Math.max(o.starts-1,1));
  assert.equal(starts[chosen].wss,Math.min(...starts.filter(v=>v.feasible).map(v=>v.wss)));
  if(name==='schc')assert.deepEqual(t.initial,schc.values);
  const moved=t.final.flatMap((v,i)=>v!==t.initial[i]?[i]:[]);
  if(o.search==='sa'){
    t.steps.forEach(({temperature,proposal:p},i)=>{
      close(temperature,Math.pow(o.cooling,i));
      if(p)close(p.probability,Math.exp(-p.delta*184/(temperature*p.current)));
    });
    assert.equal(t.steps.at(-1).counter,3);
  }
  cases[name]={options:o,trace:t,labels:result.values,initialSS,withinSS,betweenRatio,
    cppWithin:c.withinSS,cppEqual:equal,moved};
}
const starts=cases.arisel50.trace.starts;
const growth=check('growth59',Object.fromEntries(starts.map(({seed})=>[seed,spec('azp',{
  ...ref.cases.tabu.options,iterations:2,seed,searchTrace:true})])));
const candidates=starts.map(({seed,wss})=>{
  close(wss,growth[seed].metrics.initialSS);
  return growth[seed].searchTrace.initial;
});
for(const k of ['arisel10','arisel50']){
  const {chosen,initial}=cases[k].trace;
  assert.deepEqual(initial,candidates[chosen]);
}
for(const invalid of [{initialField:'CLschc',initialSchc:true},{initialField:'CLschc',k:13},
   {search:'tabu',iterations:1},{starts:101},{cooling:1}]){
  assert.throws(()=>run(spec('azp',{...plans.schc.options,initialField:'',...invalid})),/SCHC|Initial Regions|iterations/);
}
const moved=cases.schc.moved;
// The default field acu_mic_4q has 65 missing values. Use the same complete axes as visitAzpSearch.
send({op:'theme',x:'sanitation',y:'infra',field:'sanitation',method:'geoquantile',k:5});
const brush=send({op:'brush',brush:{owner:59,base:engine.rev,phase:'select',mode:'replace',slots:moved}});
assert.equal(brush.selectedCount,moved.length);
assert.equal(brush.bins.reduce((a,b)=>a+b,0),moved.length);
write('search59',{rows:184,fields,fixture:ref.sha256,schc:schc.values,cases,candidates,keys:moved.map(i=>keys[i]).sort(),
  chapter:'https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html',
  boundary:'The current serial C++ reference matches initial objectives and greedy/Tabu labels. Annealing paths differ. ARiSeL reuses the first seed once. The trace records distinct seeds, final search IDs before size sorting, and the first uphill proposal per temperature.'});
