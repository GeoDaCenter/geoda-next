// GeoDa I §§6.2.2.1, 6.3.2.1, 6.4.3.2, 9.2. No GUI.
// Reconstruct each of the health-access percentages in Oaxaca using the
// raw event and denominator columns and round-trip one grouped result.
const assert=require('node:assert/strict');
const {localAnalysis}=require('./local-analysis.cjs');
const {calculatorSpec}=require('../../apps/shared/rateCalculations.ts');
const legacy=require('../reference/moran24-legacy.json');
async function test(){
  const {seriesPreview,seriesPlan}=await import('../../apps/shared/series-preview.ts');
  const study=localAnalysis(process.argv[2],'Oaxaca',legacy);
  const {rows,run,open,send,check,same,write}=study;
  const years=['00','10','20'];
  const time={labels:years.map(s=>'20'+s),groups:['PHA','PTOT'].map(name=>({name,fields:years.map(s=>name+s)})),index:0};
  const {labels,groups}=time;
  send({op:'time',edit:{action:'define',labels,groups}});
  send({op:'weights22',edit:{action:'create',kind:'queen',name:'oaxaca_q',id:'mun'}});
  const settings={mode:'rates',x:'PHA00',y:'PTOT00',xAll:true,yAll:true,op:'rate',scale:100,name:'oaxaca_q'};
  const recipe={};
  for(const op of ['rate','risk','eb','spatialrate','spatialeb','lag']){
    const params={...settings,op,mode:op==='lag'?'lag':'rates'};
    for(const step of seriesPlan(time,params,op))recipe[step.field]=calculatorSpec(step.settings);
  }
  const results=check('table32',recipe);
  const options={time,settings,count:rows.length,target:'HEALTH',calculate:({settings})=>run(calculatorSpec(settings))};
  const preview=await seriesPreview(options);
  const {keys,fields}=preview.apply;
  assert.equal(preview.linked,100);
  assert.deepEqual(fields.map(f=>f.field),['HEALTH_2000','HEALTH_2010','HEALTH_2020']);
  let maxSourceError=0;
  for(const [j,s] of years.entries()){
    const pop=rows.reduce((v,r)=>v+r['PTOT'+s],0);
    const events=rows.reduce((v,r)=>v+r['PHA'+s],0);
    for(const [i,r] of rows.entries()){
      const q=r['PHA'+s]/r['PTOT'+s];
      same(fields[j].values[i],100*q);
      same(results['risk_20'+s].values[i],q/(events/pop));
      maxSourceError=Math.max(maxSourceError,Math.abs(fields[j].values[i]-r['p_PHA'+s]));
    }
  }
  assert(maxSourceError<5.1e-9);
  // A fixed denominator is not shifted when the numerator advances.
  const fixed=await seriesPreview({...options,settings:{...settings,yAll:false}});
  same(fixed.apply.fields[2].values,rows.map(r=>r.PHA20*100/r.PTOT00));
  const backward={...options,calculate:({settings})=>{
    const r=run(calculatorSpec(settings));
    return {keys:r.keys.reverse(),values:r.values.reverse(),sourceKeys:keys};
  }};
  same((await seriesPreview(backward)).apply.fields,fields);
  const invalid={...backward,calculate:input=>{
    const r=backward.calculate(input);r.keys[0]=r.keys[1];return r;
  }};
  await assert.rejects(seriesPreview(invalid),/keys/);
  assert.equal(await seriesPreview({...options,current:()=>false}),null);
  const slots=[0,5,40];
  send({op:'brush',brush:{owner:32,phase:'select',mode:'replace',slots,base:study.rev}});
  const before=send({op:'save'}).text;
  for(const bad of [{...preview.apply,series:{before:time,name:'PTOT00'}},
      {...preview.apply,fields:fields.slice(0,2)},
      {...preview.apply,series:{before:{...time,labels:labels.slice().reverse()},name:'HEALTH'}},
      {...preview.apply,fields:[fields[0],fields[1],{...fields[2],field:'mun'}]}]){
    assert.throws(()=>send({op:'applydata',edit:bad}));
    assert.equal(send({op:'save'}).text,before);
  }
  send({op:'time',edit:{action:'seek',index:2}});
  const saved=send({op:'applydata',edit:preview.apply});
  assert.equal(saved.selectedCount,slots.length);
  const project=send({op:'save'}).text,layer=JSON.parse(project).layers[0];
  assert.equal(layer.time.index,2);
  assert.deepEqual(layer.time.groups.at(-1),{name:'HEALTH',fields:fields.map(f=>f.field)});
  assert.equal(open(Buffer.from(project),'project').selectedCount,slots.length);
  const columns=run({model:'data'}).columns;
  for(const {field,values} of fields)same(columns[field],values);
  write('table32',{rows:rows.length,years:labels,recipes:Object.keys(recipe).length,maxSourceError,
    saved:layer.time.groups.at(-1),selected:slots.length,rejectedEdits:4});
}
test().catch(e=>{console.error(e.stack);process.exitCode=1});
