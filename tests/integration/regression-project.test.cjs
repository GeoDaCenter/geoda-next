const test=require('node:test');
const assert=require('node:assert/strict');
const {attachViews,detachViews}=require('../../apps/shared/project-db.cjs');
const {viewState,editViews,checkedViews,autoRestore}=require('../../apps/shared/view-state.cjs');
const {models,saveRegression,restoreRegression,sameRecipe}=require('../../apps/shared/regression-view.cjs');
const viewOf=spec=>({kind:'regression',...saveRegression(spec)});
const recipes=[];
for (const name of ['phase2','gmm','phase5','extended','parity']) {
  const file=require('../reference/spreg-'+name+'.json');
  for(const group of file.samples?Object.values(file.samples):[file])
    for (const {spec} of Object.values(group.cases))recipes.push(spec);
}

test('every regression command survives project serialization without fitted results',()=>{
  const seen=new Set();
  for(const spec of recipes){
    const initial=viewOf(spec);
    const saved=attachViews('{"active":0}',[initial]);
    const {views,text}=detachViews(saved);
    assert.equal(text,'{"active":0}');
    assert.deepEqual(views,[initial]);
    assert.deepEqual(restoreRegression(views[0]),spec);
    assert(sameRecipe(spec,restoreRegression(views[0])));
    seen.add(spec.model);
  }
  assert.equal(recipes.length,277);
  assert.deepEqual(seen,models);
  assert.equal(seen.size,46);
});

test('renaming a nested predictor changes all references and no unrelated parameters',()=>{
  const view=viewOf(recipes.find(spec=>spec.model==='sur'));
  const [renamed]=editViews([view],{variable:{action:'set',field:'a',name:'new_a',format:{kind:'number'}}});
  const result=restoreRegression(renamed);
  assert.deepEqual(result.x,['new_a','b']);
  assert.deepEqual(result.options.equations[0].x,['new_a','z']);
  assert(!sameRecipe(result,restoreRegression(view)));
  assert.throws(()=>editViews([view],{variable:{action:'drop',field:'z'}}));
  const columns=Object.fromEntries(view.fields.map(f=>[f,[]]));
  assert(autoRestore(view,{keys:[1,2],columns}));
  assert(!autoRestore(view,{keys:Array(1001),columns}));
  delete columns.z;
  assert(!autoRestore(view,{keys:[1,2],columns}));
});

test('reject unsupported commands, extra actions, stale results and malformed indices',()=>{
  const source=viewOf(recipes.find(v=>v.options?.wide));
  for (const change of [
    v=>v.options.version=2, v=>v.options.spec.model='save_mds',
    v=>v.options.spec.model='constructor', v=>v.options.spec.weights='https://example.invalid/',
    v=>v.options.spec.options.extra=true, v=>v.options.spec.options.wide.x[0][1]=9000,
    v=>v.options.spec.options.wide.y.reverse(),v=>v.options.spec.options.wide.periods.reverse(),
    v=>v.options.spec.options.method='unsupported',v=>v.options.spec.options.slx_vars=[true],
    v=>v.options.spec.options.kernel={x:1,y:2,bandwidth:-1},
    v=>v.options.spec.result={beta:[1,2]},v=>v.fields.push('unknown')
  ]){
    const v=structuredClone(source);
    change(v);
    assert.equal(viewState(v.kind,v.fields,v.options),null);
    assert.throws(()=>checkedViews([v]));
  }
});

test('ML, optimal GMM, panel and NSLX options round-trip through a project',()=>{
  const examples=[
    ['lag',{method:'ORD',epsilon:1e-7,spat_impacts:'all'}],
    ['error',{method:'FULL'}],
    ['tsls',{robust:'ogmm',yend:['end'],q:['q','z']}],
    ['panel_pool',{time:'year',unit:'unit',BSK_list:'all'}],
    ['panel_gm_error_pool',{time:'year',unit:'unit',step1c:true}],
    ['nslx',{coords:['east','north'],neighbors:5,var_flag:0}],
  ];
  for(const [model,options] of examples){
    const spec={model,y:'y',x:['a','b'],weights:model==='nslx'?'none':'rook',options};
    const {views}=detachViews(attachViews('{}',[viewOf(spec)]));
    assert.deepEqual(restoreRegression(views[0]),spec);
  }
  for(const options of [{method:'typo'},{epsilon:0},{epsilon:'0.001'},{BSK_list:'typo'},{var_flag:2}]){
    assert.throws(()=>viewOf({model:'lag',y:'y',x:['a'],weights:'rook',options}));
  }
});
