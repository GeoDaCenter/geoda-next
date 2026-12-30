// §5.2. Evaluate unsquared distances separately from Ward's SS criterion.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {localAnalysis}=require('./local-analysis.cjs');
const out=process.argv[2];
const summary={};
function close(a,b){assert(Math.abs(a-b)<1e-8,[a,b]);}
for(const [name,id] of [['SevenPoints','seven34'],['ChicagoCCA','hierarchy18']]){
  const ref=require('../reference/'+id+'-legacy.json');
  const engine=localAnalysis(out,name,{fixture:ref.sha256,revision:ref.revision});
  const {rows,check,run,send}=engine,n=rows.length;
  const keys=run({model:'data'}).keys;
  const transform=n===7?'raw':'zscore';
  const specs=Object.fromEntries(Object.keys(ref.cases).map(key=>{
    const [linkage,distance]=key.split('-');
    return [key,{model:'ward',k:5,x:ref.fields,options:{linkage,distance,transform,order:'size',
      legacy_ward:linkage==='ward',dissimilarity:true}}];
  }));
  const cols=ref.fields.map(f=>{
    const raw=rows.map(r=>r[f]);
    if(n===7)return raw;
    const mean=raw.reduce((s,x)=>s+x,0)/n;
    const sd=Math.sqrt(raw.reduce((s,x)=>s+(x-mean)**2,0)/(n-1));
    return raw.map(x=>(x-mean)/sd);
  });
  const results=check(name+'-loss103',specs),cases={};
  for(const [key,r] of Object.entries(results)){
    const tree=ref.cases[key].merges;
    const city=key.endsWith('manhattan');
    const dist=(i,j)=>city?cols.reduce((s,c)=>s+Math.abs(c[i]-c[j]),0):Math.hypot(...cols.map(c=>c[i]-c[j]));
    const cuts=[];
    assert.deepEqual(r.loss,r.cuts.find(s=>s.k===5).loss);
    for(const cut of r.cuts){
      const labels=rows.map((_,i)=>i);
      for(let i=0;i<n-cut.k;i++){
        const [a,b]=tree[i];
        labels.forEach((g,j)=>{if(g===a||g===b)labels[j]=n+i;});
      }
      const first=v=>v.map(x=>v.indexOf(x));
      assert.deepEqual(first(cut.labels),first(labels));
      const {loss:d}=cut;
      let total=0,within=0;
      for(let i=0;i<n;i++){
        for(const part of [0,1]){
          const ids=labels.flatMap((v,j)=>i!==j&&Number(v!==labels[i])===part?[j]:[]);
          const sum=ids.reduce((s,j)=>s+dist(i,j)/2,0);
          close(d.contributions[i][part],sum);
          total+=sum;
          if(!part)within+=sum;
          const peer=d.nearest[i][part];
          if(!ids.length)assert.equal(peer,null);
          else{
            assert(ids.includes(peer[0]));
            close(peer[1],Math.min(...ids.map(j=>dist(i,j))));
            close(peer[1],dist(i,peer[0]));
          }
        }
      }
      close(d.total,total);close(d.within,within);close(d.between,total-within);close(d.withinSS,cut.within);
      assert.equal(d.counts[0]+d.counts[1],n*(n-1)/2);
      const outsiders=d.nearest.flatMap(([a,b],i)=>a&&b&&b[1]<a[1]?[i]:[]);
      cuts.push({k:cut.k,metric:d.metric,sums:[d.total,d.within,d.between],counts:[n*(n-1)/2,...d.counts],
        wss:d.withinSS,first:d.contributions[0],nearest:d.nearest[0],outsiders});
    }
    cases[key]=cuts;
  }
  const bad={...specs['ward-euclidean'],options:{...specs['ward-euclidean'].options,distance:'manhattan'}};
  assert.throws(()=>run(bad),/Euclidean/);
  assert.throws(()=>run({...bad,options:{...bad.options,dissimilarity:'true'}}),/Invalid hierarchy/);
  const slots=n===7?[0,cases['ward-euclidean'].at(-1).nearest[1][0]]:cases['ward-euclidean'][6].outsiders;
  const brush=send({op:'brush',brush:{owner:103,base:engine.rev,phase:'select',mode:'replace',slots}});
  assert.equal(brush.selectedCount,slots.length);
  summary[name]={cases,fixture:ref.sha256,revision:ref.revision,fields:ref.fields,...engine.metrics(),keys:slots.map(i=>keys[i]).sort()};
}
fs.writeFileSync(path.join(out,'dissimilarity103.json'),JSON.stringify({passed:true,...summary},null,2));
console.log('PASS 14 trees',Object.values(summary).map(r=>[r.comparisons,r.maxError,r.keys.length]));
