const assert=require('node:assert/strict');
const ref=require('../reference/pooled131-legacy.json');
const src=require('../reference/validity22-legacy.json');
const engine=require('./local-analysis.cjs').localAnalysis(process.argv[2],'Ceara',{fixture:ref.sha256,revision:ref.revision});
const {calculatorSpec}=require('../../apps/shared/rateCalculations.ts');
const {rows,send,run,check,write}=engine;
const close=(a,b,eps=1e-10)=>assert(Number.isFinite(a)&&Math.abs(a-b)<eps);
const recipe=(x,y)=>calculatorSpec({op:'rate',x,y,scale:100000});
(async()=>{
  const {poolRates,pooledRateColumns}=await import('../../apps/shared/pooledRates.ts');
  const specs={raw:recipe('zik_1q','pop_zikv')};
  for(const target of ['skater','redcap'])specs[target]={model:'cluster_tool',method:'validity22',x:src.fields,options:{origin:'schc',target,k:12}};
  const fits=check('pooled131',specs),keys=fits.raw.keys;
  const e=rows.map(v=>v.zik_1q),b=rows.map(v=>v.pop_zikv);
  const columns=[],verify={},records={},reports={};
  const validate=(model,name)=>{
    const cpp=ref.cases[name];
    assert.equal(model.groups.length,cpp.length);
    const events=[],base=[];
    for(const row of model.groups){
      const c=cpp.find(r=>r[0][0]===row.slots[0]);
      assert.deepEqual(c[0],row.slots);assert.equal(c[1],row.events);assert.equal(c[2],row.base);
      close(row.rate,c[3]);
      for(const i of row.slots){events[i]=row.events;base[i]=row.base}
    }
    records[name]={groups:model.groups,above:model.above.length,flagged:model.flagged};
    if(name==='raw')return;
    const x=name+'N',y=name+'D';
    columns.push({field:x,values:events},{field:y,values:base});
    verify[name]=recipe(x,y);
  };
  let model;
  for(const key of ['skater','redcap']){
    const {origin,target}=fits[key];
    model=poolRates(e,b,origin.values,target.values,100000);
    if(key==='skater'){
      validate(model.raw,'raw');validate(model.a,'schc');
      fits.raw.values.forEach((v,i)=>{close(model.raw.values[i],v);close(v,rows[i].inc_zik_1q,.005)});
    }
    validate(model.b,key);
    const slots=model.changed;
    const brush=send({op:'brush',brush:{owner:131,base:engine.rev,phase:'select',mode:'replace',slots}});
    assert.equal(brush.selectedCount,slots.length);
    reports[key]=slots.map(i=>keys[i]).sort();
  }
  const saved=pooledRateColumns(model,'Pool');
  const edit=send({op:'applydata',edit:{keys,fields:[...columns,...saved]}});
  assert.equal(edit.selectedCount,reports.redcap.length);
  const data=run({model:'data'});
  for(const {field,values} of saved)assert.deepEqual(data.columns[field],values);
  const rates=check('pooled131-verify',verify);
  for(const [name,res] of Object.entries(rates))for(const {slots,rate} of records[name].groups)
    for(const i of slots)close(rate,res.values[i]);
  for(const wrong of [[[-1],[1]],[[1],[0]],[[1],[null]]])
    assert.throws(()=>poolRates(...wrong,[1],[1]),/nonnegative/);
  assert.throws(()=>poolRates([1],[1],[null],[1]),/indicator/);
  assert.throws(()=>poolRates([1],[1],[1],[1],0,0),/multiplier/);
  write('pooled131',{fixture:ref.sha256,overall:model.overall,records,reports,
    boundary:'A worked extension of §12.4. Compare the original incidence field and C++ raw-rate results. These are not printed answers or significance tests.'});
})();