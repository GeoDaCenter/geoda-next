const assert=require('node:assert/strict');
const ref=require('../reference/features127-legacy.json');
const {adjacency}=require('../reference/spatial21-legacy.json');
const engine=require('./local-analysis.cjs').localAnalysis(process.argv[2],'Ceara',{fixture:ref.sha256,revision:ref.revision});
const {check,write,send,run}=engine;
const canonical=a=>a.map(v=>a.indexOf(v));
const methods=['kmeans','kmedians','pam','ward','spectral'];
const specs=Object.fromEntries(methods.map(method=>[method,{model:'cluster_tool',method:'spatial21',x:ref.fields,
  options:{method,k:12,seed:method==='pam'?123456789:1,mode:'include',inspectAxes:true,cearaMercator:true}}]));
const results=check('features127',specs),cases={};
for(const [method,r] of Object.entries(results)){
  cases[method]={};
  assert.deepEqual(r.axesComparison.xy.values,r.values);
  for(const [id,fit] of Object.entries(r.axesComparison)){
    const cpp=ref.cases[method+'_'+id],{betweenRatio,sizes,components}=fit.metrics;
    const actual=canonical(fit.values),original=canonical(cpp.labels);
    const errors=actual.filter((v,i)=>v!==original[i]).length;
    assert.equal(errors,0,method+' '+id);
    assert(Math.abs(betweenRatio-cpp.ratio)<1e-10);
    assert(Math.abs(fit.attributeRatio-cpp.attributeRatio)<1e-10);
    assert.deepEqual(sizes,cpp.sizes);
    const separate=fit.groups.map(({slots})=>{
      const seen=new Set();let count=0;
      for(const i of slots){
        if(seen.has(i))continue;
        const stack=[i];seen.add(i);count++;
        while(stack.length)for(const nb of adjacency[stack.pop()]){
          if(!seen.has(nb)&&fit.values[nb]===fit.values[i]){seen.add(nb);stack.push(nb)}
        }
      }
      return count;
    });
    assert.deepEqual(separate,components);
    assert.equal(fit.byField.length,8);
    cases[method][id]={ratio:betweenRatio,sizes,components,values:fit.values,byField:fit.byField,
      attributeRatio:fit.attributeRatio,coordinateShare:fit.coordinateShare,errors};
  }
}
assert(Math.abs(cases.kmeans.attributes.ratio-.682)<.0005);
assert(Math.abs(cases.kmeans.xy.ratio-.618)<.0005);
assert.equal(cases.kmeans.xy.components[7],9);
const keys=run({model:'data'}).keys;
const xy=results.kmeans.axesComparison.xy;
const slots=xy.groups[7].slots;
const brush=send({op:'brush',brush:{owner:127,base:engine.rev,phase:'select',mode:'replace',slots}});
assert.equal(brush.selectedCount,slots.length);
const edited=send({op:'applydata',edit:{keys,fields:[{field:'CLaxes',values:xy.values}]}});
assert.equal(edited.selectedCount,slots.length);
assert.deepEqual(run({model:'data'}).columns.CLaxes,xy.values);
for(const patch of [{mode:'only'},{transform:'raw'},{mode:'attributes'}]){
  const s=specs.kmeans;
  assert.throws(()=>run({...s,options:{...s.options,...patch}}),/Compare axes/);
}
write('features127',{fixture:ref.sha256,cases,selected:slots.map(i=>keys[i]).sort()});