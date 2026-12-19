// Ch. 11 command checks. The legacy reference optimizes the same input
// with a single worker. Never equate stochastic partitions by region count.
const assert=require('node:assert/strict');
const {join}=require('node:path');
const {readFileSync,writeFileSync}=require('node:fs');
const {createHash}=require('node:crypto');
const {exerciseData}=require('./cluster18.cjs');
const ref=require('../reference/zoning22-legacy.json');
const {fields,adjacency}=require('../reference/spatial21-legacy.json');
const {buildSync}=require('esbuild');
const {createElement:h}=require('react');
const {renderToStaticMarkup:html}=require('react-dom/server');
const component={};
const {outputFiles}=buildSync({
  stdin:{contents:['Zoning22','AnalysisTool','Hierarchy18'].map(n=>"export * from './apps/shared/"+n+".jsx';").join(''),resolveDir:process.cwd()},
  platform:'node',bundle:true,format:'cjs',write:false,external:['react']
});
require('node:vm').runInNewContext(outputFiles[0].text,{module:component,require});
const {AnalysisTool,ZoningSummary,zoningDefaults,zonePresets,populationPreset,saveMembership}=component.exports;
const src='assets/demo/Ceara.geojson',geo=readFileSync(src);
assert.equal(createHash('sha256').update(geo).digest('hex'),ref.sha256);
const rows=JSON.parse(geo).features.map(v=>v.properties);
const pop=rows.map(r=>r.pop);
const configs={...require('../../apps/shared/advanced.json'),...require('../../apps/shared/extensions.json')};
const specs={};
for(const [name,c] of Object.entries(ref.cases)){
  const kind=c.method;
  const o=zoningDefaults(kind,configs[kind].options,{columns:{pop}});
  const preset=zonePresets[name]||populationPreset(+name.slice(3),pop);
  const options={...o,...preset,...(name==='schc'?{initialSchc:true}:{}),statistics:true};
  const expected={...c.options,...(name==='schc'?{initialSchc:true,initialField:''}:{}),statistics:true};
  if(kind==='azp' && options.search==='azp')expected.iterations=options.iterations;
  if(kind==='maxp' && options.search==='azp')expected.iterations=options.iterations;
  assert.deepEqual(options,expected,name);
  specs[name]={model:'cluster_tool',method:kind,x:fields,options};
}
const {native,epoch,rev,send,w,data}=exerciseData(specs,'Ceara',src,geo);
const printed={greedy:.3723,tabu:.3724,tabu50:.4004,sa:.4146,sa5:.4225,anneal:.4368,
  arisel10:.4492,arisel50:.4627,schc:.5036,max10:.2756,max5:.3846,max3:.4389};
const report={sources:['automatic-zoning-procedure-azp','max-p-region-problem'].map(v=>'https://lanselin.github.io/introbook_vol2/'+v+'.html'),
  sha256:ref.sha256,revision:ref.revision,driver:ref.driver,rows:184,fields,cases:{}};
const close=(v,x,eps=1e-8)=>assert(Math.abs(v-x)<eps,v+' vs '+x);
const total=v=>v.reduce((a,b)=>a+b,0);
const canonical=ids=>ids.map(v=>ids.indexOf(v));
const cols=fields.map(c=>{
  const v=rows.map(row=>row[c]),mu=total(v)/v.length;
  const sd=Math.sqrt(total(v.map(x=>(x-mu)**2))/183);
  return v.map(x=>(x-mu)/sd);
});
for(const [name,spec] of Object.entries(specs)){
  const r=send({op:'study',epoch,spec}).result;
  assert.deepEqual(r,native[name],name);
  const c=ref.cases[name],m=r.metrics;
  assert.equal(r.values.length,184);
  assert.equal(r.groups.length,c.regions);
  const seen=new Set();
  const parts=r.groups.map(({slots},i)=>{
    let within=0;
    for(const [j,col] of cols.entries()){
      const values=slots.map(k=>col[k]);
      const mean=total(values)/values.length;
      close(mean,r.statistics.centers[i][j]);
      within+=total(values.map(v=>(v-mean)**2));
    }
    const todo=new Set(slots),stack=[slots[0]];
    todo.delete(stack[0]);
    while(stack.length){
      const id=stack.pop();
      assert(!seen.has(id));seen.add(id);
      assert.equal(r.values[id],i+1);
      for(const j of adjacency[id])if(todo.delete(j))stack.push(j);
    }
    assert.equal(todo.size,0);
    if(c.method==='maxp'){
      assert.equal(total(slots.map(j=>pop[j])),m.lowerSums[i]);
      assert(m.lowerSums[i]>=c.options.bound);
    }
    close(within,r.statistics.within[i]);
    return within;
  });
  assert.equal(seen.size,184);
  close(m.withinSS,total(parts));close(m.betweenRatio,1-total(parts)/1098);
  assert(m.initialSS>=m.withinSS);
  if(c.method==='azp')close(m.initialSS,c.initialSS);
  const actual=canonical(r.values),expected=canonical(c.values);
  const exact=actual.every((v,i)=>v===expected[i]);
  if(['greedy','tabu','tabu50','max10'].includes(name)){
    assert(exact,name);
    close(m.withinSS,c.withinSS);
  }
  report.cases[name]={options:spec.options,regions:r.groups.length,initial:m.initialSS,within:m.withinSS,
    cppEqualPartition:exact,cppWithin:c.withinSS,cppRatio:c.ratio,ratio:m.betweenRatio,
    printedRatio:printed[name],difference:m.betweenRatio-printed[name],sizes:m.sizes};
}
for(const [key,value] of [['greedy',751.889],['schc',588.391]])close(native[key].metrics.initialSS,value,.0006);
for(const [key,value] of [['tabu',689.083],['tabu50',658.326]]){
  close(native[key].metrics.withinSS,value,.0005);
  close(native[key].metrics.betweenRatio,printed[key],.00005);
}
assert.deepEqual(['max10','max5','max3'].map(k=>native[k].groups.length),[6,12,19]);
for(const kind of ['azp','maxp']){
  const panel=html(h(AnalysisTool,{kind,title:kind,data,selected:[]}));
  assert.equal((panel.match(/data-variable=/g)||[]).length,6);
  assert.equal((panel.match(/data-zone=/g)||[]).length,kind==='azp'?9:3);
  const result=kind==='azp'?native.schc:native.max10;
  const summary=html(h(ZoningSummary,{data,result,kind,selected:new Set()}));
  assert.equal((summary.match(/data-regional-group=/g)||[]).length,result.groups.length);
}
const slots=native.max10.groups[0].slots;
assert.equal(slots.length,59);
send({op:'brush',epoch,brush:{owner:11,base:rev,phase:'select',mode:'replace',slots}});
const edited=[...saveMembership(data.keys,{labels:native.schc.values},'CLazp').fields,
              ...saveMembership(data.keys,{labels:native.max10.values},'CLmaxp').fields];
const saved=send({op:'applydata',epoch,edit:{keys:data.keys,fields:edited}});
assert.equal(saved.selectedCount,59);
assert.deepEqual([...new Uint32Array(w.memory.buffer,w.selected_slots_ptr(),w.selected_slots_len())],slots);
const table=send({op:'study',epoch:saved.epoch,spec:{model:'data'}}).result.columns;
assert.deepEqual(table.CLazp,native.schc.values);
assert.deepEqual(table.CLmaxp,native.max10.values);
Object.assign(report,{passed:true,selected:59,saved:['CLazp','CLmaxp'],nativeWasmIdentical:true,
  exactCpp:Object.keys(report.cases).filter(k=>report.cases[k].cppEqualPartition),
  host:'Native, Wasm, React static markup',
  boundary:'Simulated annealing solutions differ from C++ and printed examples. Tests cover fixed seeds, complete connected partitions, independently recomputed objectives, bounds and region counts. Only both tabu ratios reproduce the printed ratios.'});
if(process.argv[2])writeFileSync(join(process.argv[2],'zoning22.json'),JSON.stringify(report,null,2)+'\n');
console.log('PASS Ceará 184 × 12 AZP and max-p runs, 9,999 starts, six/twelve/nineteen regions and 59 linked rows. Annealing solutions differ from GeoDa.');
