const test=require('node:test');
const assert=require('node:assert/strict');
const {attachViews,detachViews}=require('../../apps/shared/project-db.ts');
const {viewState,editViews,checkedViews,autoRestore}=require('../../apps/shared/view-state.ts');
const {models,saveRegression,restoreRegression,sameRecipe}=require('../../apps/shared/regression-view.ts');
const viewOf=spec=>({kind:'regression',...saveRegression(spec)});
const recipes=[];
for (const name of ['spatial-estimators','gmm','regimes-and-panels','extended','parity']) {
  const file=require('../reference/spreg-'+name+'.json');
  for(const group of file.samples?Object.values(file.samples):[file])
    for (const {spec} of Object.values(group.cases))recipes.push(spec);
}

recipes.push({model:'wls',weights:'none',x:['a','b'],y:'y',options:{observation_weights:'count'}});
recipes.push({model:'panel_error_re_legacy',weights:'rook',x:['a','b'],y:'y',options:{unit:'unit',time:'year'}});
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
  assert.equal(recipes.length,279);
  assert.deepEqual(seen,models);
  assert.equal(seen.size,48);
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
    v=>v.options.version=11, v=>v.options.spec.model='save_mds',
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

test('v1 shorthand stays separate, new projects use the spreg default',()=>{
  for(const model of ['lag','error','gm_error','gm_lag','tsls']){
    const spec={model,weights:'rook',x:['a','b'],y:'y',options:{regimes:'g'}};
    const view=viewOf(spec);
    assert.deepEqual(restoreRegression(view),spec);
    view.options.version=1;
    const expected={...spec,options:{...spec.options,regime_mode:'separate'}};
    assert.deepEqual(restoreRegression(view),expected);
    assert.deepEqual(restoreRegression(saveRegression(expected)),expected);
  }
});

test('advanced options, CSR, spectral archives and weight fields survive a database round trip',()=>{
  const {cases}=require('../reference/spreg-expansion.json');
  const completion=require('../reference/spreg-completion.json').cases;
  const inputs=Object.values(cases).map(v=>v.spec).filter(s=>models.has(s.model));
  const archive=structuredClone(cases.panel_archive.spec);
  archive.model='panel_error_re_legacy';
  inputs.push(archive,completion.panel_bskTrue.spec,completion.bfgs.spec,completion.weighted_slx1.spec,
    {model:'lag',x:['a','b'],y:'y',weights:'rook',options:{spat_impacts:['power','simple'],mtol:1e-6}},
    {model:'panel_pool',x:['a','b'],y:'y',weights:'rook',options:{unit:'unit',time:'year',BSK_list:['LM1','LM2']}});
  for(const spec of inputs){
    const {views}=detachViews(attachViews('{}',[viewOf(spec)]));
    assert.deepEqual(restoreRegression(views[0]),spec);
  }
  const [view]=editViews([viewOf(recipes.find(s=>s.model==='wls'))],{variable:{action:'set',field:'count',name:'freq',format:{kind:'number'}}});
  assert.equal(restoreRegression(view).options.observation_weights,'freq');
  for(const change of [s=>s.csr.indices[1]=s.csr.indices[0],s=>s.csr.indptr[0]=2,
      s=>s.csr.data[0]=Infinity,s=>s.weights_transform='unknown',s=>s.options.spat_impacts=['all','full']]){
    const spec=structuredClone(cases.directed_lag.spec);
    change(spec);
    assert.throws(()=>saveRegression(spec));
  }
});

test('all supported reference recipes survive save, JSON and restore',()=>{
  let count=0;
  for(const suite of ['spatial-estimators','gmm','regimes-and-panels','extended','parity','controls','completion','expansion','defaults','compatibility','regional','split','inference','reporting','optimization','contracts','boundaries']){
    const data=require('../reference/spreg-'+suite+'.json');
    for(const group of Object.values(data.samples??{single:data})){
      for(const {spec} of Object.values(group.cases)){
        if(!models.has(spec.model))continue;
        assert.deepEqual(restoreRegression(JSON.parse(JSON.stringify(saveRegression(spec)))),spec);
        count++;
      }
    }
  }
  assert.equal(count,1085);
});

test('old shared OLS fits retain pooled variance and new fits preserve omission',()=>{
  const spec=require('../reference/spreg-defaults.json').cases.slopeNone.spec;
  const saved=saveRegression(spec);
  assert.equal(saved.options.version,10);
  for(const version of [1,2]){
    const old=restoreRegression({...saved,options:{...saved.options,version}});
    assert.deepEqual(old.options,{...spec.options,regime_err_sep:false});
  }
  assert.deepEqual(restoreRegression(saved),spec);
});

test('Probit iteration limits and SKATER matrix bounds are validated before saving',()=>{
  const probit=require('../reference/spreg-controls.json').cases.probit.spec;
  const skater=require('../reference/spreg-completion.json').cases.affinity.spec;
  for(const spec of [probit,skater]){
    const {views}=detachViews(attachViews('{}',[viewOf(spec)]));
    assert.deepEqual(restoreRegression(views[0]),spec);
  }
  for(const maxiter of [0,10001,1.5,'10']){
    assert.throws(()=>saveRegression({...probit,options:{maxiter}}));
  }
  for(const affinity of [[[1,0],[0,1]],[[1,.1],[.3,1]],[[1],[1]],[[1,2],[2,1]]]){
    assert.throws(()=>saveRegression({...skater,options:{affinity}}));
  }
});

test('pre-v4 projects keep pooled SLX, classic IV and explicit system settings',()=>{
  const recipes=require('../reference/spreg-compatibility.json').cases;
  for(const [id,overrides] of [['slx_shared_None',{regime_err_sep:false}],
    ['ols_many_None',{regime_err_sep:false}],['gm_lag_split',{robust:'classic'}],
    ['sur_diag_None',{nonspat_diag:false}],['sur_diag_True',{}]]){
    const {spec}=recipes[id];
    const saved=saveRegression(spec);
    saved.options.version=3;
    assert.deepEqual(restoreRegression(saved).options,{...spec.options,...overrides});
  }
  const spec=structuredClone(recipes.panel_spectrum.spec);
  spec.options.legacy_spectrum.eigenvectors[0].pop();
  assert.throws(()=>saveRegression(spec));
});

test('version 4 TSLS keeps its local weights and residual variance settings',()=>{
  const {spec}=require('../reference/spreg-regional.json').cases.grid_iv_wx;
  const saved=saveRegression(spec);
  assert.deepEqual(restoreRegression(saved),spec);
  saved.options.version=4;
  const old=restoreRegression(saved);
  assert.deepEqual(old.options,{...spec.options,legacy_tsls:true,sig2n_k:false});
  assert.deepEqual(restoreRegression(saveRegression(old)),old);
  for(const extra of [{strict_rho:true},{scorer:'ols'},{leafsize:8},{return_last:true},{legacy_portable:true}]){
    assert.throws(()=>saveRegression({...spec,options:{...spec.options,...extra}}));
  }
});

test('version 5 preserves independent GMM and the formerly implicit independent lag',()=>{
  const rows=require('../reference/spreg-split.json').cases;
  for(const id of ['split_gmm_hom_error_1','split_gmm_het_combo_iv_2','gm_lag_err']){
    const {spec}=rows[id], old=saveRegression(spec);
    assert.equal(old.options.version,10);
    assert.deepEqual(restoreRegression(old),spec);
    old.options.version=5;
    const migrated=restoreRegression(old);
    if(id==='gm_lag_err') assert.equal(migrated.options.regime_lag_sep,true);
    else {
      assert.equal(migrated.options.regime_mode,'separate');
      assert.equal(migrated.options.regime_err_sep,undefined);
      assert.equal(migrated.options.slx_lags,spec.options.slx_lags);
    }
    assert.deepEqual(restoreRegression(saveRegression(migrated)),migrated);
  }
});

test('GMM iteration policy survives project storage and is restricted to iterative estimators',()=>{
  const {spec}=require('../reference/spreg-inference.json').cases.iter_gmm_hom_combo_1_iter;
  const withPolicy=(estimator,return_last)=>({...spec,options:{...spec.options,estimator,return_last}});
  for(const value of [true,false]){
    const request=withPolicy('hom',value);
    assert.deepEqual(restoreRegression(saveRegression(request)),request);
    assert.throws(()=>saveRegression(withPolicy('kp98',value)));
  }
  assert.throws(()=>saveRegression(withPolicy('het','true')));
});

test('version 7 separates HAC reporting, independent LM scores and panel iteration settings',()=>{
  const rows=require('../reference/spreg-reporting.json').cases;
  const old=spec=>{
    const saved=saveRegression(spec);
    saved.options.version=6;
    const migrated=restoreRegression(saved);
    assert.deepEqual(restoreRegression(saveRegression(migrated)),migrated);
    return migrated.options;
  };
  const hac=rows.ols_hac_0_on.spec;
  assert.equal(old(hac).lm_tests,true);
  assert.equal(old(hac).spat_diag,undefined);
  assert.throws(()=>saveRegression({...hac,options:{...hac.options,lm_tests:true}}));
  assert.equal(old(rows.tsls_white_0_on.spec).dwh,false);
  assert.equal(old(rows.panel_off_0_0.spec).spat_diag,undefined);
  assert.equal(old(rows.ols_classic_0_off.spec).spat_diag,undefined);
  const spec=rows.panel_gm_0_0_2_0.spec;
  for(const return_last of [true,false]){
    const request={...spec,options:{...spec.options,return_last}};
    assert.deepEqual(restoreRegression(saveRegression(request)),request);
    assert.throws(()=>saveRegression({...request,model:'panel_pool'}));
  }
});

test('optimizer and scoring settings reject incompatible recipes',()=>{
  const suite=require('../reference/spreg-optimization.json').cases;
  for(const [key,changes] of [
    ['tsls_spreg_0_None',{regimes:'g'}],['tsls_spreg_0_None',{robust:'white'}],
    ['gm_lag_optimal_1_None',{ogmm_mode:'unknown'}],['bfgs_1_1_1',{predflag:'yes'}],
    ['skater_euclidean_mean',{attribute_weights:[1]}],['skater_euclidean_mean',{attribute_weights:[0,0]}],
    ['skater_euclidean_mean',{criterion:'regression'}],['skater_euclidean_mean',{center:'other'}],
    ['vector_eps',{options:{eps:[1]}}],['vector_eps',{options:{hess_inv0:[[1]]}}],
    ['vector_eps',{options:{return_all:1}}],['vector_eps',{conv_flag:2}],
  ]){
    const recipe=structuredClone(suite[key].spec);
    Object.assign(recipe.options,changes);
    assert.throws(()=>saveRegression(recipe),key);
  }
});

test('version 8 keeps the original iteration rules for earlier project refits',()=>{
  for(const [suite,key] of [['parity','ncg'],['regional','probit_bfgs'],['completion','bfgs'],['expansion','bfgs_eps']]){
    const spec=require('../reference/spreg-'+suite+'.json').cases[key].spec;
    const saved=saveRegression(spec);
    assert.equal(saved.options.version,10);
    assert.deepEqual(restoreRegression(saved),spec);
    for(const version of [1,6,7]){
      saved.options.version=version;
      const old=restoreRegression(saved);
      assert.deepEqual(old.options,{...spec.options,legacy_optimizer:true});
      assert.deepEqual(restoreRegression(saveRegression(old)),old);
    }
  }
});

test('version 9 preserves the estimators used by version 8 recipes',()=>{
  const suite=require('../reference/spreg-contracts.json').cases;
  for(const [name,extra] of [['ogmm_tsls_True_0',{ogmm_mode:'optimal'}],
    ['ogmm_gm_lag_False_1',{ogmm_mode:'optimal'}],
    ['cuts_euclidean_3',{legacy_scoring:true}],['public_mixed',{gradient:'analytic'}]]){
    const spec=suite[name].spec;
    const saved=saveRegression(spec);
    assert.deepEqual(restoreRegression(saved),spec);
    saved.options.version=8;
    const old=restoreRegression(saved);
    assert.deepEqual(old.options,{...spec.options,...extra});
    assert.deepEqual(restoreRegression(saveRegression(old)),old);
  }
  for(const [name,extra] of [['public_one',{params:[[1,null,'power']]}],
    ['public_relative',{options:{finite_diff_rel_step:[1]}}],['labels_1',{name_x:['a']}],
    ['labels_1',{name_y:'bad\nname'}],['labels_0',{slx_vars:[true]}],
    ['public_case',{gradient:'bad'}],['public_one',{legacy_scoring:true}]]){
    const spec=suite[name].spec;
    assert.throws(()=>saveRegression({...spec,options:{...spec.options,...extra}}),name);
  }
});

test('version 10 preserves previous explicit eps refits and separates labels from fields',()=>{
  const suite=require('../reference/spreg-boundaries.json').cases;
  const spec=suite.nslx_eps.spec, saved=saveRegression(spec);
  assert.deepEqual(restoreRegression(saved),spec);
  saved.options.version=9;
  const old=restoreRegression(saved);
  assert.deepEqual(old.options,{...spec.options,gradient:'forward'});
  assert.deepEqual(restoreRegression(saveRegression(old)),old);
  const report=structuredClone(suite.ols_latex.spec);
  report.options.name_x=['A & B','X_2'];
  assert.deepEqual(saveRegression(report).fields,saveRegression(suite.ols_latex.spec).fields);
  assert.deepEqual(restoreRegression(saveRegression(report)),report);
  for(const [key,opts] of [
    ['ols_wx0',{slx_vars:[false]}],['regimes_ols_all',{cores:true}],
    ['regimes_error_lagsep',{regime_lag_sep:true}],['nslx_coords',{name_coords:['east']}],
    ['ols_latex',{name_ds:'bad\nname'}],['nslx_eps',{return_last:1}],
    ['panel_canonical',{legacy_portable:false,legacy_spectrum:undefined,legacy_state:{source:'bad',lambda:0,phi:1,eigenvectors:[[1]]}}]
  ]){
    const s=structuredClone(suite[key].spec);
    Object.assign(s.options,opts);
    assert.throws(()=>saveRegression(JSON.parse(JSON.stringify(s))),key);
  }
});

const {spregDefaults,spregFields,spregRequest}=require('../../apps/shared/spreg.ts');
test('Spreg follows physical columns and distinguishes all, selected and empty SLX masks',()=>{
  const fields=['outcome','rate,2020','rate,2021'];
  const defaults={...spregDefaults(),order:1};
  const spec=(s,names=fields,weights='rook')=>spregRequest(spregFields(s,names),names,weights,72);
  assert.deepEqual(spec(defaults).spec.options.slx_vars,[true,true]);
  const edited={...defaults,lagged:['rate,2021']};
  const first=spec(edited).spec;
  assert.deepEqual(first.options.slx_vars,[false,true]);
  assert.deepEqual(restoreRegression(saveRegression(first)),first);
  assert.deepEqual(spec(edited,['outcome','rate,2021','new','rate,2020']).spec.options.slx_vars,[true,false,false]);
  const none=spec(edited,['outcome','rate,2020'],'none');
  assert.ok(none.warning);
  assert.equal(none.spec.model,'ols');
  assert.equal(none.spec.options.slx_vars,undefined);
  assert.equal(none.spec.options.slx_lags,undefined);
  assert.ok(spec(edited,fields,'none').error);
});

test('Spreg gates model-specific inputs and removes fields reassigned to X',()=>{
  const fields=['y','a','b'];
  const request=s=>spregRequest(s,fields,'none',72);
  assert.equal(request(spregDefaults()).spec.weights,'none');
  assert.ok(request({...spregDefaults(),spatial:true}).error);
  assert.ok(request(spregDefaults('gm_lag')).error);
  assert.ok(request(spregDefaults('ols_regimes')).error);
  assert.ok(request(spregDefaults('nslx')).error);
  const tsls={...spregDefaults('tsls_regimes'),regime:'g',yend:['end'],q:['z']};
  assert.deepEqual(restoreRegression(saveRegression(request(tsls).spec)),request(tsls).spec);
  for(const f of ['g','end','z'])assert.ok(request(spregFields(tsls,[...fields,f])).error);
  const hac={...spregDefaults(),robust:'hac',east:'east',north:'north',bandwidth:'2'};
  assert.deepEqual(request(hac).spec.options.kernel,{x:'east',y:'north',bandwidth:2});
  assert.ok(request({...hac,bandwidth:''}).error);
});

test('the searchable regression catalog lists every supported model exactly once',()=>{
  const {modelGroups,modelNames,matchingModels}=require('../../apps/shared/regressionCatalog.ts');
  const ids=modelGroups.flatMap(g=>g.models);
  assert.deepEqual(ids.sort(),[...models].sort());
  for(const id of ids){
    assert.ok(modelNames[id]);
    assert.ok(matchingModels(id,'',s=>s).some(g=>g.models.includes(id)));
  }
  assert.deepEqual(matchingModels('fixed effects','Panel data',s=>s).flatMap(g=>g.models),
    ['panel_fe','panel_lag_fe','panel_error_fe']);
  assert.deepEqual(matchingModels('OLS','Spatial regression',s=>s),[]);
});

test('panel layout requires distinct identifiers or a complete set of unique wide columns',()=>{
  const {panelLayoutIssue}=require('../../apps/shared/panelLayout.ts');
  for(const layout of [{},{time:'year'},{unit:'unit'},{unit:'id',time:'id'},
    {wide:{y:['y1',''],x:[['x1','x2']]}},{wide:{y:['y1','y2'],x:[['x1','y1']]}}])
    assert.ok(panelLayoutIssue(layout));
  for(const layout of [{unit:'unit',time:'year'},{time:'year',key_time_suffix:true},
    {wide:{y:['y1','y2'],x:[['x1','x2']]}}])
    assert.equal(panelLayoutIssue(layout),'');
});
