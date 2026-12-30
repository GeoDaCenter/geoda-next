// I §2.4.2 and Fig. 2.21. Its input boxes are empty. Exercise the five
// Bivariate operators with the Chicago community profile fields.
const assert=require('node:assert/strict');
const {createEngine}=require('../../apps/sql/native.mts');
const {createTools}=require('../../apps/shared/data-tools.ts');
const {localAnalysis}=require('./local-analysis.cjs');
const fixture='2e8ee2fdf53ebb140ca3d385ff043dcfcfb952a6ba70cf5f0584d6a186140d9d';
const {rows,send,open,write,check,same,arrow}=localAnalysis(process.argv[2],'ChicagoCCA',
  {fixture,revision:'GeoDa I §2.4.2 Fig 2.21'});
const save=()=>send({op:'save'}).text;
const apply=variable=>send({op:'applydata',edit:{variable}});
const negative=[];
function invalid(name,variable,pattern){
  const before=save();
  assert.throws(()=>apply(variable),pattern);
  assert(save()===before,'invalid edit changed project');
  negative.push(name);
}
async function run(db){
  const {formula}=await import('../../apps/shared/calculator-operations.ts');
  const {resultEdit,resultProblem}=await import('../../apps/shared/result-edit.ts');
  const api=createTools(db);
  await db.register('geoda',arrow());
  send({op:'brush',brush:{owner:117,phase:'select',mode:'replace',base:'0',slots:[0]}});
  const operations={};
  const pairs=rows.map(r=>[r.TOT_POP,r['2010_POP']]);
  const expected={add:(a,b)=>a+b,subtract:(a,b)=>a-b,multiply:(a,b)=>a*b,
    divide:(a,b)=>a/b,power:a=>a*a};
  const keys=rows.map(r=>String(r.area_num_1));
  const parsed={};
  for(const [op,calc] of Object.entries(expected)){
    const expression=formula({mode:'bivariate',op,x:'TOT_POP',y:op==='power'?'':'2010_POP',b:'2'});
    const result=await api({op:'calculate',field:'RESULT',expression});
    const byKey=new Map(result.keys.map((k,i)=>[k,result.values[i]]));
    const values=keys.map(key=>byKey.get(key));
    same(values,pairs.map(([a,b])=>calc(a,b)));
    operations[op]=values;
    parsed[op]={keys:keys.slice().reverse(),values:values.slice().reverse()};
  }
  const config={kind:'integer',digits:'',position:'first'};
  assert(resultProblem(parsed.divide,config).includes('fractional'));
  const change=resultEdit({field:'Change',...parsed.subtract},config).variable;
  const ratio=resultEdit({field:'Ratio',...parsed.divide},
    {kind:'number',digits:'3',position:'before:TOT_POP'}).variable;
  const last={action:'add',name:'Label',position:'last',format:{kind:'text'},initial:'Census'};
  invalid('unknown position',{...change,position:{before:'absent'}},/source variable/);
  invalid('collision',{...change,name:'TOT_POP'},/unique/);
  invalid('fractional integer',{...change,initial:parsed.divide},/integer/);
  invalid('display precision',{...ratio,format:{kind:'number',digits:16}},/decimal/);
  const {keys:rev,values}=change.initial;
  invalid('repeated key',{...change,initial:{values,keys:[rev[1],...rev.slice(1)]}},/Repeated/);
  invalid('unknown key',{...change,initial:{values,keys:['bad',...rev.slice(1)]}},/Unknown/);
  invalid('missing value',{...change,initial:{values:values.slice(1),keys:rev}},/one result/);
  invalid('missing key',{...change,initial:{values,keys:rev.slice(1)}},/one result/);
  for(const step of [change,ratio,last]){
    const r=apply(step);
    assert.equal(r.selectedCount,1);
    assert.equal(r.scene.project.sourceOrder,true);
  }
  const text=save();
  const layer=JSON.parse(text).layers[0];
  assert.equal(layer.dataset.source_order,true);
  const replay=open(Buffer.from(text),'project');
  assert.equal(replay.scene.project.sourceOrder,true);
  assert.equal(replay.selectedCount,1);
  assert(save()===text,'saved order or formats changed');
  const {table}=check('Position117',{table:{model:'geometry',method:'attributes',options:{start:0,limit:77}}});
  same(table.keys,keys);
  const {fields}=table;
  const wanted=Object.keys(rows[0]).sort();
  wanted.unshift('Change');wanted.splice(wanted.indexOf('TOT_POP'),0,'Ratio');wanted.push('Label');
  assert.deepEqual(fields,wanted);
  same(table.rows,rows.map((r,i)=>fields.map(k=>k==='Change'?operations.subtract[i]:
    k==='Ratio'?operations.divide[i]:k==='Label'?'Census':r[k])));
  write('position117',{fixture,negative,operations,fields,formats:layer.dataset.formats,selected:layer.selected});
}
(async()=>{const db=await createEngine();try{await run(db);}finally{await db.close();}})()
  .catch(e=>{console.error(e);process.exitCode=1;});
