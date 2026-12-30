// Ch. 12. Compute and save the three zoning outcomes for the validation matrix.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const ref=require('../reference/zoning22-legacy.json');
const {fields}=require('../reference/spatial21-legacy.json');
const out=process.argv[2];
const engine=require('./local-analysis.cjs').localAnalysis(out,'Ceara',{fixture:ref.sha256,revision:ref.revision});
const {check,run,write,send}=engine;
const keys=JSON.parse(fs.readFileSync('assets/demo/Ceara.geojson')).features.map(f=>String(f.id));
const zone=(id,opt={})=>({model:'cluster_tool',method:ref.cases[id].method,x:fields,options:{...ref.cases[id].options,...opt}});
const solved=check('growth63',{azp:zone('anneal'),init:zone('schc',{initialField:'',initialSchc:true}),maxp:zone('max5')});
const labels=Object.fromEntries(Object.entries(solved).map(([k,r])=>[k,r.values]));
if(process.argv[3]==='--labels'){
  fs.writeFileSync(path.join(out,'labels63.json'),JSON.stringify({fixture:ref.sha256,labels}));
  process.exit(0);
}
const {partitionPair,examplePair,matchPartitions}=require('../../apps/shared/partition-matching.ts');
const base=require('../reference/validity63-legacy.json');
const next=require('../reference/validity63-next.json');
const names=['kmeans','ward','skater','schc','redcap','azp','init','maxp'];
const partitionFields=(data,prefix)=>names.slice(5).map(name=>({field:prefix+name,values:data[name]}));
const legacyLabels=Object.fromEntries(Object.entries(base.cases).map(([k,c])=>[k,c.labels]));
send({op:'applydata',edit:{keys,fields:partitionFields(labels,'CL')}});
fs.writeFileSync(path.join(out,'Valid63.gdan'),send({op:'save'}).text);
send({op:'applydata',edit:{keys,fields:partitionFields(legacyLabels,'Legacy')}});
const spec=prefix=>({model:'cluster_tool',method:'validity22',x:fields,options:{
 origin:names[0],target:names[1],additional:['skater','schc','redcap',...names.slice(5).map(k=>'field:'+prefix+k)]}});
const results=check('validity63',{next:spec('CL'),legacy:spec('Legacy')});
for(const wrong of [['ward'],['skater','skater'],[...spec('CL').options.additional,'field:Legacymaxp']]){
  assert.throws(()=>run({...spec('CL'),options:{...spec('CL').options,additional:wrong}}),/distinct indicators/);
}
const close=(x,y,d=1e-11)=>assert(Math.abs(x-y)<d,x+' != '+y);
const normalize=v=>v.map(x=>v.indexOf(x));
const stats=b=>[b?.n||0,b?.entropy||0,b?.stdEntropy||0,b?.simpson||0,b?.stdSimpson||0];
for(const [key,result] of Object.entries(results)){
 const reference=key==='legacy'?base:next;
 const parts=[result.origin,result.target,...result.matrix.additional];
 parts.forEach((p,i)=>{
   const original=reference.cases[names[i]];
   assert.deepEqual(normalize(p.values),normalize(original.labels));
   stats(p.balance).forEach((x,j)=>close(x,original.summary[j]));
   p.detail.forEach((d,j)=>{
     const label=original.labels[p.values.indexOf(j+1)];
     const values=[d.neighbors,d.joins,d.ratio,...(p.connected?[d.diameter,d.stepsPerObservation,d.ipq]:stats(d.fragmentation))];
     values.forEach((x,k)=>close(x,original.detail[label-1][k],p.connected&&k===5?2e-8:1e-10));
   });
   for(let j=i+1;j<parts.length;j++){
     const pair=partitionPair(result,i,j),c=pair.comparison;
     const ref=reference.pairs[names[i]+'-'+names[j]];
     close(c.ari,ref.ari);close(c.nid,ref.nid);
     const a=pair.origin.values,b=pair.target.values;
     const counts={n11:0,n01:0,n10:0,n00:0};
     for(let s=0;s<184;s++)for(let t=0;t<s;t++)counts['n'+Number(b[s]===b[t])+Number(a[s]===a[t])]++;
     assert.deepEqual(c.pairs,counts);
     for(const [kind,n] of Object.entries(counts)){
       const [s,t]=examplePair(pair,kind,0);
       if(n)assert.equal(kind,'n'+Number(b[s]===b[t])+Number(a[s]===a[t]));
       else assert.equal(s,undefined);
     }
   }
 });
}
const reverse=check('skater63',{skater:{model:'cluster_tool',method:'validity22',x:fields,options:{origin:'skater',target:'kmeans'}}}).skater;
const extras=matchPartitions(reverse,[0,1]),single=matchPartitions(reverse,[1]);
assert.equal(single.unmatched,143);
assert.deepEqual(single.sizes,[6,4,11,10,8,1,0,0,0,1,0,0]);
assert.throws(()=>matchPartitions(reverse,[]));
assert.throws(()=>matchPartitions(reverse,[12]));
const alt=matchPartitions({...reverse,target:{...reverse.target,ids:reverse.target.ids.map(n=>n*5-15)}},[1]);
assert.deepEqual(alt.values,single.values.map(v=>v===null?null:v*5-15));
send({op:'theme',x:'sanitation',y:'infra',field:'sanitation',method:'geoquantile',k:5});
const focus=single.values.flatMap((x,i)=>x===3?[i]:[]);
const brush=send({op:'brush',brush:{owner:63,base:engine.rev,phase:'select',mode:'replace',slots:focus}});
assert.equal(brush.selectedCount,11);
const saved=send({op:'applydata',edit:{keys,fields:[{field:'CL_COM',values:single.values},{field:'CL_MORE',values:extras.values}]}});
assert.equal(saved.selectedCount,11);
const data=run({model:'data'}).columns;
assert.deepEqual(data.CL_COM,single.values);
assert.deepEqual(data.CL_MORE,extras.values);
write('validity63',{rows:184,fields,fixture:ref.sha256,names,results,single,extras,keys:focus.map(i=>keys[i]).sort(),
  chapter:'https://lanselin.github.io/introbook_vol2/external-validity.html',
  boundary:'Original C++ validation used twice, on its zoning outcomes and on GeoDa Next outcomes. AZP-SA, AZP initiated by SCHC and max-p 5% do not give identical assignments. ARI and NID are independently recomputed, not original GeoDa commands.'});
