// GeoDa II §§5.3.1 and 5.4.6. Check Lance–Williams updates from the previous
// matrix; compare Chicago cuts independently, with arbitrary cluster IDs.
const assert=require('node:assert/strict');
const {localAnalysis}=require('./local-analysis.cjs');
const {compareLinkages,updateLinkage}=require('../../apps/shared/linkage.ts');
const seven=require('../reference/seven34-legacy.json');
const z=require('../reference/hierarchy18-legacy.json');
const range=require('../reference/sensitivity55-legacy.json');
const example=localAnalysis(process.argv[2],'SevenPoints',{fixture:seven.sha256,revision:seven.revision});
const chicago=localAnalysis(process.argv[2],'ChicagoCCA',{fixture:z.sha256,revision:z.revision});
const close=(a,b,tol=1e-10)=>assert(Math.abs(a-b)<tol,a+' vs '+b);
function spec(method,transform,x,k){
  const [linkage,distance]=method.split('-');
  return {model:'ward',x,k,options:{linkage,distance,transform,order:'size',explain:transform==='raw',legacy_ward:linkage==='ward'}};
}
const tiny=example.check('updates55',Object.fromEntries(Object.keys(seven.cases).map(method=>[method,spec(method,'raw',seven.fields,2)])));
let checked=0,maxUpdateError=0;
const cases={};
for(const [method,r] of Object.entries(tiny)){
  const rounds=r.steps.merges;
  cases[method]=rounds.map((t,i)=>{
    const values=updateLinkage(t,rounds[i+1],r.options.linkage);
    assert.equal(values.length,5-i);
    for(const row of values){
      close(row.value,row.observed);
      maxUpdateError=Math.max(maxUpdateError,Math.abs(row.value-row.observed));
      checked++;
    }
    return {pair:t.pair.map(j=>t.groups[j]),values};
  });
}
assert.equal(checked,105);
assert.deepEqual(compareLinkages([1,1,2],[2,2,1]).changed,[]);
assert.throws(()=>compareLinkages([1],[1,2]));
const settings={};
for(const mode of ['zscore','range'])for(const method of Object.keys(z.cases))settings[mode+'-'+method]=spec(method,mode,z.fields,5);
const data=chicago.check('compare55',settings);
const base=data['zscore-ward-euclidean'];
const sources={};
for(const [key,r] of Object.entries(data)){
  const [mode,link,distance]=key.split('-');
  const ref=(mode==='zscore'?z:range).cases[link+'-'+distance];
  close(r.within,ref.within,1e-7);
  close(r.ratio,ref.ratio);
  assert.deepEqual(r.labels,ref.labels,key);
  const cuts={};
  for(const cut of r.cuts.filter(c=>[3,5,8].includes(c.k))){
    const {lost,gained,changed,cells}=compareLinkages(base.labels,cut.labels);
    let removed=0,added=0;
    for(let i=0;i<77;i++)for(let j=0;j<i;j++){
      const old=base.labels[i]===base.labels[j],current=cut.labels[i]===cut.labels[j];
      if(old&&!current)removed++;
      if(!old&&current)added++;
    }
    assert.equal(lost,removed);
    assert.equal(gained,added);
    cuts[cut.k]={lost,gained,changed:changed.length,labels:cut.labels,sizes:cut.sizes,ratio:cut.ratio};
  }
  sources[key]=cuts;
}
chicago.write('compare55',{fixture:z.sha256,rows:77,sources,
  chapter:'https://lanselin.github.io/introbook_vol2/implementation-3.html#sensitivity-analysis',
  boundary:'Compare cuts by joint membership instead of numeric labels. Range and Z use different scales; between/total ratios are reported separately.'});
example.write('updates55',{fixture:seven.sha256,rows:7,cases,checked,maxUpdateError,
  chapter:'https://lanselin.github.io/introbook_vol2/agglomerative-clustering.html#linkage-and-updating-formula'});
