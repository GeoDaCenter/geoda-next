// GeoDa I 12.3 – check every Italian bank against direct Euclidean
// calculations and the applicable archived C++ results, then inspect terms.
const assert=require('node:assert/strict');
const {localAnalysis}=require('./local-analysis.cjs');
const {calculatorSpec}=require('../../apps/shared/rateCalculations.ts');
const source=require('../reference/weightlab35-legacy.json');
const legacy=source.ItalyBanks;
const {rows,same,check,run,send,write}=localAnalysis(process.argv[2],'ItalyBanks',
  {fixture:legacy.fixture,revision:source.revision});
const recipe={};
const model=options=>({model:'weights22',options});
const knn={method:'knn',fields:['XKM','YKM'],k:6};
const idw={...knn,family:'inverse'};
for(const [name,kind,params] of [
  ['d73','distance',{method:'band',fields:knn.fields,threshold:73}],
  ['k6','distance',knn],
  ['d73k6','distance',{method:'intersection',left:'d73',right:'k6'}],
  ['idm','advanced',{...idw,fields:['COORD_X','COORD_Y']}],
  ['idk','advanced',idw],
  ['idk2','advanced',{...idw,power:2}],
  ['epa','advanced',{family:'kernel',kernel:'epanechnikov',bandwidth:'adaptive',diagonal:true,k:7,fields:knn.fields}],
])send({op:'weights22',edit:{action:'create',name,kind,id:'idd',params}});
const cases={
  mean:['d73k6',{}],sum:['d73k6',{standard:false}],median:['d73k6',{median:true}],
  window:['d73k6',{diagonal:true}],windowSum:['d73k6',{diagonal:true,standard:false}],
  meters:['idm',{}],squared:['idk2',{}],scaled:['idk',{}],standard:['idk',{standard:true}],
  inverseSum:['idk',{diagonal:true}],inverseWindow:['idk',{diagonal:true,standard:true}],
  binary:['idk',{binary:true}],kernel:['epa',{}]
};
const detail=(spec,which)=>model({...spec.options,action:'lagdetail',...which});
for(const [key,[name,settings]] of Object.entries(cases)){
  const spec=recipe[key]=calculatorSpec({op:'lag',x:'SERV_16',name,...settings});
  recipe[key+'Trace']=detail(spec,{slot:0});
}
for(const id of [95,269,287])recipe['bank'+id]=detail(recipe.mean,{weightId:String(id)});
for(const t of [11,12,13,14,15,16,17]){
  recipe['all'+t]=calculatorSpec({op:'lag',x:'SERV_'+t,name:'idk'});
  recipe['period'+t]=detail(recipe['all'+t],{slot:0});
}
const errors=[];
for(const [key,obj,pattern] of [
  ['absent ID',detail(recipe.mean,{weightId:'x'}),/ID not found/],
  ['two IDs',detail(recipe.mean,{weightId:'1',slot:1}),/one source row/],
  ['invalid slot',detail(recipe.mean,{slot:261}),/valid source row/],
  ['negative slot',detail(recipe.mean,{slot:-1}),/valid source row/],
  ['invalid operation',model({...recipe.meanTrace.options,params:{op:'hello'}}),/Unknown spatial/],
  ['text column',model({...recipe.meanTrace.options,params:{op:'lag',x:'MISSING'}}),/numeric/],
  ...['standard','binary','median','diagonal'].map(k=>['kernel '+k,model({...recipe.kernelTrace.options,
    params:{op:'lag',x:'SERV_16',[k]:k!=='diagonal'}}),/Kernel weights/])]){
  assert.throws(()=>run(obj),pattern);
  errors.push(key);
}
const results=check('Lag69Italy',recipe);
const first={},breakdown={},periods=[];
let legacyValues=0,legacyError=0;
const cpp={mean:'mean',sum:'sum',median:'median',window:'window',windowSum:'windowSum',
  scaled:'potential',standard:'standard',inverseSum:'inverseWindow',inverseWindow:'standardWindow',kernel:'kernelLag'};
const values=rows.map(r=>r.SERV_16);
const sum=v=>v.reduce((a,b)=>a+b,0);
for(const [i,row] of rows.entries()){
  const rank=rows.map((r,slot)=>({slot,d:Math.hypot(row.XKM-r.XKM,row.YKM-r.YKM),x:r.SERV_16}))
    .filter(r=>r.slot!==i).sort((a,b)=>a.d-b.d||a.slot-b.slot);
  const six=rank.slice(0,6),area=six.filter(r=>r.d<=73).map(r=>r.x).sort((a,b)=>a-b),n=area.length;
  const potential=sum(six.map(r=>r.x/r.d));
  const weighted=potential/sum(six.map(r=>1/r.d));
  const kernel=.75*(row.SERV_16+sum(six.map(r=>r.x*(1-(r.d/rank[6].d)**2))));
  const expected={
    mean:n?sum(area)/n:null,sum:n?sum(area):null,median:n?(area[(n-1)>>1]+area[n>>1])/2:null,
    window:n?(sum(area)+row.SERV_16)/(n+1):null,windowSum:n?sum(area)+row.SERV_16:null,
    meters:potential/1000,squared:sum(six.map(r=>r.x/(r.d*r.d))),scaled:potential,standard:weighted,
    inverseSum:row.SERV_16+potential,inverseWindow:row.SERV_16+weighted,binary:sum(six.map(r=>r.x))/6,kernel
  };
  for(const [key,ref] of Object.entries(expected)){
    const value=results[key].values[i];same(value,ref);
    if(cpp[key]){
      const old=legacy.values[cpp[key]][i];
      same(value,old);legacyValues++;legacyError=Math.max(legacyError,Math.abs(value-old));
    }
    if(i)continue;
    first[key]=value;
    const d=results[key+'Trace'];
    assert.equal(d.id,'1');assert.equal(d.idField,'idd');assert.equal(d.slot,0);
    same(d.result,ref);
    if(!d.median)same(sum(d.terms.map(t=>t.contribution)),ref);
    else assert(d.terms.every(t=>t.weight===null&&t.contribution===null));
    const terms=d.terms.map(t=>{
      assert.equal(String(rows[t.slot].idd),t.id);
      assert.equal(results[key].keys[t.slot],t.key);
      same(t.value,values[t.slot]);
      if(t.weight!==null)same(t.value*t.effective,t.contribution);
      return [t.id,t.value,t.weight,t.effective,t.contribution];
    });
    breakdown[key]={result:value,normalizer:d.normalizer,terms};
  }
  for(let t=11;t<=17;t++){
    const src='SERV_'+t;
    const valid=six.filter(({slot})=>Number.isFinite(rows[slot][src]));
    const ref=valid.length?sum(valid.map(r=>rows[r.slot][src]/r.d)):null;
    same(results['all'+t].values[i],ref);
    if(!i){same(results['period'+t].result,ref);periods.push(ref);}
  }
}
const isolated=['269','287'];
for(const id of isolated){
  const d=results['bank'+id];
  assert.equal(d.reason,'No neighbors');
  assert.equal(d.result,null);assert.deepEqual(d.terms,[]);
}
write('lag69',{fixture:legacy.fixture,first,periods,breakdown,isolated,legacyError,legacyValues,
  selectedLag:results.bank95.result,errors});
