// Exercise a real numeric target, stale input, reversed results, integer
// restrictions, explicit confirmation and the previous-column savepoint.
const assert=require('node:assert/strict');
const {createEngine}=require('../../apps/sql/native.cjs');
const {createTools}=require('../../apps/shared/data-tools.cjs');
const {localAnalysis}=require('./local-analysis.cjs');
const fixture='2e8ee2fdf53ebb140ca3d385ff043dcfcfb952a6ba70cf5f0584d6a186140d9d';
const {rows,send,open,write,check,same,arrow}=localAnalysis(process.argv[2],'ChicagoCCA',
  {fixture,revision:'GeoDa I §2.4.2 Fig 2.21 Result · existing field'});
const field='TOT_POP';
const save=()=>send({op:'save'}).text;
const apply=variable=>send({op:'applydata',edit:{variable}});
const negative=[];
function invalid(name,variable,pattern){
  const before=save();
  assert.throws(()=>apply(variable),pattern);
  assert(save()===before,'invalid edit changed project');
  negative.push(name);
}
const attributes={table:{model:'geometry',method:'attributes',options:{start:0,limit:77}}};
function verify(id,values){
  const {table}=check(id,attributes);
  same(table.keys,rows.map(r=>String(r.area_num_1)));
  same(table.rows,rows.map((r,i)=>table.fields.map(f=>f===field?values[i]:r[f])));
}
async function run(db){
  const {reviewReplacement,replaceEdit}=await import('../../apps/shared/replace121.mjs');
  const api=createTools(db);
  await db.register('geoda',arrow());
  send({op:'brush',brush:{owner:121,phase:'select',mode:'replace',base:'0',slots:[0]}});
  const initial=save();
  const load=(expression,k=field,replace=true)=>api({op:'calculate',field:k,expression,replace});
  await assert.rejects(load('1',field,false),/already used/i);
  negative.push('implicit collision');
  await assert.rejects(load('1','community'),/numeric/);
  negative.push('SQL text target');
  const old=await load('"TOT_POP"');
  const proposed=await load('"2010_POP"');
  proposed.keys.reverse();
  proposed.values.reverse();
  const review=reviewReplacement(proposed,old);
  const edit=replaceEdit(proposed,review,field).variable;
  const oldValues=rows.map(r=>r.TOT_POP),newValues=rows.map(r=>r['2010_POP']);
  assert.equal(review.changed,newValues.filter((v,i)=>v!==oldValues[i]).length);
  assert.equal(review.cleared+review.filled+review.missing,0);
  const {keys,values,before}=edit;
  const change=(arr,value)=>[...arr.slice(0,-1),value];
  invalid('confirmation',{...edit,confirm:'wrong'},/Confirm/);
  invalid('ID',{...edit,field:'area_num_1',confirm:'area_num_1'},/row identifiers/);
  invalid('text target',{...edit,field:'community',confirm:'community'},/numeric/);
  invalid('missing target',{...edit,field:'absent',confirm:'absent'},/source variable/);
  invalid('incomplete',{...edit,before:before.slice(1)},/one result/);
  invalid('bad key',{...edit,keys:change(keys,'bad')},/Unknown/);
  invalid('duplicate',{...edit,keys:change(keys,keys[0])},/Repeated/);
  invalid('text value',{...edit,values:change(values,'100')},/numeric/);
  invalid('non-numeric before',{...edit,before:change(before,'100')},/changed/);
  const updated=apply(edit);
  assert.equal(updated.selectedCount,1);assert.equal(updated.scene.project.undoAssignment,field);
  const snapshot=save();
  invalid('stale',edit,/changed/);
  invalid('undo other',{action:'restore',field:'MEDINC'},/No saved/);
  verify('Replaced121',newValues);
  const undo=()=>apply({action:'restore',field});
  undo();
  assert(save()===initial,'undo transaction');
  verify('Restored121',oldValues);
  const missing=reviewReplacement({...proposed,values:change(values,null)},old);
  const blank=apply({...edit,values:change(values,null)});
  assert.equal(blank.selectedCount,1);assert.equal(missing.cleared,1);
  undo();assert(save()===initial,'restore missing');
  const format={kind:'integer',style:'comma'};
  apply({action:'set',field,name:field,format});
  invalid('fractional',{...edit,values:change(values,0.5)},/integer/);
  const state=save();
  apply(edit);undo();assert(save()===state,'restore integer format');
  const replay=open(Buffer.from(snapshot),'project');
  assert.equal(replay.selectedCount,1);
  assert(!replay.scene.project.undoAssignment);
  invalid('session undo',{action:'restore',field},/No saved/);
  send({op:'weights22',edit:{action:'create',kind:'queen',name:'before',id:'area_num_1'}});
  invalid('weights',{...edit,field:'area_num_1',confirm:'area_num_1'},/weights/);
  write('replace121',{fixture,negative,oldValues,newValues,changed:review.changed,
    cleared:missing.cleared,missing:missing.missing,selected:JSON.parse(snapshot).layers[0].selected});
}
(async()=>{const db=await createEngine();try{await run(db);}finally{await db.close();}})()
  .catch(e=>{console.error(e);process.exitCode=1;});
