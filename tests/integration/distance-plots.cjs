// §15.3/15.4 compare every binned count and smoothed value to a pinned GeoDa build.
const {exerciseData}=require('./clustering.cjs');
const fs=require('node:fs'), assert=require('node:assert/strict');
const {join}=require('node:path');
const {createHash}=require('node:crypto');
const ref=require('../reference/distance-plots.json');
const file='assets/demo/ItalyBanks.geojson',bytes=fs.readFileSync(file);
assert.equal(createHash('sha256').update(bytes).digest('hex'),ref.sha256);
const rows=JSON.parse(bytes).features;
const fields=['COORD_X','COORD_Y'];
const specs={};
const spec=(method,x,opts)=>({model:'pairs',method,x,options:{spatial:{fields},...opts}});
for(const [k,{bins,cut}] of Object.entries(ref.correlograms)){
  specs[k]=spec('correlogram',['LLP_16'],{bins,half:k==='half',cutoff:k==='half'?null:cut});
}
for(const [k,{span,degree,metric,family}] of Object.entries(ref.curves)){
  specs[k]=spec('scatter',metric==='one'?['LLP_16']:['LLP_16','TE_IN_16'],
    {degree,span,family,cutoff:150000,variableDistance:metric==='one'?'euclidean':metric});
}
specs.random=spec('scatter',['LLP_16'],{sample:2000,seed:123456789,spatial:{metric:'km'}});
const {native,epoch,rev,data,send}=exerciseData(specs,'ItalyBanks',file,bytes);
const report={sha256:ref.sha256,rows:data.keys.length,revision:ref.revision,correlograms:{},curves:{},
  maxHostDelta:0,maxLegacyDelta:0,comparisons:0};
const test=s=>send({op:'study',epoch,spec:s}).result;
function same(a,b,which){
  if(typeof a==='number'&&typeof b==='number'&&(!Number.isInteger(a)||!Number.isInteger(b))){
    const err=Math.abs(a-b)/Math.max(1,Math.abs(b));
    report[which]=Math.max(report[which],err);
    assert(err<1e-10,which+' '+a+' != '+b);
    report.comparisons++;
  }else if(a!==null&&typeof a==='object'){
    assert.deepEqual(Object.keys(a).sort(),Object.keys(b).sort());
    for(const k of Object.keys(a))same(a[k],b[k],which);
  }else assert.equal(a,b);
}
const legacy=(a,b)=>same(a,b,'maxLegacyDelta');
for(const [k,s] of Object.entries(specs)){
  const a=test(s);
  same(a,native[k],'maxHostDelta');
  assert.equal(a.total,33930);
  if(a.bins){
    const t=ref.correlograms[k];
    assert.equal(a.count,t.total);
    legacy(a.bins.map(x=>x.avg),t.avg);
    legacy(a.bound,t.maximum);
    assert.deepEqual(a.bins.map(x=>x.count),t.count);
    assert.deepEqual([a.bins[0].slots,a.bins.at(-1).slots],t.links);
    report.correlograms[k]={count:a.count,first:a.bins[0].avg,last:a.bins.at(-1).count,range:a.range,
      slots:t.links.map(slots=>slots.map(i=>data.keys[i]).sort())};
    console.log(k,a.count,a.range,a.bins.at(-1).slots.length);
  }else if(k==='random'){
    assert.equal(a.pairs.length,2000);
    assert.equal(new Set(a.pairs.map(([i,j])=>i+','+j)).size,2000);
    assert.deepEqual(test(s),a);
    assert.notDeepEqual(test({...s,options:{...s.options,seed:19}}).pairs,a.pairs);
    report.sample=2000;
  }else{
    const t=ref.curves[k];
    assert.equal(a.count,6579);
    legacy([0,75,300,a.count-1].map(i=>a.pairs[i]),t.witness);
    console.log(k,'max curve error',Math.max(...a.curve.map((p,i)=>Math.abs(p[1]-t.grid[i][1]))));
    legacy(a.curve,t.grid);
    report.curves[k]={n:a.count,first:a.curve[0][1],at75:a.curve[10][1]};
  }
}
const fine=ref.correlograms.fine.links[1];
const selected=send({op:'brush',epoch,brush:{owner:15,phase:'select',mode:'replace',slots:fine,base:rev}});
assert.equal(selected.selectedCount,fine.length);
assert.equal(selected.bins.reduce((a,b)=>a+b),fine.length);
Object.assign(report,{passed:true,linked:fine.length,discrepancies:'Source data give 104 last-bin pairs and 24320 within one half the diameter. The text reports 102 and 17095.'});
fs.writeFileSync(join(process.argv[2],'pairs23.json'),JSON.stringify(report,null,2)+'\n');
console.log('PASS pairs',report.maxHostDelta,report.maxLegacyDelta,report.comparisons);
