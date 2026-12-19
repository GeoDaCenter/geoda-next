// GeoDa I §2.4.1.3. The shared protocol must reject invalid transactions
// without dropping even a valid preceding column or clearing selection.
const assert=require('node:assert/strict'),fs=require('node:fs');
const {createHash}=require('node:crypto');
const {localAnalysis}=require('./local-analysis.cjs');
const fixture='2e8ee2fdf53ebb140ca3d385ff043dcfcfb952a6ba70cf5f0584d6a186140d9d';
const point='72f462167f4f20745ba596b29a3bee34d66cadd9ede5e2dfb7e1e24f3d74d11a';
const e=localAnalysis(process.argv[2],'ChicagoCCA',{fixture,revision:'I §2.4.1.3 Delete Variable(s)'});
const {send,open,same,check,write,rows}=e;
const edit=variable=>send({op:'applydata',edit:{variable}});
const drop=(fields,confirm='DELETE '+fields.length)=>edit({action:'dropmany',fields,confirm});
const undo=fields=>edit({action:'undrop',fields});
const save=()=>send({op:'save'}).text;
const removed=['community','MEDINC','TOT_POP'];
const format={kind:'number',digits:0,style:'comma'};
const negative=[];
function invalid(name,fn,pattern){
  const before=save();
  assert.throws(fn,pattern);
  assert(save()===before,'project changed');
  negative.push(name);
}
send({op:'brush',brush:{owner:109,phase:'select',mode:'replace',base:e.rev,slots:[0,1,9]}});
edit({action:'set',field:'TOT_POP',name:'TOT_POP',format});
const initial=save();
invalid('empty',()=>drop([]),/Confirm/);
invalid('wrong count',()=>drop(removed,'DELETE 2'),/Confirm/);
invalid('duplicate',()=>drop(['MEDINC','MEDINC']),/distinct/);
invalid('stale field',()=>drop(['MEDINC','Unavailable']),/source/);
invalid('identifier',()=>drop(['MEDINC','area_num_1']),/row identifier/);
invalid('single identifier',()=>edit({action:'drop',field:'area_num_1',confirm:'area_num_1'}),/row identifier/);
const before=JSON.parse(initial).layers[0];
const snapshot=()=>JSON.parse(save()).layers[0];
const reduced=drop(removed);
const names=reduced.scene.project.undoDeletion;
assert.deepEqual(names,before.dataset.columns.filter(f=>removed.includes(f)));
invalid('wrong undo',()=>undo(['MEDINC','GEOG','TOT_POP']),/removed variables/);
const recipe={table:{model:'geometry',method:'attributes',options:{start:0,limit:77}}};
const deleted=snapshot();
const {table}=check('Dropped109',recipe);
same(table.fields,before.dataset.columns.filter(k=>!removed.includes(k)));
same(table.rows,before.dataset.rows.map(row=>row.filter((_,j)=>!removed.includes(before.dataset.columns[j]))));
assert.deepEqual(deleted.selected,before.selected);
const hidden=save();
const restored=undo(names);
assert.equal(restored.selectedCount,3);
assert(save()===initial,'restored project differs');
invalid('twice',()=>undo(names),/No deletion/);
const {table:replay}=check('Restored109',recipe);
same(replay.fields,before.dataset.columns);same(replay.rows,before.dataset.rows);
const project=open(Buffer.from(hidden),'project');
assert.equal(project.selectedCount,3);
assert(!project.scene.project.undoDeletion);
invalid('persisted history',()=>undo(names),/No deletion/);
open(Buffer.from(initial),'project');
send({op:'weights22',edit:{action:'create',kind:'queen',name:'cca_q',id:'area_num_1'}});
invalid('weight key',()=>drop(['MEDINC','area_num_1']),/weights/);
const bytes=fs.readFileSync('assets/demo/Carjackings.geojson');
assert.equal(createHash('sha256').update(bytes).digest('hex'),point);
send({op:'open',name:'Carjackings',format:'geojson',sizes:[bytes.length,0,0,0],add:true},bytes);
send({op:'layer',edit:{action:'associate',index:0,value:{field:'area_num_1',associated:'Commu_Area',lines:true,color:'#ff0000'}}});
invalid('association key',()=>drop(['District','Commu_Area']),/Association/);
const values=rows.map(r=>[r.area_num_1,r.community,r.MEDINC,r.TOT_POP]);
write('delete109',{fixture,point,names,negative,values,selected:before.selected,
  columns:[before.dataset.columns.length,deleted.dataset.columns.length,replay.fields.length],
  format:before.dataset.formats.TOT_POP});
