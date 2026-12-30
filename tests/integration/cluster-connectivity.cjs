// II §§12.2–3. Generate all three serial results from raw Ceará data,
// then measure them with the same matrix used in the classroom.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const ref=require('../reference/zoning22-legacy.json');
const {fields,adjacency}=require('../reference/spatial21-legacy.json');
const base=require('../reference/validity63-legacy.json');
const out=process.argv[2],engine=require('./local-analysis.cjs').localAnalysis(out,'Ceara',{fixture:ref.sha256,revision:ref.revision});
const {check,run,write,send}=engine;
const {keys}=run({model:'data'});
const zone=(k,extra={})=>({model:'cluster_tool',method:ref.cases[k].method,x:fields,options:{...ref.cases[k].options,...extra,serialSa:true}});
const solutions=check('serial95',{azp:zone('anneal'),init:zone('schc',{initialField:'',initialSchc:true}),maxp:zone('max5')});
const saved=Object.entries(solutions).map(([k,r])=>{
  assert.deepEqual(r.values,base.cases[k].labels);
  return {field:'SA'+k,values:r.values};
});
send({op:'applydata',edit:{keys,fields:saved}});
fs.writeFileSync(path.join(out,'Valid95.gdan'),send({op:'save'}).text);
const spec={model:'cluster_tool',method:'validity22',x:fields,options:{origin:'kmeans',target:'ward',inspectConnectivity:true,
  additional:['skater','schc','redcap',...saved.map(s=>'field:'+s.field)]}};
const {r}=check('matrix95',{r:spec});
const parts=[r.origin,r.target,...r.matrix.additional];
const names=['kmeans','ward','skater','schc','redcap','azp','init','maxp'];
const normalize=a=>a.map(v=>a.indexOf(v));
let paths=0,fragments=0;
for(const [i,p] of parts.entries()){
  assert.deepEqual(normalize(p.values),normalize(base.cases[names[i]].labels));
  for(const [j,d] of p.detail.entries()){
    const members=p.values.flatMap((v,k)=>v===j+1?[k]:[]);
    if(p.connected){
      paths++;
      const route=d.path;
      assert.equal(route.length,d.diameter+1);
      assert.equal(route.length,new Set(route).size);
      assert(route.every((v,k)=>members.includes(v)&&(!k||adjacency[route[k-1]].includes(v))));
    }else{
      fragments+=d.components.length;
      assert.deepEqual(d.components.flat().sort((a,b)=>a-b),members);
      assert.equal(d.components.length,d.fragmentation?.n??1);
    }
  }
  for(let j=i+1;j<parts.length;j++){
    const c=j===1?r.comparison:r.matrix.columns[j-2][i],reference=base.pairs[names[i]+'-'+names[j]];
    for(const k of ['ari','nid'])assert(Math.abs(c[k]-reference[k])<1e-11);
  }
}
send({op:'theme',x:'sanitation',y:'infra',field:'sanitation',method:'geoquantile',k:5});
const route=parts[6].detail[0].path;
const brush=send({op:'brush',brush:{owner:95,base:engine.rev,phase:'select',mode:'replace',slots:route}});
assert.equal(brush.selectedCount,route.length);
assert.equal(brush.bins.reduce((s,n)=>s+n,0),route.length);
write('connectivity95',{fixture:ref.sha256,fields,names,r,paths,fragments,keys:route.map(i=>keys[i]).sort(),
  boundary:'Three serial results match GeoDa C++ on all 184 rows. Published SA outcomes differ. Distances count adjacency steps within a cluster. The traced route is one of possibly many shortest paths.'});
