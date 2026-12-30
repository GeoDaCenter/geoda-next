// §§10.2.1, 10.3.1, 10.4.1. Real 1990 Arizona example, 14 counties.
const {localAnalysis}=require('./local-analysis.cjs');
const ref=require('../reference/arizona33-legacy.json');
const fs=require('node:fs'),assert=require('node:assert/strict');
const original=JSON.parse(fs.readFileSync('assets/demo/Counties.geojson')).features
  .filter(f=>f.id.startsWith('04')).sort((a,b)=>a.id-b.id);
const sample=JSON.parse(fs.readFileSync('assets/demo/Arizona14.geojson')).features;
assert.equal(original.length,14);
assert.deepEqual(sample.map(({id,properties:p,geometry})=>[id,p.county_id,p.fips,p.ue90,geometry]),
  original.map((f,i)=>[String(i+1),i+1,f.id,f.properties.ue90,f.geometry]));
const engine=localAnalysis(process.argv[2],'Arizona14',{fixture:ref.sha256,revision:ref.revision});
const {check,send,run,write}=engine;
const specs=Object.fromEntries(Object.entries(ref.cases).map(([name,c])=>[name,
  {model:'cluster_tool',method:'regional21',x:ref.fields,options:{...c.options,explain:true}}]));
specs.minSize={...specs.skater,options:{...specs.skater.options,minSize:2}};
assert.throws(()=>run({...specs.schc,options:{...specs.schc.options,explain:'true'}}));
const result=check('arizona33',specs);
const x=original.map(f=>f.properties.ue90),sum=a=>a.reduce((s,v)=>s+v,0);
const avg=a=>sum(a)/a.length;
const total=a=>sum(a.map(t=>(t-avg(a))**2));
const sd=Math.sqrt(total(x)/13),z=x.map(v=>(v-avg(x))/sd);
const close=(a,b,eps=1e-12)=>assert(Number.isFinite(a)&&Math.abs(a-b)<eps,a+' vs '+b);
const canonical=ids=>ids.map(v=>ids.indexOf(v));
const edge=([a,b])=>[a+1,b+1].sort((u,v)=>u-v).join('-');
const named='8-14 9-14 2-13 4-12 3-4 8-11 2-6 4-5 2-5 7-11 1-10 11-12 5-10'.split(' ');
const cases={};
let distances=0,candidates=0;
for(const [kind,r] of Object.entries(result)){
  const legacy=ref.cases[kind];
  const {steps,edges,trace}=r;
  assert.equal(edges.length,13);
  assert.deepEqual(steps.adjacency,ref.adjacency);
  steps.transformed.forEach(([v],i)=>close(v,z[i]));
  if(legacy){
    assert.deepEqual(canonical(r.values),canonical(legacy.labels));
    assert.deepEqual(edges.map(edge).sort(),legacy.edges.map(edge).sort());
    close(r.metrics.betweenRatio,legacy.ratio);
  }
  if(kind==='schc'||kind==='redcap'){
    assert.deepEqual(edges.map(edge),named);
    assert.equal(steps.merges.length,13);
    for(const [i,{groups,pair,costs,available}] of steps.merges.entries()){
      assert.equal(groups.length,14-i);
      const [u,v]=pair;
      assert(available[u][v]);
      const chosen=costs[u][v];
      groups.forEach((a,l)=>groups.forEach((b,j)=>{
        if(l===j)return;
        const adjacent=a.some(m=>ref.adjacency[m].some(t=>b.includes(t)));
        assert.equal(available[l][j],adjacent);
        const d=Math.max(...a.flatMap(p=>b.map(q=>Math.abs(z[p]-z[q]))));
        close(costs[l][j],d);
        distances++;
        if(adjacent)assert(chosen<=d+1e-12);
      }));
    }
    close(steps.merges[0].costs[7][13],.03,.005);
  }
  if(kind!=='schc'){
    for(const [i,cut] of trace.entries()){
      assert.equal(cut.candidates.length,13-i);
      for(const {a,b,sa,sb,reduction,eligible} of cut.candidates){
        const left=a.map(j=>z[j]),right=b.map(j=>z[j]);
        close(sa,total(left));close(sb,total(right));
        close(reduction,total(left.concat(right))-sa-sb);
        assert.equal(eligible,Math.min(a.length,b.length)>=specs[kind].options.minSize);
        candidates++;
      }
      close(cut.reduction,Math.max(...cut.candidates.filter(c=>c.eligible).map(c=>c.reduction)));
      close(cut.reduction,cut.candidates.find(c=>c.edge===cut.edge).reduction);
    }
    if(kind!=='minSize'){
      assert.deepEqual(trace.map(c=>edge(edges[c.edge])),['5-10','8-11','1-10']);
      trace.forEach((c,i)=>close(c.reduction,[9.820,1.441,.958][i],.001));
      assert.deepEqual(r.groups.map(g=>g.slots.length),[9,3,1,1]);
    }
  }
  cases[kind]={edges:edges.map(edge),cppPartitionChecked:!!legacy,ratio:r.metrics.betweenRatio,
    sizes:r.groups.map(g=>g.slots.length),splits:trace.map(c=>({cut:edge(edges[c.edge]),reduction:c.reduction}))};
}
assert.deepEqual(result.skater.values,result.redcap.values);
assert(result.minSize.trace[0].candidates.some(c=>!c.eligible));
const slots=result.schc.steps.merges[1].pair.flatMap(i=>result.schc.steps.merges[1].groups[i]).sort((a,b)=>a-b);
assert.deepEqual(slots,[7,8,13]);
const picked=send({op:'brush',brush:{owner:33,base:engine.rev,phase:'select',mode:'replace',slots}});
assert.equal(picked.bins.reduce((s,v)=>s+v,0),slots.length);
write('arizona33',{fixture:ref.sha256,chapters:['spatially-constrained-hierarchical-clustering-schc','skater','redcap']
  .map(s=>'https://lanselin.github.io/introbook_vol2/'+s+'.html'),rows:sample.length,distances,candidates,cases,
  selected:slots.length,boundary:'The published cut reductions have three decimal places. Absolute difference below 0.001 against the full UE90 sample. SKATER edge membership compared independent of order.'});
