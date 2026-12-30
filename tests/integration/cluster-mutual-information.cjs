const assert=require('node:assert/strict');
const ref=require('../reference/validity22-legacy.json');
const engine=require('./local-analysis.cjs').localAnalysis(process.argv[2],'Ceara',{fixture:ref.sha256,revision:ref.revision});
const {check,send,write,run}=engine;
const close=(a,b)=>assert(Number.isFinite(a)&&Math.abs(a-b)<1e-11,a+' vs '+b);
const canonical=v=>v.map(g=>v.indexOf(g));
(async()=>{
  const {mutualInformation}=await import('../../apps/shared/mutualInformation.ts');
  const specs=Object.fromEntries(Object.keys(ref.pairs).map(key=>{
    const [origin,target]=key.split('-');
    return [key,{model:'cluster_tool',method:'validity22',x:ref.fields,options:{origin,target,k:12}}];
  }));
  const fits=check('information139',specs),pairs={},keys=run({model:'data'}).keys;
  for(const [name,r] of Object.entries(fits)){
    const [a,b]=name.split('-'),x=r.origin.values,y=r.target.values;
    assert.deepEqual(canonical(x),canonical(ref.cases[a].labels));
    assert.deepEqual(canonical(y),canonical(ref.cases[b].labels));
    const c=r.comparison,model=mutualInformation(c.counts),bits=mutualInformation(c.counts,true);
    close(model.mi,c.mi);close(bits.mi*Math.LN2,c.mi);close(model.nid,bits.nid);
    close(model.nid,c.nid);close(c.nid,ref.pairs[name].nid);
    close(model.h[0],c.entropy[0]);close(model.h[1],c.entropy[1]);
    const swap=mutualInformation(c.counts[0].map((_,j)=>c.counts.map(v=>v[j])));
    close(swap.nid,c.nid);
    const chosen=[];
    if(name==='kmeans-skater'||name==='schc-redcap'){
      const [g,h]=name==='kmeans-skater'?[1,1]:[3,4];
      const low=model.terms.flat().reduce((best,t)=>best.contribution<t.contribution?best:t);
      for(const [i,j] of [[g,0],[g,h],[low.i+1,low.j+1]]){
        const slots=x.flatMap((v,id)=>v===i&&(!j||y[id]===j)?[id]:[]);
        const brush=send({op:'brush',brush:{owner:139,base:engine.rev,phase:'select',mode:'replace',slots}});
        assert.equal(brush.selectedCount,slots.length);
        chosen.push({i,j,keys:slots.map(t=>keys[t]).sort()});
      }
      console.log(name,chosen.map(v=>[v.i,v.j,v.keys.length]),model.mi,model.nid);
    }
    pairs[name]={x,y,counts:c.counts,mi:model.mi,bits:bits.mi,entropy:model.h,nid:model.nid,
      terms:model.terms.map(row=>row.map(v=>v.contribution)),chosen};
  }
  const ranking=Object.keys(pairs).sort((a,b)=>pairs[a].nid-pairs[b].nid);
  console.log(ranking);
  close(mutualInformation([[3,0],[0,2]]).nid,0);
  close(mutualInformation([[2,2],[1,1]]).nid,1);
  close(mutualInformation([[4]]).nid,0);
  assert.throws(()=>mutualInformation([[4,0],[3,0]]),/Empty/);
  assert.throws(()=>mutualInformation([[2],[2,1]]),/rectangular/);
  write('information139',{fixture:ref.sha256,pairs,ranking});
})();